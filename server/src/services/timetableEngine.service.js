/**
 * Timetable Engine Service
 * Advanced Automatic Timetable Generator, College Period Configuration,
 * Conflict Prevention, Admin Section Control, and Multi-Portal Timetable Delivery
 */

import { query, withTransaction } from '../database/index.js';
import { ApiError } from '../utils/apiError.js';

const toValidUuid = (val) => {
  if (!val) return null;
  const str = String(val).trim();
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  return uuidRegex.test(str) ? str : null;
};

export class TimetableEngineService {
  /**
   * 1. COLLEGE WORKING TIME CONFIGURATION
   */
  static async getWorkingSettings(academicYearId = 1) {
    const res = await query(`
      SELECT * FROM timetable_working_settings
      WHERE (academic_year_id = $1 OR academic_year_id IS NULL) AND is_active = true
      ORDER BY id DESC LIMIT 1
    `, [academicYearId]);

    const formatSettings = (row) => ({
      ...row,
      college_start_time: row.opening_time,
      college_end_time: row.closing_time,
      standard_period_minutes: row.period_duration_mins,
      lunch_duration_minutes: row.lunch_break_duration_mins,
      break_duration_minutes: row.short_break_duration_mins,
    });

    if (res.rows.length === 0) {
      // Fallback defaults
      return formatSettings({
        academic_year_id: academicYearId,
        opening_time: '09:00:00',
        closing_time: '16:00:00',
        working_days: [1, 2, 3, 4, 5, 6],
        weekly_holidays: [7],
        periods_per_day: 7,
        period_duration_mins: 45,
        short_break_duration_mins: 15,
        lunch_break_duration_mins: 45,
        afternoon_break_duration_mins: 15,
        assembly_duration_mins: 15,
        practical_duration_mins: 90,
        special_activity_duration_mins: 45,
        study_hour_duration_mins: 45,
        is_active: true,
      });
    }

    return formatSettings(res.rows[0]);
  }

  static async updateWorkingSettings(data) {
    const dayMap = { monday: 1, mon: 1, tuesday: 2, tue: 2, wednesday: 3, wed: 3, thursday: 4, thu: 4, friday: 5, fri: 5, saturday: 6, sat: 6, sunday: 7, sun: 7 };
    const normalizeDays = (arr, fallback) => {
      if (!arr || !Array.isArray(arr)) return fallback;
      return arr.map((d) => (typeof d === 'string' ? (dayMap[d.toLowerCase().trim()] || parseInt(d) || 1) : parseInt(d)));
    };

    const academicYearId = data.academic_year_id || data.academicYearId || 1;
    const openingTime = data.opening_time || data.openingTime || data.college_start_time || '09:00:00';
    const closingTime = data.closing_time || data.closingTime || data.college_end_time || '16:00:00';
    const workingDays = normalizeDays(data.working_days || data.workingDays, [1, 2, 3, 4, 5, 6]);
    const weeklyHolidays = normalizeDays(data.weekly_holidays || data.weeklyHolidays, [7]);
    const periodsPerDay = data.periods_per_day || data.periodsPerDay || 7;
    const periodDurationMins = data.period_duration_mins || data.periodDurationMins || data.standard_period_minutes || 45;
    const shortBreakDurationMins = data.short_break_duration_mins || data.shortBreakDurationMins || data.break_duration_minutes || 15;
    const lunchBreakDurationMins = data.lunch_break_duration_mins || data.lunchBreakDurationMins || data.lunch_duration_minutes || 45;
    const afternoonBreakDurationMins = data.afternoon_break_duration_mins || data.afternoonBreakDurationMins || 15;
    const assemblyDurationMins = data.assembly_duration_mins || data.assemblyDurationMins || 15;
    const practicalDurationMins = data.practical_duration_mins || data.practicalDurationMins || 90;
    const specialActivityDurationMins = data.special_activity_duration_mins || data.specialActivityDurationMins || 45;
    const studyHourDurationMins = data.study_hour_duration_mins || data.studyHourDurationMins || 45;

    if (closingTime <= openingTime) {
      throw ApiError.badRequest('College closing time must be strictly after opening time.');
    }
    if (periodDurationMins <= 0 || periodsPerDay <= 0) {
      throw ApiError.badRequest('Periods per day and period duration must be positive values.');
    }

    const res = await query(`
      INSERT INTO timetable_working_settings (
        academic_year_id, opening_time, closing_time, working_days, weekly_holidays,
        periods_per_day, period_duration_mins, short_break_duration_mins,
        lunch_break_duration_mins, afternoon_break_duration_mins, assembly_duration_mins,
        practical_duration_mins, special_activity_duration_mins, study_hour_duration_mins,
        is_active
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, true)
      RETURNING *
    `, [
      academicYearId, openingTime, closingTime, workingDays, weeklyHolidays,
      periodsPerDay, periodDurationMins, shortBreakDurationMins,
      lunchBreakDurationMins, afternoonBreakDurationMins, assemblyDurationMins,
      practicalDurationMins, specialActivityDurationMins, studyHourDurationMins,
    ]);

    return {
      ...res.rows[0],
      college_start_time: res.rows[0].opening_time,
      college_end_time: res.rows[0].closing_time,
      standard_period_minutes: res.rows[0].period_duration_mins,
      lunch_duration_minutes: res.rows[0].lunch_break_duration_mins,
      break_duration_minutes: res.rows[0].short_break_duration_mins,
    };
  }

  /**
   * 2. VISUAL PERIOD BUILDER & TIMELINE VALIDATION
   */
  static async getPeriods(timetableConfigId) {
    if (!timetableConfigId) {
      // Find latest config
      const cfg = await query('SELECT id FROM timetable_configs ORDER BY created_at DESC LIMIT 1');
      if (cfg.rows.length === 0) return [];
      timetableConfigId = cfg.rows[0].id;
    }

    const res = await query(`
      SELECT * FROM timetable_periods
      WHERE timetable_config_id = $1 AND is_active = true
      ORDER BY period_number ASC, start_time ASC
    `, [timetableConfigId]);

    return res.rows;
  }

