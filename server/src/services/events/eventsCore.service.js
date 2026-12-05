import { query, withTransaction } from '../../database/index.js';
import { HomepageSourceEventListener } from '../homepageUpdates.service.js';
import { ApiError } from '../../utils/apiError.js';
import { cache } from '../../utils/cache.js';

const CACHE_PREFIX = 'events:v2:';
export function invalidateEventsCaches() {
  cache.invalidatePrefix(CACHE_PREFIX);
}

const isExecutive = (role) => ['chairman', 'super_admin', 'principal'].includes(String(role || '').toLowerCase());
const isChairman = (role) => ['chairman', 'super_admin'].includes(String(role || '').toLowerCase());

async function logAudit(clientOrQ, { actorId, actorRole, eventId = null, action, details = {} }) {
  const db = typeof clientOrQ?.query === 'function' ? clientOrQ : { query };
  await db
    .query(`INSERT INTO event_activity_logs (actor_user_id, actor_role, event_id, action, details) VALUES ($1,$2,$3,$4,$5)`, [
      actorId || null,
      actorRole || null,
      eventId || null,
      action,
      JSON.stringify(details),
    ])
    .catch(() => {});
}

export const EventsCoreService = {
  async resolveStudentEnrollment(actor, explicitStudentId = null) {
    const role = String(actor?.role || '').toLowerCase();
    let stuId = explicitStudentId;
    if (role === 'student') {
      const own = (await query('SELECT id FROM student_profiles WHERE user_id = $1 AND is_deleted = FALSE LIMIT 1', [actor.id])).rows[0];
      if (!own || (explicitStudentId && own.id !== explicitStudentId)) throw ApiError.forbidden('Students may only access their own event registrations');
      stuId = own.id;
    } else if (role === 'parent') {
      const link = (
        await query(
          `SELECT psl.student_id FROM parent_student_links psl
           JOIN parent_profiles pp ON pp.id = psl.parent_id
           WHERE pp.user_id = $1 AND ($2::uuid IS NULL OR psl.student_id = $2) LIMIT 1`,
          [actor.id, explicitStudentId || null]
        )
      ).rows[0];
      if (!link) throw ApiError.forbidden('Parents may only view/consent for linked children', 'PARENT_UNLINKED_STUDENT');
      stuId = link.student_id;
    }

    const row = (
      await query(
        `SELECT sp.id AS student_id, sp.admission_number, TRIM(CONCAT(sp.first_name,' ',sp.last_name)) AS student_name,
                se.id AS enrollment_id, se.branch_id, se.section_id, se.academic_year_id
         FROM student_profiles sp
         LEFT JOIN student_enrollments se ON se.student_id = sp.id AND se.status = 'enrolled'
         WHERE sp.id = $1 AND sp.is_deleted = FALSE
         ORDER BY se.created_at DESC NULLS LAST LIMIT 1`,
        [stuId]
      )
    ).rows[0];
    if (!row) throw ApiError.notFound('Active student profile/enrollment not found');
    return row;
  },

  async getReferenceOptions(actor) {
    const [ayRes, catRes, venRes, brRes, secRes, depRes, facRes, expCatRes, setRes] = await Promise.all([
      query('SELECT id, name, code, is_current FROM academic_years WHERE COALESCE(is_archived, FALSE) = FALSE ORDER BY is_current DESC, start_date DESC'),
      query('SELECT * FROM event_categories ORDER BY name ASC'),
      query('SELECT * FROM event_venues WHERE is_active = TRUE ORDER BY name ASC'),
      query('SELECT id, code, name FROM branches WHERE is_deleted = FALSE AND is_active = TRUE ORDER BY display_order ASC'),
      query('SELECT id, code, name, branch_id, academic_year_id FROM sections WHERE COALESCE(is_deleted, FALSE) = FALSE ORDER BY code ASC'),
      query('SELECT id, code, name FROM departments WHERE is_active = TRUE ORDER BY name ASC').catch(() => ({ rows: [] })),
      query(`SELECT id, user_id, employee_code, TRIM(CONCAT(first_name,' ',last_name)) AS full_name FROM faculty_profiles WHERE is_deleted = FALSE AND is_active = TRUE ORDER BY first_name ASC`),
      query('SELECT id, name FROM expense_categories ORDER BY name ASC').catch(() => ({ rows: [] })),
      query('SELECT * FROM event_settings WHERE institution_id = 1 LIMIT 1'),
    ]);

    return {
      academicYears: ayRes.rows,
      categories: catRes.rows,
      venues: venRes.rows,
      branches: brRes.rows,
      sections: secRes.rows,
      departments: depRes.rows,
      faculty: facRes.rows,
      expenseCategories: expCatRes.rows,
      settings: setRes.rows[0] || {},
    };
  },

  async saveCategory(payload, actor) {
    if (!isExecutive(actor?.role)) throw ApiError.forbidden('Only Chairman or Principal may configure event categories');
    const code = payload.code.trim().toUpperCase();
    return (
      await query(
        `INSERT INTO event_categories (code, name, description, is_active, created_by)
         VALUES ($1,$2,$3,$4,$5)
         ON CONFLICT (code) DO UPDATE SET name = EXCLUDED.name, description = EXCLUDED.description, is_active = EXCLUDED.is_active RETURNING *`,
        [code, payload.name.trim(), payload.description || null, Boolean(payload.isActive ?? true), actor.id]
      )
    ).rows[0];
  },

  async createVenue(payload, actor) {
    if (!isExecutive(actor?.role)) throw ApiError.forbidden('Unauthorized to create venues');
    return (
      await query(
        `INSERT INTO event_venues (code, name, venue_type, location, capacity, available_equipment, classroom_id, lab_id)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
        [payload.code.trim().toUpperCase(), payload.name.trim(), payload.venueType, payload.location || null, payload.capacity, payload.availableEquipment, payload.classroomId || null, payload.labId || null]
      )
    ).rows[0];
  },

  async getOverviewDashboard(actor) {
    const role = String(actor?.role || '').toLowerCase();
    const [evtStats, regStats, budStats, fbStats] = await Promise.all([
      query(
        `SELECT COUNT(*)::int AS total_events,
                COUNT(*) FILTER (WHERE status = 'published' AND start_datetime > CURRENT_TIMESTAMP)::int AS upcoming_events,
                COUNT(*) FILTER (WHERE status IN ('published','ongoing') AND start_datetime <= CURRENT_TIMESTAMP AND end_datetime >= CURRENT_TIMESTAMP)::int AS ongoing_events,
                COUNT(*) FILTER (WHERE status = 'completed' OR end_datetime < CURRENT_TIMESTAMP)::int AS completed_events,
                COUNT(*) FILTER (WHERE status = 'pending_approval')::int AS pending_approvals
         FROM college_events`
      ),
      query(`SELECT COUNT(*)::int AS total_registrations, COUNT(*) FILTER (WHERE participation_mode = 'team')::int AS team_registrations FROM event_registrations WHERE status NOT IN ('rejected','cancelled')`),
      query(
        `SELECT COALESCE(SUM(bp.estimated_amount),0)::numeric AS estimated_budget,
                COALESCE(SUM(CASE WHEN er.payment_status IN ('paid','partially_paid') THEN COALESCE(er.paid_amount, er.approved_amount, er.estimated_amount, 0) ELSE 0 END),0)::numeric AS paid_expenses
         FROM event_budget_proposals bp
         LEFT JOIN expense_requests er ON er.id = bp.expense_request_id`
      ),
      query(`SELECT COUNT(*)::int AS feedback_count, ROUND(AVG(overall_rating)::numeric, 2) AS avg_rating FROM event_feedback`),
    ]);

    return {
      role,
      cards: {
        ...(evtStats.rows[0] || {}),
        ...(regStats.rows[0] || {}),
        ...(budStats.rows[0] || {}),
        ...(fbStats.rows[0] || {}),
      },
    };
  },

  async checkConflicts(client, { venueId = null, startDatetime, endDatetime, excludeEventId = null }) {
    const conflicts = [];
    if (venueId) {
      const ov = (
        await client.query(
          `SELECT evb.id, ce.event_title FROM event_venue_bookings evb
           JOIN college_events ce ON ce.id = evb.event_id
           WHERE evb.venue_id = $1 AND evb.booking_status <> 'cancelled'
             AND ($2::uuid IS NULL OR evb.event_id <> $2)
             AND tstzrange(evb.start_datetime, evb.end_datetime, '[)') && tstzrange($3::timestamptz, $4::timestamptz, '[)')
           LIMIT 1`,
          [Number(venueId), excludeEventId || null, startDatetime, endDatetime]
        )
      ).rows[0];
      if (ov) conflicts.push(`Venue already booked for "${ov.event_title}"`);
    }
    const hol = (
      await client.query(
        `SELECT holiday_name FROM college_holidays
         WHERE is_active = TRUE AND daterange(start_date, end_date, '[]') && daterange($1::date, $2::date, '[]') LIMIT 1`,
        [String(startDatetime).slice(0, 10), String(endDatetime).slice(0, 10)]
      )
    ).rows[0];
    if (hol) conflicts.push(`Falls on college holiday "${hol.holiday_name}"`);
    return conflicts;
  },

  async listEvents({ status = null, subtype = null, categoryId = null, branchId = null, search = '' } = {}, actor) {
    const role = String(actor?.role || '').toLowerCase();
    const isAdminOrFac = isExecutive(role) || role === 'faculty';
    const qStr = search ? `%${search.trim().toLowerCase()}%` : null;

    const rows = (
      await query(
        `SELECT ce.*, ec.name AS category_name, ev.name AS venue_name, b.code AS branch_code, s.code AS section_code,
                (SELECT COUNT(*)::int FROM event_registrations er WHERE er.event_id = ce.id AND er.status NOT IN ('rejected','cancelled')) AS registration_count,
                (SELECT COUNT(*)::int FROM event_teams et WHERE et.event_id = ce.id AND et.status <> 'cancelled') AS team_count
         FROM college_events ce
         LEFT JOIN event_categories ec ON ec.id = ce.category_id
         LEFT JOIN event_venues ev ON ev.id = ce.venue_id
         LEFT JOIN branches b ON b.id = ce.branch_id
         LEFT JOIN sections s ON s.id = ce.section_id
         WHERE ($1::boolean = TRUE OR ce.status IN ('published','ongoing','completed'))
           AND ($2::text IS NULL OR (
             ($2::text = 'upcoming' AND ce.status IN ('published','approved') AND ce.start_datetime > CURRENT_TIMESTAMP)
             OR ($2::text = 'ongoing' AND ce.status IN ('published','ongoing') AND ce.start_datetime <= CURRENT_TIMESTAMP AND ce.end_datetime >= CURRENT_TIMESTAMP)
             OR ce.status = $2::text
           ))
           AND ($3::text IS NULL OR ce.event_subtype = $3::text)
           AND ($4::int IS NULL OR ce.category_id = $4)
           AND ($5::int IS NULL OR ce.branch_id IS NULL OR ce.branch_id = $5)
           AND ($6::text IS NULL OR LOWER(ce.event_title) LIKE $6::text)
         ORDER BY ce.start_datetime DESC LIMIT 200`,
        [isAdminOrFac, status || null, subtype || null, categoryId ? Number(categoryId) : null, branchId ? Number(branchId) : null, qStr]
      )
    ).rows;

    return isAdminOrFac ? rows : rows.map((r) => ({ ...r, speaker_private_contact: null }));
  },

  async createEvent(payload, actor) {
    const role = String(actor?.role || '').toLowerCase();
    if (!isExecutive(role) && role !== 'faculty') throw ApiError.forbidden('Only Chairman, Principal, or faculty coordinators may create events');

    const cfg = (await query('SELECT require_event_approval FROM event_settings WHERE institution_id = 1 LIMIT 1')).rows[0] || {};
    const reqApp = payload.requiresApproval ?? Boolean(cfg.require_event_approval ?? true);
    let initStatus = payload.status || 'draft';
    if (initStatus === 'published' && reqApp && !isChairman(role) && role !== 'principal') {
      initStatus = 'pending_approval';
    }

    return withTransaction(async (client) => {
      if (payload.venueId) {
        const conflicts = await this.checkConflicts(client, { venueId: payload.venueId, startDatetime: payload.startDatetime, endDatetime: payload.endDatetime });
        if (conflicts.length && (!payload.overrideConflict || !isExecutive(role))) {
          throw ApiError.conflict(`Scheduling conflict: ${conflicts.join('; ')}`, 'VENUE_OR_CALENDAR_CONFLICT');
        }
      }

      const code = `EVT-${new Date().getFullYear()}-${String(Date.now()).slice(-6)}`;
      const ev = (
        await client.query(
          `INSERT INTO college_events (
             event_code, event_title, description, category_id, event_category, event_subtype,
             academic_year_id, department_id, branch_id, section_id, venue_id, venue,
             coordinator_faculty_id, club_id, start_datetime, end_datetime,
             registration_open_at, registration_close_at, registration_type,
             max_participants, min_participants, max_team_size, participation_fee,
             eligibility_rules, requires_approval, requires_parent_consent, is_public, status,
             banner_url, speaker_name, speaker_profile, speaker_private_contact, online_meeting_link,
             visit_destination, visit_departure_time, visit_return_time, transport_ref, created_by
           ) VALUES (
             $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15::timestamptz,$16::timestamptz,
             $17::timestamptz,$18::timestamptz,$19,$20,$21,$22,$23,$24,$25,$26,$27,$28,$29,$30,$31,$32,$33,$34,$35,$36,$37,$38
           ) RETURNING *`,
          [
            code,
            payload.eventTitle,
            payload.description,
            payload.categoryId || null,
            payload.eventCategory || 'Academic',
            payload.eventSubtype || 'general',
            payload.academicYearId || null,
            payload.departmentId || null,
            payload.branchId || null,
            payload.sectionId || null,
            payload.venueId || null,
            payload.venue || 'College Main Auditorium',
            payload.coordinatorFacultyId || null,
            payload.clubId || null,
            payload.startDatetime,
            payload.endDatetime,
            payload.registrationOpenAt || null,
            payload.registrationCloseAt || null,
            payload.registrationType || 'individual',
            payload.maxParticipants ?? null,
            payload.minParticipants ?? 1,
            payload.maxTeamSize ?? 11,
            payload.participationFee ?? 0,
            payload.eligibilityRules || null,
            reqApp,
            Boolean(payload.requiresParentConsent),
            Boolean(payload.isPublic ?? true),
            initStatus,
            payload.bannerUrl || null,
            payload.speakerName || null,
            payload.speakerProfile || null,
            payload.speakerPrivateContact || null,
            payload.onlineMeetingLink || null,
            payload.visitDestination || null,
            payload.visitDepartureTime || null,
            payload.visitReturnTime || null,
            payload.transportRef || null,
            actor.id,
          ]
        )
      ).rows[0];

      if (payload.venueId) {
        await client.query(
          `INSERT INTO event_venue_bookings (event_id, venue_id, start_datetime, end_datetime, booking_status, conflict_override_reason, booked_by)
           VALUES ($1,$2,$3::timestamptz,$4::timestamptz,$5,$6,$7)`,
          [ev.id, payload.venueId, payload.startDatetime, payload.endDatetime, payload.overrideConflict ? 'overridden' : 'confirmed', payload.conflictOverrideReason || null, actor.id]
        );
      }

      await client.query(`INSERT INTO event_approval_history (event_id, action, remarks, acted_by) VALUES ($1,$2,'Created event',$3)`, [ev.id, initStatus, actor.id]);
      await logAudit(client, { actorId: actor.id, actorRole: role, eventId: ev.id, action: 'CREATE_EVENT', details: { status: initStatus } });
      invalidateEventsCaches();
      return ev;
    });
  },

  async reviewEvent(eventId, { decision, remarks = null }, actor) {
    const role = String(actor?.role || '').toLowerCase();
    if (!isExecutive(role) && decision !== 'SUBMIT') {
      throw ApiError.forbidden('Only Principal or Chairman may approve, reject, or publish events', 'UNAUTHORIZED_EVENT_APPROVER');
    }

    return withTransaction(async (client) => {
      const cur = (await client.query('SELECT * FROM college_events WHERE id = $1 FOR UPDATE', [eventId])).rows[0];
      if (!cur) throw ApiError.notFound('Event not found');

      const mapStatus = {
        SUBMIT: 'pending_approval',
        APPROVE: 'approved',
        REJECT: 'cancelled',
        CHANGES_REQUESTED: 'changes_requested',
        PUBLISH: 'published',
        CANCEL: 'cancelled',
        ARCHIVE: 'archived',
        COMPLETE: 'completed',
      };
      if (decision === 'PUBLISH' && cur.requires_approval && cur.status !== 'approved' && !isChairman(role)) {
        throw ApiError.badRequest('Event must be approved prior to publication', 'APPROVAL_REQUIRED');
      }

      const nextStatus = mapStatus[decision];
      const upd = (
        await client.query(
          `UPDATE college_events
           SET status = $2::text,
               approved_by = CASE WHEN $2::text IN ('approved','published') THEN COALESCE(approved_by, $3::uuid) ELSE approved_by END,
               approved_at = CASE WHEN $2::text IN ('approved','published') THEN COALESCE(approved_at, CURRENT_TIMESTAMP) ELSE approved_at END,
               published_at = CASE WHEN $2::text = 'published' THEN CURRENT_TIMESTAMP ELSE published_at END,
               updated_at = CURRENT_TIMESTAMP
           WHERE id = $1 RETURNING *`,
          [eventId, nextStatus, actor.id]
        )
      ).rows[0];

      await client.query(`INSERT INTO event_approval_history (event_id, action, remarks, acted_by) VALUES ($1,$2,$3,$4)`, [eventId, nextStatus, remarks || decision, actor.id]);

      if (nextStatus === 'published') {
        const stuUsers = (
          await client.query(
            `SELECT DISTINCT sp.user_id FROM student_enrollments se
             JOIN student_profiles sp ON sp.id = se.student_id
             WHERE se.status = 'enrolled' AND sp.user_id IS NOT NULL AND ($1::int IS NULL OR se.branch_id = $1) LIMIT 200`,
            [cur.branch_id || null]
          )
        ).rows;
        for (const u of stuUsers) {
          await client.query(
            `INSERT INTO notifications (user_id, title, message, notification_type, idempotency_key, related_entity_type, related_entity_id)
             VALUES ($1,$2,$3,'EVENT_PUBLISHED',$4,'college_event',$5)
             ON CONFLICT (idempotency_key, user_id) WHERE idempotency_key IS NOT NULL DO NOTHING`,
            [u.user_id, `New Event: ${cur.event_title}`, `Scheduled on ${String(cur.start_datetime).slice(0, 10)} at ${cur.venue}.`, `evt:${cur.id}:pub`, cur.id]
          ).catch(() => {});
        }
      }

      await logAudit(client, { actorId: actor.id, actorRole: role, eventId, action: `EVENT_${decision}` });
      invalidateEventsCaches();
      return upd;
    }).then(async (upd) => {
      if (upd?.status === 'published') {
        await HomepageSourceEventListener.onEventPublished(upd, actor).catch(() => {});
      }
      return upd;
    });
  },

  async reserveVenue(payload, actor) {
    if (!isExecutive(actor?.role) && String(actor?.role).toLowerCase() !== 'faculty') throw ApiError.forbidden('Unauthorized to reserve venues');
    return withTransaction(async (client) => {
      const conflicts = await this.checkConflicts(client, { venueId: payload.venueId, startDatetime: payload.startDatetime, endDatetime: payload.endDatetime, excludeEventId: payload.eventId });
      if (conflicts.length && (!payload.overrideConflict || !isExecutive(actor?.role))) {
        throw ApiError.conflict(`Venue booking conflict: ${conflicts.join('; ')}`, 'VENUE_CONFLICT');
      }

      const bk = (
        await client.query(
          `INSERT INTO event_venue_bookings (event_id, venue_id, start_datetime, end_datetime, booking_status, conflict_override_reason, booked_by)
           VALUES ($1,$2,$3::timestamptz,$4::timestamptz,$5,$6,$7) RETURNING *`,
          [payload.eventId, payload.venueId, payload.startDatetime, payload.endDatetime, payload.overrideConflict ? 'overridden' : 'confirmed', payload.conflictOverrideReason || null, actor.id]
        )
      ).rows[0];

      for (const resItem of payload.resources || []) {
        await client.query(`INSERT INTO event_resource_bookings (event_id, resource_name, quantity, booked_by) VALUES ($1,$2,$3,$4)`, [payload.eventId, resItem.resourceName, resItem.quantity, actor.id]);
      }
      return bk;
    });
  },

  async listCalendar(actor) {
    const isAdmin = isExecutive(actor?.role) || String(actor?.role).toLowerCase() === 'faculty';
    const [events, holidays] = await Promise.all([
      query(`SELECT id, event_title, event_subtype, venue, start_datetime, end_datetime, status FROM college_events WHERE ($1::boolean = TRUE OR status IN ('published','ongoing','completed')) ORDER BY start_datetime ASC LIMIT 200`, [isAdmin]),
      query(`SELECT id, holiday_name, holiday_type, start_date, end_date FROM college_holidays WHERE is_active = TRUE ORDER BY start_date ASC LIMIT 100`),
    ]);
    return { events: events.rows, holidays: holidays.rows };
  },

  async registerStudent(eventId, payload, actor) {
    const stu = await this.resolveStudentEnrollment(actor, null);
    return withTransaction(async (client) => {
      const ev = (await client.query(`SELECT * FROM college_events WHERE id = $1 FOR UPDATE`, [eventId])).rows[0];
      if (!ev || !['published', 'ongoing'].includes(ev.status)) {
        throw ApiError.badRequest('Event is not open for published registration', 'EVENT_NOT_OPEN');
      }
      if (ev.branch_id && stu.branch_id && Number(ev.branch_id) !== Number(stu.branch_id)) {
        throw ApiError.forbidden('Student branch does not match event eligibility', 'EVENT_INELIGIBLE_BRANCH');
      }
      const now = new Date();
      if (ev.registration_open_at && now < new Date(ev.registration_open_at)) {
        throw ApiError.badRequest('Registration window has not opened yet', 'REGISTRATION_NOT_OPEN');
      }
      if (ev.registration_close_at && now > new Date(ev.registration_close_at)) {
        throw ApiError.badRequest('Registration deadline has closed', 'REGISTRATION_CLOSED');
      }

      const dup = (await client.query(`SELECT 1 FROM event_registrations WHERE event_id = $1 AND student_id = $2 LIMIT 1`, [eventId, stu.student_id])).rows[0];
      if (dup) throw ApiError.conflict('Student is already registered for this event', 'DUPLICATE_EVENT_REGISTRATION');

      if (ev.max_participants) {
        const cnt = (await client.query(`SELECT COUNT(*)::int AS cnt FROM event_registrations WHERE event_id = $1 AND status NOT IN ('rejected','cancelled')`, [eventId])).rows[0].cnt;
        if (cnt >= Number(ev.max_participants)) {
          throw ApiError.conflict(`Event participant capacity (${ev.max_participants}) is full`, 'EVENT_CAPACITY_FULL');
        }
      }

      const initRegStatus = ev.requires_parent_consent ? 'pending' : 'approved';
      const reg = (
        await client.query(
          `INSERT INTO event_registrations (event_id, student_id, enrollment_id, branch_id, section_id, participation_mode, team_id, contact_phone, document_url, notes, status)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING *`,
          [eventId, stu.student_id, stu.enrollment_id, stu.branch_id, stu.section_id, payload.participationMode || 'individual', payload.teamId || null, payload.contactPhone || null, payload.documentUrl || null, payload.notes || null, initRegStatus]
        )
      ).rows[0];

      await logAudit(client, { actorId: actor.id, actorRole: 'student', eventId, action: 'STUDENT_REGISTER', details: { studentId: stu.student_id, status: initRegStatus } });
      return reg;
    });
  },

  async createTeam(eventId, payload, actor) {
    const stu = await this.resolveStudentEnrollment(actor, null);
    return withTransaction(async (client) => {
      const ev = (await client.query(`SELECT * FROM college_events WHERE id = $1 FOR UPDATE`, [eventId])).rows[0];
      if (!ev || !['published', 'ongoing'].includes(ev.status)) throw ApiError.badRequest('Event not open for team registration');
      if (ev.registration_type === 'individual') throw ApiError.badRequest('This event accepts individual participation only', 'INDIVIDUAL_ONLY_EVENT');

      const allMembers = Array.from(new Set([stu.student_id, ...(payload.memberStudentIds || [])]));
      if (ev.max_team_size && allMembers.length > Number(ev.max_team_size)) {
        throw ApiError.badRequest(`Team exceeds maximum allowed size (${ev.max_team_size})`, 'TEAM_SIZE_EXCEEDED');
      }

      const team = (
        await client.query(
          `INSERT INTO event_teams (event_id, team_name, leader_student_id, status, created_by_user_id)
           VALUES ($1,$2,$3,'pending',$4) RETURNING *`,
          [eventId, payload.teamName, stu.student_id, actor.id]
        )
      ).rows[0];

      for (const mId of allMembers) {
        await client.query(
          `INSERT INTO event_team_members (team_id, event_id, student_id, role_in_team)
           VALUES ($1,$2,$3,$4)`,
          [team.id, eventId, mId, mId === stu.student_id ? 'Leader' : 'Member']
        );
      }
      return { team, memberCount: allMembers.length };
    });
  },

  async submitParentConsent(eventId, payload, actor) {
    const link = await this.resolveStudentEnrollment(actor, payload.studentId);
    const par = (await query('SELECT id FROM parent_profiles WHERE user_id = $1 LIMIT 1', [actor.id])).rows[0];
    if (!par) throw ApiError.forbidden('Parent profile missing');

    return withTransaction(async (client) => {
      const con = (
        await client.query(
          `INSERT INTO educational_visit_consents (event_id, student_id, parent_id, consent_status, emergency_contact, remarks, responded_at)
           VALUES ($1,$2,$3,$4,$5,$6,CURRENT_TIMESTAMP)
           ON CONFLICT (event_id, student_id, parent_id) DO UPDATE
             SET consent_status = EXCLUDED.consent_status, emergency_contact = EXCLUDED.emergency_contact, remarks = EXCLUDED.remarks, responded_at = CURRENT_TIMESTAMP
           RETURNING *`,
          [eventId, link.student_id, par.id, payload.consentStatus, payload.emergencyContact || null, payload.remarks || null]
        )
      ).rows[0];

      await client.query(
        `UPDATE event_registrations SET status = $3 WHERE event_id = $1 AND student_id = $2`,
        [eventId, link.student_id, payload.consentStatus === 'granted' ? 'approved' : 'rejected']
      );
      return con;
    });
  },
};
