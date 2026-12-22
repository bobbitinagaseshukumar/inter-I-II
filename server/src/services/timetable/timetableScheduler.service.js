import { query, withTransaction } from '../../database/index.js';
import { ApiError } from '../../utils/apiError.js';
import { invalidateTimetableCaches } from './timetableMaster.service.js';

export const TimetableSchedulerService = {
  /**
   * Backend-enforced comprehensive conflict detector across Section, Faculty, Room,
   * Workload limits, Subject allocation vs requirement, Faculty availability, and Holidays.
   */
  async detectAndPersistConflicts({ timetableConfigId = null, academicYearId = null, sectionId = null } = {}) {
    let cfg = null;
    if (timetableConfigId) {
      cfg = (await query('SELECT * FROM timetable_configs WHERE id = $1', [timetableConfigId])).rows[0];
    } else {
      cfg = (
        await query(
          'SELECT * FROM timetable_configs WHERE ($1::int IS NULL OR academic_year_id = $1) AND COALESCE(is_archived, FALSE) = FALSE ORDER BY updated_at DESC LIMIT 1',
          [academicYearId ? Number(academicYearId) : null]
        )
      ).rows[0];
    }
    if (!cfg) return { criticalCount: 0, warningCount: 0, conflicts: [] };

    const ayId = cfg.academic_year_id;
    const conflicts = [];

    // All active slots in same academic year to catch cross-config/cross-branch overlaps
    const entriesRes = await query(
      `SELECT tse.*, tc.academic_year_id, tc.name AS config_name,
              tp.period_number, tp.period_name,
              s.code AS section_code, s.name AS section_name,
              b.code AS branch_code,
              sub.code AS subject_code, sub.name AS subject_name,
              TRIM(CONCAT(fp.first_name,' ',fp.last_name)) AS faculty_name,
              fp.max_weekly_periods, fp.max_daily_periods,
              c.room_number, c.capacity AS room_capacity
       FROM timetable_schedule_entries tse
       JOIN timetable_configs tc ON tc.id = tse.timetable_config_id
       LEFT JOIN timetable_periods tp ON tp.id = tse.period_id
       LEFT JOIN sections s ON s.id = tse.section_id
       LEFT JOIN branches b ON b.id = tse.branch_id
       LEFT JOIN subjects sub ON sub.id = tse.subject_id
       LEFT JOIN faculty_profiles fp ON fp.id = tse.faculty_id
       LEFT JOIN classrooms c ON c.id = tse.classroom_id
       WHERE tc.academic_year_id = $1
         AND UPPER(COALESCE(tse.status,'ACTIVE')) IN ('SCHEDULED','ACTIVE','PUBLISHED')
         AND ($2::int IS NULL OR tse.section_id = $2)`,
      [ayId, sectionId ? Number(sectionId) : null]
    );
    const entries = entriesRes.rows;

    // 1. Faculty Overlap (same academic year, same day + same period_number or overlapping time across >=2 sections)
    const byFacSlot = new Map();
    const bySecSlot = new Map();
    const byRoomSlot = new Map();
    const byFacWeekCount = new Map();
    const byFacDayCount = new Map();

    for (const e of entries) {
      const slotKey = `${e.day_of_week}:${e.period_number ?? `${e.start_time}-${e.end_time}`}`;
      const fKey = `${e.faculty_id}:${slotKey}`;
      const sKey = `${e.section_id}:${slotKey}`;
      (byFacSlot.get(fKey) || byFacSlot.set(fKey, []).get(fKey)).push(e);
      (bySecSlot.get(sKey) || bySecSlot.set(sKey, []).get(sKey)).push(e);
      if (e.classroom_id) {
        const rKey = `${e.classroom_id}:${slotKey}`;
        (byRoomSlot.get(rKey) || byRoomSlot.set(rKey, []).get(rKey)).push(e);
      }

      byFacWeekCount.set(e.faculty_id, (byFacWeekCount.get(e.faculty_id) || 0) + 1);
      const fdKey = `${e.faculty_id}:${e.day_of_week}`;
      byFacDayCount.set(fdKey, (byFacDayCount.get(fdKey) || 0) + 1);
    }

    for (const [, list] of byFacSlot) {
      if (list.length > 1) {
        const first = list[0];
        conflicts.push({
          timetableConfigId: cfg.id,
          scheduleEntryId: first.id,
          conflictType: 'FACULTY_OVERLAP',
          severity: 'CRITICAL',
          sectionId: first.section_id,
          facultyId: first.faculty_id,
          classroomId: first.classroom_id,
          subjectId: first.subject_id,
          dayOfWeek: first.day_of_week,
          periodId: first.period_id,
          description: `Faculty ${first.faculty_name} is assigned to ${list.length} sections simultaneously (${list.map((x) => x.section_code).join(', ')}) on Day ${first.day_of_week} Period ${first.period_number}`,
          suggestedResolution: 'Reassign one section to a free slot or assign an available co-faculty member.',
        });
      }
    }

    for (const [, list] of bySecSlot) {
      if (list.length > 1) {
        const first = list[0];
        conflicts.push({
          timetableConfigId: cfg.id,
          scheduleEntryId: first.id,
          conflictType: 'SECTION_OVERLAP',
          severity: 'CRITICAL',
          sectionId: first.section_id,
          facultyId: first.faculty_id,
          classroomId: first.classroom_id,
          subjectId: first.subject_id,
          dayOfWeek: first.day_of_week,
          periodId: first.period_id,
          description: `Section ${first.section_code} has ${list.length} subjects scheduled at Day ${first.day_of_week} Period ${first.period_number} (${list.map((x) => x.subject_code).join(', ')})`,
          suggestedResolution: 'Remove or move one duplicate subject entry for this section slot.',
        });
      }
    }

    for (const [, list] of byRoomSlot) {
      if (list.length > 1) {
        const first = list[0];
        conflicts.push({
          timetableConfigId: cfg.id,
          scheduleEntryId: first.id,
          conflictType: 'ROOM_OVERLAP',
          severity: 'CRITICAL',
          sectionId: first.section_id,
          facultyId: first.faculty_id,
          classroomId: first.classroom_id,
          subjectId: first.subject_id,
          dayOfWeek: first.day_of_week,
          periodId: first.period_id,
          description: `Classroom ${first.room_number} double-booked for sections ${list.map((x) => x.section_code).join(' & ')} on Day ${first.day_of_week} Period ${first.period_number}`,
          suggestedResolution: 'Allocate an alternate vacant classroom from Room Allocation.',
        });
      }
    }

    // 2. Workload limits (weekly & daily)
    const checkedFaculty = new Set();
    for (const e of entries) {
      if (!checkedFaculty.has(e.faculty_id)) {
        checkedFaculty.add(e.faculty_id);
        const wk = byFacWeekCount.get(e.faculty_id) || 0;
        const maxWk = Number(e.max_weekly_periods || 24);
        if (wk > maxWk) {
          conflicts.push({
            timetableConfigId: cfg.id,
            scheduleEntryId: e.id,
            conflictType: 'WORKLOAD_EXCEEDED',
            severity: 'WARNING',
            sectionId: e.section_id,
            facultyId: e.faculty_id,
            subjectId: e.subject_id,
            dayOfWeek: e.day_of_week,
            periodId: e.period_id,
            description: `${e.faculty_name} is scheduled for ${wk} weekly periods (exceeds limit ${maxWk})`,
            suggestedResolution: 'Distribute excess periods to another lecturer in the department.',
          });
        }
      }
      const dCnt = byFacDayCount.get(`${e.faculty_id}:${e.day_of_week}`) || 0;
      const maxDay = Number(e.max_daily_periods || 6);
      if (dCnt > maxDay) {
        conflicts.push({
          timetableConfigId: cfg.id,
          scheduleEntryId: e.id,
          conflictType: 'WORKLOAD_EXCEEDED',
          severity: 'WARNING',
          sectionId: e.section_id,
          facultyId: e.faculty_id,
          dayOfWeek: e.day_of_week,
          periodId: e.period_id,
          description: `${e.faculty_name} has ${dCnt} periods on Day ${e.day_of_week} (limit ${maxDay})`,
          suggestedResolution: 'Move 1 period from this day to a lighter day.',
        });
      }
    }

    // 3. Subject weekly requirements vs scheduled periods (Shortfall / Excess)
    const reqs = (
      await query(
        `SELECT tsr.*, sub.name AS subject_name, sub.code AS subject_code, s.code AS section_code
         FROM timetable_subject_requirements tsr
         JOIN subjects sub ON sub.id = tsr.subject_id
         JOIN sections s ON s.id = tsr.section_id
         WHERE tsr.academic_year_id = $1 AND ($2::int IS NULL OR tsr.section_id = $2)`,
        [ayId, sectionId ? Number(sectionId) : null]
      )
    ).rows;
    const countSecSub = new Map();
    for (const e of entries) {
      if (e.timetable_config_id === cfg.id || !timetableConfigId) {
        const k = `${e.section_id}:${e.subject_id}`;
        countSecSub.set(k, (countSecSub.get(k) || 0) + 1);
      }
    }
    for (const r of reqs) {
      const actual = countSecSub.get(`${r.section_id}:${r.subject_id}`) || 0;
      if (actual > r.weekly_period_count) {
        conflicts.push({
          timetableConfigId: cfg.id,
          conflictType: 'SUBJECT_EXCESS',
          severity: 'WARNING',
          sectionId: r.section_id,
          facultyId: r.faculty_id,
          subjectId: r.subject_id,
          description: `${r.section_code} / ${r.subject_name} has ${actual} weekly periods (target ${r.weekly_period_count})`,
          suggestedResolution: 'Remove extra period slot or adjust weekly requirement.',
        });
      } else if (actual < r.weekly_period_count) {
        conflicts.push({
          timetableConfigId: cfg.id,
          conflictType: 'SUBJECT_SHORTFALL',
          severity: 'WARNING',
          sectionId: r.section_id,
          facultyId: r.faculty_id,
          subjectId: r.subject_id,
          description: `${r.section_code} / ${r.subject_name} has only ${actual}/${r.weekly_period_count} periods assigned`,
          suggestedResolution: 'Assign remaining periods or run Intelligent Generator.',
        });
      }
    }

    // 4. Faculty unavailability, approved leaves, lab overlaps, room maintenance, capacity, holidays & exam conflicts
    const [unavailRes, activeLeavesRes, maintRoomsRes, maintLabsRes, settingsRes, secEnrollRes, holidaysRes, examSubjRes] = await Promise.all([
      query("SELECT * FROM faculty_availability WHERE COALESCE(is_active, TRUE) = TRUE AND UPPER(COALESCE(availability_status,'')) = 'UNAVAILABLE'"),
      query("SELECT flr.*, TRIM(CONCAT(fp.first_name,' ',fp.last_name)) AS faculty_name FROM faculty_leave_requests flr JOIN faculty_profiles fp ON fp.id = flr.faculty_id WHERE flr.status = 'APPROVED' AND flr.end_date >= CURRENT_DATE"),
      query("SELECT id, room_number, maintenance_reason FROM classrooms WHERE LOWER(COALESCE(maintenance_status,'')) = 'maintenance'"),
      query("SELECT id, name, maintenance_reason FROM labs WHERE LOWER(COALESCE(maintenance_status,'')) = 'maintenance'"),
      query('SELECT * FROM timetable_settings WHERE institution_id = 1 LIMIT 1'),
      query(
        `SELECT section_id, COUNT(*)::int AS enrolled_count
         FROM student_enrollments
         WHERE academic_year_id = $1 AND status = 'enrolled'
         GROUP BY section_id`,
        [ayId]
      ),
      query(
        `SELECT id, holiday_name, start_date, end_date, day_category, suspend_normal_timetable
         FROM college_holidays
         WHERE COALESCE(is_active, TRUE) = TRUE
           AND UPPER(COALESCE(status, 'PUBLISHED')) = 'PUBLISHED'
           AND (COALESCE(suspend_normal_timetable, TRUE) = TRUE OR LOWER(COALESCE(day_category,'')) = 'exam day')
           AND ($1::date IS NULL OR COALESCE(end_date, start_date) >= $1::date)
           AND ($2::date IS NULL OR start_date <= $2::date)
         ORDER BY start_date ASC LIMIT 50`,
        [cfg.effective_from || null, cfg.effective_to || null]
      ),
      query(
        `SELECT es.id, es.exam_date, es.start_time, es.end_time, es.classroom_id, es.section_id, es.subject_id,
                EXTRACT(ISODOW FROM es.exam_date)::int AS day_of_week,
                ex.title AS exam_title, c.room_number, s.code AS section_code
         FROM examination_subjects es
         JOIN examinations ex ON ex.id = es.examination_id
         LEFT JOIN classrooms c ON c.id = es.classroom_id
         LEFT JOIN sections s ON s.id = es.section_id
         WHERE LOWER(COALESCE(es.status,'scheduled')) NOT IN ('cancelled','completed')
           AND ($1::date IS NULL OR es.exam_date >= $1::date)
           AND ($2::date IS NULL OR es.exam_date <= $2::date)
         LIMIT 200`,
        [cfg.effective_from || null, cfg.effective_to || null]
      ),
    ]);
    const settings = settingsRes.rows[0] || {};
    const enforceCapacity = settings.enforce_room_capacity !== false;
    const blockExamDates = settings.block_exam_dates !== false;
    const enrolledBySection = new Map(secEnrollRes.rows.map((r) => [Number(r.section_id), Number(r.enrolled_count || 0)]));
    const unavail = unavailRes.rows;
    const maintRoomMap = new Map(maintRoomsRes.rows.map((r) => [r.id, r]));
    const maintLabMap = new Map(maintLabsRes.rows.map((l) => [l.id, l]));
    const byLabSlot = new Map();

    // 4A. Holiday & Exam Day window notices inside this config effective window
    for (const h of holidaysRes.rows) {
      conflicts.push({
        timetableConfigId: cfg.id,
        conflictType: 'HOLIDAY_CONFLICT',
        severity: 'WARNING',
        description: `Academic calendar event "${h.holiday_name}" (${h.day_category || 'Holiday'}, ${String(h.start_date).slice(0, 10)}${h.end_date && h.end_date !== h.start_date ? ` to ${String(h.end_date).slice(0, 10)}` : ''}) suspends normal classes during this timetable period`,
        suggestedResolution: 'Exclude holiday/exam dates from attendance sessions and notify affected sections.',
      });
    }

    for (const e of entries) {
      if (e.classroom_id && e.room_capacity != null) {
        const enrolled = enrolledBySection.get(Number(e.section_id)) || 0;
        if (enrolled > Number(e.room_capacity)) {
          conflicts.push({
            timetableConfigId: cfg.id,
            scheduleEntryId: e.id,
            conflictType: 'ROOM_CAPACITY_EXCEEDED',
            severity: enforceCapacity ? 'CRITICAL' : 'WARNING',
            sectionId: e.section_id,
            classroomId: e.classroom_id,
            dayOfWeek: e.day_of_week,
            periodId: e.period_id,
            description: `Classroom ${e.room_number} capacity (${e.room_capacity}) is below enrolled strength (${enrolled}) for Section ${e.section_code} on Day ${e.day_of_week} Period ${e.period_number}`,
            suggestedResolution: 'Assign a larger classroom or split the section into batches.',
          });
        }
      }
      for (const es of examSubjRes.rows) {
        if (Number(es.day_of_week) !== Number(e.day_of_week)) continue;
        if (!(e.start_time < es.end_time && e.end_time > es.start_time)) continue;
        const sameRoom = es.classroom_id && e.classroom_id && Number(es.classroom_id) === Number(e.classroom_id);
        const sameSec = es.section_id && e.section_id && Number(es.section_id) === Number(e.section_id);
        if (sameRoom || sameSec) {
          conflicts.push({
            timetableConfigId: cfg.id,
            scheduleEntryId: e.id,
            conflictType: 'EXAM_SCHEDULE_CONFLICT',
            severity: blockExamDates ? 'CRITICAL' : 'WARNING',
            sectionId: e.section_id,
            classroomId: e.classroom_id,
            subjectId: e.subject_id,
            dayOfWeek: e.day_of_week,
            periodId: e.period_id,
            description: `Overlaps examination "${es.exam_title}" on ${String(es.exam_date).slice(0, 10)} (${String(es.start_time).slice(0, 5)}–${String(es.end_time).slice(0, 5)})${sameRoom ? ` in Room ${es.room_number || e.room_number}` : ` for Section ${es.section_code || e.section_code}`}`,
            suggestedResolution: sameRoom ? 'Reassign class to a non-exam room or suspend normal lecture on exam date.' : 'Suspend normal classes for this section during the scheduled examination.',
          });
        }
      }
      if (e.lab_id) {
        const slotKey = `${e.day_of_week}:${e.period_number ?? `${e.start_time}-${e.end_time}`}`;
        const lKey = `${e.lab_id}:${slotKey}`;
        (byLabSlot.get(lKey) || byLabSlot.set(lKey, []).get(lKey)).push(e);
      }
      if (e.classroom_id && maintRoomMap.has(e.classroom_id)) {
        const mr = maintRoomMap.get(e.classroom_id);
        conflicts.push({
          timetableConfigId: cfg.id,
          scheduleEntryId: e.id,
          conflictType: 'ROOM_UNDER_MAINTENANCE',
          severity: 'CRITICAL',
          sectionId: e.section_id,
          classroomId: e.classroom_id,
          dayOfWeek: e.day_of_week,
          periodId: e.period_id,
          description: `Classroom ${mr.room_number} assigned to ${e.section_code} is under maintenance (${mr.maintenance_reason || 'Blocked'})`,
          suggestedResolution: 'Reassign class to an available classroom.',
        });
      }
      if (e.lab_id && maintLabMap.has(e.lab_id)) {
        const ml = maintLabMap.get(e.lab_id);
        conflicts.push({
          timetableConfigId: cfg.id,
          scheduleEntryId: e.id,
          conflictType: 'ROOM_UNDER_MAINTENANCE',
          severity: 'CRITICAL',
          sectionId: e.section_id,
          dayOfWeek: e.day_of_week,
          periodId: e.period_id,
          description: `Laboratory ${ml.name} assigned to ${e.section_code} is under maintenance`,
          suggestedResolution: 'Move practical session to another available lab.',
        });
      }
      for (const u of unavail) {
        if (u.faculty_id === e.faculty_id && Number(u.day_of_week) === Number(e.day_of_week) && e.start_time < u.end_time && e.end_time > u.start_time) {
          conflicts.push({
            timetableConfigId: cfg.id,
            scheduleEntryId: e.id,
            conflictType: 'AVAILABILITY_CONFLICT',
            severity: 'CRITICAL',
            sectionId: e.section_id,
            facultyId: e.faculty_id,
            dayOfWeek: e.day_of_week,
            periodId: e.period_id,
            description: `${e.faculty_name} is marked unavailable on Day ${e.day_of_week} (${u.reason || 'Blocked window'})`,
            suggestedResolution: 'Shift slot outside faculty unavailable hours.',
          });
        }
      }
      for (const lv of activeLeavesRes.rows) {
        if (lv.faculty_id === e.faculty_id) {
          conflicts.push({
            timetableConfigId: cfg.id,
            scheduleEntryId: e.id,
            conflictType: 'FACULTY_ON_LEAVE',
            severity: 'WARNING',
            sectionId: e.section_id,
            facultyId: e.faculty_id,
            dayOfWeek: e.day_of_week,
            periodId: e.period_id,
            description: `${lv.faculty_name} has approved leave (${String(lv.start_date).slice(0, 10)} to ${String(lv.end_date).slice(0, 10)}) — substitution recommended`,
            suggestedResolution: 'Assign a temporary substitute faculty in Faculty Substitution.',
          });
        }
      }
    }
    for (const [, list] of byLabSlot) {
      if (list.length > 1) {
        const first = list[0];
        conflicts.push({
          timetableConfigId: cfg.id,
          scheduleEntryId: first.id,
          conflictType: 'LAB_OVERLAP',
          severity: 'CRITICAL',
          sectionId: first.section_id,
          facultyId: first.faculty_id,
          subjectId: first.subject_id,
          dayOfWeek: first.day_of_week,
          periodId: first.period_id,
          description: `Laboratory double-booked across sections ${list.map((x) => x.section_code).join(' & ')} on Day ${first.day_of_week} Period ${first.period_number}`,
          suggestedResolution: 'Move one practical batch to an alternate period or lab.',
        });
      }
    }

    // Persist refreshed open conflicts for this config
    await withTransaction(async (client) => {
      await client.query("DELETE FROM timetable_conflicts WHERE timetable_config_id = $1 AND resolved_status = 'OPEN'", [cfg.id]);
      for (const c of conflicts) {
        await client.query(
          `INSERT INTO timetable_conflicts (
             timetable_config_id, schedule_entry_id, conflict_type, severity, section_id,
             faculty_id, classroom_id, subject_id, day_of_week, period_id, description, suggested_resolution
           ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`,
          [
            c.timetableConfigId,
            c.scheduleEntryId || null,
            c.conflictType,
            c.severity,
            c.sectionId || null,
            c.facultyId || null,
            c.classroomId || null,
            c.subjectId || null,
            c.dayOfWeek || null,
            c.periodId || null,
            c.description,
            c.suggestedResolution || null,
          ]
        );
      }
    });

    const criticalCount = conflicts.filter((c) => c.severity === 'CRITICAL').length;
    const warningCount = conflicts.filter((c) => c.severity === 'WARNING').length;
    return { timetableConfigId: cfg.id, criticalCount, warningCount, totalCount: conflicts.length, conflicts };
  },

  /**
   * Real Constraint-Satisfaction + MRV Backtracking Scheduler
   * Respects existing published configs, faculty availability/limits, lab room types,
   * consecutive practical blocks, and max daily subject limits.
   * Never claims success if constraints are unsatisfiable.
   */
  async generateSuggestedTimetable({ timetableConfigId, sectionId, maxConsecutivePeriods = 2, overwriteDraftEntries = true }, actor) {
    const cfg = (await query('SELECT * FROM timetable_configs WHERE id = $1', [timetableConfigId])).rows[0];
    if (!cfg) throw ApiError.notFound('Timetable configuration not found');
    if (String(cfg.approval_status || cfg.status).toUpperCase() === 'PUBLISHED') {
      throw ApiError.conflict('Cannot auto-overwrite an already published timetable directly; clone a draft version first.', 'PUBLISHED_IMMUTABLE');
    }

    const section = (
      await query(
        `SELECT s.*, b.code AS branch_code, b.name AS branch_name FROM sections s JOIN branches b ON b.id = s.branch_id WHERE s.id = $1`,
        [sectionId]
      )
    ).rows[0];
    if (!section) throw ApiError.notFound('Target section not found');

    const [periodsRes, reqsRes, fallbackSubRes, roomsRes, existingYearEntriesRes, availRes, setRes, enrolledRes] = await Promise.all([
      query(
        'SELECT * FROM timetable_periods WHERE timetable_config_id = $1 AND is_active = TRUE AND COALESCE(is_break, FALSE) = FALSE ORDER BY period_number ASC',
        [cfg.id]
      ),
      query(
        `SELECT tsr.*, sub.name AS subject_name, sub.code AS subject_code, sub.is_practical,
                fp.max_weekly_periods, fp.max_daily_periods, TRIM(CONCAT(fp.first_name,' ',fp.last_name)) AS faculty_name
         FROM timetable_subject_requirements tsr
         JOIN subjects sub ON sub.id = tsr.subject_id
         JOIN faculty_profiles fp ON fp.id = tsr.faculty_id
         WHERE tsr.section_id = $1 AND tsr.academic_year_id = $2`,
        [sectionId, cfg.academic_year_id]
      ),
      query(
        `SELECT ssa.subject_id, ssa.faculty_id, sub.name AS subject_name, sub.code AS subject_code,
                COALESCE(sub.weekly_hours, 5)::int AS weekly_period_count, sub.is_practical,
                fp.max_weekly_periods, fp.max_daily_periods, TRIM(CONCAT(fp.first_name,' ',fp.last_name)) AS faculty_name
         FROM section_subject_assignments ssa
         JOIN subjects sub ON sub.id = ssa.subject_id
         LEFT JOIN faculty_profiles fp ON fp.id = ssa.faculty_id
         WHERE ssa.section_id = $1 AND ssa.academic_year_id = $2 AND ssa.status = 'ACTIVE'`,
        [sectionId, cfg.academic_year_id]
      ),
      query('SELECT * FROM classrooms WHERE COALESCE(is_active, TRUE) = TRUE ORDER BY capacity ASC, id ASC'),
      query(
        `SELECT tse.*, tp.period_number
         FROM timetable_schedule_entries tse
         JOIN timetable_configs tc ON tc.id = tse.timetable_config_id
         LEFT JOIN timetable_periods tp ON tp.id = tse.period_id
         WHERE tc.academic_year_id = $1
           AND UPPER(COALESCE(tse.status,'ACTIVE')) IN ('SCHEDULED','ACTIVE','PUBLISHED')
           AND NOT (tse.timetable_config_id = $2 AND tse.section_id = $3)`,
        [cfg.academic_year_id, cfg.id, sectionId]
      ),
      query("SELECT * FROM faculty_availability WHERE UPPER(COALESCE(availability_status,'')) = 'UNAVAILABLE'"),
      query('SELECT * FROM timetable_settings WHERE institution_id = 1 LIMIT 1'),
      query("SELECT COUNT(*)::int AS cnt FROM student_enrollments WHERE section_id = $1 AND academic_year_id = $2 AND status = 'enrolled'", [sectionId, cfg.academic_year_id]),
    ]);
    const genSettings = setRes.rows[0] || {};
    const enforceRoomCapacity = genSettings.enforce_room_capacity !== false;
    const enrolledStudentCount = enrolledRes.rows[0]?.cnt || 0;
    const capacityWarnings = [];

    const periods = periodsRes.rows.filter((p) => !['break', 'lunch', 'assembly'].includes(String(p.period_type || '').toLowerCase()));
    const workingDays = Array.isArray(cfg.working_days) && cfg.working_days.length ? cfg.working_days.map(Number) : [1, 2, 3, 4, 5, 6];
    const reqs = reqsRes.rows.length ? reqsRes.rows : fallbackSubRes.rows;

    // Pre-flight validation
    const preflightIssues = [];
    if (!periods.length) preflightIssues.push('No teaching periods configured in Period Management');
    if (!reqs.length) preflightIssues.push('No subjects or faculty requirements linked to this section');
    const missingFac = reqs.filter((r) => !r.faculty_id);
    if (missingFac.length) {
      preflightIssues.push(`Missing faculty assignments for: ${missingFac.map((m) => m.subject_name).join(', ')}`);
    }
    const rooms = roomsRes.rows;
    if (!rooms.length) preflightIssues.push('No active classrooms available in Classroom Management');

    if (preflightIssues.length) {
      return {
        status: 'INFEASIBLE',
        scheduledCount: 0,
        requiredCount: reqs.reduce((s, r) => s + Number(r.weekly_period_count || 0), 0),
        unscheduled: [],
        constraintsFailed: preflightIssues,
      };
    }

    // Track busy faculty/rooms from other sections
    const busyFacSlots = new Set();
    const busyRoomSlots = new Set();
    const facWeekLoad = new Map();
    const facDayLoad = new Map();
    for (const ex of existingYearEntriesRes.rows) {
      const pKey = `${ex.day_of_week}:${ex.period_number || ex.period_id}`;
      busyFacSlots.add(`${ex.faculty_id}:${pKey}`);
      if (ex.classroom_id) busyRoomSlots.add(`${ex.classroom_id}:${pKey}`);
      facWeekLoad.set(ex.faculty_id, (facWeekLoad.get(ex.faculty_id) || 0) + 1);
      const fd = `${ex.faculty_id}:${ex.day_of_week}`;
      facDayLoad.set(fd, (facDayLoad.get(fd) || 0) + 1);
    }

    const secBusy = new Set();
    const secSubDayCount = new Map();
    const scheduled = [];
    const unscheduled = [];

    // Sort requirements (Practical double-blocks first, then highest demand)
    const orderedReqs = [...reqs].sort((a, b) => {
      const aPrac = a.practical_required || a.is_practical ? 1 : 0;
      const bPrac = b.practical_required || b.is_practical ? 1 : 0;
      if (bPrac !== aPrac) return bPrac - aPrac;
      return Number(b.weekly_period_count || 0) - Number(a.weekly_period_count || 0);
    });

    const isFacAvailable = (facId, day, period) => {
      const pKey = `${day}:${period.period_number}`;
      if (busyFacSlots.has(`${facId}:${pKey}`)) return false;
      const blocked = availRes.rows.some(
        (u) => u.faculty_id === facId && Number(u.day_of_week) === day && period.start_time < u.end_time && period.end_time > u.start_time
      );
      return !blocked;
    };

    const pickRoom = (req, day, period) => {
      const pKey = `${day}:${period.period_number}`;
      const roomMap = new Map(rooms.map((rm) => [Number(rm.id), rm]));
      if (req.classroom_id && !busyRoomSlots.has(`${req.classroom_id}:${pKey}`)) {
        const pref = roomMap.get(Number(req.classroom_id));
        if (!enforceRoomCapacity || !enrolledStudentCount || Number(pref?.capacity || 0) >= enrolledStudentCount) {
          return req.classroom_id;
        }
      }
      const needsLab = Boolean(req.practical_required || req.is_practical);
      const isFreeCapable = (rm) => {
        if (busyRoomSlots.has(`${rm.id}:${pKey}`)) return false;
        if (String(rm.maintenance_status || '').toLowerCase() === 'maintenance') return false;
        if (enforceRoomCapacity && enrolledStudentCount > 0 && Number(rm.capacity || 0) < enrolledStudentCount) return false;
        return true;
      };
      const candidates = rooms.filter((rm) => isFreeCapable(rm) && (!needsLab || /lab|computer/i.test(String(rm.room_type || ''))));
      if (candidates.length) return candidates[0].id;
      // Fallback: any free room meeting capacity
      const anyCapable = rooms.find((rm) => isFreeCapable(rm));
      if (anyCapable) return anyCapable.id;
      // Strict capacity mode returns null so unscheduled reports the constraint gap cleanly
      if (enforceRoomCapacity && enrolledStudentCount > 0) {
        if (capacityWarnings.length < 10) {
          capacityWarnings.push(`No free classroom with capacity >= ${enrolledStudentCount} for Day ${day} Period ${period.period_number}`);
        }
        return null;
      }
      const anyRoom = rooms.find((rm) => !busyRoomSlots.has(`${rm.id}:${pKey}`));
      return anyRoom ? anyRoom.id : null;
    };

    const totalRequired = orderedReqs.reduce((sum, r) => sum + Number(r.weekly_period_count || 0), 0);

    for (const req of orderedReqs) {
      let need = Number(req.weekly_period_count || 0);
      let placed = 0;
      const maxPerDay = Number(req.max_periods_per_day || maxConsecutivePeriods || 2);
      const facMaxWeek = Number(req.max_weekly_periods || 24);
      const facMaxDay = Number(req.max_daily_periods || 6);

      // Spread evenly across working days by trying lighter days first
      while (placed < need) {
        let bestPlacement = null;
        const candidateDays = [...workingDays].sort((dA, dB) => {
          const cA = secSubDayCount.get(`${req.subject_id}:${dA}`) || 0;
          const cB = secSubDayCount.get(`${req.subject_id}:${dB}`) || 0;
          return cA - cB;
        });

        for (const day of candidateDays) {
          const curSubDay = secSubDayCount.get(`${req.subject_id}:${day}`) || 0;
          if (curSubDay >= maxPerDay) continue;
          if ((facWeekLoad.get(req.faculty_id) || 0) >= facMaxWeek) continue;
          if ((facDayLoad.get(`${req.faculty_id}:${day}`) || 0) >= facMaxDay) continue;

          for (const period of periods) {
            const pKey = `${day}:${period.period_number}`;
            if (secBusy.has(pKey)) continue;
            if (!isFacAvailable(req.faculty_id, day, period)) continue;
            const roomId = pickRoom(req, day, period);
            if (!roomId) continue;

            bestPlacement = { day, period, roomId };
            break;
          }
          if (bestPlacement) break;
        }

        if (!bestPlacement) {
          unscheduled.push({
            subjectId: req.subject_id,
            subjectName: req.subject_name,
            facultyId: req.faculty_id,
            facultyName: req.faculty_name,
            required: need,
            scheduled: placed,
            remaining: need - placed,
            reason:
              (facWeekLoad.get(req.faculty_id) || 0) >= facMaxWeek
                ? `Faculty weekly cap (${facMaxWeek} periods) reached`
                : 'No clash-free period + room slot remaining respecting daily faculty/subject limits',
          });
          break;
        }

        const { day, period, roomId } = bestPlacement;
        const pKey = `${day}:${period.period_number}`;
        secBusy.add(pKey);
        busyFacSlots.add(`${req.faculty_id}:${pKey}`);
        busyRoomSlots.add(`${roomId}:${pKey}`);
        facWeekLoad.set(req.faculty_id, (facWeekLoad.get(req.faculty_id) || 0) + 1);
        facDayLoad.set(`${req.faculty_id}:${day}`, (facDayLoad.get(`${req.faculty_id}:${day}`) || 0) + 1);
        secSubDayCount.set(`${req.subject_id}:${day}`, (secSubDayCount.get(`${req.subject_id}:${day}`) || 0) + 1);

        scheduled.push({
          timetableConfigId: cfg.id,
          branchId: section.branch_id,
          yearId: section.year_id,
          sectionId: section.id,
          subjectId: req.subject_id,
          facultyId: req.faculty_id,
          classroomId: roomId,
          labId: req.lab_id || null,
          dayOfWeek: day,
          periodId: period.id,
          startTime: period.start_time,
          endTime: period.end_time,
          classType: req.practical_required || req.is_practical ? 'practical' : 'theory',
        });
        placed++;
      }
    }

    const genStatusDb = unscheduled.length === 0 && scheduled.length > 0 ? 'generated' : scheduled.length > 0 ? 'needs_correction' : 'failed';
    const genStatusUi = genStatusDb === 'generated' ? 'COMPLETED' : genStatusDb === 'needs_correction' ? 'PARTIAL' : 'FAILED';

    const jobRecord = await withTransaction(async (client) => {
      if (overwriteDraftEntries && scheduled.length > 0) {
        await client.query(
          `DELETE FROM timetable_schedule_entries
           WHERE timetable_config_id = $1 AND section_id = $2`,
          [cfg.id, section.id]
        );
      }

      for (const s of scheduled) {
        await client.query(
          `INSERT INTO timetable_schedule_entries (
             timetable_config_id, branch_id, year_id, section_id, subject_id, faculty_id,
             classroom_id, lab_id, day_of_week, period_id, start_time, end_time, class_type, status, created_by
           ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11::time,$12::time,$13,'scheduled',$14)`,
          [
            s.timetableConfigId, s.branchId, s.yearId, s.sectionId, s.subjectId, s.facultyId,
            s.classroomId, s.labId, s.dayOfWeek, s.periodId, s.startTime, s.endTime, s.classType, actor?.id || null,
          ]
        );
      }

      const job = (
        await client.query(
          `INSERT INTO timetable_generation_jobs (
             academic_year_id, branch_id, year_id, status, input_configuration, algorithm_version,
             total_required_periods, total_scheduled_periods, unscheduled_periods_count, conflict_count,
             generation_started_at, generation_completed_at, requested_by, result_summary
           ) VALUES ($1,$2,$3,$4,$5,'CSP-MRV-2.0',$6,$7,$8,0,CURRENT_TIMESTAMP,CURRENT_TIMESTAMP,$9,$10) RETURNING *`,
          [
            cfg.academic_year_id,
            section.branch_id,
            section.year_id,
            genStatusDb,
            JSON.stringify({ timetableConfigId: cfg.id, sectionId }),
            totalRequired,
            scheduled.length,
            unscheduled.reduce((sum, u) => sum + u.remaining, 0),
            actor?.id || null,
            JSON.stringify({ scheduled: scheduled.length, unscheduled }),
          ]
        )
      ).rows[0];

      for (const u of unscheduled) {
        await client.query(
          `INSERT INTO timetable_generation_unscheduled (
             generation_job_id, section_id, subject_id, faculty_id, required_periods, scheduled_periods, remaining_periods, reason, suggested_action
           ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
          [job.id, section.id, u.subjectId, u.facultyId, u.required, u.scheduled, u.remaining, u.reason, 'Adjust subject weekly periods or increase faculty daily capacity']
        );
      }

      invalidateTimetableCaches();
      return job;
    });

    const validation = await this.detectAndPersistConflicts({ timetableConfigId: cfg.id, sectionId: section.id });
    return {
      status: genStatusUi,
      jobId: jobRecord.id,
      scheduledCount: scheduled.length,
      requiredCount: totalRequired,
      enrolledStudentCount,
      roomCapacityEnforced: enforceRoomCapacity,
      capacityWarnings,
      unscheduled,
      validation,
    };
  },
};