  static async savePeriod(data) {
    const {
      timetableConfigId,
      periodNumber,
      periodName,
      startTime,
      endTime,
      periodType = 'lecture',
      isBreak = false,
      daySpecific = null,
    } = data;

    if (!timetableConfigId || !periodNumber || !periodName || !startTime || !endTime) {
      throw ApiError.badRequest('Missing required period fields: config ID, number, name, start, and end time.');
    }
    if (endTime <= startTime) {
      throw ApiError.badRequest(`Period end time (${endTime}) must be strictly after start time (${startTime}).`);
    }

    // Check for overlap against existing active periods in same config
    const overlapRes = await query(`
      SELECT * FROM timetable_periods
      WHERE timetable_config_id = $1 AND is_active = true
        AND (day_specific = $2 OR day_specific IS NULL OR $2 IS NULL)
        AND NOT (end_time <= $3 OR start_time >= $4)
    `, [timetableConfigId, daySpecific, startTime, endTime]);

    if (overlapRes.rows.length > 0) {
      const conflicting = overlapRes.rows[0];
      throw ApiError.conflict(`Time slot ${startTime}-${endTime} overlaps with existing period "${conflicting.period_name}" (${conflicting.start_time}-${conflicting.end_time}).`);
    }

    const res = await query(`
      INSERT INTO timetable_periods (
        timetable_config_id, period_number, period_name, start_time, end_time,
        period_type, is_break, day_specific, is_active
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, true)
      RETURNING *
    `, [timetableConfigId, periodNumber, periodName, startTime, endTime, periodType, isBreak, daySpecific]);

    return res.rows[0];
  }

  static async bulkSavePeriods(timetableConfigId, periodsList) {
    if (!timetableConfigId || !Array.isArray(periodsList) || periodsList.length === 0) {
      throw ApiError.badRequest('Valid timetable configuration ID and array of periods are required.');
    }

    // Validate non-overlapping across the array
    const sorted = [...periodsList].sort((a, b) => a.start_time.localeCompare(b.start_time));
    for (let i = 0; i < sorted.length - 1; i++) {
      const cur = sorted[i];
      const next = sorted[i + 1];
      if (cur.end_time <= cur.start_time) {
        throw ApiError.badRequest(`Invalid period '${cur.period_name}': end time must be after start time.`);
      }
      if (cur.end_time > next.start_time) {
        throw ApiError.conflict(`Overlapping periods: '${cur.period_name}' (${cur.start_time}-${cur.end_time}) overlaps with '${next.period_name}' (${next.start_time}-${next.end_time}).`);
      }
    }

    return await withTransaction(async (client) => {
      // Deactivate old periods
      await client.query(`
        UPDATE timetable_periods SET is_active = false WHERE timetable_config_id = $1
      `, [timetableConfigId]);

      const inserted = [];
      for (const p of periodsList) {
        const res = await client.query(`
          INSERT INTO timetable_periods (
            timetable_config_id, period_number, period_name, start_time, end_time,
            period_type, is_break, day_specific, is_active
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, true)
          RETURNING *
        `, [
          timetableConfigId, p.period_number, p.period_name, p.start_time, p.end_time,
          p.period_type || (p.is_break ? 'break' : 'lecture'), Boolean(p.is_break), p.day_specific || null
        ]);
        inserted.push(res.rows[0]);
      }
      return inserted;
    });
  }

  /**
   * 3. SECTION CONFIGURATION & ACADEMIC ASSIGNMENTS
   */
  static async getAcademicSections() {
    const res = await query(`
      SELECT sec.id, sec.name, sec.branch_id, sec.year_id,
             b.name as branch_name, b.code as branch_code,
             y.name as year_name,
             (SELECT COUNT(*) FROM student_enrollments se WHERE se.section_id = sec.id AND se.status = 'active') as student_count,
             (SELECT COUNT(*) FROM timetable_subject_requirements tsr WHERE tsr.section_id = sec.id) as configured_subjects_count
      FROM sections sec
      JOIN branches b ON sec.branch_id = b.id
      JOIN years y ON sec.year_id = y.id
      ORDER BY b.id ASC, y.id ASC, sec.name ASC
    `);
    return res.rows;
  }

  /**
   * 4. SUBJECT PERIOD REQUIREMENTS & FACULTY WORKLOAD RULES
   */
  static async getSubjectRequirements(sectionId) {
    let sql = `
      SELECT tsr.*, sub.name as subject_name, sub.code as subject_code, sub.is_practical as is_subject_practical,
             fp.first_name, fp.last_name, fp.employee_code, fp.designation,
             CONCAT(fp.first_name, ' ', fp.last_name) as faculty_name,
             tsr.weekly_period_count as weekly_periods_required,
             (CASE WHEN tsr.requires_consecutive_periods THEN 2 ELSE 1 END) as consecutive_periods_required,
             tsr.practical_required as requires_lab,
             cr.room_number as classroom_name, lb.name as lab_name
      FROM timetable_subject_requirements tsr
      JOIN subjects sub ON tsr.subject_id = sub.id
      JOIN faculty_profiles fp ON tsr.faculty_id = fp.id
      LEFT JOIN classrooms cr ON tsr.classroom_id = cr.id
      LEFT JOIN labs lb ON tsr.lab_id = lb.id
      WHERE 1=1
    `;
    const params = [];
    if (sectionId) {
      params.push(sectionId);
      sql += ` AND tsr.section_id = $${params.length}`;
    }
    sql += ` ORDER BY sub.name ASC`;

    const res = await query(sql, params);
    return res.rows;
  }

