import { query, withTransaction } from '../../database/index.js';
import { ApiError } from '../../utils/apiError.js';
import { sendTransactionalEmail } from '../email.service.js';
import { CommunicationMessagingService, invalidateCommunicationCaches } from './communicationMessaging.service.js';
import { HomepageSourceEventListener } from '../homepageUpdates.service.js';

const isExecutive = (role) => ['chairman', 'super_admin', 'principal'].includes(String(role || '').toLowerCase());
const isChairman = (role) => ['chairman', 'super_admin'].includes(String(role || '').toLowerCase());

async function logAudit(clientOrQ, { actorId, actorRole, module, action, entityType, entityId, details = {} }) {
  const db = typeof clientOrQ?.query === 'function' ? clientOrQ : { query };
  await db
    .query(
      `INSERT INTO communication_audit_logs (actor_user_id, actor_role, module, action, entity_type, entity_id, details)
       VALUES ($1,$2,$3,$4,$5,$6,$7)`,
      [actorId || null, actorRole || null, module, action, entityType, entityId ? String(entityId) : null, JSON.stringify(details)]
    )
    .catch(() => {});
}

const interpolate = (tpl, vars = {}) =>
  String(tpl || '').replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_, k) => (vars[k] !== undefined && vars[k] !== null ? String(vars[k]) : ''));

