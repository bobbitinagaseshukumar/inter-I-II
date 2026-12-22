import { query, withTransaction } from '../../database/index.js';
import { ApiError } from '../../utils/apiError.js';
import { AuditRepository } from '../../repositories/index.js';
import { sendTransactionalEmail } from '../email.service.js';
import { HomepageSourceEventListener } from '../homepageUpdates.service.js';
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
    classroomId = null,
    labId = null,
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
              l.code AS lab_code, l.name AS lab_name,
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
       LEFT JOIN labs l ON l.id = tse.lab_id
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
         AND ($10::int IS NULL OR tse.classroom_id = $10)
         AND ($11::int IS NULL OR tse.lab_id = $11)
       ORDER BY tse.day_of_week ASC, tp.period_number ASC, tse.start_time ASC`,
      [
        timetableConfigId || null,
        academicYearId ? Number(academicYearId) : null,
        branchId ? Number(branchId) : null,
        yearId ? Number(yearId) : null,
        sectionId ? Number(sectionId) : null,
        facultyId || null,
        subjectId ? Number(subjectId) : null,
        effectiveDate || null,
        Boolean(publishedOnly),
        classroomId ? Number(classroomId) : null,
        labId ? Number(labId) : null,
      ]
    );
    return res.rows;
  },

  // Scoped Portal Schedule for Student / Parent (strictly PUBLISHED own / linked ward section + holidays)
  async getStudentOrParentSchedule(actor, { studentId = null, date = null } = {}) {
    const role = String(actor?.role || '').toLowerCase();
    let targetStudent = null;
    let linkedChildren = [];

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
      const linksRes = await query(
        `SELECT DISTINCT ON (sp.id)
                sp.id, sp.first_name, sp.last_name, sp.admission_number,
                se.academic_year_id, se.branch_id, se.year_id, se.section_id,
                psl.is_primary_contact
         FROM parent_student_links psl
         JOIN parent_profiles pp ON pp.id = psl.parent_id
         JOIN student_profiles sp ON sp.id = psl.student_id AND sp.is_deleted = FALSE
         JOIN student_enrollments se ON se.student_id = sp.id AND se.status = 'enrolled'
         WHERE pp.user_id = $1
         ORDER BY sp.id, se.id DESC`,
        [actor.id]
      );
      linkedChildren = linksRes.rows.sort((a, b) => Number(Boolean(b.is_primary_contact)) - Number(Boolean(a.is_primary_contact)));
      if (studentId) {
        targetStudent = linkedChildren.find((c) => String(c.id) === String(studentId)) || null;
        if (!targetStudent) {
          throw ApiError.forbidden('Parents may only view published timetables for linked children', 'PARENT_OWN_WARD_ONLY');
        }
      } else {
        targetStudent = linkedChildren[0] || null;
      }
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
      return { student: null, children: linkedChildren, entries: [], periods: [], holidays: [] };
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

    return { student: targetStudent, children: linkedChildren, entries, periods: periodsRes.rows, holidays: holidaysRes.rows };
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

      const [sec, fac, sub, setRes] = await Promise.all([
        client.query('SELECT id, code, name, branch_id, year_id FROM sections WHERE id = $1 AND COALESCE(is_deleted, FALSE) = FALSE', [payload.sectionId]),
        client.query('SELECT id, first_name, last_name FROM faculty_profiles WHERE id = $1 AND is_deleted = FALSE AND is_active = TRUE', [payload.facultyId]),
        client.query('SELECT id, code, name, branch_id, is_practical FROM subjects WHERE id = $1', [payload.subjectId]),
        client.query('SELECT * FROM timetable_settings WHERE institution_id = 1 LIMIT 1'),
      ]);
      if (!sec.rows.length) throw ApiError.notFound('Section not found');
      if (!fac.rows.length) throw ApiError.notFound('Active faculty profile not found');
      if (!sub.rows.length) throw ApiError.notFound('Subject not found');

      const settings = setRes.rows[0] || {};
      const rawType = String(payload.classType || 'theory').toLowerCase();
      const dbClassType = ['practical', 'lab'].includes(rawType) ? 'practical' : rawType === 'tutorial' ? 'tutorial' : rawType === 'seminar' || rawType === 'special' ? 'seminar' : 'theory';

      // Branch-Subject guard unless cross-branch explicitly permitted
      if (
        sub.rows[0].branch_id &&
        Number(sub.rows[0].branch_id) !== Number(sec.rows[0].branch_id) &&
        !payload.allowBranchCrossSubject &&
        settings.allow_cross_branch_faculty === false
      ) {
        throw ApiError.badRequest(
          `Subject "${sub.rows[0].name}" does not belong to the target section branch`,
          'SUBJECT_BRANCH_MISMATCH'
        );
      }

      // Classroom & Lab existence, maintenance & capacity guards
      const enrolledCountRes = await client.query(
        "SELECT COUNT(*)::int AS cnt FROM student_enrollments WHERE section_id = $1 AND academic_year_id = $2 AND status = 'enrolled'",
        [payload.sectionId, cfg.academic_year_id]
      );
      const enrolledCount = enrolledCountRes.rows[0]?.cnt || 0;

      let classroomRow = null;
      if (payload.classroomId) {
        classroomRow = (await client.query('SELECT * FROM classrooms WHERE id = $1', [payload.classroomId])).rows[0];
        if (!classroomRow || classroomRow.is_active === false) {
          throw ApiError.notFound('Target classroom not found or inactive');
        }
        if (String(classroomRow.maintenance_status || '').toLowerCase() === 'maintenance') {
          throw ApiError.conflict(
            `Classroom ${classroomRow.room_number} is currently under maintenance${classroomRow.maintenance_reason ? ` (${classroomRow.maintenance_reason})` : ''}`,
            'ROOM_UNDER_MAINTENANCE'
          );
        }
        if (settings.enforce_room_capacity !== false && enrolledCount > 0 && Number(classroomRow.capacity || 0) < enrolledCount) {
          throw ApiError.conflict(
            `Classroom ${classroomRow.room_number} capacity (${classroomRow.capacity}) is below section enrolled student count (${enrolledCount})`,
            'ROOM_CAPACITY_EXCEEDED'
          );
        }
      }

      let labRow = null;
      if (payload.labId) {
        labRow = (await client.query('SELECT * FROM labs WHERE id = $1', [payload.labId])).rows[0];
        if (!labRow || labRow.is_active === false) {
          throw ApiError.notFound('Target laboratory not found or inactive');
        }
        if (String(labRow.maintenance_status || '').toLowerCase() === 'maintenance') {
          throw ApiError.conflict(
            `Laboratory ${labRow.name} (${labRow.code}) is currently under maintenance${labRow.maintenance_reason ? ` (${labRow.maintenance_reason})` : ''}`,
            'ROOM_UNDER_MAINTENANCE'
          );
        }
      }

      if (rawType === 'lab' && !payload.labId && !String(classroomRow?.room_type || '').toLowerCase().includes('lab')) {
        throw ApiError.badRequest('Lab sessions require a designated Laboratory or Lab room', 'LAB_ROOM_REQUIRED');
      }

      // Build periods list (single or atomic double-period consecutive block)
      const targetPeriods = [period];
      if (payload.doublePeriod) {
        const nextPeriod = (
          await client.query(
            `SELECT * FROM timetable_periods
             WHERE timetable_config_id = $1 AND is_active = TRUE AND COALESCE(is_break, FALSE) = FALSE
               AND period_number > $2
             ORDER BY period_number ASC LIMIT 1`,
            [cfg.id, period.period_number]
          )
        ).rows[0];
        if (!nextPeriod) {
          throw ApiError.badRequest('No consecutive period available after this slot for a double-period lab', 'DOUBLE_PERIOD_UNAVAILABLE');
        }
        targetPeriods.push(nextPeriod);
      }

      // Validate every target period against section, faculty, classroom, lab, and availability blocks
      for (const p of targetPeriods) {
        const secClash = await client.query(
          `SELECT tse.id, sub.name AS subject_name
           FROM timetable_schedule_entries tse
           JOIN timetable_configs tc ON tc.id = tse.timetable_config_id
           LEFT JOIN subjects sub ON sub.id = tse.subject_id
           LEFT JOIN timetable_periods tp ON tp.id = tse.period_id
           WHERE tc.academic_year_id = $1 AND tse.section_id = $2 AND tse.day_of_week = $3
             AND COALESCE(tp.period_number, 0) = $4
             AND UPPER(COALESCE(tse.status,'ACTIVE')) IN ('SCHEDULED','ACTIVE','PUBLISHED')`,
          [cfg.academic_year_id, payload.sectionId, payload.dayOfWeek, p.period_number]
        );
        if (secClash.rows.length) {
          throw ApiError.conflict(
            `Section ${sec.rows[0].code} already has "${secClash.rows[0].subject_name}" scheduled in Day ${payload.dayOfWeek} Period ${p.period_number}`,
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
          [cfg.academic_year_id, payload.facultyId, payload.dayOfWeek, p.period_number]
        );
        if (facClash.rows.length) {
          throw ApiError.conflict(
            `Faculty ${fac.rows[0].first_name} is already teaching Section ${facClash.rows[0].section_code} at Day ${payload.dayOfWeek} Period ${p.period_number}`,
            'FACULTY_SLOT_CONFLICT'
          );
        }

        const facUnavail = await client.query(
          `SELECT reason FROM faculty_availability
           WHERE faculty_id = $1 AND day_of_week = $2 AND COALESCE(is_active, TRUE) = TRUE
             AND LOWER(COALESCE(availability_status,'')) = 'unavailable'
             AND start_time < $4::time AND end_time > $3::time
           LIMIT 1`,
          [payload.facultyId, payload.dayOfWeek, p.start_time, p.end_time]
        );
        if (facUnavail.rows.length) {
          throw ApiError.conflict(
            `Faculty ${fac.rows[0].first_name} is unavailable on Day ${payload.dayOfWeek} Period ${p.period_number}${facUnavail.rows[0].reason ? ` (${facUnavail.rows[0].reason})` : ''}`,
            'FACULTY_UNAVAILABLE'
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
            [cfg.academic_year_id, payload.classroomId, payload.dayOfWeek, p.period_number]
          );
          if (roomClash.rows.length) {
            throw ApiError.conflict(
              `Classroom ${roomClash.rows[0].room_number} is already booked by Section ${roomClash.rows[0].section_code} at Day ${payload.dayOfWeek} Period ${p.period_number}`,
              'ROOM_SLOT_CONFLICT'
            );
          }

          const roomBlock = await client.query(
            `SELECT reason, availability_status FROM room_availability
             WHERE classroom_id = $1 AND day_of_week = $2 AND COALESCE(is_active, TRUE) = TRUE
               AND LOWER(COALESCE(availability_status,'')) IN ('unavailable','maintenance','reserved')
               AND start_time < $4::time AND end_time > $3::time
             LIMIT 1`,
            [payload.classroomId, payload.dayOfWeek, p.start_time, p.end_time]
          );
          if (roomBlock.rows.length) {
            throw ApiError.conflict(
              `Classroom ${classroomRow.room_number} is blocked (${roomBlock.rows[0].availability_status})${roomBlock.rows[0].reason ? `: ${roomBlock.rows[0].reason}` : ''}`,
              'ROOM_BLOCKED'
            );
          }
        }

        // Cross-module Examination Schedule overlap protection (room & section)
        if (settings.block_exam_dates !== false) {
          const examOverlap = await client.query(
            `SELECT ex.title AS exam_title, es.exam_date, es.start_time, es.end_time, es.classroom_id, es.section_id
             FROM examination_subjects es
             JOIN examinations ex ON ex.id = es.examination_id
             WHERE LOWER(COALESCE(es.status,'scheduled')) NOT IN ('cancelled','completed')
               AND ($1::date IS NULL OR es.exam_date >= $1::date)
               AND ($2::date IS NULL OR es.exam_date <= $2::date)
               AND EXTRACT(ISODOW FROM es.exam_date)::int = $3
               AND es.start_time < $5::time AND es.end_time > $4::time
               AND (
                 ($6::int IS NOT NULL AND es.classroom_id = $6::int)
                 OR ($7::int IS NOT NULL AND es.section_id = $7::int)
               )
             LIMIT 1`,
            [cfg.effective_from || null, cfg.effective_to || null, payload.dayOfWeek, p.start_time, p.end_time, payload.classroomId || null, payload.sectionId || null]
          );
          if (examOverlap.rows.length) {
            const eo = examOverlap.rows[0];
            const isRoomHit = payload.classroomId && Number(eo.classroom_id) === Number(payload.classroomId);
            throw ApiError.conflict(
              `Conflicts with examination "${eo.exam_title}" on ${String(eo.exam_date).slice(0, 10)} (${String(eo.start_time).slice(0, 5)}–${String(eo.end_time).slice(0, 5)})${isRoomHit ? ` — Room ${classroomRow?.room_number} reserved` : ` — Section ${sec.rows[0].code} has an exam`}`,
              'EXAM_SCHEDULE_CONFLICT'
            );
          }
        }

        if (payload.labId) {
          const labClash = await client.query(
            `SELECT tse.id, s.code AS section_code, l.name AS lab_name
             FROM timetable_schedule_entries tse
             JOIN timetable_configs tc ON tc.id = tse.timetable_config_id
             LEFT JOIN sections s ON s.id = tse.section_id
             LEFT JOIN labs l ON l.id = tse.lab_id
             LEFT JOIN timetable_periods tp ON tp.id = tse.period_id
             WHERE tc.academic_year_id = $1 AND tse.lab_id = $2 AND tse.day_of_week = $3
               AND COALESCE(tp.period_number, 0) = $4
               AND UPPER(COALESCE(tse.status,'ACTIVE')) IN ('SCHEDULED','ACTIVE','PUBLISHED')`,
            [cfg.academic_year_id, payload.labId, payload.dayOfWeek, p.period_number]
          );
          if (labClash.rows.length) {
            throw ApiError.conflict(
              `Laboratory ${labClash.rows[0].lab_name} is already booked by Section ${labClash.rows[0].section_code} at Day ${payload.dayOfWeek} Period ${p.period_number}`,
              'LAB_SLOT_CONFLICT'
            );
          }

          const labBlock = await client.query(
            `SELECT reason, availability_status FROM room_availability
             WHERE lab_id = $1 AND day_of_week = $2 AND COALESCE(is_active, TRUE) = TRUE
               AND LOWER(COALESCE(availability_status,'')) IN ('unavailable','maintenance','reserved')
               AND start_time < $4::time AND end_time > $3::time
             LIMIT 1`,
            [payload.labId, payload.dayOfWeek, p.start_time, p.end_time]
          );
          if (labBlock.rows.length) {
            throw ApiError.conflict(
              `Laboratory ${labRow.name} is blocked (${labBlock.rows[0].availability_status})${labBlock.rows[0].reason ? `: ${labBlock.rows[0].reason}` : ''}`,
              'ROOM_BLOCKED'
            );
          }
        }
      }

      const insertedEntries = [];
      for (const p of targetPeriods) {
        const ins = (
          await client.query(
            `INSERT INTO timetable_schedule_entries (
               timetable_config_id, branch_id, year_id, section_id, subject_id, faculty_id,
               classroom_id, lab_id, day_of_week, period_id, start_time, end_time, class_type,
               is_double_period, practical_group, assistant_faculty_id, status, created_by
             ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11::time,$12::time,$13,$14,$15,$16,'scheduled',$17) RETURNING *`,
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
              p.id,
              p.start_time,
              p.end_time,
              dbClassType,
              Boolean(payload.doublePeriod),
              payload.practicalGroup || null,
              payload.assistantFacultyId || null,
              actor?.id || null,
            ]
          )
        ).rows[0];
        insertedEntries.push(ins);
      }

      if (insertedEntries.length === 2) {
        await client.query('UPDATE timetable_schedule_entries SET paired_entry_id = $2 WHERE id = $1', [insertedEntries[0].id, insertedEntries[1].id]);
        await client.query('UPDATE timetable_schedule_entries SET paired_entry_id = $2 WHERE id = $1', [insertedEntries[1].id, insertedEntries[0].id]);
        insertedEntries[0].paired_entry_id = insertedEntries[1].id;
        insertedEntries[0].pairedEntry = insertedEntries[1];
      }

      const inserted = insertedEntries[0];

      await client.query(
        `INSERT INTO timetable_change_logs (
           timetable_config_id, schedule_entry_id, version_number, action, new_values, reason, changed_by, actor_role
         ) VALUES ($1,$2,$3,'SLOT_ASSIGNED',$4,$5,$6,$7)`,
        [cfg.id, inserted.id, cfg.current_version_number || 1, JSON.stringify(insertedEntries), payload.remarks || 'Slot added', actor?.id || null, actor?.role || 'principal']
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
      if (existing.paired_entry_id) {
        await client.query('DELETE FROM timetable_schedule_entries WHERE id = $1 OR id = $2', [entryId, existing.paired_entry_id]);
      } else {
        await client.query('DELETE FROM timetable_schedule_entries WHERE id = $1', [entryId]);
      }
      invalidateTimetableCaches();
      return { deletedId: entryId, deletedPairedId: existing.paired_entry_id || null };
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
      const onLeave = await client.query(
        `SELECT id, leave_type_code FROM faculty_leave_requests
         WHERE faculty_id = $1 AND status = 'APPROVED' AND $2::date BETWEEN start_date AND end_date LIMIT 1`,
        [payload.substituteFacultyId, payload.effectiveDate]
      );
      if (onLeave.rows.length) {
        throw ApiError.conflict(
          `Selected substitute faculty ${subFac.first_name} is on approved ${onLeave.rows[0].leave_type_code} leave on ${payload.effectiveDate}`,
          'SUBSTITUTE_ON_LEAVE'
        );
      }
      const holiday = await client.query(
        `SELECT holiday_name FROM college_holidays
         WHERE COALESCE(is_active, TRUE) = TRUE
           AND UPPER(COALESCE(status, 'PUBLISHED')) = 'PUBLISHED'
           AND COALESCE(suspend_normal_timetable, TRUE) = TRUE
           AND $1::date BETWEEN start_date AND COALESCE(end_date, start_date)
         LIMIT 1`,
        [payload.effectiveDate]
      );
      if (holiday.rows.length) {
        throw ApiError.conflict(`Normal classes are suspended on ${payload.effectiveDate} (${holiday.rows[0].holiday_name})`, 'HOLIDAY_SUSPENDED');
      }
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
      } else if (action === 'UNPUBLISH') {
        if (!remarks || String(remarks).trim().length < 5) {
          throw ApiError.badRequest('A detailed reason (minimum 5 characters) is required to unpublish a timetable');
        }
        nextApprovalStatus = 'DRAFT';
        nextStatus = 'draft';
        await client.query(
          `UPDATE timetable_configs
           SET approval_status = 'DRAFT', status = 'draft',
               unpublished_by = $2, unpublished_at = CURRENT_TIMESTAMP, unpublish_reason = $3,
               updated_at = CURRENT_TIMESTAMP
           WHERE id = $1`,
          [configId, actor?.id || null, String(remarks).trim()]
        );
      } else if (action === 'RESTORE') {
        if (versionId) {
          const ver = (
            await client.query('SELECT * FROM timetable_versions WHERE id = $1 AND timetable_config_id = $2', [versionId, configId])
          ).rows[0];
          if (!ver) throw ApiError.notFound('Target timetable version snapshot not found');
          const snapRows = Array.isArray(ver.snapshot_data) ? ver.snapshot_data : [];

          if (String(cfg.approval_status || cfg.status).toUpperCase() === 'PUBLISHED') {
            // Preserve live published timetable AND create a brand new draft config from snapshot
            const draftCfg = (
              await client.query(
                `INSERT INTO timetable_configs (
                   institution_id, academic_year_id, branch_id, year_id, section_id, name, description,
                   working_days, periods_per_day, effective_from, effective_to, approval_status, status,
                   current_version_number, created_by
                 ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,'DRAFT','draft',1,$12) RETURNING *`,
                [
                  cfg.institution_id || 1,
                  cfg.academic_year_id,
                  cfg.branch_id,
                  cfg.year_id,
                  cfg.section_id,
                  `${cfg.name} (Restored v${ver.version_number} Draft)`,
                  `Restored from version v${ver.version_number}. Reason: ${remarks || 'Draft clone'}`,
                  cfg.working_days,
                  cfg.periods_per_day,
                  cfg.effective_from,
                  cfg.effective_to,
                  actor?.id || null,
                ]
              )
            ).rows[0];

            const periodMap = new Map();
            const oldPeriods = (await client.query('SELECT * FROM timetable_periods WHERE timetable_config_id = $1', [configId])).rows;
            for (const op of oldPeriods) {
              const np = (
                await client.query(
                  `INSERT INTO timetable_periods (
                     timetable_config_id, period_number, period_name, start_time, end_time, duration_minutes,
                     period_type, break_type, session_mode, is_break, is_active, day_specific
                   ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING id`,
                  [
                    draftCfg.id, op.period_number, op.period_name, op.start_time, op.end_time, op.duration_minutes,
                    op.period_type, op.break_type, op.session_mode, op.is_break, op.is_active, op.day_specific,
                  ]
                )
              ).rows[0];
              periodMap.set(op.id, np.id);
            }

            for (const row of snapRows) {
              const mappedPeriodId = periodMap.get(row.period_id);
              if (!mappedPeriodId || !row.faculty_id || !row.subject_id || !row.section_id) continue;
              await client.query(
                `INSERT INTO timetable_schedule_entries (
                   timetable_config_id, branch_id, year_id, section_id, subject_id, faculty_id,
                   classroom_id, lab_id, day_of_week, period_id, start_time, end_time, class_type,
                   is_double_period, status, created_by
                 ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,'scheduled',$15)`,
                [
                  draftCfg.id, row.branch_id, row.year_id, row.section_id, row.subject_id, row.faculty_id,
                  row.classroom_id || null, row.lab_id || null, row.day_of_week, mappedPeriodId,
                  row.start_time, row.end_time, row.class_type || 'theory', Boolean(row.is_double_period), actor?.id || null,
                ]
              );
            }
            nextApprovalStatus = 'DRAFT';
            nextStatus = 'draft';
            cfg.restoredConfigId = draftCfg.id;
          } else {
            await client.query('DELETE FROM timetable_schedule_entries WHERE timetable_config_id = $1', [configId]);
            for (const row of snapRows) {
              if (!row.period_id || !row.faculty_id || !row.subject_id || !row.section_id) continue;
              await client.query(
                `INSERT INTO timetable_schedule_entries (
                   timetable_config_id, branch_id, year_id, section_id, subject_id, faculty_id,
                   classroom_id, lab_id, day_of_week, period_id, start_time, end_time, class_type,
                   is_double_period, status, created_by
                 ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,'scheduled',$15)`,
                [
                  configId, row.branch_id, row.year_id, row.section_id, row.subject_id, row.faculty_id,
                  row.classroom_id || null, row.lab_id || null, row.day_of_week, row.period_id,
                  row.start_time, row.end_time, row.class_type || 'theory', Boolean(row.is_double_period), actor?.id || null,
                ]
              );
            }
            nextApprovalStatus = 'DRAFT';
            nextStatus = 'draft';
            await client.query('UPDATE timetable_configs SET approval_status = $2, status = $3, updated_at = CURRENT_TIMESTAMP WHERE id = $1', [configId, nextApprovalStatus, nextStatus]);
          }
        } else {
          // Unlock published config back to DRAFT while keeping published snapshots immutable in timetable_versions
          nextApprovalStatus = 'DRAFT';
          nextStatus = 'draft';
          await client.query('UPDATE timetable_configs SET approval_status = $2, status = $3, updated_at = CURRENT_TIMESTAMP WHERE id = $1', [configId, nextApprovalStatus, nextStatus]);
        }
      }

      await client.query(
        `INSERT INTO timetable_approvals (timetable_config_id, version_number, action, actor_id, actor_role, remarks)
         VALUES ($1,$2,$3,$4,$5,$6)`,
        [configId, nextVersionNum, action, actor?.id || null, actor?.role || 'principal', remarks || action]
      );

      // Queue in-app notifications on publish (honoring institutional timetable_settings)
      let recipientUsers = [];
      let ttSettings = {};
      if (action === 'PUBLISH') {
        ttSettings = (await client.query('SELECT * FROM timetable_settings WHERE institution_id = 1 LIMIT 1')).rows[0] || {};
        if (ttSettings.notify_on_publish !== false) {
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
      }

      invalidateTimetableCaches();
      return { approvalStatus: nextApprovalStatus, versionNumber: nextVersionNum, config: cfg, recipientUsers, ttSettings };
    });

    // Dispatch async email notification & optional homepage announcement post-commit safely
    if (action === 'PUBLISH') {
      if (out.recipientUsers.length) {
        for (const r of out.recipientUsers.slice(0, 20)) {
          await sendTransactionalEmail({
            to: r.email,
            subject: `Timetable Published: ${out.config.name} (v${out.versionNumber})`,
            textContent: `The institutional timetable "${out.config.name}" (Version ${out.versionNumber}) has been approved and published. Please view your schedule in the ERP portal.`,
          }).catch(() => {});
        }
      }
      if (out.ttSettings?.auto_homepage_announcement_on_publish) {
        await HomepageSourceEventListener.upsertSourceUpdate({
          sourceModule: 'timetable',
          sourceEntityType: 'timetable_publication',
          sourceEntityId: String(out.config.id),
          title: `${out.config.name} Published (v${out.versionNumber})`,
          shortDescription: `The official academic timetable "${out.config.name}" (Version ${out.versionNumber}) has been approved and published. Students and faculty may log in to view their updated schedule.`,
          category: 'Academic Calendar',
          priority: 'Important',
          destinationType: 'login',
          destination: '/login?role=student&redirect=/dashboard/student/timetable',
          actionButtonText: 'View Timetable',
          audienceType: 'public',
          publicationStatus: 'published',
          publishedAt: new Date(),
          actor,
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

  // ------------------ 5B. Version Comparison, Copy Day & Change Requests ------------------
  async compareVersions({ baseVersionId, targetVersionId }) {
    if (!baseVersionId || !targetVersionId) {
      throw ApiError.badRequest('Both baseVersionId and targetVersionId are required');
    }
    const res = await query(
      `SELECT id, version_number, status, change_summary, published_at, snapshot_data
       FROM timetable_versions WHERE id = ANY($1::uuid[])`,
      [[baseVersionId, targetVersionId]]
    );
    const baseVer = res.rows.find((v) => v.id === baseVersionId);
    const targetVer = res.rows.find((v) => v.id === targetVersionId);
    if (!baseVer || !targetVer) throw ApiError.notFound('One or both timetable versions were not found');

    const slotKey = (r) => `${r.section_id}:${r.day_of_week}:${r.period_id}`;
    const baseMap = new Map((Array.isArray(baseVer.snapshot_data) ? baseVer.snapshot_data : []).map((r) => [slotKey(r), r]));
    const targetMap = new Map((Array.isArray(targetVer.snapshot_data) ? targetVer.snapshot_data : []).map((r) => [slotKey(r), r]));

    const added = [];
    const removed = [];
    const modified = [];
    let unchangedCount = 0;

    for (const [k, t] of targetMap.entries()) {
      const b = baseMap.get(k);
      if (!b) {
        added.push(t);
      } else if (b.subject_id !== t.subject_id || b.faculty_id !== t.faculty_id || (b.classroom_id || null) !== (t.classroom_id || null) || (b.lab_id || null) !== (t.lab_id || null)) {
        modified.push({ key: k, before: b, after: t });
      } else {
        unchangedCount++;
      }
    }
    for (const [k, b] of baseMap.entries()) {
      if (!targetMap.has(k)) removed.push(b);
    }

    return {
      baseVersion: { id: baseVer.id, version_number: baseVer.version_number, published_at: baseVer.published_at },
      targetVersion: { id: targetVer.id, version_number: targetVer.version_number, published_at: targetVer.published_at },
      added,
      removed,
      modified,
      unchangedCount,
    };
  },

  async copyDayTimetable(payload, actor) {
    if (payload.sourceDayOfWeek === payload.targetDayOfWeek) {
      throw ApiError.badRequest('Source day and target day cannot be identical');
    }
    const sourceSlots = (
      await query(
        `SELECT * FROM timetable_schedule_entries
         WHERE timetable_config_id = $1 AND section_id = $2 AND day_of_week = $3
           AND UPPER(COALESCE(status,'ACTIVE')) IN ('SCHEDULED','ACTIVE','PUBLISHED')`,
        [payload.timetableConfigId, payload.sectionId, payload.sourceDayOfWeek]
      )
    ).rows;
    if (!sourceSlots.length) {
      throw ApiError.badRequest('No scheduled slots found on the selected source day to copy');
    }

    if (payload.overwriteTarget) {
      const cfg = (await query('SELECT approval_status, status FROM timetable_configs WHERE id = $1', [payload.timetableConfigId])).rows[0];
      if (!cfg) throw ApiError.notFound('Timetable configuration not found');
      if (String(cfg.approval_status || cfg.status).toUpperCase() === 'PUBLISHED') {
        throw ApiError.conflict('Published timetable is locked; create a draft version before overwriting a day', 'PUBLISHED_VERSION_LOCKED');
      }
      await query(
        'DELETE FROM timetable_schedule_entries WHERE timetable_config_id = $1 AND section_id = $2 AND day_of_week = $3',
        [payload.timetableConfigId, payload.sectionId, payload.targetDayOfWeek]
      );
    }

    let copiedCount = 0;
    const skipped = [];
    for (const slot of sourceSlots) {
      try {
        await this.assignSlot(
          {
            timetableConfigId: payload.timetableConfigId,
            branchId: slot.branch_id,
            yearId: slot.year_id,
            sectionId: slot.section_id,
            subjectId: slot.subject_id,
            facultyId: slot.faculty_id,
            classroomId: slot.classroom_id || null,
            labId: slot.lab_id || null,
            dayOfWeek: payload.targetDayOfWeek,
            periodId: slot.period_id,
            classType: String(slot.class_type || 'THEORY').toUpperCase(),
            remarks: `Copied from Day ${payload.sourceDayOfWeek}`,
          },
          actor
        );
        copiedCount++;
      } catch (err) {
        skipped.push({ periodId: slot.period_id, reason: err.message });
      }
    }
    invalidateTimetableCaches();
    return { copiedCount, skippedCount: skipped.length, skipped };
  },

  async listChangeRequests({ timetableConfigId = null, status = null } = {}) {
    const rows = (
      await query(
        `SELECT tcr.*, tc.name AS config_name, b.code AS branch_code, s.code AS section_code,
                COALESCE(ru.email, 'Faculty') AS requested_by_email,
                COALESCE(au.email, '') AS reviewed_by_email
         FROM timetable_change_requests tcr
         JOIN timetable_configs tc ON tc.id = tcr.timetable_config_id
         LEFT JOIN branches b ON b.id = tcr.branch_id
         LEFT JOIN sections s ON s.id = tcr.section_id
         LEFT JOIN users ru ON ru.id = tcr.requested_by
         LEFT JOIN users au ON au.id = tcr.reviewed_by
         WHERE ($1::uuid IS NULL OR tcr.timetable_config_id = $1)
           AND ($2::text IS NULL OR UPPER(tcr.status) = UPPER($2))
         ORDER BY tcr.created_at DESC LIMIT 120`,
        [timetableConfigId || null, status || null]
      )
    ).rows;
    const approvals = (
      await query(
        `SELECT tca.*, COALESCE(u.email,'System') AS actor_email
         FROM timetable_change_approvals tca
         LEFT JOIN users u ON u.id = tca.actor_id
         ORDER BY tca.created_at DESC LIMIT 200`
      )
    ).rows;
    return { requests: rows, approvals };
  },

  async createChangeRequest(payload, actor) {
    return withTransaction(async (client) => {
      const cfg = (await client.query('SELECT id, branch_id, section_id FROM timetable_configs WHERE id = $1', [payload.timetableConfigId])).rows[0];
      if (!cfg) throw ApiError.notFound('Timetable configuration not found');

      const ins = (
        await client.query(
          `INSERT INTO timetable_change_requests (
             timetable_config_id, schedule_entry_id, request_type, requested_by,
             branch_id, section_id, proposed_changes, reason, priority, status
           ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,'SUBMITTED') RETURNING *`,
          [
            payload.timetableConfigId,
            payload.scheduleEntryId || null,
            payload.requestType,
            actor?.id || null,
            payload.branchId || cfg.branch_id || null,
            payload.sectionId || cfg.section_id || null,
            JSON.stringify(payload.proposedChanges || {}),
            payload.reason,
            payload.priority || 'NORMAL',
          ]
        )
      ).rows[0];

      await client.query(
        `INSERT INTO timetable_change_approvals (change_request_id, action, actor_id, comments)
         VALUES ($1, 'SUBMITTED', $2, $3)`,
        [ins.id, actor?.id || null, payload.reason]
      );
      invalidateTimetableCaches();
      return ins;
    });
  },

  async decideChangeRequest(id, { action, comments = '' }, actor) {
    return withTransaction(async (client) => {
      const reqRow = (await client.query('SELECT * FROM timetable_change_requests WHERE id = $1 FOR UPDATE', [id])).rows[0];
      if (!reqRow) throw ApiError.notFound('Timetable change request not found');

      let nextStatus = reqRow.status;
      if (action === 'SUBMIT') nextStatus = 'SUBMITTED';
      else if (action === 'REVIEW') nextStatus = 'UNDER_REVIEW';
      else if (action === 'APPROVE') nextStatus = 'APPROVED';
      else if (action === 'REJECT') nextStatus = 'REJECTED';
      else if (action === 'CANCEL') nextStatus = 'CANCELLED';
      else if (action === 'APPLY') {
        if (reqRow.status !== 'APPROVED') {
          throw ApiError.badRequest('Only APPROVED change requests can be applied to a timetable');
        }
        nextStatus = 'APPLIED';
        if (reqRow.schedule_entry_id) {
          const pc = reqRow.proposed_changes || {};
          if (reqRow.request_type === 'FACULTY_CHANGE' && pc.facultyId) {
            await client.query('UPDATE timetable_schedule_entries SET faculty_id = $2, updated_at = CURRENT_TIMESTAMP WHERE id = $1', [reqRow.schedule_entry_id, pc.facultyId]);
          } else if (reqRow.request_type === 'ROOM_CHANGE' && (pc.classroomId || pc.labId)) {
            await client.query('UPDATE timetable_schedule_entries SET classroom_id = $2, lab_id = $3, updated_at = CURRENT_TIMESTAMP WHERE id = $1', [reqRow.schedule_entry_id, pc.classroomId || null, pc.labId || null]);
          } else if (reqRow.request_type === 'CANCEL_SLOT') {
            await client.query("UPDATE timetable_schedule_entries SET status = 'cancelled', updated_at = CURRENT_TIMESTAMP WHERE id = $1", [reqRow.schedule_entry_id]);
          }
        }
      }

      const updated = (
        await client.query(
          `UPDATE timetable_change_requests
           SET status = $2,
               reviewed_by = CASE WHEN $3 IN ('REVIEW','APPROVE','REJECT') THEN $4 ELSE reviewed_by END,
               reviewed_at = CASE WHEN $3 IN ('REVIEW','APPROVE','REJECT') THEN CURRENT_TIMESTAMP ELSE reviewed_at END,
               review_remarks = COALESCE(NULLIF($5,''), review_remarks),
               applied_by = CASE WHEN $3 = 'APPLY' THEN $4 ELSE applied_by END,
               applied_at = CASE WHEN $3 = 'APPLY' THEN CURRENT_TIMESTAMP ELSE applied_at END,
               updated_at = CURRENT_TIMESTAMP
           WHERE id = $1 RETURNING *`,
          [id, nextStatus, action, actor?.id || null, comments || '']
        )
      ).rows[0];

      const logAction = action === 'APPLY' ? 'APPLIED' : action === 'APPROVE' ? 'APPROVED' : action === 'REJECT' ? 'REJECTED' : action === 'CANCEL' ? 'CANCELLED' : action === 'REVIEW' ? 'REVIEWED' : 'SUBMITTED';
      await client.query(
        `INSERT INTO timetable_change_approvals (change_request_id, action, actor_id, comments)
         VALUES ($1,$2,$3,$4)`,
        [id, logAction, actor?.id || null, comments || logAction]
      );
      invalidateTimetableCaches();
      return updated;
    });
  },

  // ------------------ 6. 12 Comprehensive Timetable Reports ------------------
  async generateReport(reportType = 'college', filters = {}) {
    const ayId = filters.academicYearId ? Number(filters.academicYearId) : null;
    const bId = filters.branchId ? Number(filters.branchId) : null;
    const sId = filters.sectionId ? Number(filters.sectionId) : null;

    switch (reportType) {
      case 'branch_wise':
        return (
          await query(
            `SELECT b.code AS branch_code, b.name AS branch_name,
                    COUNT(DISTINCT s.id)::int AS active_sections,
                    COUNT(tse.id) FILTER (WHERE UPPER(COALESCE(tse.status,'ACTIVE')) IN ('SCHEDULED','ACTIVE','PUBLISHED'))::int AS scheduled_periods,
                    COUNT(DISTINCT tse.faculty_id)::int AS assigned_faculty_count
             FROM branches b
             LEFT JOIN sections s ON s.branch_id = b.id AND COALESCE(s.is_deleted, FALSE) = FALSE
             LEFT JOIN timetable_schedule_entries tse ON tse.branch_id = b.id
             WHERE b.is_deleted = FALSE AND ($1::int IS NULL OR b.id = $1)
             GROUP BY b.id ORDER BY b.code ASC`,
            [bId]
          )
        ).rows;
      case 'section_wise':
        return (
          await query(
            `SELECT b.code AS branch_code, s.code AS section_code, s.name AS section_name,
                    COUNT(tse.id) FILTER (WHERE UPPER(COALESCE(tse.status,'ACTIVE')) IN ('SCHEDULED','ACTIVE','PUBLISHED'))::int AS scheduled_periods,
                    COUNT(DISTINCT tse.subject_id)::int AS subjects_covered,
                    COUNT(DISTINCT tse.faculty_id)::int AS faculty_assigned
             FROM sections s
             JOIN branches b ON b.id = s.branch_id
             LEFT JOIN timetable_schedule_entries tse ON tse.section_id = s.id
             WHERE COALESCE(s.is_deleted, FALSE) = FALSE
               AND ($1::int IS NULL OR s.branch_id = $1) AND ($2::int IS NULL OR s.id = $2)
             GROUP BY b.code, s.id ORDER BY b.code, s.code`,
            [bId, sId]
          )
        ).rows;
      case 'classroom_utilization':
        return (
          await query(
            `SELECT c.room_number, c.classroom_name, c.room_type, c.capacity, COALESCE(c.maintenance_status,'available') AS maintenance_status,
                    COUNT(tse.id) FILTER (WHERE UPPER(COALESCE(tse.status,'ACTIVE')) IN ('SCHEDULED','ACTIVE','PUBLISHED'))::int AS occupied_periods,
                    ROUND(COUNT(tse.id) * 100.0 / GREATEST(1, 42), 1) AS utilization_pct
             FROM classrooms c
             LEFT JOIN timetable_schedule_entries tse ON tse.classroom_id = c.id
             WHERE COALESCE(c.is_active, TRUE) = TRUE
             GROUP BY c.id ORDER BY occupied_periods DESC`
          )
        ).rows;
      case 'lab_utilization':
        return (
          await query(
            `SELECT l.code AS lab_code, l.name AS lab_name, COALESCE(b.code,'ALL') AS branch_code, l.capacity,
                    COALESCE(l.maintenance_status,'available') AS maintenance_status,
                    COUNT(tse.id) FILTER (WHERE UPPER(COALESCE(tse.status,'ACTIVE')) IN ('SCHEDULED','ACTIVE','PUBLISHED'))::int AS occupied_periods,
                    ROUND(COUNT(tse.id) * 100.0 / GREATEST(1, 42), 1) AS utilization_pct
             FROM labs l
             LEFT JOIN branches b ON b.id = l.branch_id
             LEFT JOIN timetable_schedule_entries tse ON tse.lab_id = l.id
             WHERE COALESCE(l.is_active, TRUE) = TRUE
             GROUP BY l.id, b.code ORDER BY occupied_periods DESC`
          )
        ).rows;
      case 'faculty_workload':
      case 'faculty_free_periods':
        return (
          await query(
            `SELECT fp.employee_code, TRIM(CONCAT(fp.first_name,' ',fp.last_name)) AS faculty_name,
                    fp.designation, fp.max_weekly_periods,
                    COUNT(tse.id)::int AS scheduled_periods,
                    GREATEST(0, COALESCE(fp.max_weekly_periods, 24) - COUNT(tse.id)::int) AS free_periods
             FROM faculty_profiles fp
             LEFT JOIN timetable_schedule_entries tse ON tse.faculty_id = fp.id AND UPPER(COALESCE(tse.status,'ACTIVE')) IN ('SCHEDULED','ACTIVE','PUBLISHED')
             WHERE fp.is_deleted = FALSE
             GROUP BY fp.id ORDER BY ${reportType === 'faculty_free_periods' ? 'free_periods DESC' : 'scheduled_periods DESC'}`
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
      case 'substitutions':
        return (
          await query(
            `SELECT ts.effective_date, ts.status, ts.reason,
                    s.code AS section_code, sub.name AS subject_name, tp.period_name,
                    TRIM(CONCAT(ofp.first_name,' ',ofp.last_name)) AS original_faculty,
                    TRIM(CONCAT(sfp.first_name,' ',sfp.last_name)) AS substitute_faculty
             FROM timetable_substitutions ts
             LEFT JOIN timetable_schedule_entries tse ON tse.id = ts.schedule_entry_id
             LEFT JOIN sections s ON s.id = COALESCE(ts.section_id, tse.section_id)
             LEFT JOIN subjects sub ON sub.id = COALESCE(ts.subject_id, tse.subject_id)
             LEFT JOIN timetable_periods tp ON tp.id = COALESCE(ts.period_id, tse.period_id)
             LEFT JOIN faculty_profiles ofp ON ofp.id = ts.original_faculty_id
             LEFT JOIN faculty_profiles sfp ON sfp.id = ts.substitute_faculty_id
             ORDER BY ts.effective_date DESC, ts.created_at DESC LIMIT 200`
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
      case 'published_timetables':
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
      case 'change_history':
      case 'history':
        return (await this.getHistoryAndApprovals({})).changeLogs;
      default:
        return this.queryScheduleEntries({ academicYearId: ayId, branchId: bId, sectionId: sId, facultyId: filters.facultyId || null });
    }
  },
};