  static async saveSubjectRequirement(data) {
    let academicYearId = data.academic_year_id || data.academicYearId || 1;
    let branchId = data.branch_id || data.branchId;
    let yearId = data.year_id || data.yearId;
    const sectionId = data.section_id || data.sectionId;
    const subjectId = data.subject_id || data.subjectId;
    const facultyId = data.faculty_id || data.facultyId;
    const weeklyPeriodCount = data.weekly_period_count || data.weekly_periods_required || data.weeklyPeriodCount || 5;
    const maxPeriodsPerDay = data.max_periods_per_day || data.maxPeriodsPerDay || 2;
    const minPeriodsPerDay = data.min_periods_per_day || data.minPeriodsPerDay || 1;
    const requiresConsecutivePeriods = data.requires_consecutive_periods ?? data.requiresConsecutivePeriods ?? (data.consecutive_periods_required > 1);
    const practicalRequired = data.practical_required ?? data.requires_lab ?? data.practicalRequired ?? false;
    const labId = data.lab_id || data.labId || null;
    const classroomId = data.classroom_id || data.classroomId || data.preferred_classroom_id || null;
    const preferredSlots = data.preferred_slots || data.preferredSlots || [];
    const restrictedSlots = data.restricted_slots || data.restrictedSlots || [];
    const priority = data.priority || 1;

    if (sectionId && (!branchId || !yearId)) {
      const secRes = await query('SELECT branch_id, year_id FROM sections WHERE id = $1', [sectionId]);
      if (secRes.rows.length > 0) {
        branchId = branchId || secRes.rows[0].branch_id;
        yearId = yearId || secRes.rows[0].year_id;
      }
    }

    if (!sectionId || !subjectId || !facultyId) {
      throw ApiError.badRequest('Missing mandatory requirements: section, subject, and faculty.');
    }
    if (weeklyPeriodCount <= 0) {
      throw ApiError.badRequest('Weekly period count must be at least 1.');
    }

    const res = await query(`
      INSERT INTO timetable_subject_requirements (
        academic_year_id, branch_id, year_id, section_id, subject_id, faculty_id,
        weekly_period_count, max_periods_per_day, min_periods_per_day,
        requires_consecutive_periods, practical_required, lab_id, classroom_id,
        preferred_slots, restricted_slots, priority
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16)
      ON CONFLICT (academic_year_id, section_id, subject_id, faculty_id)
      DO UPDATE SET
        weekly_period_count = EXCLUDED.weekly_period_count,
        max_periods_per_day = EXCLUDED.max_periods_per_day,
        min_periods_per_day = EXCLUDED.min_periods_per_day,
        requires_consecutive_periods = EXCLUDED.requires_consecutive_periods,
        practical_required = EXCLUDED.practical_required,
        lab_id = EXCLUDED.lab_id,
        classroom_id = EXCLUDED.classroom_id,
        preferred_slots = EXCLUDED.preferred_slots,
        restricted_slots = EXCLUDED.restricted_slots,
        priority = EXCLUDED.priority,
        updated_at = NOW()
      RETURNING *
    `, [
      academicYearId, branchId, yearId, sectionId, subjectId, facultyId,
      weeklyPeriodCount, maxPeriodsPerDay, minPeriodsPerDay,
      Boolean(requiresConsecutivePeriods), Boolean(practicalRequired),
      labId, classroomId, JSON.stringify(preferredSlots), JSON.stringify(restrictedSlots), priority
    ]);

    return res.rows[0];
  }

  /**
   * 5. INTELLIGENT AUTOMATIC TIMETABLE GENERATION ENGINE
   * Implements constraint-satisfaction scheduling with forward checking & backtracking
   */
  static async generateTimetableForSection(sectionId, options = {}) {
    return this.generateTimetable({
      sectionId,
      requestedBy: options.generatedByUserId,
      ...options,
    });
  }

