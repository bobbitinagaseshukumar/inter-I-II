/**
 * Timetable Management & Conflict Detection Service
 * Module 01: Core Domain Engine
 * Handles schedule validation, overlap calculations, faculty/room conflicts, substitutions, and publication.
 */

import { query, isConfigured, withTransaction } from '../database/index.js';
import { ApiError } from '../utils/apiError.js';

// In-memory fallback repository when running in standalone development mode (without live DATABASE_URL)
let mockConfigs = [
  {
    id: 'cfg-2026-term1',
    academic_year_id: 1,
    academic_year_name: '2026–2027',
    name: 'Term 1 Master Collegiate Timetable',
    description: 'Regular academic weekly schedule for 1st & 2nd Year Intermediate (MPC, BiPC, MA)',
    working_days: [1, 2, 3, 4, 5, 6],
    periods_per_day: 7,
    effective_from: '2026-06-01',
    effective_to: '2026-11-30',
    status: 'published',
    version: 1,
    created_at: new Date().toISOString(),
  },
];

let mockPeriods = [
  {
    id: 'prd-1',
    timetable_config_id: 'cfg-2026-term1',
    period_number: 1,
    period_name: 'Period 1 (Morning)',
    start_time: '09:00',
    end_time: '09:50',
    period_type: 'lecture',
    is_break: false,
    is_active: true,
  },
  {
    id: 'prd-2',
    timetable_config_id: 'cfg-2026-term1',
    period_number: 2,
    period_name: 'Period 2',
    start_time: '09:50',
    end_time: '10:40',
    period_type: 'lecture',
    is_break: false,
    is_active: true,
  },
  {
    id: 'prd-break1',
    timetable_config_id: 'cfg-2026-term1',
    period_number: 3,
    period_name: 'Short Tea Break',
    start_time: '10:40',
    end_time: '11:00',
    period_type: 'break',
    is_break: true,
    is_active: true,
  },
  {
    id: 'prd-3',
    timetable_config_id: 'cfg-2026-term1',
    period_number: 4,
    period_name: 'Period 3',
    start_time: '11:00',
    end_time: '11:50',
    period_type: 'lecture',
    is_break: false,
    is_active: true,
  },
  {
    id: 'prd-4',
    timetable_config_id: 'cfg-2026-term1',
    period_number: 5,
    period_name: 'Period 4',
    start_time: '11:50',
    end_time: '12:40',
    period_type: 'lecture',
    is_break: false,
    is_active: true,
  },
  {
    id: 'prd-lunch',
    timetable_config_id: 'cfg-2026-term1',
    period_number: 6,
    period_name: 'Lunch Break',
    start_time: '12:40',
    end_time: '13:30',
    period_type: 'break',
    is_break: true,
    is_active: true,
  },
  {
    id: 'prd-5',
    timetable_config_id: 'cfg-2026-term1',
    period_number: 7,
    period_name: 'Period 5 (Afternoon)',
    start_time: '13:30',
    end_time: '14:20',
    period_type: 'lecture',
    is_break: false,
    is_active: true,
  },
  {
    id: 'prd-6',
    timetable_config_id: 'cfg-2026-term1',
    period_number: 8,
    period_name: 'Period 6 / Practical Lab',
    start_time: '14:20',
    end_time: '15:10',
    period_type: 'practical',
    is_break: false,
    is_active: true,
  },
];

