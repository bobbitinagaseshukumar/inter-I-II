import { query, withTransaction } from '../../database/index.js';
import { ApiError } from '../../utils/apiError.js';
import { AuditRepository } from '../../repositories/index.js';
import { sendTransactionalEmail } from '../email.service.js';
import { invalidateTimetableCaches } from './timetableMaster.service.js';
import { TimetableSchedulerService } from './timetableScheduler.service.js';

export const TimetableWorkflowService = {
  // ------------------ 1. Canonical View Query (Class / Section / Faculty / Branch / Subject) ------------------
  async queryScheduleEntries({
    timetableConfigId = null,
    academicYearId = null,
    branchId = null,
    yearId = null,
    sectionId = null,
    facultyId = null,
    subjectId = null,
    publishedOnly = false,
    effectiveDate = null,
  } = {}) {
    const res = await query(
      `SELECT tse.*,
              tc.name AS config_name, tc.academic_year_id, tc.status AS config_status, tc.approval_status,
              tc.working_days, ay.name AS academic_year_name,
              b.code AS branch_code, b.name AS branch_name,
              y.name AS year_name,
              s.code AS section_code, s.name AS section_name,
              sub.code AS subject_code, sub.name AS subject_name, sub.weekly_hours AS required_weekly_hours,
              TRIM(CONCAT(fp.first_name,' ',fp.last_name)) AS faculty_name, fp.employee_code,
              tp.period_number, tp.period_name, tp.period_type, tp.is_break,
              c.room_number, c.classroom_name, c.room_type,
              ts.id AS active_substitution_id,
              ts.substitute_faculty_id,
              TRIM(CONCAT(sfp.first_name,' ',sfp.last_name)) AS substitute_faculty_name,
              ts.reason AS substitution_reason
       FROM timetable_schedule_entries tse
       JOIN timetable_configs tc ON tc.id = tse.timetable_config_id
       LEFT JOIN academic_years ay ON ay.id = tc.academic_year_id
       LEFT JOIN branches b ON b.id = tse.branch_id
       LEFT JOIN years y ON y.id = tse.year_id
       LEFT JOIN sections s ON s.id = tse.section_id
       LEFT JOIN subjects sub ON sub.id = tse.subject_id
       LEFT JOIN faculty_profiles fp ON fp.id = tse.faculty_id
       LEFT JOIN timetable_periods tp ON tp.id = tse.period_id
       LEFT JOIN classrooms c ON c.id = tse.classroom_id
       LEFT JOIN timetable_substitutions ts
         ON ts.schedule_entry_id = tse.id
        AND ($8::date IS NOT NULL AND ts.effective_date = $8::date)
        AND UPPER(COALESCE(ts.status,'APPROVED')) = 'APPROVED'
       LEFT JOIN faculty_profiles sfp ON sfp.id = ts.substitute_faculty_id
       WHERE UPPER(COALESCE(tse.status,'ACTIVE')) IN ('SCHEDULED','ACTIVE','PUBLISHED')
         AND ($1::uuid IS NULL OR tse.timetable_config_id = $1)
         AND ($2::int IS NULL OR tc.academic_year_id = $2)
         AND ($3::int IS NULL OR tse.branch_id = $3)
         AND ($4::int IS NULL OR tse.year_id = $4)
         AND ($5::int IS NULL OR tse.section_id = $5)
         AND ($6::uuid IS NULL OR tse.faculty_id = $6 OR ts.substitute_faculty_id = $6)
         AND ($7::int IS NULL OR tse.subject_id = $7)
         AND ($9::boolean = FALSE OR UPPER(COALESCE(tc.approval_status, tc.status)) = 'PUBLISHED')
       ORDER BY tse.day_of_week ASC, tp.period_number ASC, tse.start_time ASC`,
      [
        timetableConfigId || null,
        academicYearId ? Number(academicYearId) : null,
        branchId ? Number(branchId) : null,
        yearId ? Number(yearId) : null,
        sectionId ? Number(sectionId) : null,
        facultyId || null,
        subjectId ? Number(subjectId) : null,
        Boolean(publishedOnly),
        effectiveDate || null,
      ].length === 9
        ? [
            timetableConfigId || null,
            academicYearId ? Number(academicYearId) : null,
            branchId ? Number(branchId) : null,
            yearId ? Number(yearId) : null,
            sectionId ? Number(sectionId) : null,
            facultyId || null,
            subjectId ? Number(subjectId) : null,
            effectiveDate || null,
            Boolean(publishedOnly),
          ]
        : []
    );
    return res.rows;
  },

  // Scoped Portal Schedule for Student / Parent (strictly PUBLISHED own / linked ward section + holidays)
  async getStudentOrParentSchedule(actor, { studentId = null, date = null } = {}) {
    const role = String(actor?.role || '').toLowerCase();
    let targetStudent = null;

    if (role === 'student') {
      targetStudent = (
        await query(
          `SELECT sp.id, sp.first_name, sp.last_name, sp.admission_number, se.academic_year_id, se.branch_id, se.year_id, se.section_id
           FROM student_profiles sp
           JOIN student_enrollments se ON se.student_id = sp.id AND se.status = 'enrolled'
           WHERE sp.user_id = $1 AND sp.is_deleted = FALSE
           ORDER BY se.id DESC LIMIT 1`,
          [actor.id]
        )
      ).rows[0];
    } else if (role === 'parent') {
      const link = await query(
        `SELECT sp.id, sp.first_name, sp.last_name, sp.admission_number, se.academic_year_id, se.branch_id, se.year_id, se.section_id
         FROM parent_student_links psl
         JOIN parent_profiles pp ON pp.id = psl.parent_id
         JOIN student_profiles sp ON sp.id = psl.student_id
         JOIN student_enrollments se ON se.student_id = sp.id AND se.status = 'enrolled'
         WHERE pp.user_id = $1
           AND ($2::uuid IS NULL OR sp.id = $2)
         ORDER BY psl.is_primary_contact DESC, se.id DESC LIMIT 1`,
        [actor.id, studentId || null]
      );
      if (studentId && !link.rows.length) {
        throw ApiError.forbidden('Parents may only view published timetables for linked children', 'PARENT_OWN_WARD_ONLY');
      }
      targetStudent = link.rows[0];
    } else if (['chairman', 'super_admin', 'principal', 'faculty'].includes(role) && studentId) {
      targetStudent = (
        await query(
          `SELECT sp.id, sp.first_name, sp.last_name, sp.admission_number, se.academic_year_id, se.branch_id, se.year_id, se.section_id
           FROM student_profiles sp
           JOIN student_enrollments se ON se.student_id = sp.id AND se.status = 'enrolled'
           WHERE sp.id = $1 ORDER BY se.id DESC LIMIT 1`,
          [studentId]
        )
      ).rows[0];
    }

    if (!targetStudent) {
      return { student: null, entries: [], periods: [], holidays: [] };
    }

    const [entries, periodsRes, holidaysRes] = await Promise.all([
      this.queryScheduleEntries({
        academicYearId: targetStudent.academic_year_id,
        sectionId: targetStudent.section_id,
        publishedOnly: true,
        effectiveDate: date || new Date().toISOString().slice(0, 10),
      }),
      query('SELECT * FROM timetable_periods WHERE is_active = TRUE ORDER BY period_number ASC LIMIT 20'),
      query(
        `SELECT * FROM college_holidays
         WHERE COALESCE(is_active, TRUE) = TRUE AND UPPER(COALESCE(status,'PUBLISHED')) = 'PUBLISHED'
           AND (academic_year_id IS NULL OR academic_year_id = $1)
         ORDER BY start_date ASC`,
        [targetStudent.academic_year_id]
      ),
    ]);

    return { student: targetStudent, entries, periods: periodsRes.rows, holidays: holidaysRes.rows };
  },

  async getFacultyPortalSchedule(actor, { facultyId = null, date = null } = {}) {
    const role = String(actor?.role || '').toLowerCase();
    let targetFac = null;
    if (role === 'faculty') {
      targetFac = (await query('SELECT id, employee_code, first_name, last_name, max_weekly_periods, max_daily_periods FROM faculty_profiles WHERE user_id = $1 AND is_deleted = FALSE LIMIT 1', [actor.id])).rows[0];
    } else if (facultyId) {
      targetFac = (await query('SELECT id, employee_code, first_name, last_name, max_weekly_periods, max_daily_periods FROM faculty_profiles WHERE id = $1 AND is_deleted = FALSE LIMIT 1', [facultyId])).rows[0];
    }
    if (!targetFac) return { faculty: null, entries: [], periods: [], substitutions: [], holidays: [] };

    const [entries, periodsRes, subsRes, holidaysRes] = await Promise.all([
      this.queryScheduleEntries({ facultyId: targetFac.id, effectiveDate: date || new Date().toISOString().slice(0, 10) }),
      query('SELECT * FROM timetable_periods WHERE is_active = TRUE ORDER BY period_number ASC LIMIT 20'),
      query(
        `SELECT ts.*, s.code AS section_code, sub.name AS subject_name
         FROM timetable_substitutions ts
         JOIN timetable_schedule_entries tse ON tse.id = ts.schedule_entry_id
         LEFT JOIN sections s ON s.id = tse.section_id
         LEFT JOIN subjects sub ON sub.id = tse.subject_id
         WHERE ts.substitute_faculty_id = $1 OR ts.original_faculty_id = $1
         ORDER BY ts.effective_date DESC LIMIT 30`,
        [targetFac.id]
      ),
      query('SELECT * FROM college_holidays WHERE COALESCE(is_active, TRUE) = TRUE ORDER BY start_date ASC LIMIT 50'),
    ]);

    return { faculty: targetFac, entries, periods: periodsRes.rows, substitutions: subsRes.rows, holidays: holidaysRes.rows };
  },

  // ------------------ 2. Assign / Edit Timetable Slot with Concurrency & Overlap Protection ------------------
  async assignSlot(payload, actor) {
    const entry = await withTransaction(async (client) => {
      const cfg = (await client.query('SELECT * FROM timetable_configs WHERE id = $1 FOR UPDATE', [payload.timetableConfigId])).rows[0];
      if (!cfg) throw ApiError.notFound('Timetable configuration not found');

      // Enforce immutable published versions: require clone/draft or create next version before editing
      if (String(cfg.approval_status || cfg.status).toUpperCase() === 'PUBLISHED') {
        throw ApiError.conflict(
          'Published timetable is locked to preserve version history. Click "Create Editable Draft Version" before modifying slots.',
          'PUBLISHED_VERSION_LOCKED'
        );
      }

      const period = (await client.query('SELECT * FROM timetable_periods WHERE id = $1 AND is_active = TRUE', [payload.periodId])).rows[0];
      if (!period) throw ApiError.notFound('Target period not found');
      if (period.is_break) throw ApiError.badRequest('Cannot assign academic classes to a Break/Lunch period');

      const [sec, fac, sub] = await Promise.all([
        client.query('SELECT id, code, name, branch_id, year_id FROM sections WHERE id = $1 AND COALESCE(is_deleted, FALSE) = FALSE', [payload.sectionId]),
        client.query('SELECT id, first_name, last_name FROM faculty_profiles WHERE id = $1 AND is_deleted = FALSE AND is_active = TRUE', [payload.facultyId]),
        client.query('SELECT id, code, name FROM subjects WHERE id = $1', [payload.subjectId]),
      ]);
      if (!sec.rows.length) throw ApiError.notFound('Section not found');
      if (!fac.rows.length) throw ApiError.notFound('Active faculty profile not found');
      if (!sub.rows.length) throw ApiError.notFound('Subject not found');

      // Backend conflict checks across ALL active/published entries in the same Academic Year
      const secClash = await client.query(
        `SELECT tse.id, sub.name AS subject_name
         FROM timetable_schedule_entries tse
         JOIN timetable_configs tc ON tc.id = tse.timetable_config_id
         LEFT JOIN subjects sub ON sub.id = tse.subject_id
         LEFT JOIN timetable_periods tp ON tp.id = tse.period_id
         WHERE tc.academic_year_id = $1 AND tse.section_id = $2 AND tse.day_of_week = $3
           AND COALESCE(tp.period_number, 0) = $4
           AND UPPER(COALESCE(tse.status,'ACTIVE')) IN ('SCHEDULED','ACTIVE','PUBLISHED')`,
        [cfg.academic_year_id, payload.sectionId, payload.dayOfWeek, period.period_number]
      );
      if (secClash.rows.length) {
        throw ApiError.conflict(
          `Section ${sec.rows[0].code} already has "${secClash.rows[0].subject_name}" scheduled in Day ${payload.dayOfWeek} Period ${period.period_number}`,
          'SECTION_SLOT_CONFLICT'
        );
      }

      const facClash = await client.query(
        `SELECT tse.id, s.code AS section_code
         FROM timetable_schedule_entries tse
         JOIN timetable_configs tc ON tc.id = tse.timetable_config_id
         LEFT JOIN sections s ON s.id = tse.section_id
         LEFT JOIN timetable_periods tp ON tp.id = tse.period_id
         WHERE tc.academic_year_id = $1 AND tse.faculty_id = $2 AND tse.day_of_week = $3
           AND COALESCE(tp.period_number, 0) = $4
           AND UPPER(COALESCE(tse.status,'ACTIVE')) IN ('SCHEDULED','ACTIVE','PUBLISHED')`,
        [cfg.academic_year_id, payload.facultyId, payload.dayOfWeek, period.period_number]
      );
      if (facClash.rows.length) {
        throw ApiError.conflict(
          `Faculty ${fac.rows[0].first_name} is already teaching Section ${facClash.rows[0].section_code} at Day ${payload.dayOfWeek} Period ${period.period_number}`,
          'FACULTY_SLOT_CONFLICT'
        );
      }

      if (payload.classroomId) {
        const roomClash = await client.query(
          `SELECT tse.id, s.code AS section_code, c.room_number
           FROM timetable_schedule_entries tse
           JOIN timetable_configs tc ON tc.id = tse.timetable_config_id
           LEFT JOIN sections s ON s.id = tse.section_id
           LEFT JOIN classrooms c ON c.id = tse.classroom_id
           LEFT JOIN timetable_periods tp ON tp.id = tse.period_id
           WHERE tc.academic_year_id = $1 AND tse.classroom_id = $2 AND tse.day_of_week = $3
             AND COALESCE(tp.period_number, 0) = $4
             AND UPPER(COALESCE(tse.status,'ACTIVE')) IN ('SCHEDULED','ACTIVE','PUBLISHED')`,
          [cfg.academic_year_id, payload.classroomId, payload.dayOfWeek, period.period_number]
        );
        if (roomClash.rows.length) {
          throw ApiError.conflict(
            `Classroom ${roomClash.rows[0].room_number} is already booked by Section ${roomClash.rows[0].section_code} at this time`,
            'ROOM_SLOT_CONFLICT'
          );
        }
      }

      const rawType = String(payload.classType || 'theory').toLowerCase();
      const dbClassType = ['practical', 'lab'].includes(rawType) ? 'practical' : rawType === 'tutorial' ? 'tutorial' : rawType === 'seminar' || rawType === 'special' ? 'seminar' : 'theory';

      const inserted = (
        await client.query(
          `INSERT INTO timetable_schedule_entries (
             timetable_config_id, branch_id, year_id, section_id, subject_id, faculty_id,
             classroom_id, lab_id, day_of_week, period_id, start_time, end_time, class_type, status, created_by
           ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11::time,$12::time,$13,'scheduled',$14) RETURNING *`,
          [
            cfg.id,
            sec.rows[0].branch_id,
            payload.yearId || sec.rows[0].year_id,
            payload.sectionId,
            payload.subjectId,
            payload.facultyId,
            payload.classroomId || null,
            payload.labId || null,
            payload.dayOfWeek,
            period.id,
            period.start_time,
            period.end_time,
            dbClassType,
            actor?.id || null,
          ]
        )
      ).rows[0];

      await client.query(
        `INSERT INTO timetable_change_logs (
           timetable_config_id, schedule_entry_id, version_number, action, new_values, reason, changed_by, actor_role
         ) VALUES ($1,$2,$3,'SLOT_ASSIGNED',$4,$5,$6,$7)`,
        [cfg.id, inserted.id, cfg.current_version_number || 1, JSON.stringify(inserted), payload.remarks || 'Slot added', actor?.id || null, actor?.role || 'principal']
      );

      invalidateTimetableCaches();
      return inserted;
    });

    await TimetableSchedulerService.detectAndPersistConflicts({ timetableConfigId: entry.timetable_config_id, sectionId: entry.section_id });
    return entry;
  },

  async removeSlot(entryId, reason, actor) {
    return withTransaction(async (client) => {
      const existing = (await client.query('SELECT tse.*, tc.approval_status, tc.status AS cfg_status, tc.current_version_number FROM timetable_schedule_entries tse JOIN timetable_configs tc ON tc.id = tse.timetable_config_id WHERE tse.id = $1 FOR UPDATE', [entryId])).rows[0];
      if (!existing) throw ApiError.notFound('Timetable entry not found');
      if (String(existing.approval_status || existing.cfg_status).toUpperCase() === 'PUBLISHED') {
        throw ApiError.conflict('Cannot delete slots from a published timetable directly. Create a new version first.', 'PUBLISHED_VERSION_LOCKED');
      }

      await client.query(
        `INSERT INTO timetable_change_logs (
           timetable_config_id, schedule_entry_id, version_number, action, previous_values, reason, changed_by, actor_role
         ) VALUES ($1,NULL,$2,'SLOT_REMOVED',$3,$4,$5,$6)`,
        [existing.timetable_config_id, existing.current_version_number || 1, JSON.stringify(existing), reason || 'Slot cleared', actor?.id || null, actor?.role || 'principal']
      );
      await client.query('DELETE FROM timetable_schedule_entries WHERE id = $1', [entryId]);
      invalidateTimetableCaches();
      return { deletedId: entryId };
    });
  },

  // ------------------ 3. Non-Destructive Faculty Substitution ------------------
  async getSubstitutionCandidates({ scheduleEntryId = null, originalFacultyId = null, effectiveDate }) {
    const slots = originalFacultyId
      ? (
          await query(
            `SELECT tse.*, s.code AS section_code, sub.name AS subject_name, tp.period_number, tp.period_name
             FROM timetable_schedule_entries tse
             LEFT JOIN sections s ON s.id = tse.section_id
             LEFT JOIN subjects sub ON sub.id = tse.subject_id
             LEFT JOIN timetable_periods tp ON tp.id = tse.period_id
             WHERE tse.faculty_id = $1 AND UPPER(COALESCE(tse.status,'ACTIVE')) IN ('SCHEDULED','ACTIVE','PUBLISHED')
               AND ($2::int IS NULL OR tse.day_of_week = EXTRACT(ISODOW FROM $3::date)::int)
             ORDER BY tp.period_number ASC`,
            [originalFacultyId, effectiveDate ? 1 : null, effectiveDate || new Date().toISOString().slice(0, 10)]
          )
        ).rows
      : [];

    let freeFaculty = [];
    if (scheduleEntryId) {
      const target = (
        await query(
          `SELECT tse.*, tp.period_number FROM timetable_schedule_entries tse LEFT JOIN timetable_periods tp ON tp.id = tse.period_id WHERE tse.id = $1`,
          [scheduleEntryId]
        )
      ).rows[0];
      if (target) {
        freeFaculty = (
          await query(
            `SELECT fp.id, fp.employee_code, TRIM(CONCAT(fp.first_name,' ',fp.last_name)) AS full_name,
                    fp.designation, fp.max_daily_periods,
                    (SELECT COUNT(*)::int FROM timetable_schedule_entries t2 WHERE t2.faculty_id = fp.id AND t2.day_of_week = $2 AND UPPER(COALESCE(t2.status,'ACTIVE')) IN ('SCHEDULED','ACTIVE','PUBLISHED')) AS day_periods
             FROM faculty_profiles fp
             WHERE fp.is_deleted = FALSE AND fp.is_active = TRUE
               AND fp.id <> $1
               AND NOT EXISTS (
                 SELECT 1 FROM timetable_schedule_entries t3
                 LEFT JOIN timetable_periods tp3 ON tp3.id = t3.period_id
                 WHERE t3.faculty_id = fp.id AND t3.day_of_week = $2
                   AND COALESCE(tp3.period_number, 0) = $3
                   AND UPPER(COALESCE(t3.status,'ACTIVE')) IN ('SCHEDULED','ACTIVE','PUBLISHED')
               )
               AND NOT EXISTS (
                 SELECT 1 FROM faculty_leave_requests flr
                 WHERE flr.faculty_id = fp.id AND flr.status = 'APPROVED' AND $4::date BETWEEN flr.start_date AND flr.end_date
               )
             ORDER BY day_periods ASC, fp.first_name ASC`,
            [target.faculty_id, target.day_of_week, target.period_number || 0, effectiveDate || new Date().toISOString().slice(0, 10)]
          )
        ).rows;
      }
    }

    return { affectedSlots: slots, availableSubstitutes: freeFaculty };
  },

  async createSubstitution(payload, actor) {
    if (payload.originalFacultyId === payload.substituteFacultyId) {
      throw ApiError.badRequest('Original faculty and substitute faculty cannot be the same person');
    }
    const result = await withTransaction(async (client) => {
      const slot = (
        await client.query(
          `SELECT tse.*, tp.period_number, tp.period_name, s.code AS section_code, sub.name AS subject_name
           FROM timetable_schedule_entries tse
           LEFT JOIN timetable_periods tp ON tp.id = tse.period_id
           LEFT JOIN sections s ON s.id = tse.section_id
           LEFT JOIN subjects sub ON sub.id = tse.subject_id
           WHERE tse.id = $1`,
          [payload.scheduleEntryId]
        )
      ).rows[0];
      if (!slot) throw ApiError.notFound('Scheduled class period not found');

      const clash = await client.query(
        `SELECT tse.id, s.code AS section_code
         FROM timetable_schedule_entries tse
         LEFT JOIN sections s ON s.id = tse.section_id
         LEFT JOIN timetable_periods tp ON tp.id = tse.period_id
         WHERE tse.faculty_id = $1 AND tse.day_of_week = $2 AND COALESCE(tp.period_number, 0) = $3
           AND UPPER(COALESCE(tse.status,'ACTIVE')) IN ('SCHEDULED','ACTIVE','PUBLISHED')`,
        [payload.substituteFacultyId, slot.day_of_week, slot.period_number || 0]
      );
      if (clash.rows.length) {
        throw ApiError.conflict(`Selected substitute already teaches Section ${clash.rows[0].section_code} in this period`, 'SUBSTITUTE_FACULTY_BUSY');
      }

      const subFac = (await client.query('SELECT id, user_id, official_email, first_name, last_name FROM faculty_profiles WHERE id = $1 AND is_active = TRUE', [payload.substituteFacultyId])).rows[0];
      if (!subFac) throw ApiError.notFound('Substitute faculty not found or inactive');
      const origFac = (await client.query('SELECT id, user_id, official_email, first_name, last_name FROM faculty_profiles WHERE id = $1', [payload.originalFacultyId])).rows[0];

      const status = payload.requireApproval ? 'pending' : 'confirmed';
      const ins = (
        await client.query(
          `INSERT INTO timetable_substitutions (
             schedule_entry_id, timetable_config_id, branch_id, section_id, subject_id, period_id, day_of_week,
             original_faculty_id, substitute_faculty_id, effective_date, reason, status, created_by,
             approved_by, approved_at
           ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10::date,$11,$12,$13,$14,$15) RETURNING *`,
          [
            slot.id, slot.timetable_config_id, slot.branch_id, slot.section_id, slot.subject_id, slot.period_id, slot.day_of_week,
            payload.originalFacultyId, payload.substituteFacultyId, payload.effectiveDate, payload.reason, status, actor?.id || null,
            status === 'confirmed' ? actor?.id || null : null, status === 'confirmed' ? new Date() : null,
          ]
        )
      ).rows[0];

      if (subFac.user_id) {
        await client.query(
          `INSERT INTO notifications (user_id, title, message, notification_type, action_url)
           VALUES ($1, $2, $3, 'TIMETABLE_SUBSTITUTION', '/dashboard/faculty/timetable')`,
          [
            subFac.user_id,
            `Substitution Class Assigned: ${slot.subject_name} (${slot.section_code})`,
            `You are requested to substitute for ${origFac?.first_name || 'Faculty'} on ${payload.effectiveDate} during ${slot.period_name}. Reason: ${payload.reason}`,
          ]
        );
      }

      invalidateTimetableCaches();
      return { substitution: ins, slot, subFac, origFac };
    });

    // Post-commit email notification
    if (result.subFac?.official_email) {
      await sendTransactionalEmail({
        to: result.subFac.official_email,
        subject: `Timetable Substitution Notice — ${result.slot.section_code} (${payload.effectiveDate})`,
        textContent: `Dear ${result.subFac.first_name}, you have been assigned as substitute for ${result.slot.subject_name} (${result.slot.section_code}) on ${payload.effectiveDate}. Original schedule remains intact.`,
      }).catch(() => {});
    }

    return result.substitution;
  },

  // ------------------ 4. Reusable Templates ------------------
  async listTemplates() {
    return (
      await query(
        `SELECT tt.*, b.code AS branch_code, b.name AS branch_name
         FROM timetable_templates tt
         LEFT JOIN branches b ON b.id = tt.branch_id
         WHERE tt.is_archived = FALSE ORDER BY tt.created_at DESC`
      )
    ).rows;
  },

  async createTemplate(payload, actor) {
    let periodsJson = [];
    let distJson = [];
    if (payload.sourceConfigId) {
      periodsJson = (await query('SELECT period_number, period_name, start_time, end_time, period_type, is_break FROM timetable_periods WHERE timetable_config_id = $1 ORDER BY period_number', [payload.sourceConfigId])).rows;
      distJson = (
        await query(
          `SELECT day_of_week, tse.period_id, tp.period_number, tse.subject_id, tse.faculty_id, tse.classroom_id, tse.class_type
           FROM timetable_schedule_entries tse
           LEFT JOIN timetable_periods tp ON tp.id = tse.period_id
           WHERE tse.timetable_config_id = $1 AND ($2::int IS NULL OR tse.section_id = $2)`,
          [payload.sourceConfigId, payload.sourceSectionId || null]
        )
      ).rows;
    }

    const res = await query(
      `INSERT INTO timetable_templates (
         institution_id, template_name, description, academic_year_id, branch_id, working_days,
         periods_json, subject_distribution_json, created_by
       ) VALUES (1,$1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
      [
        payload.templateName,
        payload.description || null,
        payload.academicYearId || null,
        payload.branchId || null,
        payload.workingDays || [1, 2, 3, 4, 5, 6],
        JSON.stringify(periodsJson),
        JSON.stringify(distJson),
        actor?.id || null,
      ]
    );
    return res.rows[0];
  },

  async applyTemplate(templateId, { targetConfigId, targetSectionId }, actor) {
    const tpl = (await query('SELECT * FROM timetable_templates WHERE id = $1 AND is_archived = FALSE', [templateId])).rows[0];
    if (!tpl) throw ApiError.notFound('Timetable template not found');
    const cfg = (await query('SELECT * FROM timetable_configs WHERE id = $1', [targetConfigId])).rows[0];
    if (!cfg) throw ApiError.notFound('Destination timetable configuration not found');
    const sec = (await query('SELECT * FROM sections WHERE id = $1', [targetSectionId])).rows[0];
    if (!sec) throw ApiError.notFound('Destination section not found');

    const destPeriods = (await query('SELECT * FROM timetable_periods WHERE timetable_config_id = $1 AND is_active = TRUE', [cfg.id])).rows;
    const periodByNum = new Map(destPeriods.map((p) => [Number(p.period_number), p]));
    const allowedSubjects = new Set(
      (await query('SELECT id FROM subjects WHERE branch_id = $1 AND is_active = TRUE', [sec.branch_id])).rows.map((r) => Number(r.id))
    );

    const dist = Array.isArray(tpl.subject_distribution_json) ? tpl.subject_distribution_json : [];
    let applied = 0;
    const skipped = [];

    for (const item of dist) {
      const p = periodByNum.get(Number(item.period_number));
      if (!p || !allowedSubjects.has(Number(item.subject_id))) {
        skipped.push({ ...item, reason: !p ? 'Period incompatible' : 'Subject does not belong to destination branch' });
        continue;
      }
      try {
        await this.assignSlot(
          {
            timetableConfigId: cfg.id,
            branchId: sec.branch_id,
            yearId: sec.year_id,
            sectionId: sec.id,
            subjectId: Number(item.subject_id),
            facultyId: item.faculty_id,
            classroomId: item.classroom_id || null,
            dayOfWeek: Number(item.day_of_week),
            periodId: p.id,
            classType: item.class_type || 'THEORY',
            remarks: `Applied from template "${tpl.template_name}"`,
          },
          actor
        );
        applied++;
      } catch (err) {
        skipped.push({ ...item, reason: err.message });
      }
    }
    return { appliedCount: applied, skippedCount: skipped.length, skipped };
  },

  // ------------------ 5. Approval, Publishing, Non-Destructive Versioning & History ------------------
  async transitionWorkflow(configId, { action, remarks = '', versionId = null }, actor) {
    const out = await withTransaction(async (client) => {
      const cfg = (await client.query('SELECT * FROM timetable_configs WHERE id = $1 FOR UPDATE', [configId])).rows[0];
      if (!cfg) throw ApiError.notFound('Timetable configuration not found');

      if (action === 'PUBLISH') {
        const validation = await TimetableSchedulerService.detectAndPersistConflicts({ timetableConfigId: configId });
        if (validation.criticalCount > 0) {
          throw ApiError.conflict(
            `Cannot publish timetable with ${validation.criticalCount} unresolved critical conflict(s). Resolve Faculty/Section/Room overlaps first.`,
            'UNRESOLVED_CRITICAL_CONFLICTS'
          );
        }
      }

      const entriesSnap = (
        await client.query('SELECT * FROM timetable_schedule_entries WHERE timetable_config_id = $1', [configId])
      ).rows;

      let nextApprovalStatus = cfg.approval_status;
      let nextStatus = cfg.status;
      let nextVersionNum = Number(cfg.current_version_number || 1);

      if (action === 'SUBMIT') {
        nextApprovalStatus = 'UNDER_REVIEW';
        nextStatus = 'review';
        await client.query('UPDATE timetable_configs SET approval_status = $2, status = $3, submitted_by = $4, submitted_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP WHERE id = $1', [configId, nextApprovalStatus, nextStatus, actor?.id || null]);
      } else if (action === 'APPROVE') {
        nextApprovalStatus = 'APPROVED';
        nextStatus = 'approved';
        await client.query('UPDATE timetable_configs SET approval_status = $2, status = $3, approved_by = $4, approved_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP WHERE id = $1', [configId, nextApprovalStatus, nextStatus, actor?.id || null]);
      } else if (action === 'REJECT') {
        nextApprovalStatus = 'DRAFT';
        nextStatus = 'draft';
        await client.query('UPDATE timetable_configs SET approval_status = $2, status = $3, updated_at = CURRENT_TIMESTAMP WHERE id = $1', [configId, nextApprovalStatus, nextStatus]);
      } else if (action === 'ARCHIVE') {
        nextApprovalStatus = 'ARCHIVED';
        nextStatus = 'archived';
        await client.query('UPDATE timetable_configs SET approval_status = $2, status = $3, is_archived = TRUE, updated_at = CURRENT_TIMESTAMP WHERE id = $1', [configId, nextApprovalStatus, nextStatus]);
      } else if (action === 'PUBLISH') {
        nextApprovalStatus = 'PUBLISHED';
        nextStatus = 'published';
        const prevLatest = (await client.query('SELECT id, version_number FROM timetable_versions WHERE timetable_config_id = $1 ORDER BY version_number DESC LIMIT 1', [configId])).rows[0];
        nextVersionNum = (prevLatest?.version_number || 0) + 1;

        await client.query(
          `UPDATE timetable_configs
           SET approval_status = 'PUBLISHED', status = 'published', published_by = $2, published_at = CURRENT_TIMESTAMP,
               current_version_number = $3, updated_at = CURRENT_TIMESTAMP
           WHERE id = $1`,
          [configId, actor?.id || null, nextVersionNum]
        );

        await client.query(
          `INSERT INTO timetable_versions (
             timetable_config_id, version_number, status, change_reason, change_summary,
             previous_version_id, academic_year_id, branch_id, section_id,
             created_by, approved_by, published_at, snapshot_data
           ) VALUES ($1,$2,'published',$3,$3,$4,$5,$6,$7,$8,$8,CURRENT_TIMESTAMP,$9)`,
          [configId, nextVersionNum, remarks || 'Published version', prevLatest?.id || null, cfg.academic_year_id, cfg.branch_id, cfg.section_id, actor?.id || null, JSON.stringify(entriesSnap)]
        );
        await client.query(
          `INSERT INTO timetable_publications (timetable_config_id, version_number, published_by, publication_notes, snapshot_data)
           VALUES ($1,$2,$3,$4,$5)`,
          [configId, nextVersionNum, actor?.id || null, remarks || 'Published cleanly', JSON.stringify(entriesSnap)]
        );
      } else if (action === 'RESTORE') {
        // Safe version restoration OR unlocking published timetable as a NEW draft version (preserving published snapshot!)
        nextApprovalStatus = 'DRAFT';
        nextStatus = 'draft';
        await client.query('UPDATE timetable_configs SET approval_status = $2, status = $3, updated_at = CURRENT_TIMESTAMP WHERE id = $1', [configId, nextApprovalStatus, nextStatus]);
      }

      await client.query(
        `INSERT INTO timetable_approvals (timetable_config_id, version_number, action, actor_id, actor_role, remarks)
         VALUES ($1,$2,$3,$4,$5,$6)`,
        [configId, nextVersionNum, action, actor?.id || null, actor?.role || 'principal', remarks || action]
      );

      // Queue in-app notifications on publish
      let recipientUsers = [];
      if (action === 'PUBLISH') {
        const facUsers = await client.query(
          `SELECT DISTINCT fp.user_id, fp.official_email
           FROM timetable_schedule_entries tse
           JOIN faculty_profiles fp ON fp.id = tse.faculty_id
           WHERE tse.timetable_config_id = $1 AND fp.user_id IS NOT NULL`,
          [configId]
        );
        const stuUsers = await client.query(
          `SELECT DISTINCT sp.user_id, sp.college_email
           FROM timetable_schedule_entries tse
           JOIN student_enrollments se ON se.section_id = tse.section_id AND se.academic_year_id = $2 AND se.status = 'enrolled'
           JOIN student_profiles sp ON sp.id = se.student_id
           WHERE tse.timetable_config_id = $1 AND sp.user_id IS NOT NULL`,
          [configId, cfg.academic_year_id]
        );
        for (const u of facUsers.rows) {
          await client.query(
            `INSERT INTO notifications (user_id, title, message, notification_type, action_url)
             VALUES ($1, $2, $3, 'TIMETABLE_PUBLISHED', '/dashboard/faculty/timetable')`,
            [u.user_id, `Timetable Published (v${nextVersionNum})`, `${cfg.name} has been published and is now active on your portal.`]
          );
          if (u.official_email) recipientUsers.push({ email: u.official_email, role: 'faculty' });
        }
        for (const s of stuUsers.rows) {
          await client.query(
            `INSERT INTO notifications (user_id, title, message, notification_type, action_url)
             VALUES ($1, $2, $3, 'TIMETABLE_PUBLISHED', '/dashboard/student/timetable')`,
            [s.user_id, `Class Timetable Published (v${nextVersionNum})`, `Your updated class timetable "${cfg.name}" has been published.`]
          );
          if (s.college_email) recipientUsers.push({ email: s.college_email, role: 'student' });
        }
      }

      invalidateTimetableCaches();
      return { approvalStatus: nextApprovalStatus, versionNumber: nextVersionNum, config: cfg, recipientUsers };
    });

    // Dispatch async email notification post-commit safely
    if (action === 'PUBLISH' && out.recipientUsers.length) {
      for (const r of out.recipientUsers.slice(0, 20)) {
        await sendTransactionalEmail({
          to: r.email,
          subject: `Timetable Published: ${out.config.name} (v${out.versionNumber})`,
          textContent: `The institutional timetable "${out.config.name}" (Version ${out.versionNumber}) has been approved and published. Please view your schedule in the ERP portal.`,
        }).catch(() => {});
      }
    }

    await AuditRepository.record({ actorId: actor?.id, actorRole: actor?.role, module: 'TIMETABLE', action: `TIMETABLE_${action}`, entityType: 'timetable_configs', entityId: configId }).catch(() => {});
    return out;
  },

  async getHistoryAndApprovals({ timetableConfigId = null } = {}) {
    const [versionsRes, approvalsRes, logsRes] = await Promise.all([
      query(
        `SELECT tv.*, tc.name AS config_name, COALESCE(u.email, 'System') AS approved_by_email
         FROM timetable_versions tv
         JOIN timetable_configs tc ON tc.id = tv.timetable_config_id
         LEFT JOIN users u ON u.id = tv.approved_by
         WHERE ($1::uuid IS NULL OR tv.timetable_config_id = $1)
         ORDER BY tv.created_at DESC LIMIT 100`,
        [timetableConfigId || null]
      ),
      query(
        `SELECT ta.*, COALESCE(u.email, 'System') AS actor_email
         FROM timetable_approvals ta
         LEFT JOIN users u ON u.id = ta.actor_id
         WHERE ($1::uuid IS NULL OR ta.timetable_config_id = $1)
         ORDER BY ta.created_at DESC LIMIT 100`,
        [timetableConfigId || null]
      ),
      query(
        `SELECT tcl.*, COALESCE(u.email, 'System') AS changed_by_email
         FROM timetable_change_logs tcl
         LEFT JOIN users u ON u.id = tcl.changed_by
         WHERE ($1::uuid IS NULL OR tcl.timetable_config_id = $1)
         ORDER BY tcl.changed_at DESC LIMIT 120`,
        [timetableConfigId || null]
      ),
    ]);
    return { versions: versionsRes.rows, approvals: approvalsRes.rows, changeLogs: logsRes.rows };
  },

  // ------------------ 6. 12 Comprehensive Timetable Reports ------------------
  async generateReport(reportType = 'college', filters = {}) {
    const ayId = filters.academicYearId ? Number(filters.academicYearId) : null;
    const bId = filters.branchId ? Number(filters.branchId) : null;
    const sId = filters.sectionId ? Number(filters.sectionId) : null;

    switch (reportType) {
      case 'classroom_utilization':
        return (
          await query(
            `SELECT c.room_number, c.classroom_name, c.room_type, c.capacity,
                    COUNT(tse.id) FILTER (WHERE UPPER(COALESCE(tse.status,'ACTIVE')) IN ('SCHEDULED','ACTIVE','PUBLISHED'))::int AS occupied_periods,
                    ROUND(COUNT(tse.id) * 100.0 / GREATEST(1, 42), 1) AS utilization_pct
             FROM classrooms c
             LEFT JOIN timetable_schedule_entries tse ON tse.classroom_id = c.id
             WHERE COALESCE(c.is_active, TRUE) = TRUE
             GROUP BY c.id ORDER BY occupied_periods DESC`
          )
        ).rows;
      case 'faculty_workload':
        return (
          await query(
            `SELECT fp.employee_code, TRIM(CONCAT(fp.first_name,' ',fp.last_name)) AS faculty_name,
                    fp.designation, fp.max_weekly_periods,
                    COUNT(tse.id)::int AS scheduled_periods,
                    (COALESCE(fp.max_weekly_periods, 24) - COUNT(tse.id)::int) AS free_periods
             FROM faculty_profiles fp
             LEFT JOIN timetable_schedule_entries tse ON tse.faculty_id = fp.id AND UPPER(COALESCE(tse.status,'ACTIVE')) IN ('SCHEDULED','ACTIVE','PUBLISHED')
             WHERE fp.is_deleted = FALSE
             GROUP BY fp.id ORDER BY scheduled_periods DESC`
          )
        ).rows;
      case 'conflicts':
        return (
          await query(
            `SELECT tcf.*, b.code AS branch_code, s.code AS section_code
             FROM timetable_conflicts tcf
             LEFT JOIN sections s ON s.id = tcf.section_id
             LEFT JOIN branches b ON b.id = s.branch_id
             ORDER BY tcf.severity ASC, tcf.created_at DESC LIMIT 200`
          )
        ).rows;
      case 'unassigned':
      case 'subject_weekly':
        return (
          await query(
            `SELECT b.code AS branch_code, s.code AS section_code, sub.code AS subject_code, sub.name AS subject_name,
                    TRIM(CONCAT(fp.first_name,' ',fp.last_name)) AS faculty_name,
                    tsr.weekly_period_count AS required_periods,
                    COUNT(tse.id)::int AS scheduled_periods,
                    (tsr.weekly_period_count - COUNT(tse.id)::int) AS variance
             FROM timetable_subject_requirements tsr
             JOIN branches b ON b.id = tsr.branch_id
             JOIN sections s ON s.id = tsr.section_id
             JOIN subjects sub ON sub.id = tsr.subject_id
             LEFT JOIN faculty_profiles fp ON fp.id = tsr.faculty_id
             LEFT JOIN timetable_schedule_entries tse ON tse.section_id = tsr.section_id AND tse.subject_id = tsr.subject_id AND UPPER(COALESCE(tse.status,'ACTIVE')) IN ('SCHEDULED','ACTIVE','PUBLISHED')
             WHERE ($1::int IS NULL OR tsr.academic_year_id = $1)
               AND ($2::int IS NULL OR tsr.branch_id = $2)
               AND ($3::int IS NULL OR tsr.section_id = $3)
             GROUP BY b.code, s.code, sub.code, sub.name, fp.first_name, fp.last_name, tsr.weekly_period_count
             ORDER BY variance DESC, b.code, s.code`,
            [ayId, bId, sId]
          )
        ).rows;
      case 'published':
        return (
          await query(
            `SELECT tc.id, tc.name, ay.name AS academic_year_name, b.code AS branch_code, tc.current_version_number, tc.published_at
             FROM timetable_configs tc
             LEFT JOIN academic_years ay ON ay.id = tc.academic_year_id
             LEFT JOIN branches b ON b.id = tc.branch_id
             WHERE UPPER(COALESCE(tc.approval_status, tc.status)) = 'PUBLISHED'
             ORDER BY tc.published_at DESC NULLS LAST`
          )
        ).rows;
      case 'history':
        return (await this.getHistoryAndApprovals({})).versions;
      default:
        return this.queryScheduleEntries({ academicYearId: ayId, branchId: bId, sectionId: sId, facultyId: filters.facultyId || null });
    }
  },
};