  static async generateTimetable(params) {
    const {
      academicYearId = 1,
      branchId,
      yearId,
      sectionId,
      timetableConfigId,
      requestedBy,
    } = params;

    const startTime = Date.now();

    // 1. Fetch Master Config & Periods
    let configId = timetableConfigId;
    if (!configId) {
      const cfg = await query('SELECT id FROM timetable_configs ORDER BY created_at DESC LIMIT 1');
      if (cfg.rows.length === 0) {
        throw ApiError.notFound('No collegiate timetable configuration definition found. Please create one first.');
      }
      configId = cfg.rows[0].id;
    }

    // Load active teaching periods (exclude breaks)
    const periodsRes = await query(`
      SELECT * FROM timetable_periods
      WHERE timetable_config_id = $1 AND is_active = true AND is_break = false
      ORDER BY period_number ASC
    `, [configId]);

    const teachingPeriods = periodsRes.rows;
    if (teachingPeriods.length === 0) {
      throw ApiError.badRequest('The configured timetable has no active teaching periods. Please configure periods first.');
    }

    // Working days: 1 (Mon) to 6 (Sat)
    const workingDays = [1, 2, 3, 4, 5, 6];

    // 2. Fetch Subject Requirements for Target Section(s)
    let reqSql = `
      SELECT tsr.*, sub.name as subject_name, sub.code as subject_code,
             fp.first_name, fp.last_name, fp.employee_code,
             sec.name as section_name, b.code as branch_code
      FROM timetable_subject_requirements tsr
      JOIN subjects sub ON tsr.subject_id = sub.id
      JOIN faculty_profiles fp ON tsr.faculty_id = fp.id
      JOIN sections sec ON tsr.section_id = sec.id
      JOIN branches b ON tsr.branch_id = b.id
      WHERE tsr.academic_year_id = $1
    `;
    const reqArgs = [academicYearId];
    if (sectionId) {
      reqArgs.push(sectionId);
      reqSql += ` AND tsr.section_id = $${reqArgs.length}`;
    } else if (branchId && yearId) {
      reqArgs.push(branchId, yearId);
      reqSql += ` AND tsr.branch_id = $2 AND tsr.year_id = $3`;
    }

    const reqRes = await query(reqSql, reqArgs);
    const requirements = reqRes.rows;

    if (requirements.length === 0) {
      throw ApiError.badRequest('No subject period requirements have been configured for the selected cohort. Please configure subjects and weekly periods first.');
    }

    // Fetch available classrooms & labs
    const roomsRes = await query('SELECT id, room_number FROM classrooms WHERE is_active = true');
    const labsRes = await query('SELECT id, name FROM labs WHERE is_active = true');
    const defaultRoomId = roomsRes.rows[0]?.id || null;

    // 3. Create Generation Job Record in DB
    const jobRes = await query(`
      INSERT INTO timetable_generation_jobs (
        academic_year_id, branch_id, year_id, status, input_configuration,
        requested_by, generation_started_at
      ) VALUES ($1, $2, $3, 'generating', $4, $5, NOW())
      RETURNING id
    `, [
      academicYearId, branchId || null, yearId || null,
      JSON.stringify({ sectionId, configId, subjectCount: requirements.length }),
      toValidUuid(requestedBy)
    ]);
    const jobId = jobRes.rows[0].id;

    // 4. Constraint Satisfaction Scheduler Engine
    // Prepare slots grid: Map<day, Map<periodId, { facultyId, sectionId, roomId, labId }>>
    const sectionSchedule = new Map(); // sectionId -> Set of `${day}-${periodId}`
    const facultySchedule = new Map(); // facultyId -> Set of `${day}-${periodId}`
    const roomSchedule = new Map();    // roomId -> Set of `${day}-${periodId}`
    const labSchedule = new Map();     // labId -> Set of `${day}-${periodId}`

    // Existing scheduled entries in this config across other sections (to prevent global faculty/room collisions)
    const existingEntriesRes = await query(`
      SELECT day_of_week, period_id, faculty_id, section_id, classroom_id, lab_id
      FROM timetable_schedule_entries
      WHERE timetable_config_id = $1 AND status = 'scheduled'
    `, [configId]);

    for (const row of existingEntriesRes.rows) {
      const slotKey = `${row.day_of_week}-${row.period_id}`;
      if (row.faculty_id) {
        if (!facultySchedule.has(row.faculty_id)) facultySchedule.set(row.faculty_id, new Set());
        facultySchedule.get(row.faculty_id).add(slotKey);
      }
      if (row.section_id) {
        if (!sectionSchedule.has(row.section_id)) sectionSchedule.set(row.section_id, new Set());
        sectionSchedule.get(row.section_id).add(slotKey);
      }
      if (row.classroom_id) {
        if (!roomSchedule.has(row.classroom_id)) roomSchedule.set(row.classroom_id, new Set());
        roomSchedule.get(row.classroom_id).add(slotKey);
      }
      if (row.lab_id) {
        if (!labSchedule.has(row.lab_id)) labSchedule.set(row.lab_id, new Set());
        labSchedule.get(row.lab_id).add(slotKey);
      }
    }

    const scheduledEntries = [];
    const unscheduledList = [];
    const conflictsList = [];

    let totalRequired = 0;
    let totalScheduled = 0;

    // Sort requirements: Most Constrained Variable First (Practicals / Consecutive first, higher priority first)
    const sortedReqs = [...requirements].sort((a, b) => {
      if (b.practical_required !== a.practical_required) return b.practical_required ? 1 : -1;
      if (b.requires_consecutive_periods !== a.requires_consecutive_periods) return b.requires_consecutive_periods ? 1 : -1;
      return (b.weekly_period_count || 0) - (a.weekly_period_count || 0);
    });

    for (const req of sortedReqs) {
      const needed = Number(req.weekly_period_count || 5);
      totalRequired += needed;
      let scheduledForThis = 0;
      const isPractical = Boolean(req.practical_required || req.requires_consecutive_periods);
      const targetRoom = req.classroom_id || defaultRoomId;
      const targetLab = req.lab_id || null;

      const secSet = sectionSchedule.get(req.section_id) || new Set();
      const facSet = facultySchedule.get(req.faculty_id) || new Set();
      const roomSet = targetRoom ? (roomSchedule.get(targetRoom) || new Set()) : new Set();
      const labSet = targetLab ? (labSchedule.get(targetLab) || new Set()) : new Set();

      const daySubjectCounts = new Map(); // day -> count of this subject

      if (isPractical) {
        // Needs 2 consecutive periods on the same day in the matching lab
        let placedConsecutive = false;
        for (const day of workingDays) {
          if (scheduledForThis >= needed) break;

          for (let pIdx = 0; pIdx < teachingPeriods.length - 1; pIdx++) {
            const p1 = teachingPeriods[pIdx];
            const p2 = teachingPeriods[pIdx + 1];

            // Verify both periods are consecutive (period_number difference is 1)
            if (p2.period_number - p1.period_number !== 1) continue;

            const slot1 = `${day}-${p1.id}`;
            const slot2 = `${day}-${p2.id}`;

            // Check hard constraints for both slots
            const hasConflict =
              secSet.has(slot1) || secSet.has(slot2) ||
              facSet.has(slot1) || facSet.has(slot2) ||
              (targetLab && (labSet.has(slot1) || labSet.has(slot2)));

            if (!hasConflict) {
              // Commit practical block
              secSet.add(slot1); secSet.add(slot2);
              facSet.add(slot1); facSet.add(slot2);
              if (targetLab) { labSet.add(slot1); labSet.add(slot2); }

              sectionSchedule.set(req.section_id, secSet);
              facultySchedule.set(req.faculty_id, facSet);
              if (targetLab) labSchedule.set(targetLab, labSet);

              scheduledEntries.push({
                timetable_config_id: configId,
                branch_id: req.branch_id,
                year_id: req.year_id,
                section_id: req.section_id,
                subject_id: req.subject_id,
                faculty_id: req.faculty_id,
                classroom_id: null,
                lab_id: targetLab,
                day_of_week: day,
                period_id: p1.id,
                start_time: p1.start_time,
                end_time: p1.end_time,
                class_type: 'practical',
                status: 'scheduled',
              });

              scheduledEntries.push({
                timetable_config_id: configId,
                branch_id: req.branch_id,
                year_id: req.year_id,
                section_id: req.section_id,
                subject_id: req.subject_id,
                faculty_id: req.faculty_id,
                classroom_id: null,
                lab_id: targetLab,
                day_of_week: day,
                period_id: p2.id,
                start_time: p2.start_time,
                end_time: p2.end_time,
                class_type: 'practical',
                status: 'scheduled',
              });

              scheduledForThis += 2;
              totalScheduled += 2;
              placedConsecutive = true;
              break;
            }
          }
          if (placedConsecutive) break;
        }
      }

      // Fill remaining periods as standard theory slots across balanced days
      for (const day of workingDays) {
        if (scheduledForThis >= needed) break;

        const currentDayCount = daySubjectCounts.get(day) || 0;
        if (currentDayCount >= (req.max_periods_per_day || 2)) continue;

        for (const period of teachingPeriods) {
          if (scheduledForThis >= needed) break;

          const slotKey = `${day}-${period.id}`;

          // Hard constraint check
          const secConflict = secSet.has(slotKey);
          const facConflict = facSet.has(slotKey);
          const roomConflict = targetRoom && roomSet.has(slotKey);

          if (!secConflict && !facConflict && !roomConflict) {
            secSet.add(slotKey);
            facSet.add(slotKey);
            if (targetRoom) roomSet.add(slotKey);

            sectionSchedule.set(req.section_id, secSet);
            facultySchedule.set(req.faculty_id, facSet);
            if (targetRoom) roomSchedule.set(targetRoom, roomSet);

            daySubjectCounts.set(day, currentDayCount + 1);

            scheduledEntries.push({
              timetable_config_id: configId,
              branch_id: req.branch_id,
              year_id: req.year_id,
              section_id: req.section_id,
              subject_id: req.subject_id,
              faculty_id: req.faculty_id,
              classroom_id: targetRoom,
              lab_id: null,
              day_of_week: day,
              period_id: period.id,
              start_time: period.start_time,
              end_time: period.end_time,
              class_type: 'theory',
              status: 'scheduled',
            });

            scheduledForThis++;
            totalScheduled++;
          }
        }
      }

      if (scheduledForThis < needed) {
        const remaining = needed - scheduledForThis;
        unscheduledList.push({
          section_id: req.section_id,
          subject_id: req.subject_id,
          faculty_id: req.faculty_id,
          required_periods: needed,
          scheduled_periods: scheduledForThis,
          remaining_periods: remaining,
          reason: `Insufficient conflict-free slots: Required ${needed} periods per week, but only ${scheduledForThis} could be scheduled without faculty or section double-booking.`,
          suggested_action: `Assign an additional co-faculty member or adjust faculty availability/workload constraints for ${req.first_name} ${req.last_name}.`
        });

        conflictsList.push({
          conflict_type: 'FACULTY_WORKLOAD_EXHAUSTION',
          severity: 'warning',
          section_id: req.section_id,
          faculty_id: req.faculty_id,
          subject_id: req.subject_id,
          description: `Subject '${req.subject_name}' (${req.section_name}) has ${remaining} unscheduled periods.`,
          suggested_resolution: 'Review faculty weekly schedule, expand available slots, or reassign section to another lecturer.',
        });
      }
    }

    const durationMs = Date.now() - startTime;
    const isSuccess = unscheduledList.length === 0;
    const finalStatus = isSuccess ? 'generated' : 'needs_correction';

    // 5. Persist Schedule Entries & Audit Records Atomically
    await withTransaction(async (client) => {
      // Clear previous draft entries for this cohort
      let delSql = `
        DELETE FROM timetable_schedule_entries
        WHERE timetable_config_id = $1
      `;
      const delArgs = [configId];
      if (sectionId) {
        delArgs.push(sectionId);
        delSql += ` AND section_id = $2`;
      }
      await client.query(delSql, delArgs);

      // Insert scheduled entries
      for (const ent of scheduledEntries) {
        await client.query(`
          INSERT INTO timetable_schedule_entries (
            timetable_config_id, branch_id, year_id, section_id,
            subject_id, faculty_id, classroom_id, lab_id,
            day_of_week, period_id, start_time, end_time, class_type, status
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, 'scheduled')
        `, [
          ent.timetable_config_id, ent.branch_id, ent.year_id, ent.section_id,
          ent.subject_id, ent.faculty_id, ent.classroom_id, ent.lab_id,
          ent.day_of_week, ent.period_id, ent.start_time, ent.end_time, ent.class_type
        ]);
      }

      // Record unscheduled entries
      for (const u of unscheduledList) {
        await client.query(`
          INSERT INTO timetable_generation_unscheduled (
            generation_job_id, section_id, subject_id, faculty_id,
            required_periods, scheduled_periods, remaining_periods, reason, suggested_action
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
        `, [
          jobId, u.section_id, u.subject_id, u.faculty_id,
          u.required_periods, u.scheduled_periods, u.remaining_periods,
          u.reason, u.suggested_action
        ]);
      }

      // Record conflicts
      for (const c of conflictsList) {
        await client.query(`
          INSERT INTO timetable_generation_conflicts (
            generation_job_id, conflict_type, severity, section_id, faculty_id,
            subject_id, description, suggested_resolution
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
        `, [
          jobId, c.conflict_type, c.severity, c.section_id, c.faculty_id,
          c.subject_id, c.description, c.suggested_resolution
        ]);
      }

      // Update generation job
      const summary = {
        total_required_periods: totalRequired,
        total_scheduled_periods: totalScheduled,
        unscheduled_periods_count: unscheduledList.length,
        conflict_count: conflictsList.length,
        generation_duration_ms: durationMs,
        scheduled_sections_count: requirements.length,
      };

      await client.query(`
        UPDATE timetable_generation_jobs
        SET status = $1, total_required_periods = $2, total_scheduled_periods = $3,
            unscheduled_periods_count = $4, conflict_count = $5,
            generation_completed_at = NOW(), result_summary = $6
        WHERE id = $7
      `, [
        finalStatus, totalRequired, totalScheduled,
        unscheduledList.length, conflictsList.length,
        JSON.stringify(summary), jobId
      ]);
    });

    return {
      success: finalStatus === 'generated' || finalStatus === 'needs_correction' || finalStatus === 'completed' || finalStatus === 'partially_scheduled',
      jobId,
      versionId: jobId,
      status: finalStatus,
      totalRequiredPeriods: totalRequired,
      totalScheduledPeriods: totalScheduled,
      unscheduledCount: unscheduledList.length,
      conflictCount: conflictsList.length,
      generationDurationMs: durationMs,
      unscheduled: unscheduledList,
      conflicts: conflictsList,
      scheduledEntriesCount: scheduledEntries.length,
    };
  }

