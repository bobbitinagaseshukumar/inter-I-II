import { query, withTransaction } from '../../database/index.js';
import { ApiError } from '../../utils/apiError.js';
import { AuditRepository } from '../../repositories/index.js';
import { cache } from '../../utils/cache.js';

const CACHE_PREFIX = 'timetable:v2:';
export function invalidateTimetableCaches() {
  cache.invalidatePrefix(CACHE_PREFIX);
}

const toMinutes = (t) => {
  const [h, m] = String(t || '00:00').split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
};

export const TimetableMasterService = {
  async getReferenceOptions() {
    const [ayRes, brRes, yrRes, secRes, subRes, facRes, roomRes, labRes, cfgRes, setRes] = await Promise.all([
      query('SELECT id, name, code, start_date, end_date, is_current, status FROM academic_years WHERE COALESCE(is_archived, FALSE) = FALSE ORDER BY is_current DESC, start_date DESC'),
      query('SELECT id, code, name FROM branches WHERE is_deleted = FALSE AND is_active = TRUE ORDER BY display_order ASC, id ASC'),
      query('SELECT id, name FROM years ORDER BY id ASC'),
      query('SELECT id, code, name, branch_id, academic_year_id, year_id, max_capacity FROM sections WHERE COALESCE(is_deleted, FALSE) = FALSE AND UPPER(COALESCE(status,\'ACTIVE\')) <> \'ARCHIVED\' ORDER BY branch_id, name ASC'),
      query('SELECT id, code, name, branch_id, year_id, weekly_hours, is_practical FROM subjects WHERE is_active = TRUE ORDER BY name ASC'),
      query('SELECT id, employee_code, TRIM(CONCAT(first_name,\' \',last_name)) AS full_name, designation, max_weekly_periods, max_daily_periods FROM faculty_profiles WHERE is_deleted = FALSE AND is_active = TRUE ORDER BY first_name ASC'),
      query('SELECT * FROM classrooms WHERE COALESCE(is_active, TRUE) = TRUE ORDER BY building NULLS LAST, room_number ASC'),
      query('SELECT * FROM labs WHERE is_active = TRUE ORDER BY name ASC'),
      query('SELECT tc.*, ay.name AS academic_year_name, b.code AS branch_code, s.name AS section_name FROM timetable_configs tc LEFT JOIN academic_years ay ON ay.id = tc.academic_year_id LEFT JOIN branches b ON b.id = tc.branch_id LEFT JOIN sections s ON s.id = tc.section_id WHERE COALESCE(tc.is_archived, FALSE) = FALSE ORDER BY tc.updated_at DESC'),
      query('SELECT * FROM timetable_settings WHERE institution_id = 1 LIMIT 1'),
    ]);

    return {
      academicYears: ayRes.rows,
      branches: brRes.rows,
      years: yrRes.rows,
      sections: secRes.rows,
      subjects: subRes.rows,
      faculty: facRes.rows,
      classrooms: roomRes.rows,
      labs: labRes.rows,
      configs: cfgRes.rows,
      settings: setRes.rows[0] || {},
    };
  },

  async getOverviewDashboard({ academicYearId = null, branchId = null, sectionId = null, facultyId = null, status = null } = {}) {
    const ayId = academicYearId ? Number(academicYearId) : null;
    const bId = branchId ? Number(branchId) : null;
    const sId = sectionId ? Number(sectionId) : null;
    const cacheKey = `${CACHE_PREFIX}ov:${ayId || 'all'}:${bId || 'all'}:${sId || 'all'}:${facultyId || 'all'}:${status || 'all'}`;
    const hit = cache.get(cacheKey);
    if (hit) return hit;

    const [
      cfgKpiRes, branchRes, totalsRes, secWithTtRes, roomAllocRes, entryAggRes,
      facultyConflictsRes, roomConflictsRes, workloadAlertsRes, upcomingChangesRes,
      byBranchChartRes, bySectionChartRes, facultyDistRes, dailyDistRes, subjectDistRes, conflictStatsRes
    ] = await Promise.all([
      query(
        `SELECT
           COUNT(*) FILTER (WHERE UPPER(COALESCE(approval_status, status)) IN ('DRAFT','UNDER_REVIEW','APPROVED','PUBLISHED'))::int AS active_timetables,
           COUNT(*) FILTER (WHERE UPPER(COALESCE(approval_status, status)) = 'PUBLISHED')::int AS published_timetables,
           COUNT(*) FILTER (WHERE UPPER(COALESCE(approval_status, status)) = 'UNDER_REVIEW')::int AS pending_approvals
         FROM timetable_configs
         WHERE COALESCE(is_archived, FALSE) = FALSE
           AND ($1::int IS NULL OR academic_year_id = $1)
           AND ($2::int IS NULL OR branch_id = $2)
           AND ($3::text IS NULL OR UPPER(COALESCE(approval_status, status)) = UPPER($3))`,
        [ayId, bId, status || null]
      ),
      query('SELECT COUNT(*)::int AS total_branches FROM branches WHERE is_deleted = FALSE AND is_active = TRUE'),
      query(
        `SELECT
           (SELECT COUNT(*)::int FROM sections WHERE COALESCE(is_deleted, FALSE) = FALSE AND UPPER(COALESCE(status,'ACTIVE')) <> 'ARCHIVED' AND ($1::int IS NULL OR branch_id = $1)) AS total_sections,
           (SELECT COUNT(*)::int FROM faculty_profiles WHERE is_deleted = FALSE AND is_active = TRUE) AS total_active_faculty,
           (SELECT COUNT(*)::int FROM subjects WHERE is_active = TRUE AND ($1::int IS NULL OR branch_id = $1)) AS total_subjects,
           (SELECT COUNT(*)::int FROM classrooms WHERE COALESCE(is_active, TRUE) = TRUE) AS total_classrooms,
           (SELECT COUNT(*)::int FROM labs WHERE is_active = TRUE) AS total_laboratories`,
        [bId]
      ),
      query(
        `SELECT COUNT(DISTINCT tse.section_id)::int AS sections_with_timetables,
                COUNT(DISTINCT tse.faculty_id)::int AS assigned_faculty,
                COUNT(DISTINCT tse.subject_id)::int AS scheduled_subjects,
                COUNT(tse.id)::int AS total_weekly_periods
         FROM timetable_schedule_entries tse
         JOIN timetable_configs tc ON tc.id = tse.timetable_config_id
         WHERE UPPER(COALESCE(tse.status, 'ACTIVE')) IN ('SCHEDULED','ACTIVE','PUBLISHED')
           AND ($1::int IS NULL OR tc.academic_year_id = $1)
           AND ($2::int IS NULL OR tse.branch_id = $2)
           AND ($3::int IS NULL OR tse.section_id = $3)
           AND ($4::uuid IS NULL OR tse.faculty_id = $4)`,
        [ayId, bId, sId, facultyId || null]
      ),
      query(
        `SELECT COUNT(DISTINCT tse.classroom_id) FILTER (WHERE tse.classroom_id IS NOT NULL)::int AS allocated_classrooms,
                COUNT(DISTINCT tse.lab_id) FILTER (WHERE tse.lab_id IS NOT NULL)::int AS allocated_labs
         FROM timetable_schedule_entries tse
         JOIN timetable_configs tc ON tc.id = tse.timetable_config_id
         WHERE UPPER(COALESCE(tse.status, 'ACTIVE')) IN ('SCHEDULED','ACTIVE','PUBLISHED')
           AND ($1::int IS NULL OR tc.academic_year_id = $1)
           AND ($2::int IS NULL OR tse.branch_id = $2)
           AND ($3::int IS NULL OR tse.section_id = $3)`,
        [ayId, bId, sId]
      ),
      query(
        `SELECT COALESCE(SUM(GREATEST(0, COALESCE(tsr.weekly_period_count, 0) - COALESCE(cnt.scheduled, 0))), 0)::int AS unassigned_periods
         FROM timetable_subject_requirements tsr
         LEFT JOIN (
           SELECT section_id, subject_id, COUNT(*)::int AS scheduled
           FROM timetable_schedule_entries
           WHERE UPPER(COALESCE(status,'ACTIVE')) IN ('SCHEDULED','ACTIVE','PUBLISHED')
           GROUP BY section_id, subject_id
         ) cnt ON cnt.section_id = tsr.section_id AND cnt.subject_id = tsr.subject_id
         WHERE ($1::int IS NULL OR tsr.academic_year_id = $1)
           AND ($2::int IS NULL OR tsr.branch_id = $2)
           AND ($3::int IS NULL OR tsr.section_id = $3)`,
        [ayId, bId, sId]
      ),
      query(
        `SELECT COUNT(*)::int AS cnt FROM (
           SELECT tc.academic_year_id, tse.faculty_id, tse.day_of_week, tp.period_number
           FROM timetable_schedule_entries tse
           JOIN timetable_configs tc ON tc.id = tse.timetable_config_id
           LEFT JOIN timetable_periods tp ON tp.id = tse.period_id
           WHERE UPPER(COALESCE(tse.status,'ACTIVE')) IN ('SCHEDULED','ACTIVE','PUBLISHED')
             AND ($1::int IS NULL OR tc.academic_year_id = $1)
           GROUP BY tc.academic_year_id, tse.faculty_id, tse.day_of_week, tp.period_number
           HAVING COUNT(*) > 1
         ) x`,
        [ayId]
      ),
      query(
        `SELECT COUNT(*)::int AS cnt FROM (
           SELECT tc.academic_year_id, tse.classroom_id, tse.day_of_week, tp.period_number
           FROM timetable_schedule_entries tse
           JOIN timetable_configs tc ON tc.id = tse.timetable_config_id
           LEFT JOIN timetable_periods tp ON tp.id = tse.period_id
           WHERE tse.classroom_id IS NOT NULL AND UPPER(COALESCE(tse.status,'ACTIVE')) IN ('SCHEDULED','ACTIVE','PUBLISHED')
             AND ($1::int IS NULL OR tc.academic_year_id = $1)
           GROUP BY tc.academic_year_id, tse.classroom_id, tse.day_of_week, tp.period_number
           HAVING COUNT(*) > 1
         ) y`,
        [ayId]
      ),
      query(
        `SELECT COUNT(*)::int AS cnt FROM (
           SELECT fp.id
           FROM faculty_profiles fp
           JOIN timetable_schedule_entries tse ON tse.faculty_id = fp.id
           JOIN timetable_configs tc ON tc.id = tse.timetable_config_id
           WHERE fp.is_deleted = FALSE AND fp.is_active = TRUE
             AND UPPER(COALESCE(tse.status,'ACTIVE')) IN ('SCHEDULED','ACTIVE','PUBLISHED')
             AND ($1::int IS NULL OR tc.academic_year_id = $1)
           GROUP BY fp.id, fp.max_weekly_periods
           HAVING COUNT(tse.id) > COALESCE(fp.max_weekly_periods, 24)
         ) w`,
        [ayId]
      ),
      query(
        `SELECT
           ((SELECT COUNT(*)::int FROM timetable_change_requests WHERE UPPER(COALESCE(status,'')) IN ('SUBMITTED','UNDER_REVIEW'))
            + (SELECT COUNT(*)::int FROM timetable_substitutions WHERE effective_date >= CURRENT_DATE AND LOWER(COALESCE(status,'')) IN ('confirmed','pending','approved'))) AS cnt`
      ),
      query(
        `SELECT b.code AS branch_code, b.name AS branch_name,
                COUNT(DISTINCT s.id)::int AS total_sections,
                COUNT(DISTINCT tse.section_id)::int AS scheduled_sections,
                COUNT(tse.id)::int AS total_periods
         FROM branches b
         LEFT JOIN sections s ON s.branch_id = b.id AND COALESCE(s.is_deleted, FALSE) = FALSE
         LEFT JOIN timetable_schedule_entries tse ON tse.section_id = s.id AND UPPER(COALESCE(tse.status,'ACTIVE')) IN ('SCHEDULED','ACTIVE','PUBLISHED')
         WHERE b.is_deleted = FALSE
         GROUP BY b.id, b.code, b.name, b.display_order ORDER BY b.display_order ASC`
      ),
      query(
        `SELECT s.id, s.code AS section_code, s.name AS section_name, b.code AS branch_code,
                COUNT(tse.id)::int AS scheduled_periods
         FROM sections s
         JOIN branches b ON b.id = s.branch_id
         LEFT JOIN timetable_schedule_entries tse ON tse.section_id = s.id AND UPPER(COALESCE(tse.status,'ACTIVE')) IN ('SCHEDULED','ACTIVE','PUBLISHED')
         WHERE COALESCE(s.is_deleted, FALSE) = FALSE
         GROUP BY s.id, s.code, s.name, b.code ORDER BY scheduled_periods DESC, b.code, s.name LIMIT 15`
      ),
      query(
        `SELECT fp.id, TRIM(CONCAT(fp.first_name,' ',fp.last_name)) AS faculty_name, fp.max_weekly_periods,
                COUNT(tse.id)::int AS weekly_periods
         FROM faculty_profiles fp
         LEFT JOIN timetable_schedule_entries tse ON tse.faculty_id = fp.id AND UPPER(COALESCE(tse.status,'ACTIVE')) IN ('SCHEDULED','ACTIVE','PUBLISHED')
         WHERE fp.is_deleted = FALSE
         GROUP BY fp.id ORDER BY weekly_periods DESC, fp.first_name ASC LIMIT 12`
      ),
      query(
        `SELECT day_of_week, COUNT(*)::int AS period_count
         FROM timetable_schedule_entries
         WHERE UPPER(COALESCE(status,'ACTIVE')) IN ('SCHEDULED','ACTIVE','PUBLISHED')
         GROUP BY day_of_week ORDER BY day_of_week ASC`
      ),
      query(
        `SELECT sub.name AS subject_name, sub.code AS subject_code, COUNT(tse.id)::int AS scheduled_periods
         FROM timetable_schedule_entries tse
         JOIN subjects sub ON sub.id = tse.subject_id
         WHERE UPPER(COALESCE(tse.status,'ACTIVE')) IN ('SCHEDULED','ACTIVE','PUBLISHED')
         GROUP BY sub.id, sub.name, sub.code ORDER BY scheduled_periods DESC LIMIT 12`
      ),
      query(
        `SELECT conflict_type, severity, COUNT(*)::int AS count
         FROM timetable_conflicts WHERE resolved_status = 'OPEN'
         GROUP BY conflict_type, severity`
      ),
    ]);

    const cKpi = cfgKpiRes.rows[0] || {};
    const eAgg = secWithTtRes.rows[0] || {};
    const totals = totalsRes.rows[0] || {};
    const rAlloc = roomAllocRes.rows[0] || {};
    const totalActiveFaculty = totals.total_active_faculty || 0;
    const totalClassrooms = totals.total_classrooms || 0;
    const totalLabs = totals.total_laboratories || 0;
    const assignedFaculty = eAgg.assigned_faculty || 0;
    const allocatedRooms = (rAlloc.allocated_classrooms || 0) + (rAlloc.allocated_labs || 0);
    const totalRooms = totalClassrooms + totalLabs;
    const out = {
      cards: {
        active_timetables: cKpi.active_timetables || 0,
        total_branches: branchRes.rows[0]?.total_branches || 0,
        total_sections: totals.total_sections || 0,
        total_active_faculty: totalActiveFaculty,
        total_subjects: totals.total_subjects || 0,
        total_classrooms: totalClassrooms,
        total_laboratories: totalLabs,
        sections_with_timetables: eAgg.sections_with_timetables || 0,
        assigned_faculty: assignedFaculty,
        scheduled_subjects: eAgg.scheduled_subjects || 0,
        total_weekly_periods: eAgg.total_weekly_periods || 0,
        unassigned_periods: entryAggRes.rows[0]?.unassigned_periods || 0,
        faculty_conflicts: facultyConflictsRes.rows[0]?.cnt || 0,
        classroom_conflicts: roomConflictsRes.rows[0]?.cnt || 0,
        faculty_allocation_pct: totalActiveFaculty > 0 ? Math.min(100, Math.round((assignedFaculty / totalActiveFaculty) * 100)) : 0,
        room_allocation_pct: totalRooms > 0 ? Math.min(100, Math.round((allocatedRooms / totalRooms) * 100)) : 0,
        workload_alerts: workloadAlertsRes.rows[0]?.cnt || 0,
        upcoming_changes: upcomingChangesRes.rows[0]?.cnt || 0,
        pending_approvals: cKpi.pending_approvals || 0,
        published_timetables: cKpi.published_timetables || 0,
      },
      charts: {
        byBranch: byBranchChartRes.rows,
        bySection: bySectionChartRes.rows,
        facultyWorkload: facultyDistRes.rows,
        dailyDistribution: dailyDistRes.rows,
        subjectDistribution: subjectDistRes.rows,
        conflictStats: conflictStatsRes.rows,
      },
    };
    cache.set(cacheKey, out, 45);
    return out;
  },

  async createConfig(payload, actor) {
    if (new Date(payload.effectiveTo) < new Date(payload.effectiveFrom)) {
      throw ApiError.badRequest('Effective end date cannot precede start date', 'INVALID_DATE_RANGE');
    }
    const res = await withTransaction(async (client) => {
      const cfg = (
        await client.query(
          `INSERT INTO timetable_configs (
             institution_id, academic_year_id, branch_id, year_id, section_id,
             name, description, working_days, periods_per_day, effective_from, effective_to,
             status, approval_status, current_version_number, created_by
           ) VALUES (1,$1,$2,$3,$4,$5,$6,$7,$8,$9::date,$10::date,'draft','DRAFT',1,$11) RETURNING *`,
          [
            payload.academicYearId,
            payload.branchId || null,
            payload.yearId || null,
            payload.sectionId || null,
            payload.name,
            payload.description || null,
            payload.workingDays,
            payload.periodsPerDay,
            payload.effectiveFrom,
            payload.effectiveTo,
            actor?.id || null,
          ]
        )
      ).rows[0];

      await client.query(
        `INSERT INTO timetable_approvals (timetable_config_id, version_number, action, actor_id, actor_role, remarks)
         VALUES ($1, 1, 'DRAFT_CREATED', $2, $3, 'Academic timetable configuration created')`,
        [cfg.id, actor?.id || null, actor?.role || 'chairman']
      );

      // Copy default institutional periods into new config so grid is immediately usable
      const templatePeriods = await client.query(
        `SELECT period_number, period_name, start_time, end_time, period_type, is_break, break_type, session_mode, day_specific
         FROM timetable_periods
         WHERE is_active = TRUE
         ORDER BY created_at ASC, period_number ASC LIMIT 12`
      );
      if (templatePeriods.rows.length) {
        const seenNums = new Set();
        for (const p of templatePeriods.rows) {
          const key = `${p.period_number}:${p.day_specific || 'all'}`;
          if (seenNums.has(key)) continue;
          seenNums.add(key);
          const dur = Math.max(5, toMinutes(p.end_time) - toMinutes(p.start_time));
          await client.query(
            `INSERT INTO timetable_periods (
               timetable_config_id, period_number, period_name, start_time, end_time, duration_minutes,
               period_type, break_type, session_mode, is_break, is_active, day_specific
             ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,TRUE,$11)`,
            [cfg.id, p.period_number, p.period_name, p.start_time, p.end_time, dur, p.period_type || 'lecture', p.break_type || null, p.session_mode || 'regular', Boolean(p.is_break), p.day_specific || null]
          );
        }
      }

      invalidateTimetableCaches();
      return cfg;
    });
    return res;
  },

  async listPeriods({ configId = null } = {}) {
    return (
      await query(
        `SELECT tp.*, tc.name AS config_name
         FROM timetable_periods tp
         LEFT JOIN timetable_configs tc ON tc.id = tp.timetable_config_id
         WHERE ($1::uuid IS NULL OR tp.timetable_config_id = $1)
         ORDER BY tp.day_specific NULLS FIRST, tp.period_number ASC, tp.start_time ASC`,
        [configId || null]
      )
    ).rows;
  },

  async upsertPeriod(id, payload, actor) {
    const startMin = toMinutes(payload.startTime);
    const endMin = toMinutes(payload.endTime);
    if (endMin <= startMin) {
      throw ApiError.badRequest('Period end time must be strictly after start time', 'INVALID_PERIOD_TIME');
    }

    const cfgId =
      payload.timetableConfigId ||
      (await query('SELECT id FROM timetable_configs WHERE COALESCE(is_archived, FALSE) = FALSE ORDER BY updated_at DESC LIMIT 1')).rows[0]?.id;
    if (!cfgId) throw ApiError.badRequest('No active timetable configuration found');

    // Overlap check within same config & day_specific
    const overlap = await query(
      `SELECT id, period_name, start_time, end_time FROM timetable_periods
       WHERE timetable_config_id = $1
         AND is_active = TRUE
         AND COALESCE(day_specific, 0) = COALESCE($2::int, 0)
         AND ($3::uuid IS NULL OR id <> $3)
         AND (start_time < $5::time AND end_time > $4::time)`,
      [cfgId, payload.daySpecific || null, id || null, payload.startTime, payload.endTime]
    );
    if (overlap.rows.length) {
      throw ApiError.conflict(
        `Period time ${payload.startTime}-${payload.endTime} overlaps with "${overlap.rows[0].period_name}" (${overlap.rows[0].start_time}-${overlap.rows[0].end_time})`,
        'PERIOD_TIME_OVERLAP'
      );
    }

    // Check impact on published timetable entries if editing existing period
    if (id) {
      const impacted = await query(
        `SELECT COUNT(*)::int AS cnt FROM timetable_schedule_entries tse
         JOIN timetable_configs tc ON tc.id = tse.timetable_config_id
         WHERE tse.period_id = $1 AND UPPER(COALESCE(tc.approval_status, tc.status)) = 'PUBLISHED'`,
        [id]
      );
      if (impacted.rows[0].cnt > 0 && !payload.confirmPublishedImpact) {
        return {
          requiresConfirmation: true,
          impactedEntriesCount: impacted.rows[0].cnt,
          message: `${impacted.rows[0].cnt} published timetable entry(ies) use this period. Confirm to update slot times.`,
        };
      }
    }

    const dur = payload.durationMinutes || endMin - startMin;
    let saved;
    if (id) {
      saved = (
        await query(
          `UPDATE timetable_periods
           SET period_number = $2, period_name = $3, start_time = $4::time, end_time = $5::time,
               duration_minutes = $6, period_type = $7, break_type = $8, session_mode = $9,
               is_break = $10, is_active = $11, day_specific = $12, updated_at = CURRENT_TIMESTAMP
           WHERE id = $1 RETURNING *`,
          [
            id,
            payload.periodNumber,
            payload.periodName,
            payload.startTime,
            payload.endTime,
            dur,
            payload.periodType,
            payload.breakType || null,
            payload.sessionMode,
            Boolean(payload.isBreak || payload.periodType === 'break' || payload.periodType === 'lunch'),
            payload.isActive !== false,
            payload.daySpecific || null,
          ]
        )
      ).rows[0];
      await query('UPDATE timetable_schedule_entries SET start_time = $2::time, end_time = $3::time WHERE period_id = $1', [id, payload.startTime, payload.endTime]);
    } else {
      saved = (
        await query(
          `INSERT INTO timetable_periods (
             timetable_config_id, period_number, period_name, start_time, end_time,
             duration_minutes, period_type, break_type, session_mode, is_break, is_active, day_specific
           ) VALUES ($1,$2,$3,$4::time,$5::time,$6,$7,$8,$9,$10,$11,$12) RETURNING *`,
          [
            cfgId,
            payload.periodNumber,
            payload.periodName,
            payload.startTime,
            payload.endTime,
            dur,
            payload.periodType,
            payload.breakType || null,
            payload.sessionMode,
            Boolean(payload.isBreak || payload.periodType === 'break' || payload.periodType === 'lunch'),
            payload.isActive !== false,
            payload.daySpecific || null,
          ]
        )
      ).rows[0];
    }

    await AuditRepository.record({
      userId: actor?.id,
      action: id ? 'TIMETABLE_PERIOD_UPDATED' : 'TIMETABLE_PERIOD_CREATED',
      entityType: 'timetable_periods',
      entityId: saved.id,
      newValues: saved,
    }).catch(() => {});

    invalidateTimetableCaches();
    return saved;
  },

  async listWorkingCalendar({ academicYearId = null } = {}) {
    const [settingsRes, holidaysRes] = await Promise.all([
      query('SELECT * FROM timetable_working_settings WHERE ($1::int IS NULL OR academic_year_id = $1) AND is_active = TRUE ORDER BY id DESC LIMIT 1', [academicYearId ? Number(academicYearId) : null]),
      query(
        `SELECT ch.*, ay.name AS academic_year_name
         FROM college_holidays ch
         LEFT JOIN academic_years ay ON ay.id = ch.academic_year_id
         WHERE ($1::int IS NULL OR ch.academic_year_id = $1 OR ch.academic_year_id IS NULL)
           AND COALESCE(ch.is_active, TRUE) = TRUE
         ORDER BY ch.start_date DESC LIMIT 200`,
        [academicYearId ? Number(academicYearId) : null]
      ),
    ]);
    return { workingSettings: settingsRes.rows[0] || {}, events: holidaysRes.rows };
  },

  async createHolidayEvent(payload, actor) {
    if (new Date(payload.endDate) < new Date(payload.startDate)) {
      throw ApiError.badRequest('Holiday end date cannot precede start date', 'INVALID_DATES');
    }
    const start = new Date(payload.startDate);
    const end = new Date(payload.endDate);
    const totalDays = Math.max(1, Math.round((end - start) / 86400000) + 1);
    const res = await query(
      `INSERT INTO college_holidays (
         holiday_name, start_date, end_date, total_days, holiday_type, day_category,
         academic_year_id, applicable_branches, description, suspend_normal_timetable,
         is_half_day, half_day_session, status, is_active, updated_by
       ) VALUES ($1,$2::date,$3::date,$4,$5,$5,$6,$7,$8,$9,$10,$11,$12,TRUE,$13) RETURNING *`,
      [
        payload.holidayName,
        payload.startDate,
        payload.endDate,
        totalDays,
        payload.dayCategory,
        payload.academicYearId || null,
        JSON.stringify(payload.applicableBranches || []),
        payload.description || null,
        payload.suspendNormalTimetable !== false,
        Boolean(payload.isHalfDay),
        payload.halfDaySession || null,
        payload.status || 'PUBLISHED',
        actor?.id || null,
      ]
    );
    invalidateTimetableCaches();
    return res.rows[0];
  },

  async listClassrooms({ search = '', roomType = null, minCapacity = null } = {}) {
    return (
      await query(
        `SELECT c.*,
                COUNT(DISTINCT tse.id) FILTER (WHERE UPPER(COALESCE(tse.status,'ACTIVE')) IN ('SCHEDULED','ACTIVE','PUBLISHED'))::int AS assigned_periods_count
         FROM classrooms c
         LEFT JOIN timetable_schedule_entries tse ON tse.classroom_id = c.id
         WHERE ($1::text = '' OR LOWER(c.room_number) LIKE LOWER($2) OR LOWER(COALESCE(c.classroom_name,'')) LIKE LOWER($2) OR LOWER(COALESCE(c.building,'')) LIKE LOWER($2))
           AND ($3::text IS NULL OR LOWER(COALESCE(c.room_type,'')) = LOWER($3))
           AND ($4::int IS NULL OR COALESCE(c.capacity, 0) >= $4)
         GROUP BY c.id
         ORDER BY c.is_active DESC, c.room_number ASC`,
        [search.trim(), `%${search.trim()}%`, roomType || null, minCapacity ? Number(minCapacity) : null]
      )
    ).rows;
  },

  async upsertClassroom(id, payload, actor) {
    const dup = await query(
      'SELECT id FROM classrooms WHERE LOWER(TRIM(room_number)) = LOWER(TRIM($1)) AND COALESCE(is_active, TRUE) = TRUE AND ($2::int IS NULL OR id <> $2)',
      [payload.roomNumber, id ? Number(id) : null]
    );
    if (dup.rows.length) {
      throw ApiError.conflict(`Room identifier "${payload.roomNumber}" already exists`, 'DUPLICATE_ROOM_NUMBER');
    }

    if (id && payload.isActive === false) {
      const used = await query(
        `SELECT COUNT(*)::int AS cnt FROM timetable_schedule_entries
         WHERE classroom_id = $1 AND UPPER(COALESCE(status,'ACTIVE')) IN ('SCHEDULED','ACTIVE','PUBLISHED')`,
        [Number(id)]
      );
      if (used.rows[0].cnt > 0 && !payload.confirmDeactivateWithAssignments) {
        throw ApiError.conflict(
          `Classroom has ${used.rows[0].cnt} active timetable assignment(s). Reassign rooms or confirm deactivation explicitly.`,
          'CLASSROOM_HAS_ACTIVE_TIMETABLE'
        );
      }
    }

    let row;
    if (id) {
      row = (
        await query(
          `UPDATE classrooms
           SET room_number = $2, classroom_name = $3, building = $4, floor = $5,
               room_type = $6, capacity = $7, facilities = $8, is_active = $9,
               maintenance_status = $10, maintenance_reason = $11, equipment_required = $12,
               assigned_branch_id = $13, updated_at = CURRENT_TIMESTAMP
           WHERE id = $1 RETURNING *`,
          [
            Number(id),
            payload.roomNumber.trim(),
            payload.classroomName || payload.roomNumber.trim(),
            payload.building || null,
            payload.floor || null,
            payload.roomType,
            payload.capacity,
            payload.facilities || null,
            payload.isActive !== false,
            payload.maintenanceStatus || 'available',
            payload.maintenanceReason || null,
            JSON.stringify(payload.equipmentRequired || []),
            payload.assignedBranchId || null,
          ]
        )
      ).rows[0];
    } else {
      row = (
        await query(
          `INSERT INTO classrooms (
             institution_id, room_number, classroom_name, building, floor, room_type, capacity, facilities, is_active,
             maintenance_status, maintenance_reason, equipment_required, assigned_branch_id, status
           ) VALUES (1,$1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,'ACTIVE') RETURNING *`,
          [
            payload.roomNumber.trim(),
            payload.classroomName || payload.roomNumber.trim(),
            payload.building || null,
            payload.floor || null,
            payload.roomType,
            payload.capacity,
            payload.facilities || null,
            payload.isActive !== false,
            payload.maintenanceStatus || 'available',
            payload.maintenanceReason || null,
            JSON.stringify(payload.equipmentRequired || []),
            payload.assignedBranchId || null,
          ]
        )
      ).rows[0];
    }
    invalidateTimetableCaches();
    return row;
  },

  async listRoomAllocations({ classroomId = null, dayOfWeek = null } = {}) {
    return (
      await query(
        `SELECT cr.*, c.room_number, c.classroom_name, c.room_type, c.capacity,
                s.code AS section_code, s.name AS section_name, tp.period_name, tp.period_number, tp.start_time, tp.end_time
         FROM classroom_reservations cr
         JOIN classrooms c ON c.id = cr.classroom_id
         LEFT JOIN sections s ON s.id = cr.section_id
         LEFT JOIN timetable_periods tp ON tp.id = cr.period_id
         WHERE cr.status = 'ACTIVE'
           AND ($1::int IS NULL OR cr.classroom_id = $1)
           AND ($2::int IS NULL OR cr.day_of_week = $2)
         ORDER BY cr.day_of_week ASC, tp.period_number ASC`,
        [classroomId ? Number(classroomId) : null, dayOfWeek ? Number(dayOfWeek) : null]
      )
    ).rows;
  },

  async allocateRoom(payload, actor) {
    return withTransaction(async (client) => {
      const room = (await client.query('SELECT * FROM classrooms WHERE id = $1 AND COALESCE(is_active, TRUE) = TRUE', [payload.classroomId])).rows[0];
      if (!room) throw ApiError.notFound('Classroom not found or inactive');
      if (String(room.maintenance_status || '').toLowerCase() === 'maintenance') {
        throw ApiError.conflict(`Classroom ${room.room_number} is currently under maintenance${room.maintenance_reason ? ` (${room.maintenance_reason})` : ''}`, 'ROOM_UNDER_MAINTENANCE');
      }

      const cfg = (await client.query('SELECT id, academic_year_id FROM timetable_configs WHERE id = $1', [payload.timetableConfigId])).rows[0];
      if (!cfg) throw ApiError.notFound('Timetable configuration not found');

      // Check existing timetable_schedule_entries OR reservations using this room in this slot across academic year
      const conflictEntry = await client.query(
        `SELECT tse.id, s.code AS section_code
         FROM timetable_schedule_entries tse
         JOIN timetable_configs tc ON tc.id = tse.timetable_config_id
         JOIN sections s ON s.id = tse.section_id
         WHERE tse.classroom_id = $1 AND tse.day_of_week = $2 AND tse.period_id = $3
           AND tc.academic_year_id = $4 AND UPPER(COALESCE(tse.status,'ACTIVE')) IN ('SCHEDULED','ACTIVE','PUBLISHED')
           AND ($5::uuid IS NULL OR tse.id <> $5)`,
        [payload.classroomId, payload.dayOfWeek, payload.periodId, cfg.academic_year_id, payload.scheduleEntryId || null]
      );
      if (conflictEntry.rows.length) {
        throw ApiError.conflict(`Classroom ${room.room_number} is already occupied by section ${conflictEntry.rows[0].section_code} in this slot`, 'ROOM_OVERLAP');
      }

      if (payload.scheduleEntryId) {
        await client.query('UPDATE timetable_schedule_entries SET classroom_id = $2, updated_at = CURRENT_TIMESTAMP WHERE id = $1', [payload.scheduleEntryId, payload.classroomId]);
      }

      const res = (
        await client.query(
          `INSERT INTO classroom_reservations (
             classroom_id, timetable_config_id, schedule_entry_id, section_id, academic_year_id,
             day_of_week, period_id, purpose, status, reserved_by
           ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'ACTIVE',$9) RETURNING *`,
          [payload.classroomId, payload.timetableConfigId, payload.scheduleEntryId || null, payload.sectionId, cfg.academic_year_id, payload.dayOfWeek, payload.periodId, payload.purpose || 'Assigned Class Room', actor?.id || null]
        )
      ).rows[0];

      invalidateTimetableCaches();
      return res;
    });
  },

  async saveWorkingSettings(payload, actor) {
    if (toMinutes(payload.openingTime) >= toMinutes(payload.closingTime)) {
      throw ApiError.badRequest('College closing time must be after opening time');
    }
    return withTransaction(async (client) => {
      await client.query(
        `UPDATE timetable_working_settings
         SET is_active = FALSE, updated_at = CURRENT_TIMESTAMP
         WHERE COALESCE(academic_year_id, 0) = COALESCE($1::int, 0)
           AND COALESCE(branch_id, 0) = COALESCE($2::int, 0)
           AND is_active = TRUE`,
        [payload.academicYearId || null, payload.branchId || null]
      );
      const inserted = (
        await client.query(
          `INSERT INTO timetable_working_settings (
             academic_year_id, branch_id, opening_time, closing_time, working_days, weekly_holidays,
             periods_per_day, period_duration_mins, short_break_duration_mins, lunch_break_duration_mins,
             afternoon_break_duration_mins, assembly_duration_mins, practical_duration_mins,
             special_activity_duration_mins, saturday_mode, day_schedules, is_active
           ) VALUES ($1,$2,$3::time,$4::time,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,TRUE) RETURNING *`,
          [
            payload.academicYearId || null,
            payload.branchId || null,
            payload.openingTime,
            payload.closingTime,
            payload.workingDays,
            payload.weeklyHolidays,
            payload.periodsPerDay,
            payload.periodDurationMins,
            payload.shortBreakDurationMins,
            payload.lunchBreakDurationMins,
            payload.afternoonBreakDurationMins,
            payload.assemblyDurationMins,
            payload.practicalDurationMins,
            payload.specialActivityDurationMins,
            payload.saturdayMode || 'REGULAR',
            JSON.stringify(payload.daySchedules || {}),
          ]
        )
      ).rows[0];

      await AuditRepository.record({
        actorId: actor?.id,
        actorRole: actor?.role,
        module: 'TIMETABLE',
        action: 'WORKING_SETTINGS_UPDATED',
        entityType: 'timetable_working_settings',
        entityId: String(inserted.id),
        newValues: inserted,
      }).catch(() => {});
      invalidateTimetableCaches();
      return inserted;
    });
  },

  async listLabs({ search = '', branchId = null, maintenanceStatus = null } = {}) {
    return (
      await query(
        `SELECT l.*, b.code AS branch_code, b.name AS branch_name,
                COUNT(DISTINCT tse.id) FILTER (WHERE UPPER(COALESCE(tse.status,'ACTIVE')) IN ('SCHEDULED','ACTIVE','PUBLISHED'))::int AS assigned_periods_count
         FROM labs l
         LEFT JOIN branches b ON b.id = l.branch_id
         LEFT JOIN timetable_schedule_entries tse ON tse.lab_id = l.id
         WHERE ($1::text = '' OR LOWER(l.name) LIKE LOWER($2) OR LOWER(l.code) LIKE LOWER($2) OR LOWER(COALESCE(l.location,'')) LIKE LOWER($2))
           AND ($3::int IS NULL OR l.branch_id = $3)
           AND ($4::text IS NULL OR LOWER(COALESCE(l.maintenance_status,'available')) = LOWER($4))
         GROUP BY l.id, b.code, b.name
         ORDER BY l.is_active DESC, l.name ASC`,
        [search.trim(), `%${search.trim()}%`, branchId ? Number(branchId) : null, maintenanceStatus || null]
      )
    ).rows;
  },

  async upsertLab(id, payload, actor) {
    const dup = await query(
      'SELECT id FROM labs WHERE LOWER(TRIM(code)) = LOWER(TRIM($1)) AND ($2::int IS NULL OR id <> $2)',
      [payload.code, id ? Number(id) : null]
    );
    if (dup.rows.length) {
      throw ApiError.conflict(`Lab code "${payload.code}" already exists`, 'DUPLICATE_LAB_CODE');
    }

    let row;
    if (id) {
      row = (
        await query(
          `UPDATE labs
           SET name = $2, code = $3, branch_id = $4, capacity = $5, location = $6, description = $7,
               equipment_details = $8, room_type = $9, maintenance_status = $10, maintenance_reason = $11,
               equipment_required = $12, is_active = $13, status = $14, updated_at = CURRENT_TIMESTAMP
           WHERE id = $1 RETURNING *`,
          [
            Number(id),
            payload.name.trim(),
            payload.code.trim().toUpperCase(),
            payload.branchId || null,
            payload.capacity,
            payload.location || null,
            payload.description || null,
            payload.equipmentDetails || null,
            payload.roomType || 'laboratory',
            payload.maintenanceStatus || 'available',
            payload.maintenanceReason || null,
            JSON.stringify(payload.equipmentRequired || []),
            payload.isActive !== false,
            payload.isActive !== false ? 'active' : 'inactive',
          ]
        )
      ).rows[0];
    } else {
      row = (
        await query(
          `INSERT INTO labs (
             name, code, branch_id, capacity, location, description, equipment_details,
             room_type, maintenance_status, maintenance_reason, equipment_required, is_active, status
           ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13) RETURNING *`,
          [
            payload.name.trim(),
            payload.code.trim().toUpperCase(),
            payload.branchId || null,
            payload.capacity,
            payload.location || null,
            payload.description || null,
            payload.equipmentDetails || null,
            payload.roomType || 'laboratory',
            payload.maintenanceStatus || 'available',
            payload.maintenanceReason || null,
            JSON.stringify(payload.equipmentRequired || []),
            payload.isActive !== false,
            payload.isActive !== false ? 'active' : 'inactive',
          ]
        )
      ).rows[0];
    }
    invalidateTimetableCaches();
    return row;
  },

  async listFacultyAvailability({ facultyId = null, academicYearId = null } = {}) {
    return (
      await query(
        `SELECT fa.*, TRIM(CONCAT(fp.first_name,' ',fp.last_name)) AS faculty_name, fp.employee_code
         FROM faculty_availability fa
         JOIN faculty_profiles fp ON fp.id = fa.faculty_id
         WHERE COALESCE(fa.is_active, TRUE) = TRUE
           AND ($1::uuid IS NULL OR fa.faculty_id = $1)
           AND ($2::int IS NULL OR fa.academic_year_id IS NULL OR fa.academic_year_id = $2)
         ORDER BY fp.first_name ASC, fa.day_of_week ASC, fa.start_time ASC`,
        [facultyId || null, academicYearId ? Number(academicYearId) : null]
      )
    ).rows;
  },

  async saveFacultyAvailability(payload, actor) {
    if (toMinutes(payload.startTime) >= toMinutes(payload.endTime)) {
      throw ApiError.badRequest('Availability end time must be after start time');
    }
    const row = (
      await query(
        `INSERT INTO faculty_availability (
           faculty_id, day_of_week, start_time, end_time, availability_status, rule_type,
           academic_year_id, reason, approved_by, is_active
         ) VALUES ($1,$2,$3::time,$4::time,$5,$6,$7,$8,$9,$10) RETURNING *`,
        [
          payload.facultyId,
          payload.dayOfWeek,
          payload.startTime,
          payload.endTime,
          payload.availabilityStatus,
          payload.ruleType || payload.availabilityStatus,
          payload.academicYearId || null,
          payload.reason || null,
          actor?.id || null,
          payload.isActive !== false,
        ]
      )
    ).rows[0];
    invalidateTimetableCaches();
    return row;
  },

  async deleteFacultyAvailability(id) {
    await query('UPDATE faculty_availability SET is_active = FALSE, updated_at = CURRENT_TIMESTAMP WHERE id = $1', [id]);
    invalidateTimetableCaches();
    return { deleted: true, id };
  },

  async listRoomAvailability({ classroomId = null, labId = null } = {}) {
    return (
      await query(
        `SELECT ra.*, c.room_number, c.classroom_name, l.name AS lab_name, l.code AS lab_code
         FROM room_availability ra
         LEFT JOIN classrooms c ON c.id = ra.classroom_id
         LEFT JOIN labs l ON l.id = ra.lab_id
         WHERE COALESCE(ra.is_active, TRUE) = TRUE
           AND ($1::int IS NULL OR ra.classroom_id = $1)
           AND ($2::int IS NULL OR ra.lab_id = $2)
         ORDER BY ra.day_of_week ASC, ra.start_time ASC`,
        [classroomId ? Number(classroomId) : null, labId ? Number(labId) : null]
      )
    ).rows;
  },

  async saveRoomAvailability(payload, actor) {
    if (!payload.classroomId && !payload.labId) {
      throw ApiError.badRequest('Select either a Classroom or a Laboratory');
    }
    if (toMinutes(payload.startTime) >= toMinutes(payload.endTime)) {
      throw ApiError.badRequest('End time must be after start time');
    }
    const row = (
      await query(
        `INSERT INTO room_availability (
           classroom_id, lab_id, day_of_week, start_time, end_time, availability_status,
           academic_year_id, reason, created_by, is_active
         ) VALUES ($1,$2,$3,$4::time,$5::time,$6,$7,$8,$9,$10) RETURNING *`,
        [
          payload.classroomId || null,
          payload.labId || null,
          payload.dayOfWeek,
          payload.startTime,
          payload.endTime,
          payload.availabilityStatus,
          payload.academicYearId || null,
          payload.reason || null,
          actor?.id || null,
          payload.isActive !== false,
        ]
      )
    ).rows[0];
    invalidateTimetableCaches();
    return row;
  },

  async deleteRoomAvailability(id) {
    await query('UPDATE room_availability SET is_active = FALSE, updated_at = CURRENT_TIMESTAMP WHERE id = $1', [id]);
    invalidateTimetableCaches();
    return { deleted: true, id };
  },

  async updateSettings(payload, actor) {
    const res = await query(
      `UPDATE timetable_settings
       SET default_max_consecutive_periods = COALESCE($1, default_max_consecutive_periods),
           default_max_daily_faculty_periods = COALESCE($2, default_max_daily_faculty_periods),
           require_approval_before_publish = COALESCE($3, require_approval_before_publish),
           allow_cross_branch_faculty = COALESCE($4, allow_cross_branch_faculty),
           enforce_lab_room_for_practical = COALESCE($5, enforce_lab_room_for_practical),
           notify_on_publish = COALESCE($6, notify_on_publish),
           notify_on_substitution = COALESCE($7, notify_on_substitution),
           block_slot_on_approved_leave = COALESCE($8, block_slot_on_approved_leave),
           enforce_double_period_for_lab = COALESCE($9, enforce_double_period_for_lab),
           allow_draft_preview_for_hod = COALESCE($10, allow_draft_preview_for_hod),
           enforce_room_capacity = COALESCE($11, enforce_room_capacity),
           block_exam_dates = COALESCE($12, block_exam_dates),
           auto_homepage_announcement_on_publish = COALESCE($13, auto_homepage_announcement_on_publish),
           updated_by = $14, updated_at = CURRENT_TIMESTAMP
       WHERE institution_id = 1 RETURNING *`,
      [
        payload.defaultMaxConsecutivePeriods ?? null,
        payload.defaultMaxDailyFacultyPeriods ?? null,
        payload.requireApprovalBeforePublish ?? null,
        payload.allowCrossBranchFaculty ?? null,
        payload.enforceLabRoomForPractical ?? null,
        payload.notifyOnPublish ?? null,
        payload.notifyOnSubstitution ?? null,
        payload.blockSlotOnApprovedLeave ?? null,
        payload.enforceDoublePeriodForLab ?? null,
        payload.allowDraftPreviewForHOD ?? null,
        payload.enforceRoomCapacity ?? null,
        payload.blockExamDates ?? null,
        payload.autoHomepageAnnouncementOnPublish ?? null,
        actor?.id || null,
      ]
    );
    invalidateTimetableCaches();
    return res.rows[0];
  },
};