let mockScheduleEntries = [
  // Monday - 1st Year MPC Sec A
  {
    id: 'ent-1',
    timetable_config_id: 'cfg-2026-term1',
    branch_id: 1,
    branch_code: 'MPC',
    branch_name: 'Mathematics, Physics & Chemistry',
    year_id: 1,
    year_name: '1st Year (Junior Inter)',
    section_id: 1,
    section_name: 'Section A',
    subject_id: 101,
    subject_name: 'Mathematics 1A',
    faculty_id: 'fac-101',
    faculty_name: 'Prof. M. Ananya',
    classroom_id: 201,
    classroom_name: 'Room 201 (Science Block)',
    day_of_week: 1, // Monday
    period_id: 'prd-1',
    period_number: 1,
    start_time: '09:00',
    end_time: '09:50',
    class_type: 'theory',
    status: 'scheduled',
  },
  {
    id: 'ent-2',
    timetable_config_id: 'cfg-2026-term1',
    branch_id: 1,
    branch_code: 'MPC',
    branch_name: 'Mathematics, Physics & Chemistry',
    year_id: 1,
    year_name: '1st Year (Junior Inter)',
    section_id: 1,
    section_name: 'Section A',
    subject_id: 102,
    subject_name: 'Physics Theory',
    faculty_id: 'fac-102',
    faculty_name: 'Dr. V. S. Rao',
    classroom_id: 201,
    classroom_name: 'Room 201 (Science Block)',
    day_of_week: 1,
    period_id: 'prd-2',
    period_number: 2,
    start_time: '09:50',
    end_time: '10:40',
    class_type: 'theory',
    status: 'scheduled',
  },
  {
    id: 'ent-3',
    timetable_config_id: 'cfg-2026-term1',
    branch_id: 1,
    branch_code: 'MPC',
    branch_name: 'Mathematics, Physics & Chemistry',
    year_id: 1,
    year_name: '1st Year (Junior Inter)',
    section_id: 1,
    section_name: 'Section A',
    subject_id: 103,
    subject_name: 'Chemistry Theory',
    faculty_id: 'fac-103',
    faculty_name: 'Dr. Ramesh Chandra',
    classroom_id: 201,
    classroom_name: 'Room 201 (Science Block)',
    day_of_week: 1,
    period_id: 'prd-3',
    period_number: 4,
    start_time: '11:00',
    end_time: '11:50',
    class_type: 'theory',
    status: 'scheduled',
  },
  // Monday - 2nd Year BiPC Sec A (Period 1 Chemistry with Ramesh Chandra in Room 202)
  {
    id: 'ent-4',
    timetable_config_id: 'cfg-2026-term1',
    branch_id: 2,
    branch_code: 'BiPC',
    branch_name: 'Biology, Physics & Chemistry',
    year_id: 2,
    year_name: '2nd Year (Senior Inter)',
    section_id: 2,
    section_name: 'Section A',
    subject_id: 104,
    subject_name: 'Botany 2',
    faculty_id: 'fac-104',
    faculty_name: 'Dr. Sunita Sharma',
    classroom_id: 202,
    classroom_name: 'Room 202',
    day_of_week: 1,
    period_id: 'prd-1',
    period_number: 1,
    start_time: '09:00',
    end_time: '09:50',
    class_type: 'theory',
    status: 'scheduled',
  },
];

let mockSubstitutions = [];
let mockOverrides = [];

/**
 * Checks whether two time ranges overlap.
 * Format: HH:MM (24-hour)
 */
export function doTimesOverlap(startA, endA, startB, endB) {
  const toMinutes = (timeStr) => {
    const [h, m] = String(timeStr).slice(0, 5).split(':').map(Number);
    return h * 60 + m;
  };
  const aStart = toMinutes(startA);
  const aEnd = toMinutes(endA);
  const bStart = toMinutes(startB);
  const bEnd = toMinutes(endB);

  return Math.max(aStart, bStart) < Math.min(aEnd, bEnd);
}

/**
 * Evaluates candidate schedule entries against existing schedule for all conflict categories.
 */