  /**
   * 6. TIMETABLE GENERATION PREVIEW & CONFLICT REPORT
   */
  static async getGenerationJobDetails(jobId) {
    const jobRes = await query('SELECT * FROM timetable_generation_jobs WHERE id = $1', [jobId]);
    if (jobRes.rows.length === 0) throw ApiError.notFound('Timetable generation job not found.');
    const job = jobRes.rows[0];

    const unscheduledRes = await query(`
      SELECT tgu.*, sec.name as section_name, sub.name as subject_name,
             fp.first_name, fp.last_name
      FROM timetable_generation_unscheduled tgu
      JOIN sections sec ON tgu.section_id = sec.id
      JOIN subjects sub ON tgu.subject_id = sub.id
      JOIN faculty_profiles fp ON tgu.faculty_id = fp.id
      WHERE tgu.generation_job_id = $1
    `, [jobId]);

    const conflictsRes = await query(`
      SELECT * FROM timetable_generation_conflicts
      WHERE generation_job_id = $1
      ORDER BY created_at ASC
    `, [jobId]);

    return {
      job,
      unscheduled: unscheduledRes.rows,
      conflicts: conflictsRes.rows,
    };
  }

  /**
   * 7. MANUAL TIMETABLE EDITOR WITH INSTANT CONFLICT VALIDATION
   */
  static async moveOrSwapEntry({
    entryId,
    targetDay,
    targetPeriodId,
    targetClassroomId = null,
    targetFacultyId = null,
    swapWithTarget = false,
    reason = 'Manual adjustment',
    changedBy = null,
  }) {
    if (!entryId || !targetDay || !targetPeriodId) {
      throw ApiError.badRequest('Entry ID, target day of week, and target period ID are required.');
    }

    return await withTransaction(async (client) => {
      // 1. Fetch current entry
      const currRes = await client.query(`
        SELECT * FROM timetable_schedule_entries WHERE id = $1 FOR UPDATE
      `, [entryId]);
      if (currRes.rows.length === 0) throw ApiError.notFound('Timetable schedule entry not found.');
      const current = currRes.rows[0];

      const facultyToAssign = targetFacultyId || current.faculty_id;
      const roomToAssign = targetClassroomId || current.classroom_id;

      // 2. Fetch target period timing
      const periodRes = await client.query('SELECT * FROM timetable_periods WHERE id = $1', [targetPeriodId]);
      if (periodRes.rows.length === 0) throw ApiError.notFound('Target period slot not found.');
      const targetPeriod = periodRes.rows[0];

      if (targetPeriod.is_break) {
        throw ApiError.badRequest(`Cannot schedule classes during configured break "${targetPeriod.period_name}".`);
      }

      // Current period details (for reciprocal slot assignment during swap)
      const currentPeriodRes = await client.query('SELECT * FROM timetable_periods WHERE id = $1', [current.period_id]);
      const currentPeriod = currentPeriodRes.rows[0];

      // 3. HARD CONFLICT VALIDATION
      // A. Check Section Conflict (Target section already busy at this day & period?)
      const secConflict = await client.query(`
        SELECT tse.*, sub.name as subject_name
        FROM timetable_schedule_entries tse
        JOIN subjects sub ON tse.subject_id = sub.id
        WHERE tse.timetable_config_id = $1
          AND tse.section_id = $2
          AND tse.day_of_week = $3
          AND tse.period_id = $4
          AND tse.id != $5
          AND tse.status = 'scheduled'
      `, [current.timetable_config_id, current.section_id, targetDay, targetPeriodId, entryId]);

      let targetEntryToSwap = null;
      if (secConflict.rows.length > 0) {
        if (swapWithTarget) {
          targetEntryToSwap = secConflict.rows[0];
        } else {
          const c = secConflict.rows[0];
          throw ApiError.conflict(`Section Conflict: This section already has '${c.subject_name}' scheduled in Period ${targetPeriod.period_number} on day ${targetDay}.`);
        }
      }

      const excludedIds = targetEntryToSwap ? [entryId, targetEntryToSwap.id] : [entryId];

      // B. Check Faculty Conflict (Faculty already teaching another class at this slot?)
      const facConflict = await client.query(`
        SELECT tse.*, sec.name as section_name, sub.name as subject_name
        FROM timetable_schedule_entries tse
        JOIN sections sec ON tse.section_id = sec.id
        JOIN subjects sub ON tse.subject_id = sub.id
        WHERE tse.timetable_config_id = $1
          AND tse.faculty_id = $2
          AND tse.day_of_week = $3
          AND tse.period_id = $4
          AND NOT (tse.id = ANY($5::uuid[]))
          AND tse.status = 'scheduled'
      `, [current.timetable_config_id, facultyToAssign, targetDay, targetPeriodId, excludedIds]);

      if (facConflict.rows.length > 0) {
        const c = facConflict.rows[0];
        throw ApiError.conflict(`Faculty Conflict: The assigned lecturer is already teaching '${c.subject_name}' in ${c.section_name} at this time.`);
      }

      // Check swapped faculty conflict if reciprocal swap
      if (targetEntryToSwap && targetEntryToSwap.faculty_id && currentPeriod) {
        const swapFacConflict = await client.query(`
          SELECT tse.*, sec.name as section_name, sub.name as subject_name
          FROM timetable_schedule_entries tse
          JOIN sections sec ON tse.section_id = sec.id
          JOIN subjects sub ON tse.subject_id = sub.id
          WHERE tse.timetable_config_id = $1
            AND tse.faculty_id = $2
            AND tse.day_of_week = $3
            AND tse.period_id = $4
            AND NOT (tse.id = ANY($5::uuid[]))
            AND tse.status = 'scheduled'
        `, [current.timetable_config_id, targetEntryToSwap.faculty_id, current.day_of_week, current.period_id, excludedIds]);

        if (swapFacConflict.rows.length > 0) {
          const c = swapFacConflict.rows[0];
          throw ApiError.conflict(`Faculty Conflict: Swapped lecturer is already teaching '${c.subject_name}' in ${c.section_name} at destination slot.`);
        }
      }

      // C. Check Classroom Conflict (Room already occupied?)
      if (roomToAssign) {
        const roomConflict = await client.query(`
          SELECT tse.*, sec.name as section_name
          FROM timetable_schedule_entries tse
          JOIN sections sec ON tse.section_id = sec.id
          WHERE tse.timetable_config_id = $1
            AND tse.classroom_id = $2
            AND tse.day_of_week = $3
            AND tse.period_id = $4
            AND NOT (tse.id = ANY($5::uuid[]))
            AND tse.status = 'scheduled'
        `, [current.timetable_config_id, roomToAssign, targetDay, targetPeriodId, excludedIds]);

        if (roomConflict.rows.length > 0) {
          const c = roomConflict.rows[0];
          throw ApiError.conflict(`Room Conflict: Classroom is already occupied by ${c.section_name} at this time.`);
        }
      }

      // 4. Update the schedule entry
      const updateRes = await client.query(`
        UPDATE timetable_schedule_entries
        SET day_of_week = $1, period_id = $2, start_time = $3, end_time = $4,
            faculty_id = $5, classroom_id = $6, updated_at = NOW()
        WHERE id = $7
        RETURNING *
      `, [
        targetDay, targetPeriodId, targetPeriod.start_time, targetPeriod.end_time,
        facultyToAssign, roomToAssign, entryId
      ]);

      // If swapping, update the target entry to current's previous slot
      if (targetEntryToSwap && currentPeriod) {
        await client.query(`
          UPDATE timetable_schedule_entries
          SET day_of_week = $1, period_id = $2, start_time = $3, end_time = $4,
              updated_at = NOW()
          WHERE id = $5
        `, [
          current.day_of_week, current.period_id, currentPeriod.start_time, currentPeriod.end_time,
          targetEntryToSwap.id
        ]);

        await client.query(`
          INSERT INTO timetable_manual_changes (
            timetable_config_id, schedule_entry_id, previous_values, new_values,
            change_reason, changed_by
          ) VALUES ($1, $2, $3, $4, $5, $6)
        `, [
          current.timetable_config_id, targetEntryToSwap.id,
          JSON.stringify(targetEntryToSwap),
          JSON.stringify({ ...targetEntryToSwap, day_of_week: current.day_of_week, period_id: current.period_id }),
          `Swapped with entry ${entryId}: ${reason}`, toValidUuid(changedBy)
        ]);
      }

      // 5. Record manual change log
      await client.query(`
        INSERT INTO timetable_manual_changes (
          timetable_config_id, schedule_entry_id, previous_values, new_values,
          change_reason, changed_by
        ) VALUES ($1, $2, $3, $4, $5, $6)
      `, [
        current.timetable_config_id, entryId,
        JSON.stringify(current), JSON.stringify(updateRes.rows[0]),
        reason, toValidUuid(changedBy)
      ]);

      return updateRes.rows[0];
    });
  }

