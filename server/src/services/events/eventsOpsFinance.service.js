import { query, withTransaction } from '../../database/index.js';
import { ApiError } from '../../utils/apiError.js';
import { EventsCoreService } from './eventsCore.service.js';

const isExecutive = (role) => ['chairman', 'super_admin', 'principal'].includes(String(role || '').toLowerCase());
const isChairman = (role) => ['chairman', 'super_admin'].includes(String(role || '').toLowerCase());

export const EventsOpsFinanceService = {
  // 1. Coordinators, Sessions, Tasks, Registrations & Teams Lists
  async assignCoordinator(eventId, { userId, responsibility }, actor) {
    if (!isExecutive(actor?.role)) throw ApiError.forbidden('Only Principal or Chairman may assign event coordinators');
    const fac = (await query('SELECT id FROM faculty_profiles WHERE user_id = $1 LIMIT 1', [userId])).rows[0];
    return (
      await query(
        `INSERT INTO event_coordinator_assignments (event_id, user_id, faculty_id, responsibility, assigned_by)
         VALUES ($1,$2,$3,$4,$5)
         ON CONFLICT (event_id, user_id, responsibility) DO UPDATE SET status = 'ACTIVE' RETURNING *`,
        [eventId, userId, fac?.id || null, responsibility, actor.id]
      )
    ).rows[0];
  },

  async listRegistrations({ eventId = null } = {}, actor) {
    const role = String(actor?.role || '').toLowerCase();
    if (role === 'accountant') throw ApiError.forbidden('Accountant does not have access to private student participant rosters');
    if (role === 'student' || role === 'parent') {
      const stu = await EventsCoreService.resolveStudentEnrollment(actor, null);
      return (
        await query(
          `SELECT er.*, ce.event_title, ce.start_datetime, ce.venue, et.team_name
           FROM event_registrations er
           JOIN college_events ce ON ce.id = er.event_id
           LEFT JOIN event_teams et ON et.id = er.team_id
           WHERE er.student_id = $1 ORDER BY er.registered_at DESC LIMIT 120`,
          [stu.student_id]
        )
      ).rows;
    }
    return (
      await query(
        `SELECT er.*, ce.event_title, sp.admission_number, TRIM(CONCAT(sp.first_name,' ',sp.last_name)) AS student_name,
                b.code AS branch_code, s.code AS section_code, et.team_name
         FROM event_registrations er
         JOIN college_events ce ON ce.id = er.event_id
         JOIN student_profiles sp ON sp.id = er.student_id
         LEFT JOIN branches b ON b.id = er.branch_id
         LEFT JOIN sections s ON s.id = er.section_id
         LEFT JOIN event_teams et ON et.id = er.team_id
         WHERE ($1::uuid IS NULL OR er.event_id = $1) ORDER BY er.registered_at DESC LIMIT 200`,
        [eventId || null]
      )
    ).rows;
  },

  async addSession(eventId, payload, actor) {
    if (!isExecutive(actor?.role) && String(actor?.role).toLowerCase() !== 'faculty') throw ApiError.forbidden('Unauthorized');
    return (
      await query(
        `INSERT INTO event_schedule_sessions (event_id, session_order, session_title, description, start_datetime, end_datetime, venue_label, speaker_or_lead)
         VALUES ($1,$2,$3,$4,$5::timestamptz,$6::timestamptz,$7,$8) RETURNING *`,
        [eventId, payload.sessionOrder, payload.sessionTitle, payload.description || null, payload.startDatetime, payload.endDatetime, payload.venueLabel || null, payload.speakerOrLead || null]
      )
    ).rows[0];
  },

  async listTasks({ eventId = null } = {}) {
    return (
      await query(
        `SELECT t.*, ce.event_title, u.email AS assignee_email FROM event_tasks t
         JOIN college_events ce ON ce.id = t.event_id
         LEFT JOIN users u ON u.id = t.assigned_to_user_id
         WHERE ($1::uuid IS NULL OR t.event_id = $1) ORDER BY t.created_at DESC LIMIT 150`,
        [eventId || null]
      )
    ).rows;
  },

  async createTask(eventId, payload, actor) {
    if (!isExecutive(actor?.role) && String(actor?.role).toLowerCase() !== 'faculty') throw ApiError.forbidden('Unauthorized');
    return (
      await query(
        `INSERT INTO event_tasks (event_id, task_title, description, assigned_to_user_id, due_date, priority, created_by)
         VALUES ($1,$2,$3,$4,$5::date,$6,$7) RETURNING *`,
        [eventId, payload.taskTitle, payload.description || null, payload.assignedToUserId || null, payload.dueDate || null, payload.priority, actor.id]
      )
    ).rows[0];
  },

  async updateTaskStatus(taskId, payload) {
    return (
      await query(`UPDATE event_tasks SET status = $2, completion_notes = COALESCE($3, completion_notes) WHERE id = $1 RETURNING *`, [taskId, payload.status, payload.completionNotes || null])
    ).rows[0];
  },

  // 2. Sports Tournaments & Score Correction History
  async listTournaments() {
    return (
      await query(
        `SELECT st.*, ce.event_title,
                (SELECT COALESCE(json_agg(m ORDER BY m.match_datetime ASC), '[]'::json) FROM sports_matches m WHERE m.tournament_id = st.id) AS matches
         FROM sports_tournaments st JOIN college_events ce ON ce.id = st.event_id ORDER BY st.created_at DESC LIMIT 60`
      )
    ).rows;
  },

  async createTournament(payload, actor) {
    if (!isExecutive(actor?.role) && String(actor?.role).toLowerCase() !== 'faculty') throw ApiError.forbidden('Unauthorized');
    return (
      await query(`INSERT INTO sports_tournaments (event_id, sport_name, tournament_format) VALUES ($1,$2,$3) RETURNING *`, [payload.eventId, payload.sportName, payload.tournamentFormat])
    ).rows[0];
  },

  async createMatch(tournamentId, payload, actor) {
    if (!isExecutive(actor?.role) && String(actor?.role).toLowerCase() !== 'faculty') throw ApiError.forbidden('Unauthorized');
    return (
      await query(
        `INSERT INTO sports_matches (tournament_id, round_name, team_a_name, team_b_name, team_a_id, team_b_id, venue_label, match_datetime, official_name)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8::timestamptz,$9) RETURNING *`,
        [tournamentId, payload.roundName, payload.teamAName, payload.teamBName, payload.teamAId || null, payload.teamBId || null, payload.venueLabel || null, payload.matchDatetime, payload.officialName || null]
      )
    ).rows[0];
  },

  async recordMatchScore(matchId, payload, actor) {
    if (!isExecutive(actor?.role) && String(actor?.role).toLowerCase() !== 'faculty') throw ApiError.forbidden('Unauthorized to edit match scores');
    return withTransaction(async (client) => {
      const cur = (await client.query('SELECT * FROM sports_matches WHERE id = $1 FOR UPDATE', [matchId])).rows[0];
      if (!cur) throw ApiError.notFound('Match not found');
      const upd = (
        await client.query(
          `UPDATE sports_matches SET score_a = $2, score_b = $3, winner_name = $4, match_status = $5, updated_by = $6, updated_at = CURRENT_TIMESTAMP WHERE id = $1 RETURNING *`,
          [matchId, payload.scoreA, payload.scoreB, payload.winnerName, payload.matchStatus, actor.id]
        )
      ).rows[0];
      await client.query(
        `INSERT INTO sports_match_score_history (match_id, previous_score_a, previous_score_b, new_score_a, new_score_b, reason, corrected_by)
         VALUES ($1,$2,$3,$4,$5,$6,$7)`,
        [matchId, cur.score_a, cur.score_b, payload.scoreA, payload.scoreB, payload.reason || 'Score recorded', actor.id]
      );
      return upd;
    });
  },

  // 3. Clubs & Membership Approvals
  async listClubs(actor) {
    return (
      await query(
        `SELECT cc.*, TRIM(CONCAT(fp.first_name,' ',fp.last_name)) AS coordinator_name,
                (SELECT COUNT(*)::int FROM club_memberships cm WHERE cm.club_id = cc.id AND cm.status = 'approved') AS member_count,
                (SELECT cm.status FROM club_memberships cm JOIN student_profiles sp ON sp.id = cm.student_id WHERE cm.club_id = cc.id AND sp.user_id = $1 LIMIT 1) AS my_membership_status
         FROM college_clubs cc LEFT JOIN faculty_profiles fp ON fp.id = cc.faculty_coordinator_id WHERE cc.is_active = TRUE ORDER BY cc.name ASC`,
        [actor.id]
      )
    ).rows;
  },

  async createClub(payload, actor) {
    if (!isExecutive(actor?.role) && String(actor?.role).toLowerCase() !== 'faculty') throw ApiError.forbidden('Unauthorized');
    return (
      await query(
        `INSERT INTO college_clubs (code, name, description, faculty_coordinator_id, membership_open, requires_approval, created_by)
         VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
        [payload.code.trim().toUpperCase(), payload.name.trim(), payload.description || null, payload.facultyCoordinatorId || null, payload.membershipOpen, payload.requiresApproval, actor.id]
      )
    ).rows[0];
  },

  async applyClub(clubId, actor) {
    const stu = await EventsCoreService.resolveStudentEnrollment(actor, null);
    const club = (await query('SELECT * FROM college_clubs WHERE id = $1 AND is_active = TRUE', [clubId])).rows[0];
    if (!club || !club.membership_open) throw ApiError.badRequest('Club membership applications are closed');
    const st = club.requires_approval ? 'pending' : 'approved';
    return (
      await query(
        `INSERT INTO club_memberships (club_id, student_id, status) VALUES ($1,$2,$3)
         ON CONFLICT (club_id, student_id) DO UPDATE SET status = EXCLUDED.status RETURNING *`,
        [clubId, stu.student_id, st]
      )
    ).rows[0];
  },

  async reviewClubMembership(membershipId, status, actor) {
    if (!isExecutive(actor?.role) && String(actor?.role).toLowerCase() !== 'faculty') throw ApiError.forbidden('Unauthorized');
    return (
      await query(`UPDATE club_memberships SET status = $2, reviewed_by = $3, reviewed_at = CURRENT_TIMESTAMP WHERE id = $1 RETURNING *`, [membershipId, status, actor.id])
    ).rows[0];
  },

  // 4. Event Attendance, Results & Verifiable Certificates
  async recordAttendance(eventId, { entries }, actor) {
    if (!isExecutive(actor?.role) && String(actor?.role).toLowerCase() !== 'faculty') throw ApiError.forbidden('Unauthorized to record event attendance');
    const saved = [];
    for (const e of entries) {
      const r = (
        await query(
          `INSERT INTO event_attendance_records (event_id, student_id, attendance_status, check_in_method, remarks, recorded_by)
           VALUES ($1,$2,$3,$4,$5,$6)
           ON CONFLICT (event_id, student_id) DO UPDATE SET attendance_status = EXCLUDED.attendance_status, recorded_at = CURRENT_TIMESTAMP RETURNING *`,
          [eventId, e.studentId, e.attendanceStatus, e.checkInMethod, e.remarks || null, actor.id]
        )
      ).rows[0];
      await query(`UPDATE event_registrations SET status = $3 WHERE event_id = $1 AND student_id = $2`, [eventId, e.studentId, e.attendanceStatus === 'present' ? 'attended' : 'absent']);
      saved.push(r);
    }
    return saved;
  },

  async listResults(eventId = null, actor) {
    const isAdmin = isExecutive(actor?.role) || String(actor?.role).toLowerCase() === 'faculty';
    return (
      await query(
        `SELECT er.*, ce.event_title FROM event_results er
         JOIN college_events ce ON ce.id = er.event_id
         WHERE ($1::uuid IS NULL OR er.event_id = $1) AND ($2::boolean = TRUE OR er.status = 'published')
         ORDER BY er.created_at DESC LIMIT 150`,
        [eventId || null, isAdmin]
      )
    ).rows;
  },

  async recordResult(eventId, payload, actor) {
    if (!isExecutive(actor?.role) && String(actor?.role).toLowerCase() !== 'faculty') throw ApiError.forbidden('Unauthorized');
    const cfg = (await query('SELECT require_result_approval FROM event_settings WHERE institution_id = 1 LIMIT 1')).rows[0] || {};
    let st = payload.status || 'draft';
    if (st === 'published' && cfg.require_result_approval && !isExecutive(actor?.role)) st = 'draft';
    return (
      await query(
        `INSERT INTO event_results (event_id, student_id, team_id, participant_name, position_label, score, status, recorded_by, published_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *`,
        [eventId, payload.studentId || null, payload.teamId || null, payload.participantName, payload.positionLabel, payload.score ?? null, st, actor.id, st === 'published' ? new Date() : null]
      )
    ).rows[0];
  },

  async issueCertificate(eventId, { studentId, awardCategory = 'Participation' }, actor) {
    if (!isExecutive(actor?.role) && String(actor?.role).toLowerCase() !== 'faculty') throw ApiError.forbidden('Unauthorized to issue certificates');
    const cfg = (await query('SELECT require_attendance_for_certificate FROM event_settings WHERE institution_id = 1 LIMIT 1')).rows[0] || {};
    if (cfg.require_attendance_for_certificate) {
      const att = (await query(`SELECT 1 FROM event_attendance_records WHERE event_id = $1 AND student_id = $2 AND attendance_status IN ('present','late') LIMIT 1`, [eventId, studentId])).rows[0];
      if (!att) throw ApiError.badRequest('Student must have verified event attendance prior to certificate issuance', 'ATTENDANCE_REQUIRED_FOR_CERT');
    }

    const stu = (await query(`SELECT TRIM(CONCAT(first_name,' ',last_name)) AS full_name FROM student_profiles WHERE id = $1 LIMIT 1`, [studentId])).rows[0];
    if (!stu) throw ApiError.notFound('Student not found');
    const certNo = `CRT-${new Date().getFullYear()}-${String(Date.now()).slice(-7)}`;
    const verCode = `VER-${Math.random().toString(36).slice(2, 10).toUpperCase()}`;

    return (
      await query(
        `INSERT INTO event_certificates (certificate_number, verification_code, event_id, student_id, student_name, award_category, issued_by)
         VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
        [certNo, verCode, eventId, studentId, stu.full_name, awardCategory, actor.id]
      )
    ).rows[0];
  },

  async verifyCertificatePublic(code) {
    const row = (
      await query(
        `SELECT ec.certificate_number, ec.verification_code, ec.student_name, ec.award_category, ec.issued_at, ec.is_revoked,
                ce.event_title, ce.start_datetime
         FROM event_certificates ec
         JOIN college_events ce ON ce.id = ec.event_id
         WHERE ec.certificate_number = $1 OR ec.verification_code = $1 LIMIT 1`,
        [code]
      )
    ).rows[0];
    if (!row) throw ApiError.notFound('Certificate code not found');
    return row;
  },

  async listCertificates(actor) {
    const role = String(actor?.role || '').toLowerCase();
    if (role === 'student' || role === 'parent') {
      const stu = await EventsCoreService.resolveStudentEnrollment(actor, null);
      return (await query(`SELECT ec.*, ce.event_title FROM event_certificates ec JOIN college_events ce ON ce.id = ec.event_id WHERE ec.student_id = $1 ORDER BY ec.issued_at DESC`, [stu.student_id])).rows;
    }
    return (await query(`SELECT ec.*, ce.event_title FROM event_certificates ec JOIN college_events ce ON ce.id = ec.event_id ORDER BY ec.issued_at DESC LIMIT 200`)).rows;
  },

  // 5. Gallery, Event Budget (Expense Integration), Sponsorships, Feedback & Reports
  async listGallery(actor) {
    const isAdmin = isExecutive(actor?.role) || String(actor?.role).toLowerCase() === 'faculty';
    return (
      await query(
        `SELECT gm.*, ce.event_title FROM event_gallery_media gm
         JOIN college_events ce ON ce.id = gm.event_id
         WHERE ($1::boolean = TRUE OR gm.is_published = TRUE)
         ORDER BY gm.created_at DESC LIMIT 120`,
        [isAdmin]
      )
    ).rows;
  },

  async uploadGalleryMedia(eventId, payload, actor) {
    if (!isExecutive(actor?.role) && String(actor?.role).toLowerCase() !== 'faculty') throw ApiError.forbidden('Unauthorized');
    return (
      await query(
        `INSERT INTO event_gallery_media (event_id, media_type, file_url, caption, consent_verified, is_published, uploaded_by)
         VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
        [eventId, payload.mediaType, payload.fileUrl, payload.caption || null, Boolean(payload.consentVerified), Boolean(payload.isPublished), actor.id]
      )
    ).rows[0];
  },

  async listBudgets() {
    return (
      await query(
        `SELECT bp.*, ce.event_title, er.request_number, er.approval_status AS expense_status, er.payment_status AS expense_payment_status, er.approved_amount, er.estimated_amount AS requested_amount, er.paid_amount
         FROM event_budget_proposals bp
         JOIN college_events ce ON ce.id = bp.event_id
         LEFT JOIN expense_requests er ON er.id = bp.expense_request_id
         ORDER BY bp.created_at DESC LIMIT 150`
      )
    ).rows;
  },

  async createBudgetProposal(payload, actor) {
    if (!isExecutive(actor?.role) && String(actor?.role).toLowerCase() !== 'faculty') throw ApiError.forbidden('Unauthorized');
    return (
      await query(
        `INSERT INTO event_budget_proposals (event_id, category, description, estimated_amount, status, proposed_by)
         VALUES ($1,$2,$3,$4,'proposed',$5) RETURNING *`,
        [payload.eventId, payload.category, payload.description || null, payload.estimatedAmount, actor.id]
      )
    ).rows[0];
  },

  async actOnBudget(proposalId, payload, actor) {
    const role = String(actor?.role || '').toLowerCase();
    if (!isExecutive(role)) throw ApiError.forbidden('Only Principal or Chairman may approve/link event budgets');

    return withTransaction(async (client) => {
      const bp = (await client.query(`SELECT bp.*, ce.event_title, ce.branch_id, ce.academic_year_id FROM event_budget_proposals bp JOIN college_events ce ON ce.id = bp.event_id WHERE bp.id = $1 FOR UPDATE`, [proposalId])).rows[0];
      if (!bp) throw ApiError.notFound('Budget proposal not found');

      if (payload.action === 'LINK_EXPENSE') {
        if (!isChairman(role)) throw ApiError.forbidden('Chairman financial approval required to submit expense request');
        if (bp.expense_request_id) throw ApiError.conflict('Expense request already linked to this budget line (duplicate prevented)', 'DUPLICATE_EXPENSE_LINK');

        const expCat = payload.expenseCategoryId || (await client.query('SELECT id FROM expense_categories ORDER BY id ASC LIMIT 1')).rows[0]?.id;
        const reqNo = `EXP-EVT-${String(Date.now()).slice(-7)}`;
        const er = (
          await client.query(
            `INSERT INTO expense_requests (request_number, title, description, expense_type, category_id, academic_year_id, branch_id, requested_by, estimated_amount, approved_amount, approval_status, approved_by, approved_at)
             VALUES ($1,$2,$3,'one_time',$4,$5,$6,$7,$8,$8,'approved',$7,CURRENT_TIMESTAMP) RETURNING *`,
            [reqNo, `${bp.event_title} — ${bp.category}`, bp.description || bp.category, expCat, bp.academic_year_id || null, payload.branchId || bp.branch_id || null, actor.id, bp.estimated_amount]
          )
        ).rows[0];

        return (
          await client.query(`UPDATE event_budget_proposals SET status = 'expense_submitted', expense_request_id = $2, approved_by = $3 WHERE id = $1 RETURNING *`, [proposalId, er.id, actor.id])
        ).rows[0];
      }

      const nextStatus = payload.action === 'APPROVE' ? 'approved' : payload.action === 'REJECT' ? 'rejected' : 'principal_reviewed';
      return (
        await client.query(`UPDATE event_budget_proposals SET status = $2::text, approved_by = CASE WHEN $2::text = 'approved' THEN $3::uuid ELSE approved_by END WHERE id = $1 RETURNING *`, [proposalId, nextStatus, actor.id])
      ).rows[0];
    });
  },

  async listSponsorships(actor) {
    const exec = isExecutive(actor?.role) || String(actor?.role).toLowerCase() === 'accountant';
    const rows = (await query(`SELECT es.*, ce.event_title FROM event_sponsorships es JOIN college_events ce ON ce.id = es.event_id ORDER BY es.created_at DESC LIMIT 120`)).rows;
    return exec ? rows : rows.map((r) => ({ ...r, confidential_agreement_notes: null }));
  },

  async createSponsorship(payload, actor) {
    if (!isExecutive(actor?.role)) throw ApiError.forbidden('Only Chairman or Principal may record sponsorships');
    return (
      await query(
        `INSERT INTO event_sponsorships (event_id, sponsor_name, sponsor_category, contribution_type, amount, recognition_commitments, confidential_agreement_notes, recorded_by)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
        [payload.eventId, payload.sponsorName, payload.sponsorCategory, payload.contributionType, payload.amount, payload.recognitionCommitments || null, payload.confidentialAgreementNotes || null, actor.id]
      )
    ).rows[0];
  },

  async submitFeedback(eventId, payload, actor) {
    return (
      await query(
        `INSERT INTO event_feedback (event_id, participant_user_id, overall_rating, organization_rating, venue_rating, content_rating, suggestions)
         VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
        [eventId, actor.id, payload.overallRating, payload.organizationRating, payload.venueRating, payload.contentRating, payload.suggestions || null]
      )
    ).rows[0];
  },

  async listFeedback(eventId = null, actor) {
    if (!isExecutive(actor?.role) && String(actor?.role).toLowerCase() !== 'faculty') {
      return (
        await query(`SELECT ef.event_id, ce.event_title, COUNT(*)::int AS responses, ROUND(AVG(overall_rating)::numeric,2) AS avg_overall FROM event_feedback ef JOIN college_events ce ON ce.id = ef.event_id WHERE ($1::uuid IS NULL OR ef.event_id = $1) GROUP BY ef.event_id, ce.event_title`, [eventId || null])
      ).rows;
    }
    return (
      await query(`SELECT ef.*, ce.event_title FROM event_feedback ef JOIN college_events ce ON ce.id = ef.event_id WHERE ($1::uuid IS NULL OR ef.event_id = $1) ORDER BY ef.created_at DESC LIMIT 150`, [eventId || null])
    ).rows;
  },

  async generateReport(type = 'event_summary') {
    switch (type) {
      case 'branch_participation':
        return (
          await query(
            `SELECT b.code AS branch_code, b.name AS branch_name, COUNT(er.id)::int AS registrations
             FROM branches b LEFT JOIN event_registrations er ON er.branch_id = b.id AND er.status NOT IN ('rejected','cancelled')
             WHERE b.is_deleted = FALSE GROUP BY b.id ORDER BY b.display_order ASC`
          )
        ).rows;
      case 'event_budget':
        return this.listBudgets();
      case 'certificate_generation':
        return (await query(`SELECT ce.event_title, COUNT(ec.id)::int AS certificates_issued FROM college_events ce LEFT JOIN event_certificates ec ON ec.event_id = ce.id GROUP BY ce.id ORDER BY ce.start_datetime DESC LIMIT 100`)).rows;
      case 'venue_utilization':
        return (await query(`SELECT ev.name AS venue_name, ev.capacity, COUNT(evb.id)::int AS bookings FROM event_venues ev LEFT JOIN event_venue_bookings evb ON evb.venue_id = ev.id AND evb.booking_status <> 'cancelled' GROUP BY ev.id ORDER BY bookings DESC`)).rows;
      default:
        return (
          await query(
            `SELECT ce.event_code, ce.event_title, ce.event_subtype, ce.status, ce.start_datetime,
                    COUNT(DISTINCT er.id)::int AS registrations, COUNT(DISTINCT ear.id)::int AS attended
             FROM college_events ce
             LEFT JOIN event_registrations er ON er.event_id = ce.id AND er.status NOT IN ('rejected','cancelled')
             LEFT JOIN event_attendance_records ear ON ear.event_id = ce.id AND ear.attendance_status = 'present'
             GROUP BY ce.id ORDER BY ce.start_datetime DESC LIMIT 150`
          )
        ).rows;
    }
  },

  async updateSettings(payload, actor) {
    if (!isChairman(actor?.role)) throw ApiError.forbidden('Only Chairman may change event policies');
    return (
      await query(
        `UPDATE event_settings
         SET require_event_approval = COALESCE($1, require_event_approval),
             require_result_approval = COALESCE($2, require_result_approval),
             require_attendance_for_certificate = COALESCE($3, require_attendance_for_certificate),
             allow_single_feedback_only = COALESCE($4, allow_single_feedback_only),
             updated_by = $5, updated_at = CURRENT_TIMESTAMP WHERE institution_id = 1 RETURNING *`,
        [payload.requireEventApproval ?? null, payload.requireResultApproval ?? null, payload.requireAttendanceForCertificate ?? null, payload.allowSingleFeedbackOnly ?? null, actor.id]
      )
    ).rows[0];
  },

  async listActivityLogs() {
    return (await query(`SELECT eal.*, u.email AS actor_email FROM event_activity_logs eal LEFT JOIN users u ON u.id = eal.actor_user_id ORDER BY eal.created_at DESC LIMIT 200`)).rows;
  },
};