export function detectTimetableConflicts(candidateEntry, existingEntries = mockScheduleEntries) {
  const conflicts = [];

  for (const existing of existingEntries) {
    // Skip checking against self when updating
    if (existing.id && candidateEntry.id && existing.id === candidateEntry.id) {
      continue;
    }

    // Only compare within same day of the week
    if (Number(existing.day_of_week) !== Number(candidateEntry.day_of_week)) {
      continue;
    }

    // Check time range overlap
    const hasOverlap = doTimesOverlap(
      candidateEntry.start_time,
      candidateEntry.end_time,
      existing.start_time,
      existing.end_time
    );

    if (!hasOverlap) continue;

    // 1. Faculty Conflict: Same faculty cannot teach multiple classes at once
    if (
      candidateEntry.faculty_id &&
      existing.faculty_id &&
      String(candidateEntry.faculty_id) === String(existing.faculty_id)
    ) {
      conflicts.push({
        type: 'FACULTY_DOUBLE_BOOKED',
        severity: 'CRITICAL',
        message: `Faculty conflict: ${existing.faculty_name || 'Assigned faculty'} is already assigned to ${existing.branch_code || ''} ${existing.year_name || ''} (${existing.section_name || ''}) from ${existing.start_time} to ${existing.end_time}.`,
        conflictingEntryId: existing.id,
        facultyId: existing.faculty_id,
        time: `${existing.start_time}–${existing.end_time}`,
      });
    }

    // 2. Classroom Conflict: Same room cannot hold two classes simultaneously
    if (
      candidateEntry.classroom_id &&
      existing.classroom_id &&
      String(candidateEntry.classroom_id) === String(existing.classroom_id)
    ) {
      conflicts.push({
        type: 'CLASSROOM_OCCUPIED',
        severity: 'CRITICAL',
        message: `Classroom conflict: ${existing.classroom_name || 'Room ' + existing.classroom_id} is already occupied by ${existing.branch_code || ''} (${existing.section_name || ''}) for ${existing.subject_name || 'Class'}.`,
        conflictingEntryId: existing.id,
        classroomId: existing.classroom_id,
        time: `${existing.start_time}–${existing.end_time}`,
      });
    }

    // 3. Section / Class Conflict: Same section cannot attend two classes at once
    if (
      candidateEntry.section_id &&
      existing.section_id &&
      String(candidateEntry.section_id) === String(existing.section_id) &&
      String(candidateEntry.branch_id) === String(existing.branch_id) &&
      String(candidateEntry.year_id) === String(existing.year_id)
    ) {
      conflicts.push({
        type: 'SECTION_DOUBLE_BOOKED',
        severity: 'CRITICAL',
        message: `Student section conflict: ${existing.branch_code || ''} ${existing.year_name || ''} Section ${existing.section_name || ''} already has ${existing.subject_name || 'another subject'} scheduled during this time window.`,
        conflictingEntryId: existing.id,
        time: `${existing.start_time}–${existing.end_time}`,
      });
    }

    // 4. Laboratory Conflict: Same lab cannot exceed capacity
    if (
      candidateEntry.lab_id &&
      existing.lab_id &&
      String(candidateEntry.lab_id) === String(existing.lab_id)
    ) {
      conflicts.push({
        type: 'LABORATORY_OCCUPIED',
        severity: 'CRITICAL',
        message: `Laboratory conflict: Lab #${existing.lab_id} is currently allocated to ${existing.branch_code || ''}.`,
        conflictingEntryId: existing.id,
        labId: existing.lab_id,
        time: `${existing.start_time}–${existing.end_time}`,
      });
    }
  }

  return {
    hasConflicts: conflicts.length > 0,
    conflictCount: conflicts.length,
    conflicts,
  };
}