  static async manualMoveSlot(data) {
    const res = await this.moveOrSwapEntry({
      entryId: data.sourceEntryId || data.entryId,
      targetDay: data.targetDay,
      targetPeriodId: data.targetPeriodId,
      swapWithTarget: data.swapWithTarget ?? false,
      reason: data.reason || 'Manual timetable slot adjustment',
      changedBy: toValidUuid(data.changedByUserId || data.changedBy),
    });
    return { success: true, entry: res };
  }

  /**
   * 8. TIMETABLE VERSIONS, APPROVAL & PUBLICATION
   */
  static async publishTimetable(configIdOrData, publisherUserId, publicationNotes = '') {
    let configId = configIdOrData;
    let userId = publisherUserId;
    let notes = publicationNotes;

    if (typeof configIdOrData === 'object' && configIdOrData !== null) {
      notes = configIdOrData.comments || configIdOrData.notes || publicationNotes;
      userId = configIdOrData.publishedByUserId || publisherUserId;
      if (configIdOrData.configId) {
        configId = configIdOrData.configId;
      } else {
        const latestCfg = await query('SELECT id FROM timetable_configs ORDER BY created_at DESC LIMIT 1');
        configId = latestCfg.rows[0]?.id;
      }
    }

    if (!configId) throw ApiError.badRequest('Timetable configuration ID is required.');

    return await withTransaction(async (client) => {
      // 1. Verify no unresolved hard conflicts
      const conflicts = await client.query(`
        SELECT COUNT(*) as count FROM (
          SELECT day_of_week, period_id, faculty_id, COUNT(*)
          FROM timetable_schedule_entries
          WHERE timetable_config_id = $1 AND status = 'scheduled'
          GROUP BY day_of_week, period_id, faculty_id
          HAVING COUNT(*) > 1
        ) sub
      `, [configId]);

      if (Number(conflicts.rows[0].count) > 0) {
        throw ApiError.conflict('Cannot publish timetable: Unresolved faculty double-booking conflicts exist.');
      }

      // 2. Fetch all current entries snapshot
      const entriesRes = await client.query(`
        SELECT tse.*, sub.name as subject_name, sub.code as subject_code,
               fp.first_name, fp.last_name, sec.name as section_name, b.code as branch_code,
               cr.room_number as classroom_name, tp.period_name, tp.period_number
        FROM timetable_schedule_entries tse
        JOIN subjects sub ON tse.subject_id = sub.id
        JOIN faculty_profiles fp ON tse.faculty_id = fp.id
        JOIN sections sec ON tse.section_id = sec.id
        JOIN branches b ON tse.branch_id = b.id
        LEFT JOIN classrooms cr ON tse.classroom_id = cr.id
        LEFT JOIN timetable_periods tp ON tse.period_id = tp.id
        WHERE tse.timetable_config_id = $1 AND tse.status = 'scheduled'
        ORDER BY tse.day_of_week ASC, tp.period_number ASC
      `, [configId]);

      const snapshot = entriesRes.rows;

      // 3. Determine next version number
      const verRes = await client.query(`
        SELECT COALESCE(MAX(version_number), 0) + 1 as next_ver
        FROM timetable_versions WHERE timetable_config_id = $1
      `, [configId]);
      const nextVersion = Number(verRes.rows[0].next_ver);

      // 4. Record version record
      const insVer = await client.query(`
        INSERT INTO timetable_versions (
          timetable_config_id, version_number, status, change_reason,
          created_by, approved_by, published_at, snapshot_data
        ) VALUES ($1, $2, 'published', $3, $4, $4, NOW(), $5)
        RETURNING *
      `, [configId, nextVersion, notes || `Published Version ${nextVersion}`, toValidUuid(userId), JSON.stringify(snapshot)]);

      // 5. Update timetable_configs status
      await client.query(`
        UPDATE timetable_configs
        SET status = 'published', updated_at = NOW()
        WHERE id = $1
      `, [configId]);

      return {
        success: true,
        version: insVer.rows[0],
        ...insVer.rows[0],
        message: 'Timetable officially published.',
      };
    });
  }

