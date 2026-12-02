import { query, withTransaction } from '../../database/index.js';
import { ApiError } from '../../utils/apiError.js';
import { cache } from '../../utils/cache.js';

const CACHE_PREFIX = 'comm:v2:';
export function invalidateCommunicationCaches() {
  cache.invalidatePrefix(CACHE_PREFIX);
}

const isExecutive = (role) => ['chairman', 'super_admin', 'principal'].includes(String(role || '').toLowerCase());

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

export const CommunicationMessagingService = {
  async resolveParentStudent(parentUserId, requestedStudentId = null) {
    const link = (
      await query(
        `SELECT psl.student_id, sp.admission_number, TRIM(CONCAT(sp.first_name,' ',sp.last_name)) AS student_name,
                se.branch_id, se.section_id, se.academic_year_id
         FROM parent_student_links psl
         JOIN parent_profiles pp ON pp.id = psl.parent_id
         JOIN student_profiles sp ON sp.id = psl.student_id AND sp.is_deleted = FALSE
         LEFT JOIN student_enrollments se ON se.student_id = sp.id AND se.status = 'enrolled'
         WHERE pp.user_id = $1 AND ($2::uuid IS NULL OR psl.student_id = $2)
         ORDER BY psl.is_primary_contact DESC, se.created_at DESC NULLS LAST LIMIT 1`,
        [parentUserId, requestedStudentId || null]
      )
    ).rows[0];
    if (!link) throw ApiError.forbidden('Parents may only communicate regarding their own linked children', 'PARENT_UNLINKED_STUDENT');
    return link;
  },

  async getReferenceOptions(actor) {
    const role = String(actor?.role || '').toLowerCase();
    const [ayRes, brRes, yrRes, secRes, subRes, depRes, tmplRes, setRes] = await Promise.all([
      query('SELECT id, name, code, is_current FROM academic_years WHERE COALESCE(is_archived, FALSE) = FALSE ORDER BY is_current DESC, start_date DESC'),
      query('SELECT id, code, name FROM branches WHERE is_deleted = FALSE AND is_active = TRUE ORDER BY display_order ASC, id ASC'),
      query('SELECT id, name FROM years ORDER BY id ASC'),
      query('SELECT id, code, name, branch_id, academic_year_id, year_id FROM sections WHERE COALESCE(is_deleted, FALSE) = FALSE ORDER BY branch_id, name ASC'),
      query('SELECT id, code, name, branch_id, year_id FROM subjects WHERE is_active = TRUE ORDER BY name ASC'),
      query('SELECT id, code, name FROM departments WHERE is_active = TRUE ORDER BY name ASC').catch(() => ({ rows: [] })),
      query('SELECT id, template_code, template_name, subject_template, body_html_template, version_number, is_active FROM communication_email_templates ORDER BY template_name ASC'),
      query('SELECT * FROM communication_settings WHERE institution_id = 1 LIMIT 1'),
    ]);

    let contacts = [];
    let linkedChildren = [];

    if (role === 'student') {
      const stu = (
        await query(
          `SELECT sp.id, se.section_id FROM student_profiles sp
           LEFT JOIN student_enrollments se ON se.student_id = sp.id AND se.status = 'enrolled'
           WHERE sp.user_id = $1 AND sp.is_deleted = FALSE ORDER BY se.created_at DESC NULLS LAST LIMIT 1`,
          [actor.id]
        )
      ).rows[0];
      contacts = (
        await query(
          `SELECT DISTINCT u.id, u.email, LOWER(r.name) AS role,
                  COALESCE(NULLIF(TRIM(CONCAT(fp.first_name,' ',fp.last_name)),''), u.email) AS display_name
           FROM users u
           JOIN roles r ON r.id = u.role_id
           LEFT JOIN faculty_profiles fp ON fp.user_id = u.id AND fp.is_deleted = FALSE
           WHERE u.is_active = TRUE AND (
             LOWER(r.name) IN ('principal','chairman','admin_staff')
             OR fp.id IN (
               SELECT faculty_id FROM section_subject_assignments WHERE section_id = $1 AND status = 'ACTIVE'
               UNION SELECT faculty_id FROM section_teacher_assignments WHERE section_id = $1 AND status = 'ACTIVE'
             )
           ) ORDER BY display_name ASC LIMIT 80`,
          [stu?.section_id || 0]
        )
      ).rows;
    } else if (role === 'parent') {
      linkedChildren = (
        await query(
          `SELECT psl.student_id, sp.admission_number, TRIM(CONCAT(sp.first_name,' ',sp.last_name)) AS student_name,
                  se.section_id, s.code AS section_code, b.code AS branch_code
           FROM parent_student_links psl
           JOIN parent_profiles pp ON pp.id = psl.parent_id
           JOIN student_profiles sp ON sp.id = psl.student_id AND sp.is_deleted = FALSE
           LEFT JOIN student_enrollments se ON se.student_id = sp.id AND se.status = 'enrolled'
           LEFT JOIN sections s ON s.id = se.section_id
           LEFT JOIN branches b ON b.id = se.branch_id
           WHERE pp.user_id = $1`,
          [actor.id]
        )
      ).rows;
      const secIds = linkedChildren.map((c) => c.section_id).filter(Boolean);
      contacts = (
        await query(
          `SELECT DISTINCT u.id, u.email, LOWER(r.name) AS role,
                  COALESCE(NULLIF(TRIM(CONCAT(fp.first_name,' ',fp.last_name)),''), u.email) AS display_name
           FROM users u
           JOIN roles r ON r.id = u.role_id
           LEFT JOIN faculty_profiles fp ON fp.user_id = u.id AND fp.is_deleted = FALSE
           WHERE u.is_active = TRUE AND (
             LOWER(r.name) IN ('principal','chairman','admin_staff','accountant')
             OR fp.id IN (
               SELECT faculty_id FROM section_subject_assignments WHERE section_id = ANY($1::int[]) AND status = 'ACTIVE'
               UNION SELECT faculty_id FROM section_teacher_assignments WHERE section_id = ANY($1::int[]) AND status = 'ACTIVE'
             )
           ) ORDER BY display_name ASC LIMIT 80`,
          [secIds.length ? secIds : [0]]
        )
      ).rows;
    } else {
      contacts = (
        await query(
          `SELECT u.id, u.email, LOWER(r.name) AS role,
                  COALESCE(
                    NULLIF(TRIM(CONCAT(fp.first_name,' ',fp.last_name)),''),
                    NULLIF(TRIM(CONCAT(sp.first_name,' ',sp.last_name)),''),
                    pp.father_name,
                    u.email
                  ) AS display_name
           FROM users u
           JOIN roles r ON r.id = u.role_id
           LEFT JOIN faculty_profiles fp ON fp.user_id = u.id AND fp.is_deleted = FALSE
           LEFT JOIN student_profiles sp ON sp.user_id = u.id AND sp.is_deleted = FALSE
           LEFT JOIN parent_profiles pp ON pp.user_id = u.id
           WHERE u.is_active = TRUE AND u.id <> $1
           ORDER BY role ASC, display_name ASC LIMIT 200`,
          [actor.id]
        )
      ).rows;
    }

    const grpRes = await query(
      `SELECT cg.*, (SELECT COUNT(*)::int FROM communication_group_members cgm WHERE cgm.group_id = cg.id) AS member_count
       FROM communication_groups cg
       WHERE cg.is_active = TRUE AND (
         $2::boolean = TRUE OR cg.created_by = $1 OR EXISTS (SELECT 1 FROM communication_group_members m WHERE m.group_id = cg.id AND m.user_id = $1)
       ) ORDER BY cg.created_at DESC LIMIT 80`,
      [actor.id, isExecutive(role)]
    );

    return {
      academicYears: ayRes.rows,
      branches: brRes.rows,
      years: yrRes.rows,
      sections: secRes.rows,
      subjects: subRes.rows,
      departments: depRes.rows,
      emailTemplates: tmplRes.rows,
      settings: setRes.rows[0] || {},
      contacts,
      linkedChildren,
      groups: grpRes.rows,
    };
  },

  async getOverviewDashboard(actor) {
    const role = String(actor?.role || '').toLowerCase();
    const [unreadMsgRes, unreadNotifRes, circRes, annRes, compRes, apptRes, ptmRes, fbRes, emergRes, emailRes] = await Promise.all([
      query(
        `SELECT COUNT(*)::int AS cnt FROM communication_messages cm
         JOIN communication_thread_participants ctp ON ctp.thread_id = cm.thread_id AND ctp.user_id = $1 AND ctp.is_deleted_for_user = FALSE
         WHERE cm.sender_id <> $1
           AND NOT EXISTS (SELECT 1 FROM communication_message_reads r WHERE r.message_id = cm.id AND r.user_id = $1)`,
        [actor.id]
      ),
      query(`SELECT COUNT(*)::int AS cnt FROM notifications WHERE user_id = $1 AND is_read = FALSE`, [actor.id]),
      query(`SELECT COUNT(*) FILTER (WHERE status = 'published')::int AS published_circulars,
                    COUNT(*) FILTER (WHERE status = 'pending_approval')::int AS pending_circulars
             FROM official_circulars`),
      query(`SELECT COUNT(*) FILTER (WHERE is_active = TRUE AND (expires_at IS NULL OR expires_at >= CURRENT_TIMESTAMP) AND announcement_scope = 'college')::int AS college_announcements,
                    COUNT(*) FILTER (WHERE is_active = TRUE AND (expires_at IS NULL OR expires_at >= CURRENT_TIMESTAMP) AND announcement_scope = 'class')::int AS class_announcements
             FROM announcements`),
      query(
        `SELECT COUNT(*) FILTER (WHERE ($2::boolean = TRUE OR submitted_by = $1 OR assigned_to = $1) AND status NOT IN ('resolved','closed','rejected'))::int AS open_complaints,
                COUNT(*) FILTER (WHERE ($2::boolean = TRUE OR submitted_by = $1 OR assigned_to = $1) AND status = 'resolved')::int AS resolved_complaints
         FROM complaints`,
        [actor.id, isExecutive(role)]
      ),
      query(
        `SELECT COUNT(*) FILTER (WHERE ($2::boolean = TRUE OR staff_user_id = $1 OR requester_user_id = $1) AND status IN ('requested','under_review','time_proposed'))::int AS pending_appointments,
                COUNT(*) FILTER (WHERE ($2::boolean = TRUE OR staff_user_id = $1 OR requester_user_id = $1) AND status = 'confirmed')::int AS confirmed_appointments
         FROM appointments`,
        [actor.id, isExecutive(role)]
      ),
      query(`SELECT COUNT(*)::int AS upcoming_ptms FROM parent_teacher_meetings WHERE meeting_date >= CURRENT_DATE AND status <> 'cancelled'`),
      query(`SELECT COUNT(*) FILTER (WHERE status IN ('submitted','under_review'))::int AS unresolved_feedback FROM suggestions_feedback`),
      query(`SELECT COUNT(*)::int AS emergency_alerts FROM emergency_notifications WHERE expires_at IS NULL OR expires_at >= CURRENT_TIMESTAMP`),
      query(`SELECT COUNT(*) FILTER (WHERE status IN ('sent','simulated'))::int AS sent_emails,
                    COUNT(*) FILTER (WHERE status = 'failed')::int AS failed_emails
             FROM email_dispatch_logs`),
    ]);

    return {
      role,
      cards: {
        unread_messages: unreadMsgRes.rows[0]?.cnt || 0,
        unread_notifications: unreadNotifRes.rows[0]?.cnt || 0,
        published_circulars: circRes.rows[0]?.published_circulars || 0,
        pending_circular_approvals: circRes.rows[0]?.pending_circulars || 0,
        college_announcements: annRes.rows[0]?.college_announcements || 0,
        class_announcements: annRes.rows[0]?.class_announcements || 0,
        open_complaints: compRes.rows[0]?.open_complaints || 0,
        resolved_complaints: compRes.rows[0]?.resolved_complaints || 0,
        pending_appointments: apptRes.rows[0]?.pending_appointments || 0,
        confirmed_appointments: apptRes.rows[0]?.confirmed_appointments || 0,
        upcoming_ptms: ptmRes.rows[0]?.upcoming_ptms || 0,
        unresolved_feedback: fbRes.rows[0]?.unresolved_feedback || 0,
        emergency_alerts: emergRes.rows[0]?.emergency_alerts || 0,
        sent_emails: emailRes.rows[0]?.sent_emails || 0,
        failed_emails: emailRes.rows[0]?.failed_emails || 0,
      },
    };
  },

  async createGroup(payload, actor) {
    const role = String(actor?.role || '').toLowerCase();
    if (!isExecutive(role) && role !== 'faculty') {
      throw ApiError.forbidden('Only executives or faculty may create communication groups');
    }
    return withTransaction(async (client) => {
      const g = (
        await client.query(
          `INSERT INTO communication_groups (name, description, group_type, branch_id, year_id, section_id, created_by)
           VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
          [payload.name, payload.description || null, payload.groupType, payload.branchId || null, payload.yearId || null, payload.sectionId || null, actor.id]
        )
      ).rows[0];

      const members = Array.from(new Set([actor.id, ...(payload.memberUserIds || [])]));
      for (const uid of members) {
        await client.query(
          `INSERT INTO communication_group_members (group_id, user_id, member_role)
           VALUES ($1,$2,$3) ON CONFLICT (group_id, user_id) DO NOTHING`,
          [g.id, uid, uid === actor.id ? 'owner' : 'member']
        );
      }
      await logAudit(client, { actorId: actor.id, actorRole: role, module: 'groups', action: 'CREATE_GROUP', entityType: 'communication_group', entityId: g.id });
      return g;
    });
  },

  async createThreadAndSend(payload, actor) {
    const role = String(actor?.role || '').toLowerCase();
    const cfg = (await query('SELECT * FROM communication_settings WHERE institution_id = 1 LIMIT 1')).rows[0] || {};
    if (String(payload.body || '').length > Number(cfg.max_message_length || 5000)) {
      throw ApiError.badRequest(`Message exceeds configured limit of ${cfg.max_message_length || 5000} characters`, 'MESSAGE_TOO_LONG');
    }

    // Strict student/parent broadcast & recipient authorization enforcement
    const isBulkScope = payload.targetScope && payload.targetScope !== 'users';
    if (role === 'student' && !cfg.allow_student_bulk_broadcast && (isBulkScope || (payload.recipientUserIds || []).length > 3)) {
      throw ApiError.forbidden('Students are not permitted to send college-wide or bulk broadcast messages', 'STUDENT_BROADCAST_FORBIDDEN');
    }
    if (role === 'parent' && !cfg.allow_parent_bulk_broadcast && (isBulkScope || (payload.recipientUserIds || []).length > 3)) {
      throw ApiError.forbidden('Parents are not permitted to send college-wide or bulk broadcast messages', 'PARENT_BROADCAST_FORBIDDEN');
    }

    let resolvedStudentId = payload.relatedStudentId || null;
    if (role === 'parent') {
      const link = await this.resolveParentStudent(actor.id, resolvedStudentId);
      resolvedStudentId = link.student_id;
    }

    return withTransaction(async (client) => {
      let recipientIds = new Set(payload.recipientUserIds || []);

      if (payload.targetScope === 'group' && payload.groupId) {
        const mems = await client.query('SELECT user_id FROM communication_group_members WHERE group_id = $1', [payload.groupId]);
        for (const m of mems.rows) recipientIds.add(m.user_id);
      } else if (payload.targetScope === 'faculty_all') {
        const rows = (await client.query(`SELECT u.id FROM users u JOIN roles r ON r.id = u.role_id WHERE LOWER(r.name) = 'faculty' AND u.is_active = TRUE`)).rows;
        rows.forEach((r) => recipientIds.add(r.id));
      } else if (payload.targetScope === 'section_students' && payload.relatedSectionId) {
        const rows = (await client.query(`SELECT sp.user_id AS id FROM student_enrollments se JOIN student_profiles sp ON sp.id = se.student_id WHERE se.section_id = $1 AND se.status = 'enrolled' AND sp.user_id IS NOT NULL`, [payload.relatedSectionId])).rows;
        rows.forEach((r) => recipientIds.add(r.id));
      } else if (payload.targetScope === 'section_parents' && payload.relatedSectionId) {
        const rows = (
          await client.query(
            `SELECT DISTINCT pp.user_id AS id FROM student_enrollments se
             JOIN parent_student_links psl ON psl.student_id = se.student_id
             JOIN parent_profiles pp ON pp.id = psl.parent_id
             WHERE se.section_id = $1 AND se.status = 'enrolled' AND pp.user_id IS NOT NULL`,
            [payload.relatedSectionId]
          )
        ).rows;
        rows.forEach((r) => recipientIds.add(r.id));
      } else if (payload.targetScope === 'branch_all' && payload.relatedBranchId) {
        const rows = (await client.query(`SELECT DISTINCT sp.user_id AS id FROM student_enrollments se JOIN student_profiles sp ON sp.id = se.student_id WHERE se.branch_id = $1 AND se.status = 'enrolled' AND sp.user_id IS NOT NULL`, [payload.relatedBranchId])).rows;
        rows.forEach((r) => recipientIds.add(r.id));
      } else if (payload.targetScope === 'institution_all') {
        if (!isExecutive(role)) throw ApiError.forbidden('Only Chairman or Principal can message institution-wide');
        const rows = (await client.query(`SELECT id FROM users WHERE is_active = TRUE LIMIT 500`)).rows;
        rows.forEach((r) => recipientIds.add(r.id));
      }

      recipientIds.delete(actor.id);
      const targets = Array.from(recipientIds);
      if (!targets.length) throw ApiError.badRequest('At least one authorized recipient is required', 'NO_VALID_RECIPIENTS');

      // Validate student recipient policy (cannot message arbitrary students/parents)
      if (role === 'student') {
        const allowedRows = (
          await client.query(
            `SELECT u.id FROM users u JOIN roles r ON r.id = u.role_id
             WHERE u.id = ANY($1::uuid[]) AND LOWER(r.name) IN ('chairman','super_admin','principal','admin_staff','faculty')`,
            [targets]
          )
        ).rows;
        if (allowedRows.length !== targets.length) {
          throw ApiError.forbidden('Students may only message faculty or authorized college staff', 'UNAUTHORIZED_STUDENT_RECIPIENT');
        }
      }

      const th = (
        await client.query(
          `INSERT INTO communication_threads (subject, thread_type, priority, related_branch_id, related_section_id, related_student_id, group_id, created_by)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
          [payload.subject, payload.threadType, payload.priority, payload.relatedBranchId || null, payload.relatedSectionId || null, resolvedStudentId, payload.groupId || null, actor.id]
        )
      ).rows[0];

      const allParticipants = [actor.id, ...targets];
      for (const uid of allParticipants) {
        await client.query(
          `INSERT INTO communication_thread_participants (thread_id, user_id, role_snapshot)
           VALUES ($1,$2,$3) ON CONFLICT (thread_id, user_id) DO NOTHING`,
          [th.id, uid, uid === actor.id ? role : null]
        );
      }

      const msg = (
        await client.query(
          `INSERT INTO communication_messages (thread_id, sender_id, body, is_important, idempotency_key)
           VALUES ($1,$2,$3,$4,$5) RETURNING *`,
          [th.id, actor.id, payload.body, Boolean(payload.isImportant), payload.idempotencyKey || null]
        )
      ).rows[0];

      for (const att of payload.attachments || []) {
        await client.query(
          `INSERT INTO communication_message_attachments (message_id, file_name, file_type, file_size, storage_path, file_url)
           VALUES ($1,$2,$3,$4,$5,$6)`,
          [msg.id, att.fileName, att.fileType, att.fileSize, att.storagePath, att.fileUrl]
        );
      }

      await client.query('INSERT INTO communication_message_reads (message_id, user_id) VALUES ($1,$2) ON CONFLICT DO NOTHING', [msg.id, actor.id]);

      for (const uid of targets) {
        await client.query(
          `INSERT INTO notifications (user_id, title, message, notification_type, idempotency_key, related_entity_type, related_entity_id, channel, delivery_status)
           VALUES ($1,$2,$3,'MESSAGE',$4,'communication_thread',$5,'in_app','delivered')
           ON CONFLICT (idempotency_key, user_id) WHERE idempotency_key IS NOT NULL DO NOTHING`,
          [uid, `New Message: ${payload.subject}`, String(payload.body).slice(0, 140), payload.idempotencyKey ? `msg:${payload.idempotencyKey}` : null, th.id]
        ).catch(() => {});
      }

      await logAudit(client, { actorId: actor.id, actorRole: role, module: 'messaging', action: 'SEND_MESSAGE', entityType: 'communication_thread', entityId: th.id });
      invalidateCommunicationCaches();
      return { thread: th, message: msg, recipientCount: targets.length };
    });
  },

  async listThreads({ box = 'inbox', search = '', limit = 50, offset = 0 } = {}, actor) {
    const qStr = search ? `%${search.trim().toLowerCase()}%` : null;
    return (
      await query(
        `SELECT ct.*, ctp.is_archived, ctp.is_starred,
                (SELECT cm.body FROM communication_messages cm WHERE cm.thread_id = ct.id ORDER BY cm.created_at DESC LIMIT 1) AS last_message_preview,
                (SELECT u.email FROM communication_messages cm JOIN users u ON u.id = cm.sender_id WHERE cm.thread_id = ct.id ORDER BY cm.created_at DESC LIMIT 1) AS last_sender_email,
                (SELECT COUNT(*)::int FROM communication_messages cm
                 WHERE cm.thread_id = ct.id AND cm.sender_id <> $1
                   AND NOT EXISTS (SELECT 1 FROM communication_message_reads r WHERE r.message_id = cm.id AND r.user_id = $1)) AS unread_count,
                (SELECT COUNT(*)::int FROM communication_messages cm WHERE cm.thread_id = ct.id) AS message_count
         FROM communication_threads ct
         JOIN communication_thread_participants ctp ON ctp.thread_id = ct.id AND ctp.user_id = $1 AND ctp.is_deleted_for_user = FALSE
         WHERE ($2::text = 'archived' AND ctp.is_archived = TRUE
             OR $2::text = 'starred' AND ctp.is_starred = TRUE AND ctp.is_archived = FALSE
             OR $2::text = 'sent' AND ct.created_by = $1 AND ctp.is_archived = FALSE
             OR $2::text = 'inbox' AND ctp.is_archived = FALSE)
           AND ($3::text IS NULL OR LOWER(ct.subject) LIKE $3::text)
         ORDER BY ct.last_message_at DESC
         LIMIT $4 OFFSET $5`,
        [actor.id, box, qStr, Number(limit), Number(offset)]
      )
    ).rows;
  },

  async getThreadDetail(threadId, { limit = 100, offset = 0 } = {}, actor) {
    const part = (
      await query('SELECT * FROM communication_thread_participants WHERE thread_id = $1 AND user_id = $2 AND is_deleted_for_user = FALSE LIMIT 1', [threadId, actor.id])
    ).rows[0];
    if (!part) throw ApiError.forbidden('You are not an authorized participant of this private conversation', 'UNAUTHORIZED_THREAD_ACCESS');

    const [threadRes, partRes, msgRes] = await Promise.all([
      query('SELECT * FROM communication_threads WHERE id = $1 LIMIT 1', [threadId]),
      query(
        `SELECT ctp.user_id, u.email, LOWER(r.name) AS role
         FROM communication_thread_participants ctp
         JOIN users u ON u.id = ctp.user_id
         JOIN roles r ON r.id = u.role_id
         WHERE ctp.thread_id = $1`,
        [threadId]
      ),
      query(
        `SELECT cm.*, u.email AS sender_email, LOWER(r.name) AS sender_role,
                (SELECT COALESCE(json_agg(att), '[]'::json) FROM communication_message_attachments att WHERE att.message_id = cm.id) AS attachments,
                EXISTS (SELECT 1 FROM communication_message_reads rd WHERE rd.message_id = cm.id AND rd.user_id = $2) AS is_read_by_me
         FROM communication_messages cm
         JOIN users u ON u.id = cm.sender_id
         JOIN roles r ON r.id = u.role_id
         WHERE cm.thread_id = $1
         ORDER BY cm.created_at ASC
         LIMIT $3 OFFSET $4`,
        [threadId, actor.id, Number(limit), Number(offset)]
      ),
    ]);

    return { thread: threadRes.rows[0], participants: partRes.rows, messages: msgRes.rows, myState: part };
  },

  async replyToThread(threadId, payload, actor) {
    const part = (
      await query('SELECT * FROM communication_thread_participants WHERE thread_id = $1 AND user_id = $2 AND is_deleted_for_user = FALSE LIMIT 1', [threadId, actor.id])
    ).rows[0];
    if (!part) throw ApiError.forbidden('Only conversation participants may post replies', 'UNAUTHORIZED_THREAD_ACCESS');

    return withTransaction(async (client) => {
      if (payload.idempotencyKey) {
        const dup = (
          await client.query(
            'SELECT * FROM communication_messages WHERE thread_id = $1 AND sender_id = $2 AND idempotency_key = $3 LIMIT 1',
            [threadId, actor.id, payload.idempotencyKey]
          )
        ).rows[0];
        if (dup) return dup;
      }

      const msg = (
        await client.query(
          `INSERT INTO communication_messages (thread_id, sender_id, body, is_important, idempotency_key)
           VALUES ($1,$2,$3,$4,$5) RETURNING *`,
          [threadId, actor.id, payload.body, Boolean(payload.isImportant), payload.idempotencyKey || null]
        )
      ).rows[0];

      for (const att of payload.attachments || []) {
        await client.query(
          `INSERT INTO communication_message_attachments (message_id, file_name, file_type, file_size, storage_path, file_url)
           VALUES ($1,$2,$3,$4,$5,$6)`,
          [msg.id, att.fileName, att.fileType, att.fileSize, att.storagePath, att.fileUrl]
        );
      }

      await client.query('UPDATE communication_threads SET last_message_at = CURRENT_TIMESTAMP WHERE id = $1', [threadId]);
      await client.query('INSERT INTO communication_message_reads (message_id, user_id) VALUES ($1,$2) ON CONFLICT DO NOTHING', [msg.id, actor.id]);

      const others = (await client.query('SELECT user_id FROM communication_thread_participants WHERE thread_id = $1 AND user_id <> $2', [threadId, actor.id])).rows;
      for (const o of others) {
        await client.query(
          `INSERT INTO notifications (user_id, title, message, notification_type, idempotency_key, related_entity_type, related_entity_id, channel, delivery_status)
           VALUES ($1,'New Message Reply',$2,'MESSAGE',$3,'communication_thread',$4,'in_app','delivered')
           ON CONFLICT (idempotency_key, user_id) WHERE idempotency_key IS NOT NULL DO NOTHING`,
          [o.user_id, String(payload.body).slice(0, 140), payload.idempotencyKey ? `rep:${payload.idempotencyKey}` : null, threadId]
        ).catch(() => {});
      }
      return msg;
    });
  },

  async markThreadRead(threadId, actor) {
    const part = (await query('SELECT 1 FROM communication_thread_participants WHERE thread_id = $1 AND user_id = $2 LIMIT 1', [threadId, actor.id])).rows[0];
    if (!part) throw ApiError.forbidden('Unauthorized thread access');

    const res = await query(
      `INSERT INTO communication_message_reads (message_id, user_id)
       SELECT cm.id, $2 FROM communication_messages cm WHERE cm.thread_id = $1
       ON CONFLICT (message_id, user_id) DO NOTHING`,
      [threadId, actor.id]
    );
    await query(`UPDATE notifications SET is_read = TRUE, read_at = CURRENT_TIMESTAMP WHERE user_id = $1 AND related_entity_type = 'communication_thread' AND related_entity_id = $2 AND is_read = FALSE`, [actor.id, threadId]);
    return { markedCount: res.rowCount };
  },

  async updateThreadState(threadId, payload, actor) {
    const part = (await query('SELECT * FROM communication_thread_participants WHERE thread_id = $1 AND user_id = $2 LIMIT 1', [threadId, actor.id])).rows[0];
    if (!part) throw ApiError.forbidden('Unauthorized thread access');
    return (
      await query(
        `UPDATE communication_thread_participants
         SET is_archived = COALESCE($3, is_archived),
             is_starred = COALESCE($4, is_starred),
             is_deleted_for_user = COALESCE($5, is_deleted_for_user)
         WHERE thread_id = $1 AND user_id = $2 RETURNING *`,
        [threadId, actor.id, payload.isArchived ?? null, payload.isStarred ?? null, payload.deleteForMe ?? null]
      )
    ).rows[0];
  },
};