export const timetableService = {
  // Configs
  getConfigs: async () => {
    if (!isConfigured()) return mockConfigs;
    const res = await query('SELECT * FROM timetable_configs ORDER BY created_at DESC');
    return res.rows;
  },

  createConfig: async (data, userId) => {
    if (!isConfigured()) {
      const newConfig = {
        id: `cfg-${Date.now()}`,
        status: 'draft',
        created_by: userId,
        created_at: new Date().toISOString(),
        ...data,
      };
      mockConfigs.unshift(newConfig);
      return newConfig;
    }

    const sql = `
      INSERT INTO timetable_configs 
      (academic_year_id, name, description, working_days, periods_per_day, effective_from, effective_to, status, created_by)
      VALUES ($1, $2, $3, $4, $5, $6, $7, 'draft', $8)
      RETURNING *;
    `;
    const res = await query(sql, [
      data.academic_year_id,
      data.name,
      data.description || null,
      data.working_days || [1, 2, 3, 4, 5, 6],
      data.periods_per_day || 7,
      data.effective_from,
      data.effective_to,
      userId,
    ]);
    return res.rows[0];
  },

  // Periods
  getPeriods: async (configId) => {
    if (!isConfigured()) {
      return mockPeriods.filter((p) => !configId || p.timetable_config_id === configId);
    }
    const res = await query(
      'SELECT * FROM timetable_periods WHERE timetable_config_id = $1 ORDER BY period_number ASC',
      [configId]
    );
    return res.rows;
  },

  createPeriod: async (data) => {
    if (!isConfigured()) {
      const newPeriod = { id: `prd-${Date.now()}`, ...data };
      mockPeriods.push(newPeriod);
      return newPeriod;
    }
    const sql = `
      INSERT INTO timetable_periods 
      (timetable_config_id, period_number, period_name, start_time, end_time, period_type, is_break, is_active)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
      RETURNING *;
    `;
    const res = await query(sql, [
      data.timetable_config_id,
      data.period_number,
      data.period_name,
      data.start_time,
      data.end_time,
      data.period_type || 'lecture',
      data.is_break || false,
      data.is_active !== undefined ? data.is_active : true,
    ]);
    return res.rows[0];
  },

  // Schedule Entries
  getScheduleEntries: async (filters = {}) => {
    if (!isConfigured()) {
      return mockScheduleEntries.filter((ent) => {
        if (filters.configId && ent.timetable_config_id !== filters.configId) return false;
        if (filters.branchId && String(ent.branch_id) !== String(filters.branchId)) return false;
        if (filters.yearId && String(ent.year_id) !== String(filters.yearId)) return false;
        if (filters.sectionId && String(ent.section_id) !== String(filters.sectionId)) return false;
        if (filters.dayOfWeek && Number(ent.day_of_week) !== Number(filters.dayOfWeek)) return false;
        if (filters.facultyId && String(ent.faculty_id) !== String(filters.facultyId)) return false;
        return true;
      });
    }

    let sql = 'SELECT * FROM timetable_schedule_entries WHERE 1=1';
    const params = [];

    if (filters.configId) {
      params.push(filters.configId);
      sql += ` AND timetable_config_id = $${params.length}`;
    }
    if (filters.branchId) {
      params.push(filters.branchId);
      sql += ` AND branch_id = $${params.length}`;
    }
    if (filters.sectionId) {
      params.push(filters.sectionId);
      sql += ` AND section_id = $${params.length}`;
    }
    sql += ' ORDER BY day_of_week ASC, start_time ASC';

    const res = await query(sql, params);
    return res.rows;
  },

  createScheduleEntry: async (entryData, userId) => {
    // 1. Conflict Check Gate
    const existing = isConfigured() ? [] : mockScheduleEntries;
    const validation = detectTimetableConflicts(entryData, existing);

    if (validation.hasConflicts) {
      throw ApiError.badRequest(
        'Timetable scheduling conflict detected. Please resolve conflicts before saving.',
        validation.conflicts
      );
    }

    if (!isConfigured()) {
      const newEntry = {
        id: `ent-${Date.now()}`,
        status: 'scheduled',
        created_by: userId,
        created_at: new Date().toISOString(),
        ...entryData,
      };
      mockScheduleEntries.push(newEntry);
      return newEntry;
    }

    const sql = `
      INSERT INTO timetable_schedule_entries
      (timetable_config_id, branch_id, year_id, section_id, subject_id, faculty_id, classroom_id, lab_id, day_of_week, period_id, start_time, end_time, class_type, status, created_by)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, 'scheduled', $14)
      RETURNING *;
    `;
    const res = await query(sql, [
      entryData.timetable_config_id,
      entryData.branch_id,
      entryData.year_id,
      entryData.section_id,
      entryData.subject_id,
      entryData.faculty_id,
      entryData.classroom_id || null,
      entryData.lab_id || null,
      entryData.day_of_week,
      entryData.period_id || null,
      entryData.start_time,
      entryData.end_time,
      entryData.class_type || 'theory',
      userId,
    ]);
    return res.rows[0];
  },

  // Substitutions
  createSubstitution: async (data, userId) => {
    // Conflict check for substitute faculty
    const candidate = {
      faculty_id: data.substitute_faculty_id,
      day_of_week: data.day_of_week,
      start_time: data.start_time,
      end_time: data.end_time,
    };
    const validation = detectTimetableConflicts(candidate, mockScheduleEntries);

    if (validation.hasConflicts) {
      throw ApiError.badRequest(
        'Substitute faculty is unavailable due to an existing class assignment during this period.',
        validation.conflicts
      );
    }

    const record = {
      id: `sub-${Date.now()}`,
      status: 'confirmed',
      created_by: userId,
      created_at: new Date().toISOString(),
      ...data,
    };
    mockSubstitutions.push(record);
    return record;
  },

  getSubstitutions: async (date) => {
    return mockSubstitutions.filter((s) => !date || s.effective_date === date);
  },

  // Publish workflow
  publishTimetable: async (configId, userId) => {
    // Check conflicts across entire config
    const entries = isConfigured() ? [] : mockScheduleEntries.filter((e) => e.timetable_config_id === configId);
    for (let i = 0; i < entries.length; i++) {
      const val = detectTimetableConflicts(entries[i], entries);
      if (val.hasConflicts) {
        throw ApiError.badRequest(
          `Cannot publish timetable. Unresolved conflict found in ${entries[i].subject_name}: ${val.conflicts[0].message}`,
          val.conflicts
        );
      }
    }

    if (!isConfigured()) {
      const cfg = mockConfigs.find((c) => c.id === configId);
      if (cfg) {
        cfg.status = 'published';
        cfg.version = (cfg.version || 1) + 1;
        cfg.published_at = new Date().toISOString();
        cfg.published_by = userId;
      }
      return { success: true, message: 'Timetable validated and published successfully.', config: cfg };
    }

    const res = await query(
      "UPDATE timetable_configs SET status = 'published', updated_at = NOW() WHERE id = $1 RETURNING *",
      [configId]
    );
    return { success: true, message: 'Timetable published.', config: res.rows[0] };
  },
};