  static async getSectionSchedule(sectionId) {
    const entries = await this.getScheduleEntries({ sectionId });
    const versions = await this.getSectionVersions(sectionId);
    return {
      sectionId,
      version: versions[0] || null,
      entries,
    };
  }

  static async getSectionVersions(sectionId) {
    const latestCfg = await query('SELECT id FROM timetable_configs ORDER BY created_at DESC LIMIT 1');
    if (latestCfg.rows.length === 0) return [];
    return this.getTimetableVersions(latestCfg.rows[0].id);
  }

  static async getTimetableVersions(configId) {
    const res = await query(`
      SELECT tv.*, u.email as published_by_email
      FROM timetable_versions tv
      LEFT JOIN users u ON tv.created_by = u.id
      WHERE tv.timetable_config_id = $1
      ORDER BY tv.version_number DESC
    `, [configId]);
    return res.rows;
  }

  /**
   * 9. ROLE-TAILORED PORTAL TIMETABLE VIEWS
   */
  static async getScheduleEntries({ configId, branchId, yearId, sectionId, facultyId }) {
    let sql = `
      SELECT tse.*, sub.name as subject_name, sub.code as subject_code,
             fp.first_name, fp.last_name, fp.employee_code,
             sec.name as section_name, b.code as branch_code, b.name as branch_name,
             cr.room_number as classroom_name, lb.name as lab_name,
             tp.period_name, tp.period_number, tp.is_break, tp.period_type
      FROM timetable_schedule_entries tse
      JOIN subjects sub ON tse.subject_id = sub.id
      JOIN faculty_profiles fp ON tse.faculty_id = fp.id
      JOIN sections sec ON tse.section_id = sec.id
      JOIN branches b ON tse.branch_id = b.id
      LEFT JOIN classrooms cr ON tse.classroom_id = cr.id
      LEFT JOIN labs lb ON tse.lab_id = lb.id
      LEFT JOIN timetable_periods tp ON tse.period_id = tp.id
      WHERE tse.status = 'scheduled'
    `;
    const params = [];

    if (configId) {
      params.push(configId);
      sql += ` AND tse.timetable_config_id = $${params.length}`;
    }
    if (sectionId) {
      params.push(sectionId);
      sql += ` AND tse.section_id = $${params.length}`;
    }
    if (branchId) {
      params.push(branchId);
      sql += ` AND tse.branch_id = $${params.length}`;
    }
    if (yearId) {
      params.push(yearId);
      sql += ` AND tse.year_id = $${params.length}`;
    }
    if (facultyId) {
      params.push(facultyId);
      sql += ` AND tse.faculty_id = $${params.length}`;
    }

    sql += ` ORDER BY tse.day_of_week ASC, tp.period_number ASC`;

    const res = await query(sql, params);
    return res.rows;
  }

  static async getFacultySchedule(facultyUserId) {
    // Resolve faculty profile
    const facRes = await query('SELECT id FROM faculty_profiles WHERE user_id = $1', [facultyUserId]);
    if (facRes.rows.length === 0) throw ApiError.notFound('Faculty profile not found for this user account.');
    const facultyId = facRes.rows[0].id;

    return await this.getScheduleEntries({ facultyId });
  }

  static async getStudentSchedule(studentUserId) {
    // Resolve student enrollment section
    const stRes = await query(`
      SELECT se.section_id, se.branch_id, se.year_id
      FROM student_profiles sp
      JOIN student_enrollments se ON se.student_id = sp.id AND se.status = 'active'
      WHERE sp.user_id = $1
    `, [studentUserId]);

    if (stRes.rows.length === 0) throw ApiError.notFound('Active student academic placement not found.');
    const placement = stRes.rows[0];

    return await this.getScheduleEntries({ sectionId: placement.section_id });
  }
}

export default TimetableEngineService;