export const CommunicationGovernanceService = {
  // =========================================================================
  // 1. OFFICIAL CIRCULARS (WORKFLOW, APPROVAL, PUBLISHING, VERSIONING)
  // =========================================================================
  async listCirculars({ status = null, category = null, branchId = null, search = '' } = {}, actor) {
    const role = String(actor?.role || '').toLowerCase();
    const exec = isExecutive(role);
    const qStr = search ? `%${search.trim().toLowerCase()}%` : null;

    return (
      await query(
        `SELECT oc.*, u.email AS publisher_email,
                EXISTS (SELECT 1 FROM circular_acknowledgements ca WHERE ca.circular_id = oc.id AND ca.user_id = $2) AS acknowledged_by_me
         FROM official_circulars oc
         LEFT JOIN users u ON u.id = COALESCE(oc.published_by, oc.created_by)
         WHERE ($1::boolean = TRUE OR (oc.status = 'published' AND (oc.expiry_date IS NULL OR oc.expiry_date >= CURRENT_DATE)))
           AND ($3::text IS NULL OR oc.status = $3::text)
           AND ($4::text IS NULL OR oc.category = $4::text)
           AND ($5::int IS NULL OR oc.branch_id IS NULL OR oc.branch_id = $5)
           AND ($6::text IS NULL OR LOWER(oc.title) LIKE $6::text OR LOWER(oc.circular_number) LIKE $6::text)
         ORDER BY oc.circular_date DESC, oc.created_at DESC LIMIT 200`,
        [exec, actor.id, status || null, category || null, branchId ? Number(branchId) : null, qStr]
      )
    ).rows;
  },

  async createCircular(payload, actor) {
    const role = String(actor?.role || '').toLowerCase();
    if (!isExecutive(role)) {
      throw ApiError.forbidden('Only Chairman or authorized Principal may create official circulars', 'UNAUTHORIZED_CIRCULAR_PUBLISHER');
    }

    const cfg = (await query('SELECT require_circular_approval FROM communication_settings WHERE institution_id = 1 LIMIT 1')).rows[0] || {};
    const reqApproval = payload.requiresApproval ?? Boolean(cfg.require_circular_approval);
    let initStatus = payload.status || 'draft';
    if (initStatus === 'published' && reqApproval && !isChairman(role)) {
      initStatus = 'pending_approval';
    }

    const circNo = payload.circularNumber || `CIR-${new Date().getFullYear()}-${String(Date.now()).slice(-6)}`;

    return withTransaction(async (client) => {
      const circ = (
        await client.query(
          `INSERT INTO official_circulars (
             circular_number, title, category, description, circular_date, effective_date, expiry_date,
             academic_year_id, target_audience, branch_id, year_id, section_id,
             attachment_url, attachment_name, requires_approval, status, version_number,
             published_by, published_at, created_by
           ) VALUES ($1,$2,$3,$4,COALESCE($5::date,CURRENT_DATE),$6::date,$7::date,$8,$9,$10,$11,$12,$13,$14,$15,$16,1,$17,$18,$19) RETURNING *`,
          [
            circNo,
            payload.title,
            payload.category,
            payload.description,
            payload.circularDate || null,
            payload.effectiveDate || null,
            payload.expiryDate || null,
            payload.academicYearId || null,
            payload.targetAudience,
            payload.branchId || null,
            payload.yearId || null,
            payload.sectionId || null,
            payload.attachmentUrl || null,
            payload.attachmentName || null,
            reqApproval,
            initStatus,
            initStatus === 'published' ? actor.id : null,
            initStatus === 'published' ? new Date() : null,
            actor.id,
          ]
        )
      ).rows[0];

      await client.query(
        `INSERT INTO circular_versions (circular_id, version_number, title, description, snapshot_json, edited_by)
         VALUES ($1, 1, $2, $3, $4, $5)`,
        [circ.id, circ.title, circ.description, JSON.stringify(circ), actor.id]
      );
      await client.query(`INSERT INTO circular_approvals (circular_id, action, acted_by, remarks) VALUES ($1,$2,$3,'Created')`, [circ.id, initStatus, actor.id]);
      await logAudit(client, { actorId: actor.id, actorRole: role, module: 'circulars', action: 'CREATE_CIRCULAR', entityType: 'official_circular', entityId: circ.id, details: { status: initStatus } });
      invalidateCommunicationCaches();
      return circ;
    });
  },

  async updateCircular(circularId, payload, actor) {
    if (!isExecutive(actor?.role)) throw ApiError.forbidden('Unauthorized to edit official circulars');
    return withTransaction(async (client) => {
      const cur = (await client.query('SELECT * FROM official_circulars WHERE id = $1 FOR UPDATE', [circularId])).rows[0];
      if (!cur) throw ApiError.notFound('Circular not found');
      const nextVer = Number(cur.version_number || 1) + 1;

      const upd = (
        await client.query(
          `UPDATE official_circulars
           SET title = COALESCE($2, title), description = COALESCE($3, description), category = COALESCE($4, category),
               expiry_date = COALESCE($5::date, expiry_date), attachment_url = COALESCE($6, attachment_url),
               version_number = $7, updated_at = CURRENT_TIMESTAMP
           WHERE id = $1 RETURNING *`,
          [circularId, payload.title || null, payload.description || null, payload.category || null, payload.expiryDate || null, payload.attachmentUrl || null, nextVer]
        )
      ).rows[0];

      await client.query(
        `INSERT INTO circular_versions (circular_id, version_number, title, description, snapshot_json, edited_by)
         VALUES ($1,$2,$3,$4,$5,$6)`,
        [circularId, nextVer, upd.title, upd.description, JSON.stringify(upd), actor.id]
      );
      await logAudit(client, { actorId: actor.id, actorRole: actor.role, module: 'circulars', action: 'EDIT_CIRCULAR', entityType: 'official_circular', entityId: circularId, details: { version: nextVer } });
      return upd;
    });
  },

  async reviewCircular(circularId, { decision, remarks = null }, actor) {
    const role = String(actor?.role || '').toLowerCase();
    if (!isExecutive(role)) throw ApiError.forbidden('Only Principal or Chairman may approve or publish circulars', 'UNAUTHORIZED_CIRCULAR_APPROVER');

    return withTransaction(async (client) => {
      const cur = (await client.query('SELECT * FROM official_circulars WHERE id = $1 FOR UPDATE', [circularId])).rows[0];
      if (!cur) throw ApiError.notFound('Circular not found');

      let nextStatus = cur.status;
      if (decision === 'APPROVE') nextStatus = 'approved';
      else if (decision === 'REJECT') nextStatus = 'rejected';
      else if (decision === 'PUBLISH') {
        if (cur.requires_approval && cur.status !== 'approved' && !isChairman(role)) {
          throw ApiError.badRequest('Circular requires approval prior to publication', 'APPROVAL_REQUIRED');
        }
        nextStatus = 'published';
      } else if (decision === 'ARCHIVE') nextStatus = 'archived';

      const upd = (
        await client.query(
          `UPDATE official_circulars
           SET status = $2::text,
               approved_by = CASE WHEN $2::text IN ('approved','published') THEN COALESCE(approved_by, $3::uuid) ELSE approved_by END,
               approved_at = CASE WHEN $2::text IN ('approved','published') THEN COALESCE(approved_at, CURRENT_TIMESTAMP) ELSE approved_at END,
               published_by = CASE WHEN $2::text = 'published' THEN $3::uuid ELSE published_by END,
               published_at = CASE WHEN $2::text = 'published' THEN CURRENT_TIMESTAMP ELSE published_at END,
               updated_at = CURRENT_TIMESTAMP
           WHERE id = $1 RETURNING *`,
          [circularId, nextStatus, actor.id]
        )
      ).rows[0];

      await client.query(`INSERT INTO circular_approvals (circular_id, action, acted_by, remarks) VALUES ($1,$2,$3,$4)`, [circularId, nextStatus, actor.id, remarks || decision]);

      if (nextStatus === 'published') {
        const recipients = (
          await client.query(
            `SELECT DISTINCT u.id FROM users u JOIN roles r ON r.id = u.role_id
             WHERE u.is_active = TRUE AND (
               $1::text = 'all'
               OR ($1::text = 'students' AND LOWER(r.name) = 'student')
               OR ($1::text = 'parents' AND LOWER(r.name) = 'parent')
               OR ($1::text = 'faculty' AND LOWER(r.name) = 'faculty')
             ) LIMIT 300`,
            [cur.target_audience]
          )
        ).rows;
        for (const r of recipients) {
          await client.query(
            `INSERT INTO notifications (user_id, title, message, notification_type, idempotency_key, related_entity_type, related_entity_id)
             VALUES ($1,$2,$3,'CIRCULAR',$4,'official_circular',$5)
             ON CONFLICT (idempotency_key, user_id) WHERE idempotency_key IS NOT NULL DO NOTHING`,
            [r.id, `Official Circular: ${cur.title}`, `Ref: ${cur.circular_number} (${cur.category})`, `cir:${cur.id}:v${cur.version_number}`, cur.id]
          ).catch(() => {});
        }
      }
      await logAudit(client, { actorId: actor.id, actorRole: role, module: 'circulars', action: `CIRCULAR_${decision}`, entityType: 'official_circular', entityId: circularId });
      invalidateCommunicationCaches();
      return upd;
    }).then(async (upd) => {
      if (upd?.status === 'published') {
        await HomepageSourceEventListener.onCircularPublished(upd, actor).catch(() => {});
      }
      return upd;
    });
  },

  async acknowledgeCircular(circularId, actor) {
    await query('INSERT INTO circular_acknowledgements (circular_id, user_id) VALUES ($1,$2) ON CONFLICT DO NOTHING', [circularId, actor.id]);
    return { acknowledged: true };
  },

  // =========================================================================
  // 2. COLLEGE & CLASS ANNOUNCEMENTS + NOTICE BOARD + EMERGENCY ALERTS
  // =========================================================================
  async listAnnouncements({ scope = null, includeExpired = false } = {}, actor) {
    const role = String(actor?.role || '').toLowerCase();
    if (role === 'student' || role === 'parent') {
      const linkSql =
        role === 'parent'
          ? await CommunicationMessagingService.resolveParentStudent(actor.id, null).catch(() => null)
          : (
              await query(
                `SELECT se.branch_id, se.section_id, se.year_id FROM student_profiles sp
                 LEFT JOIN student_enrollments se ON se.student_id = sp.id AND se.status = 'enrolled'
                 WHERE sp.user_id = $1 AND sp.is_deleted = FALSE ORDER BY se.created_at DESC NULLS LAST LIMIT 1`,
                [actor.id]
              )
            ).rows[0];

      return (
        await query(
          `SELECT a.*, b.code AS branch_code, s.code AS section_code, u.email AS publisher_email
           FROM announcements a
           LEFT JOIN branches b ON b.id = a.branch_id
           LEFT JOIN sections s ON s.id = a.section_id
           LEFT JOIN users u ON u.id = a.published_by
           WHERE a.is_active = TRUE
             AND (a.publish_at IS NULL OR a.publish_at <= CURRENT_TIMESTAMP)
             AND (a.expires_at IS NULL OR a.expires_at >= CURRENT_TIMESTAMP)
             AND ($1::text IS NULL OR a.announcement_scope = $1::text)
             AND (a.branch_id IS NULL OR a.branch_id = $2)
             AND (a.section_id IS NULL OR a.section_id = $3)
             AND (a.audience IN ('all', $4::text, 'first_year', 'second_year', 'branch', 'section'))
           ORDER BY a.is_pinned DESC, a.created_at DESC LIMIT 150`,
          [scope || null, linkSql?.branch_id || 0, linkSql?.section_id || 0, role === 'parent' ? 'parents' : 'students']
        )
      ).rows;
    }

    return (
      await query(
        `SELECT a.*, b.code AS branch_code, s.code AS section_code, u.email AS publisher_email
         FROM announcements a
         LEFT JOIN branches b ON b.id = a.branch_id
         LEFT JOIN sections s ON s.id = a.section_id
         LEFT JOIN users u ON u.id = a.published_by
         WHERE ($1::boolean = TRUE OR (a.is_active = TRUE AND (a.expires_at IS NULL OR a.expires_at >= CURRENT_TIMESTAMP)))
           AND ($2::text IS NULL OR a.announcement_scope = $2::text)
         ORDER BY a.is_pinned DESC, a.created_at DESC LIMIT 200`,
        [Boolean(includeExpired) && isExecutive(role), scope || null]
      )
    ).rows;
  },

  async createAnnouncement(payload, actor) {
    const role = String(actor?.role || '').toLowerCase();
    if (payload.announcementScope === 'college' && !isExecutive(role)) {
      throw ApiError.forbidden('Only Chairman or Principal can publish college-wide announcements', 'UNAUTHORIZED_COLLEGE_ANNOUNCEMENT');
    }
    if (!isExecutive(role) && role !== 'faculty') {
      throw ApiError.forbidden('Unauthorized to publish announcements');
    }

    return (
      await query(
        `INSERT INTO announcements (
           title, content, category, audience, announcement_scope, academic_year_id,
           branch_id, year_id, section_id, subject_id, department_id, priority,
           is_pinned, is_emergency, attachment_url, published_by, publish_at, expires_at
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,COALESCE($17::timestamptz,CURRENT_TIMESTAMP),$18::timestamptz) RETURNING *`,
        [
          payload.title,
          payload.content,
          payload.category || 'general',
          payload.audience || 'all',
          payload.announcementScope || 'college',
          payload.academicYearId || null,
          payload.branchId || null,
          payload.yearId || null,
          payload.sectionId || null,
          payload.subjectId || null,
          payload.departmentId || null,
          payload.priority || 'normal',
          Boolean(payload.isPinned),
          payload.priority === 'urgent',
          payload.attachmentUrl || null,
          actor.id,
          payload.publishAt || null,
          payload.expiresAt || null,
        ]
      )
    ).rows[0];
  },

  async expireOrPinAnnouncement(announcementId, { isPinned, expireNow }, actor) {
    if (!isExecutive(actor?.role)) throw ApiError.forbidden('Unauthorized');
    return (
      await query(
        `UPDATE announcements
         SET is_pinned = COALESCE($2, is_pinned),
             expires_at = CASE WHEN $3::boolean = TRUE THEN CURRENT_TIMESTAMP ELSE expires_at END,
             is_active = CASE WHEN $3::boolean = TRUE THEN FALSE ELSE is_active END,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = $1 RETURNING *`,
        [announcementId, isPinned ?? null, Boolean(expireNow)]
      )
    ).rows[0];
  },

  async getNoticeBoard(filters, actor) {
    const [circulars, announcements, bmRes] = await Promise.all([
      this.listCirculars({ status: 'published', category: filters.category || null, branchId: filters.branchId || null, search: filters.search || '' }, actor),
      this.listAnnouncements({ scope: null, includeExpired: false }, actor),
      query('SELECT notice_kind, notice_id FROM notice_bookmarks WHERE user_id = $1', [actor.id]),
    ]);
    const bmSet = new Set(bmRes.rows.map((r) => `${r.notice_kind}:${r.notice_id}`));
    const merged = [
      ...circulars.map((c) => ({ ...c, notice_kind: 'circular', display_date: c.circular_date, is_bookmarked: bmSet.has(`circular:${c.id}`) })),
      ...announcements.map((a) => ({ ...a, notice_kind: 'announcement', display_date: a.publish_at || a.created_at, is_bookmarked: bmSet.has(`announcement:${a.id}`) })),
    ];
    merged.sort((a, b) => new Date(b.display_date) - new Date(a.display_date));
    return merged;
  },

  async toggleBookmark({ noticeKind, noticeId }, actor) {
    const exists = await query('SELECT 1 FROM notice_bookmarks WHERE user_id = $1 AND notice_kind = $2 AND notice_id = $3', [actor.id, noticeKind, noticeId]);
    if (exists.rows.length) {
      await query('DELETE FROM notice_bookmarks WHERE user_id = $1 AND notice_kind = $2 AND notice_id = $3', [actor.id, noticeKind, noticeId]);
      return { bookmarked: false };
    }
    await query('INSERT INTO notice_bookmarks (user_id, notice_kind, notice_id) VALUES ($1,$2,$3)', [actor.id, noticeKind, noticeId]);
    return { bookmarked: true };
  },

  async listEmergencyAlerts() {
    return (await query(`SELECT en.*, u.email AS issued_by_email FROM emergency_notifications en LEFT JOIN users u ON u.id = en.issued_by ORDER BY en.created_at DESC LIMIT 80`)).rows;
  },

  async issueEmergencyAlert(payload, actor) {
    const role = String(actor?.role || '').toLowerCase();
    const cfg = (await query('SELECT allow_faculty_emergency_alert FROM communication_settings WHERE institution_id = 1 LIMIT 1')).rows[0] || {};
    if (!isExecutive(role) && !(role === 'faculty' && cfg.allow_faculty_emergency_alert)) {
      throw ApiError.forbidden('Only Chairman or Principal may issue institution emergency alerts', 'UNAUTHORIZED_EMERGENCY_ALERT');
    }

    if (payload.idempotencyKey) {
      const dup = (await query('SELECT * FROM emergency_notifications WHERE idempotency_key = $1 LIMIT 1', [payload.idempotencyKey])).rows[0];
      if (dup) return dup;
    }

    return withTransaction(async (client) => {
      const users = (
        await client.query(
          `SELECT DISTINCT u.id, u.email FROM users u JOIN roles r ON r.id = u.role_id
           WHERE u.is_active = TRUE AND (
             $1::text = 'all'
             OR ($1::text = 'students' AND LOWER(r.name) = 'student')
             OR ($1::text = 'parents' AND LOWER(r.name) = 'parent')
             OR ($1::text = 'faculty' AND LOWER(r.name) = 'faculty')
           ) LIMIT 400`,
          [payload.targetAudience || 'all']
        )
      ).rows;

      const em = (
        await client.query(
          `INSERT INTO emergency_notifications (title, message, target_audience, branch_id, section_id, channels, expires_at, idempotency_key, recipient_count, issued_by)
           VALUES ($1,$2,$3,$4,$5,$6,$7::timestamptz,$8,$9,$10) RETURNING *`,
          [payload.title, payload.message, payload.targetAudience, payload.branchId || null, payload.sectionId || null, payload.channels, payload.expiresAt || null, payload.idempotencyKey || null, users.length, actor.id]
        )
      ).rows[0];

      for (const u of users) {
        await client.query(
          `INSERT INTO notifications (user_id, title, message, notification_type, idempotency_key, related_entity_type, related_entity_id, channel, delivery_status)
           VALUES ($1,$2,$3,'EMERGENCY',$4,'emergency_notification',$5,'in_app','delivered')
           ON CONFLICT (idempotency_key, user_id) WHERE idempotency_key IS NOT NULL DO NOTHING`,
          [u.id, `URGENT: ${payload.title}`, payload.message, `em:${em.id}`, em.id]
        ).catch(() => {});
      }

      await logAudit(client, { actorId: actor.id, actorRole: role, module: 'emergency', action: 'ISSUE_EMERGENCY_ALERT', entityType: 'emergency_notification', entityId: em.id, details: { recipientCount: users.length } });
      return em;
    });
  },

  // =========================================================================
  // 3. COMPLAINTS MANAGEMENT (OWNERSHIP, CONFIDENTIALITY, INTERNAL NOTES ISOLATED)
  // =========================================================================
  async listComplaints({ status = null, category = null, onlyMine = false } = {}, actor) {
    const role = String(actor?.role || '').toLowerCase();
    const exec = isExecutive(role);

    return (
      await query(
        `SELECT c.*, sub_u.email AS submitter_email, asg_u.email AS assignee_email,
                b.code AS branch_code, s.code AS section_code
         FROM complaints c
         LEFT JOIN users sub_u ON sub_u.id = c.submitted_by
         LEFT JOIN users asg_u ON asg_u.id = c.assigned_to
         LEFT JOIN branches b ON b.id = c.related_branch_id
         LEFT JOIN sections s ON s.id = c.related_section_id
         WHERE (
           CASE
             WHEN $1::boolean = TRUE THEN c.submitted_by = $2
             WHEN $3::boolean = TRUE THEN (c.is_confidential = FALSE OR c.submitted_by = $2 OR c.assigned_to = $2 OR $4::boolean = TRUE)
             ELSE (c.submitted_by = $2 OR c.submitted_for_user_id = $2 OR c.assigned_to = $2)
           END
         )
         AND ($5::text IS NULL OR LOWER(c.status) = LOWER($5::text))
         AND ($6::text IS NULL OR LOWER(c.category) = LOWER($6::text))
         ORDER BY c.created_at DESC LIMIT 200`,
        [Boolean(onlyMine), actor.id, exec, isChairman(role), status || null, category || null]
      )
    ).rows;
  },

  async createComplaint(payload, actor) {
    const role = String(actor?.role || '').toLowerCase();
    if (payload.submittedForUserId && !isExecutive(role)) {
      throw ApiError.forbidden('Only authorized administrators may file a complaint on behalf of another user');
    }
    const ticket = `CMP-${new Date().getFullYear()}-${String(Date.now()).slice(-6)}`;

    return withTransaction(async (client) => {
      const comp = (
        await client.query(
          `INSERT INTO complaints (
             complaint_ticket, submitted_by, submitted_for_user_id, category, subject, description,
             related_department, related_branch_id, related_section_id, related_student_id,
             attachment_url, priority, is_confidential, status
           ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,'submitted') RETURNING *`,
          [
            ticket,
            actor.id,
            payload.submittedForUserId || null,
            payload.category,
            payload.subject,
            payload.description,
            payload.relatedDepartment || null,
            payload.relatedBranchId || null,
            payload.relatedSectionId || null,
            payload.relatedStudentId || null,
            payload.attachmentUrl || null,
            payload.priority || 'normal',
            Boolean(payload.isConfidential),
          ]
        )
      ).rows[0];

      await client.query(
        `INSERT INTO complaint_status_history (complaint_id, previous_status, new_status, changed_by, remarks)
         VALUES ($1, NULL, 'submitted', $2, 'Complaint submitted')`,
        [comp.id, actor.id]
      );
      await logAudit(client, { actorId: actor.id, actorRole: role, module: 'complaints', action: 'SUBMIT_COMPLAINT', entityType: 'complaint', entityId: comp.id, details: { ticket } });
      return comp;
    });
  },

  async getComplaintDetail(complaintId, actor) {
    const role = String(actor?.role || '').toLowerCase();
    const comp = (
      await query(
        `SELECT c.*, sub_u.email AS submitter_email, asg_u.email AS assignee_email
         FROM complaints c
         LEFT JOIN users sub_u ON sub_u.id = c.submitted_by
         LEFT JOIN users asg_u ON asg_u.id = c.assigned_to
         WHERE c.id = $1 LIMIT 1`,
        [complaintId]
      )
    ).rows[0];
    if (!comp) throw ApiError.notFound('Complaint not found');

    const isOwner = comp.submitted_by === actor.id || comp.submitted_for_user_id === actor.id;
    const isStaffHandler = comp.assigned_to === actor.id || (isExecutive(role) && (!comp.is_confidential || isChairman(role)));
    if (!isOwner && !isStaffHandler) {
      throw ApiError.forbidden('You do not have permission to view this complaint', 'UNAUTHORIZED_COMPLAINT_ACCESS');
    }

    const canSeeInternalNotes = isStaffHandler && (role !== 'student' && role !== 'parent');

    const [hist, resRows, notesRows] = await Promise.all([
      query(
        `SELECT h.*, u.email AS changed_by_email FROM complaint_status_history h LEFT JOIN users u ON u.id = h.changed_by
         WHERE h.complaint_id = $1 AND ($2::boolean = TRUE OR h.is_visible_to_complainant = TRUE) ORDER BY h.changed_at ASC`,
        [complaintId, canSeeInternalNotes]
      ),
      query('SELECT r.*, u.email AS resolved_by_email FROM complaint_resolutions r LEFT JOIN users u ON u.id = r.resolved_by WHERE r.complaint_id = $1 ORDER BY r.resolved_at DESC', [complaintId]),
      canSeeInternalNotes
        ? query('SELECT n.*, u.email AS author_email FROM complaint_internal_notes n LEFT JOIN users u ON u.id = n.author_id WHERE n.complaint_id = $1 ORDER BY n.created_at ASC', [complaintId])
        : Promise.resolve({ rows: [] }),
    ]);

    return { complaint: comp, history: hist.rows, resolutions: resRows.rows, internalNotes: notesRows.rows };
  },

  async assignComplaint(complaintId, payload, actor) {
    if (!isExecutive(actor?.role)) throw ApiError.forbidden('Only Principal or Chairman may assign complaints');
    return withTransaction(async (client) => {
      const cur = (await client.query('SELECT * FROM complaints WHERE id = $1 FOR UPDATE', [complaintId])).rows[0];
      if (!cur) throw ApiError.notFound('Complaint not found');

      const upd = (
        await client.query(
          `UPDATE complaints
           SET assigned_to = $2, related_department = COALESCE($3, related_department),
               priority = COALESCE($4, priority), target_resolution_date = COALESCE($5::date, target_resolution_date),
               status = 'assigned', updated_at = CURRENT_TIMESTAMP
           WHERE id = $1 RETURNING *`,
          [complaintId, payload.assignedTo, payload.assignedDepartment || null, payload.priority || null, payload.targetResolutionDate || null]
        )
      ).rows[0];

      await client.query(
        `INSERT INTO complaint_assignments (complaint_id, assigned_to, assigned_department, assigned_by, target_date, assignment_note)
         VALUES ($1,$2,$3,$4,$5::date,$6)`,
        [complaintId, payload.assignedTo, payload.assignedDepartment || null, actor.id, payload.targetResolutionDate || null, payload.assignmentNote || null]
      );
      await client.query(
        `INSERT INTO complaint_status_history (complaint_id, previous_status, new_status, changed_by, remarks)
         VALUES ($1,$2,'assigned',$3,$4)`,
        [complaintId, cur.status, actor.id, payload.assignmentNote || 'Assigned for investigation']
      );
      return upd;
    });
  },

  async addComplaintInternalNote(complaintId, { note }, actor) {
    const role = String(actor?.role || '').toLowerCase();
    const cur = (await query('SELECT assigned_to FROM complaints WHERE id = $1', [complaintId])).rows[0];
    if (!cur) throw ApiError.notFound('Complaint not found');
    if (!isExecutive(role) && cur.assigned_to !== actor.id) {
      throw ApiError.forbidden('Only authorized complaint handlers may add internal investigation notes');
    }
    return (await query('INSERT INTO complaint_internal_notes (complaint_id, author_id, note) VALUES ($1,$2,$3) RETURNING *', [complaintId, actor.id, note])).rows[0];
  },

  async updateComplaintStatus(complaintId, payload, actor) {
    const role = String(actor?.role || '').toLowerCase();
    return withTransaction(async (client) => {
      const cur = (await client.query('SELECT * FROM complaints WHERE id = $1 FOR UPDATE', [complaintId])).rows[0];
      if (!cur) throw ApiError.notFound('Complaint not found');
      if (!isExecutive(role) && cur.assigned_to !== actor.id) {
        throw ApiError.forbidden('Only assigned handler or executive may update complaint status');
      }

      const upd = (
        await client.query(
          `UPDATE complaints
           SET status = $2::text,
               resolution_summary = COALESCE($3::text, resolution_summary),
               resolved_by = CASE WHEN $2::text = 'resolved' THEN $4::uuid ELSE resolved_by END,
               resolved_at = CASE WHEN $2::text = 'resolved' THEN CURRENT_TIMESTAMP ELSE resolved_at END,
               closed_at = CASE WHEN $2::text = 'closed' THEN CURRENT_TIMESTAMP ELSE closed_at END,
               updated_at = CURRENT_TIMESTAMP
           WHERE id = $1 RETURNING *`,
          [complaintId, payload.status, payload.resolutionText || null, actor.id]
        )
      ).rows[0];

      await client.query(
        `INSERT INTO complaint_status_history (complaint_id, previous_status, new_status, changed_by, remarks)
         VALUES ($1,$2,$3,$4,$5)`,
        [complaintId, cur.status, payload.status, actor.id, payload.remarks || payload.resolutionText || `Status updated to ${payload.status}`]
      );

      if (payload.status === 'resolved' && payload.resolutionText) {
        await client.query(
          `INSERT INTO complaint_resolutions (complaint_id, resolution_text, action_taken, resolved_by) VALUES ($1,$2,$3,$4)`,
          [complaintId, payload.resolutionText, payload.actionTaken || null, actor.id]
        );
      }

      await client.query(
        `INSERT INTO notifications (user_id, title, message, notification_type, related_entity_type, related_entity_id)
         VALUES ($1,$2,$3,'COMPLAINT_UPDATE','complaint',$4)`,
        [cur.submitted_by, `Complaint ${cur.complaint_ticket}: ${payload.status.toUpperCase()}`, payload.resolutionText || payload.remarks || `Status changed to ${payload.status}`, cur.id]
      ).catch(() => {});

      await logAudit(client, { actorId: actor.id, actorRole: role, module: 'complaints', action: `STATUS_${payload.status.toUpperCase()}`, entityType: 'complaint', entityId: complaintId });
      return upd;
    });
  },

  // =========================================================================
  // 4. SUGGESTIONS & FEEDBACK (SEPARATE FROM COMPLAINTS + ANONYMOUS PRIVACY)
  // =========================================================================
  async listFeedback(actor) {
    const role = String(actor?.role || '').toLowerCase();
    const rows = (
      await query(
        `SELECT sf.*, CASE WHEN sf.is_anonymous = TRUE THEN NULL ELSE u.email END AS submitter_email,
                CASE WHEN sf.is_anonymous = TRUE THEN 'Anonymous Contributor' ELSE u.email END AS display_author
         FROM suggestions_feedback sf
         LEFT JOIN users u ON u.id = sf.submitted_by
         WHERE ($1::boolean = TRUE OR sf.submitted_by = $2)
         ORDER BY sf.created_at DESC LIMIT 150`,
        [isExecutive(role), actor.id]
      )
    ).rows;
    // Strip submitted_by ID whenever anonymous and viewer is not strictly the author
    return rows.map((r) => (r.is_anonymous && r.submitted_by !== actor.id ? { ...r, submitted_by: null, submitter_email: null } : r));
  },

  async submitFeedback(payload, actor) {
    const cfg = (await query('SELECT allow_anonymous_feedback FROM communication_settings WHERE institution_id = 1 LIMIT 1')).rows[0] || {};
    const anon = Boolean(payload.isAnonymous) && Boolean(cfg.allow_anonymous_feedback ?? true);
    const code = `FDB-${new Date().getFullYear()}-${String(Date.now()).slice(-6)}`;
    return (
      await query(
        `INSERT INTO suggestions_feedback (feedback_code, submitted_by, category, title, description, is_anonymous, related_branch_id)
         VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
        [code, actor.id, payload.category, payload.title, payload.description, anon, payload.relatedBranchId || null]
      )
    ).rows[0];
  },

  async reviewFeedback(feedbackId, payload, actor) {
    if (!isExecutive(actor?.role)) throw ApiError.forbidden('Only authorized administrators may review feedback');
    const upd = (
      await query(
        `UPDATE suggestions_feedback
         SET status = $2, reviewer_id = $3,
             internal_notes = COALESCE($4, internal_notes),
             published_response = COALESCE($5, published_response),
             action_taken = COALESCE($6, action_taken),
             updated_at = CURRENT_TIMESTAMP
         WHERE id = $1 RETURNING *`,
        [feedbackId, payload.status, actor.id, payload.internalNotes || null, payload.publishedResponse || null, payload.actionTaken || null]
      )
    ).rows[0];
    if (!upd) throw ApiError.notFound('Feedback record not found');
    await query('INSERT INTO feedback_review_history (feedback_id, action, reviewer_id, notes) VALUES ($1,$2,$3,$4)', [feedbackId, payload.status, actor.id, payload.publishedResponse || payload.internalNotes || null]);
    return upd;
  },

  // =========================================================================
  // 5. APPOINTMENTS & PARENT-TEACHER MEETINGS (PTM)
  // =========================================================================
  async listAppointments(actor) {
    const role = String(actor?.role || '').toLowerCase();
    return (
      await query(
        `SELECT a.*, req_u.email AS requester_email, stf_u.email AS staff_email,
                TRIM(CONCAT(sp.first_name,' ',sp.last_name)) AS student_name
         FROM appointments a
         LEFT JOIN users req_u ON req_u.id = a.requester_user_id
         LEFT JOIN users stf_u ON stf_u.id = a.staff_user_id
         LEFT JOIN student_profiles sp ON sp.id = a.related_student_id
         WHERE ($1::boolean = TRUE OR a.requester_user_id = $2 OR a.staff_user_id = $2)
         ORDER BY a.preferred_date DESC, a.created_at DESC LIMIT 150`,
        [isExecutive(role), actor.id]
      )
    ).rows;
  },

  async requestAppointment(payload, actor) {
    const role = String(actor?.role || '').toLowerCase();
    let stuId = payload.relatedStudentId || null;
    if (role === 'parent') {
      const link = await CommunicationMessagingService.resolveParentStudent(actor.id, stuId);
      stuId = link.student_id;
    }
    const code = `APT-${new Date().getFullYear()}-${String(Date.now()).slice(-6)}`;
    return withTransaction(async (client) => {
      const a = (
        await client.query(
          `INSERT INTO appointments (appointment_code, requester_user_id, related_student_id, staff_user_id, purpose, description, preferred_date, preferred_time, attachment_url, status)
           VALUES ($1,$2,$3,$4,$5,$6,$7::date,$8::time,$9,'requested') RETURNING *`,
          [code, actor.id, stuId, payload.staffUserId, payload.purpose, payload.description || null, payload.preferredDate, payload.preferredTime, payload.attachmentUrl || null]
        )
      ).rows[0];
      await client.query(
        `INSERT INTO appointment_history (appointment_id, previous_status, new_status, proposed_date, proposed_time, remarks, acted_by)
         VALUES ($1, NULL, 'requested', $2::date, $3::time, 'Requested by user', $4)`,
        [a.id, payload.preferredDate, payload.preferredTime, actor.id]
      );
      return a;
    });
  },

  async actOnAppointment(appointmentId, payload, actor) {
    const role = String(actor?.role || '').toLowerCase();
    return withTransaction(async (client) => {
      const cur = (await client.query('SELECT * FROM appointments WHERE id = $1 FOR UPDATE', [appointmentId])).rows[0];
      if (!cur) throw ApiError.notFound('Appointment not found');
      const isStaffSide = cur.staff_user_id === actor.id || isExecutive(role);
      const isRequester = cur.requester_user_id === actor.id;
      if (!isStaffSide && !isRequester) throw ApiError.forbidden('Unauthorized to act on this appointment');

      const mapStatus = {
        PROPOSE_TIME: 'time_proposed',
        CONFIRM: 'confirmed',
        RESCHEDULE: 'rescheduled',
        CANCEL: 'cancelled',
        COMPLETE: 'completed',
        NO_SHOW: 'no_show',
      };
      if (['PROPOSE_TIME', 'COMPLETE', 'NO_SHOW'].includes(payload.action) && !isStaffSide) {
        throw ApiError.forbidden('Only assigned staff or administration can perform this appointment action');
      }
      if (payload.action === 'CONFIRM' && cur.status === 'requested' && !isStaffSide) {
        throw ApiError.forbidden('Appointments require staff approval or proposed slot confirmation');
      }

      const nextStatus = mapStatus[payload.action];
      const finalDate = payload.proposedDate || cur.proposed_date || cur.preferred_date;
      const finalTime = payload.proposedTime || cur.proposed_time || cur.preferred_time;

      const upd = (
        await client.query(
          `UPDATE appointments
           SET status = $2::text,
               proposed_date = COALESCE($3::date, proposed_date),
               proposed_time = COALESCE($4::time, proposed_time),
               confirmed_date = CASE WHEN $2::text = 'confirmed' THEN COALESCE($3::date, proposed_date, preferred_date) ELSE confirmed_date END,
               confirmed_time = CASE WHEN $2::text = 'confirmed' THEN COALESCE($4::time, proposed_time, preferred_time) ELSE confirmed_time END,
               location_or_link = COALESCE($5::text, location_or_link),
               staff_remarks = COALESCE($6::text, staff_remarks),
               updated_at = CURRENT_TIMESTAMP
           WHERE id = $1 RETURNING *`,
          [appointmentId, nextStatus, payload.proposedDate || null, payload.proposedTime || null, payload.locationOrLink || null, payload.remarks || null]
        )
      ).rows[0];

      await client.query(
        `INSERT INTO appointment_history (appointment_id, previous_status, new_status, proposed_date, proposed_time, remarks, acted_by)
         VALUES ($1,$2,$3,$4::date,$5::time,$6,$7)`,
        [appointmentId, cur.status, nextStatus, finalDate, finalTime, payload.remarks || payload.action, actor.id]
      );
      return upd;
    });
  },

  async listPtms(actor) {
    const role = String(actor?.role || '').toLowerCase();
    if (role === 'parent') {
      return (
        await query(
          `SELECT ptm.*, pti.rsvp_status, pti.student_id, pti.parent_id,
                  TRIM(CONCAT(sp.first_name,' ',sp.last_name)) AS student_name
           FROM parent_teacher_meetings ptm
           JOIN parent_teacher_meeting_invites pti ON pti.meeting_id = ptm.id
           JOIN parent_profiles pp ON pp.id = pti.parent_id AND pp.user_id = $1
           JOIN student_profiles sp ON sp.id = pti.student_id
           ORDER BY ptm.meeting_date DESC, ptm.start_time ASC LIMIT 120`,
          [actor.id]
        )
      ).rows;
    }
    return (
      await query(
        `SELECT ptm.*, b.code AS branch_code, s.code AS section_code,
                (SELECT COUNT(*)::int FROM parent_teacher_meeting_invites pti WHERE pti.meeting_id = ptm.id) AS invite_count,
                (SELECT COUNT(*)::int FROM parent_teacher_meeting_attendance pta WHERE pta.meeting_id = ptm.id AND pta.attendance_status = 'present') AS attended_count
         FROM parent_teacher_meetings ptm
         LEFT JOIN branches b ON b.id = ptm.branch_id
         LEFT JOIN sections s ON s.id = ptm.section_id
         ORDER BY ptm.meeting_date DESC, ptm.start_time ASC LIMIT 120`
      )
    ).rows;
  },

  async createPtm(payload, actor) {
    const role = String(actor?.role || '').toLowerCase();
    if (!isExecutive(role) && role !== 'faculty') throw ApiError.forbidden('Only authorized staff or leaders may schedule PTMs');
    const code = `PTM-${new Date().getFullYear()}-${String(Date.now()).slice(-6)}`;

    return withTransaction(async (client) => {
      const fac = (await client.query('SELECT id FROM faculty_profiles WHERE user_id = $1 AND is_deleted = FALSE LIMIT 1', [actor.id])).rows[0];
      const ptm = (
        await client.query(
          `INSERT INTO parent_teacher_meetings (
             meeting_code, title, agenda, meeting_scope, academic_year_id, branch_id, section_id,
             meeting_date, start_time, end_time, meeting_mode, physical_location, online_meeting_link, host_faculty_id, created_by
           ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8::date,$9::time,$10::time,$11,$12,$13,$14,$15) RETURNING *`,
          [code, payload.title, payload.agenda || null, payload.meetingScope, payload.academicYearId || null, payload.branchId || null, payload.sectionId || null, payload.meetingDate, payload.startTime, payload.endTime, payload.meetingMode, payload.physicalLocation || null, payload.onlineMeetingLink || null, fac?.id || null, actor.id]
        )
      ).rows[0];

      const targets = (
        await client.query(
          `SELECT DISTINCT psl.parent_id, se.student_id, pp.user_id AS parent_user_id
           FROM student_enrollments se
           JOIN parent_student_links psl ON psl.student_id = se.student_id
           JOIN parent_profiles pp ON pp.id = psl.parent_id
           WHERE se.status = 'enrolled'
             AND ($1::uuid[] = '{}'::uuid[] OR se.student_id = ANY($1::uuid[]))
             AND ($2::int IS NULL OR se.section_id = $2)
             AND ($3::int IS NULL OR se.branch_id = $3)
           LIMIT 300`,
          [payload.targetStudentIds || [], payload.sectionId || null, payload.branchId || null]
        )
      ).rows;

      for (const t of targets) {
        await client.query(
          `INSERT INTO parent_teacher_meeting_invites (meeting_id, parent_id, student_id)
           VALUES ($1,$2,$3) ON CONFLICT DO NOTHING`,
          [ptm.id, t.parent_id, t.student_id]
        );
        if (t.parent_user_id) {
          await client.query(
            `INSERT INTO notifications (user_id, title, message, notification_type, related_entity_type, related_entity_id)
             VALUES ($1,$2,$3,'PTM_INVITE','parent_teacher_meeting',$4)`,
            [t.parent_user_id, `PTM Invitation: ${ptm.title}`, `Scheduled on ${payload.meetingDate} (${payload.startTime} - ${payload.endTime}).`, ptm.id]
          ).catch(() => {});
        }
      }
      return { meeting: ptm, invitedCount: targets.length };
    });
  },

  async rsvpPtm(meetingId, { studentId, rsvpStatus, rsvpNote = null }, actor) {
    const link = await CommunicationMessagingService.resolveParentStudent(actor.id, studentId);
    const parentRow = (await query('SELECT id FROM parent_profiles WHERE user_id = $1 LIMIT 1', [actor.id])).rows[0];
    if (!parentRow) throw ApiError.forbidden('Parent profile missing');
    return (
      await query(
        `UPDATE parent_teacher_meeting_invites
         SET rsvp_status = $4, rsvp_note = $5, responded_at = CURRENT_TIMESTAMP
         WHERE meeting_id = $1 AND parent_id = $2 AND student_id = $3 RETURNING *`,
        [meetingId, parentRow.id, link.student_id, rsvpStatus, rsvpNote || null]
      )
    ).rows[0];
  },

  async recordPtmAttendance(meetingId, { entries }, actor) {
    if (!isExecutive(actor?.role) && String(actor?.role).toLowerCase() !== 'faculty') {
      throw ApiError.forbidden('Unauthorized to record meeting attendance');
    }
    const saved = [];
    for (const e of entries) {
      const r = (
        await query(
          `INSERT INTO parent_teacher_meeting_attendance (meeting_id, parent_id, student_id, attendance_status, remarks, recorded_by)
           VALUES ($1,$2,$3,$4,$5,$6)
           ON CONFLICT (meeting_id, parent_id, student_id) DO UPDATE
             SET attendance_status = EXCLUDED.attendance_status, remarks = EXCLUDED.remarks, recorded_at = CURRENT_TIMESTAMP
           RETURNING *`,
          [meetingId, e.parentId, e.studentId, e.attendanceStatus, e.remarks || null, actor.id]
        )
      ).rows[0];
      saved.push(r);
    }
    return saved;
  },

  async addPtmNote(meetingId, payload, actor) {
    if (!isExecutive(actor?.role) && String(actor?.role).toLowerCase() !== 'faculty') {
      throw ApiError.forbidden('Only authorized staff can add confidential PTM notes');
    }
    return (
      await query(
        `INSERT INTO meeting_notes (meeting_id, student_id, author_user_id, note_text, follow_up_action, is_confidential)
         VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`,
        [meetingId, payload.studentId || null, actor.id, payload.noteText, payload.followUpAction || null, Boolean(payload.isConfidential ?? true)]
      )
    ).rows[0];
  },

  async listPtmNotes(meetingId, actor) {
    if (!isExecutive(actor?.role) && String(actor?.role).toLowerCase() !== 'faculty') {
      throw ApiError.forbidden('Confidential meeting notes are restricted to authorized college staff', 'RESTRICTED_MEETING_NOTES');
    }
    return (await query('SELECT mn.*, u.email AS author_email FROM meeting_notes mn JOIN users u ON u.id = mn.author_user_id WHERE mn.meeting_id = $1 ORDER BY mn.created_at DESC', [meetingId])).rows;
  },

  // =========================================================================
  // 6. EMAIL TEMPLATES, LOGS, NOTIFICATION HISTORY, REPORTS & SETTINGS
  // =========================================================================
  async listEmailTemplates() {
    return (await query('SELECT * FROM communication_email_templates ORDER BY template_name ASC')).rows;
  },

  async updateEmailTemplate(templateId, payload, actor) {
    if (!isExecutive(actor?.role)) throw ApiError.forbidden('Unauthorized');
    return (
      await query(
        `UPDATE communication_email_templates
         SET subject_template = $2, body_html_template = $3, is_active = $4,
             version_number = version_number + 1, updated_by = $5, updated_at = CURRENT_TIMESTAMP
         WHERE id = $1 RETURNING *`,
        [templateId, payload.subjectTemplate, payload.bodyHtmlTemplate, Boolean(payload.isActive ?? true), actor.id]
      )
    ).rows[0];
  },

  async sendTemplatedEmail(payload, actor) {
    if (!isExecutive(actor?.role)) throw ApiError.forbidden('Only Chairman or Principal may dispatch institutional email campaigns');

    if (payload.idempotencyKey) {
      const existing = (await query('SELECT * FROM email_dispatch_logs WHERE idempotency_key = $1 LIMIT 1', [payload.idempotencyKey])).rows[0];
      if (existing) return existing;
    }

    let tmpl = null;
    if (payload.templateCode) {
      tmpl = (await query('SELECT * FROM communication_email_templates WHERE template_code = $1 LIMIT 1', [payload.templateCode])).rows[0];
    }
    const vars = { institutionName: 'Apex Junior College', ...payload.variables };
    const subject = payload.customSubject || (tmpl ? interpolate(tmpl.subject_template, vars) : 'Official Communication');
    const html = payload.customHtml || (tmpl ? interpolate(tmpl.body_html_template, vars) : `<p>${subject}</p>`);

    let emails = [...(payload.recipientEmails || [])];
    if (!emails.length && payload.recipientGroup !== 'individual') {
      const uRes = await query(
        `SELECT DISTINCT u.email FROM users u JOIN roles r ON r.id = u.role_id
         WHERE u.is_active = TRUE AND u.email IS NOT NULL AND (
           $1::text = 'all'
           OR ($1::text = 'students' AND LOWER(r.name) = 'student')
           OR ($1::text = 'parents' AND LOWER(r.name) = 'parent')
           OR ($1::text = 'faculty' AND LOWER(r.name) = 'faculty')
         ) LIMIT 100`,
        [payload.recipientGroup]
      );
      emails = uRes.rows.map((r) => r.email);
    }
    if (!emails.length) throw ApiError.badRequest('No valid recipient emails found', 'NO_EMAIL_RECIPIENTS');

    const res = await sendTransactionalEmail({ to: emails.slice(0, 50), subject, htmlContent: html });
    const status = res.success ? (res.simulated ? 'simulated' : 'sent') : 'failed';

    return (
      await query(
        `INSERT INTO email_dispatch_logs (recipient_group, recipient_count, recipients_list, subject, body_html, status, provider_message_id, error_message, sent_by, template_id, idempotency_key)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING *`,
        [payload.recipientGroup, emails.length, JSON.stringify(emails.slice(0, 50)), subject, html, status, res.messageId || null, res.error || null, actor.id, tmpl?.id || null, payload.idempotencyKey || null]
      )
    ).rows[0];
  },

  async retryEmailLog(logId, actor) {
    if (!isExecutive(actor?.role)) throw ApiError.forbidden('Unauthorized');
    const log = (await query('SELECT * FROM email_dispatch_logs WHERE id = $1 LIMIT 1', [logId])).rows[0];
    if (!log) throw ApiError.notFound('Email log not found');
    const recips = Array.isArray(log.recipients_list) ? log.recipients_list : [];
    const res = recips.length ? await sendTransactionalEmail({ to: recips, subject: log.subject, htmlContent: log.body_html }) : { success: false, error: 'Empty recipient list' };
    return (
      await query(
        `UPDATE email_dispatch_logs
         SET status = $2, provider_message_id = COALESCE($3, provider_message_id), error_message = $4, retry_count = retry_count + 1
         WHERE id = $1 RETURNING *`,
        [logId, res.success ? (res.simulated ? 'simulated' : 'sent') : 'failed', res.messageId || null, res.error || null]
      )
    ).rows[0];
  },

  async listEmailLogs(actor) {
    if (!isExecutive(actor?.role)) throw ApiError.forbidden('Unauthorized');
    return (await query('SELECT * FROM email_dispatch_logs ORDER BY created_at DESC LIMIT 150')).rows;
  },

  async listNotificationHistory({ channel = null, unreadOnly = false } = {}, actor) {
    const exec = isExecutive(actor?.role);
    return (
      await query(
        `SELECT n.*, u.email AS recipient_email
         FROM notifications n
         LEFT JOIN users u ON u.id = n.user_id
         WHERE ($1::boolean = TRUE OR n.user_id = $2)
           AND ($3::text IS NULL OR n.channel = $3::text)
           AND ($4::boolean = FALSE OR n.is_read = FALSE)
         ORDER BY n.created_at DESC LIMIT 200`,
        [exec, actor.id, channel || null, Boolean(unreadOnly)]
      )
    ).rows;
  },

  async markNotificationRead(notificationId, actor) {
    return (await query('UPDATE notifications SET is_read = TRUE, read_at = CURRENT_TIMESTAMP WHERE id = $1 AND user_id = $2 RETURNING *', [notificationId, actor.id])).rows[0];
  },

  async generateReport(type = 'total_communication') {
    switch (type) {
      case 'circular_publication':
        return (await query('SELECT circular_number, title, category, target_audience, status, circular_date, version_number FROM official_circulars ORDER BY circular_date DESC LIMIT 200')).rows;
      case 'announcement':
        return (await query('SELECT title, category, announcement_scope, audience, priority, is_pinned, publish_at, expires_at FROM announcements ORDER BY created_at DESC LIMIT 200')).rows;
      case 'complaint_summary':
      case 'pending_complaint':
        return (await query(`SELECT category, status, COUNT(*)::int AS total, ROUND(AVG(EXTRACT(EPOCH FROM (COALESCE(resolved_at, CURRENT_TIMESTAMP) - created_at))/3600)::numeric, 1) AS avg_hours FROM complaints GROUP BY category, status ORDER BY total DESC`)).rows;
      case 'feedback_summary':
        return (await query('SELECT category, status, COUNT(*)::int AS total FROM suggestions_feedback GROUP BY category, status ORDER BY total DESC')).rows;
      case 'appointment':
        return (await query('SELECT status, COUNT(*)::int AS total FROM appointments GROUP BY status')).rows;
      case 'ptm_attendance':
        return (
          await query(
            `SELECT ptm.meeting_code, ptm.title, ptm.meeting_date,
                    COUNT(DISTINCT pti.id)::int AS invited,
                    COUNT(DISTINCT pta.id) FILTER (WHERE pta.attendance_status = 'present')::int AS present
             FROM parent_teacher_meetings ptm
             LEFT JOIN parent_teacher_meeting_invites pti ON pti.meeting_id = ptm.id
             LEFT JOIN parent_teacher_meeting_attendance pta ON pta.meeting_id = ptm.id
             GROUP BY ptm.id ORDER BY ptm.meeting_date DESC LIMIT 100`
          )
        ).rows;
      case 'email_delivery':
        return (await query('SELECT status, COUNT(*)::int AS emails, SUM(recipient_count)::int AS recipients FROM email_dispatch_logs GROUP BY status')).rows;
      case 'notification_delivery':
        return (await query('SELECT channel, delivery_status, COUNT(*)::int AS total FROM notifications GROUP BY channel, delivery_status')).rows;
      case 'message_activity':
        return (await query('SELECT thread_type, COUNT(DISTINCT ct.id)::int AS threads, COUNT(cm.id)::int AS messages FROM communication_threads ct LEFT JOIN communication_messages cm ON cm.thread_id = ct.id GROUP BY thread_type')).rows;
      default:
        return (
          await query(
            `SELECT
               (SELECT COUNT(*)::int FROM communication_messages) AS total_messages,
               (SELECT COUNT(*)::int FROM official_circulars) AS total_circulars,
               (SELECT COUNT(*)::int FROM announcements WHERE is_active = TRUE) AS active_announcements,
               (SELECT COUNT(*)::int FROM complaints) AS total_complaints,
               (SELECT COUNT(*)::int FROM suggestions_feedback) AS total_feedback,
               (SELECT COUNT(*)::int FROM appointments) AS total_appointments,
               (SELECT COUNT(*)::int FROM parent_teacher_meetings) AS total_ptms,
               (SELECT COUNT(*)::int FROM email_dispatch_logs) AS total_emails`
          )
        ).rows;
    }
  },

  async updateSettings(payload, actor) {
    if (!isChairman(actor?.role)) throw ApiError.forbidden('Only Chairman may modify institutional communication policies');
    return (
      await query(
        `UPDATE communication_settings
         SET allow_anonymous_feedback = COALESCE($1, allow_anonymous_feedback),
             allow_student_bulk_broadcast = COALESCE($2, allow_student_bulk_broadcast),
             allow_parent_bulk_broadcast = COALESCE($3, allow_parent_bulk_broadcast),
             allow_faculty_emergency_alert = COALESCE($4, allow_faculty_emergency_alert),
             require_circular_approval = COALESCE($5, require_circular_approval),
             max_attachment_mb = COALESCE($6, max_attachment_mb),
             max_message_length = COALESCE($7, max_message_length),
             updated_by = $8, updated_at = CURRENT_TIMESTAMP
         WHERE institution_id = 1 RETURNING *`,
        [
          payload.allowAnonymousFeedback ?? null,
          payload.allowStudentBulkBroadcast ?? null,
          payload.allowParentBulkBroadcast ?? null,
          payload.allowFacultyEmergencyAlert ?? null,
          payload.requireCircularApproval ?? null,
          payload.maxAttachmentMb ?? null,
          payload.maxMessageLength ?? null,
          actor.id,
        ]
      )
    ).rows[0];
  },

  async listAuditLogs() {
    return (
      await query(
        `SELECT cal.*, u.email AS actor_email FROM communication_audit_logs cal LEFT JOIN users u ON u.id = cal.actor_user_id ORDER BY cal.created_at DESC LIMIT 200`
      )
    ).rows;
  },
};
