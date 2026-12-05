import { db, withTransaction } from '../database/index.js';
import { HomepageSourceEventListener } from './homepageUpdates.service.js';
import { ApiError } from '../utils/apiError.js';
import { AuditRepository } from '../repositories/index.js';
import { cache } from '../utils/cache.js';

const CACHE_PREFIX = 'ay:';

export class AcademicYearService {
  static invalidateCaches() {
    cache.invalidatePrefix(CACHE_PREFIX);
    cache.invalidatePrefix('settings:');
    cache.invalidatePrefix('public:');
  }

  // =========================================================================
  // 1. DASHBOARD SUMMARY + CURRENT YEAR + PAGINATED LIST
  // =========================================================================
  static async getDashboardSummary(selectedYearId = null) {
    const cacheKey = `${CACHE_PREFIX}dashboard:${selectedYearId || 'current'}`;
    return cache.wrap(cacheKey, 20_000, async () => {
      const [yearsRes, campRes, examRes, brRes, taskRes] = await Promise.all([
        db.query(`SELECT * FROM academic_years ORDER BY is_current DESC, start_date DESC`),
        db.query(`SELECT COUNT(*)::int AS cnt FROM admission_campaigns WHERE status = 'published'`).catch(() => ({ rows: [{ cnt: 0 }] })),
        db.query(`SELECT COUNT(*)::int AS cnt FROM examinations WHERE status IN ('scheduled', 'upcoming', 'published')`).catch(() => ({ rows: [{ cnt: 0 }] })),
        db.query(`SELECT COUNT(*)::int AS cnt FROM branches WHERE is_deleted = FALSE AND is_active = TRUE`).catch(() => ({ rows: [{ cnt: 0 }] })),
        db.query(`SELECT COUNT(*)::int AS cnt FROM academic_year_transition_tasks WHERE task_status IN ('pending', 'failed')`).catch(() => ({ rows: [{ cnt: 0 }] })),
      ]);

      const allYears = yearsRes.rows;
      const currentYear =
        (selectedYearId ? allYears.find((y) => Number(y.id) === Number(selectedYearId)) : null) ||
        allYears.find((y) => y.is_current) ||
        allYears[0] ||
        null;

      let overview = {
        enrolledStudents: 0,
        activeBranches: 0,
        activeSections: 0,
        admissionStatus: 'Not Configured',
        examinationStatus: 'Scheduled',
        feeCollectionStatus: 'Open',
      };
      let timelineEvents = [];
      let periods = [];

      if (currentYear) {
        const [ovCounts, settingsRes, periodsRes, eventsRes] = await Promise.all([
          db.query(
            `SELECT
               (SELECT COUNT(DISTINCT student_id)::int FROM student_enrollments WHERE academic_year_id = $1 AND status = 'active') AS enrolled_students,
               (SELECT COUNT(*)::int FROM academic_year_branches WHERE academic_year_id = $1 AND is_active = TRUE) AS active_branches,
               (SELECT COUNT(*)::int FROM academic_year_sections WHERE academic_year_id = $1 AND is_active = TRUE) AS active_sections`,
            [currentYear.id]
          ),
          db.query(`SELECT * FROM academic_year_settings WHERE academic_year_id = $1 LIMIT 1`, [currentYear.id]),
          db.query(`SELECT * FROM academic_periods WHERE academic_year_id = $1 ORDER BY display_order ASC`, [currentYear.id]),
          db.query(
            `SELECT * FROM academic_calendar_events
             WHERE academic_year_id = $1 AND status != 'archived'
             ORDER BY start_date ASC LIMIT 25`,
            [currentYear.id]
          ),
        ]);

        const counts = ovCounts.rows[0] || {};
        const stg = settingsRes.rows[0] || {};
        periods = periodsRes.rows;
        timelineEvents = eventsRes.rows;

        overview = {
          enrolledStudents: counts.enrolled_students || 0,
          activeBranches: counts.active_branches || brRes.rows[0]?.cnt || 0,
          activeSections: counts.active_sections || 0,
          admissionStatus: stg.admission_open_date ? `Window: ${String(stg.admission_open_date).slice(0, 10)} → ${String(stg.admission_close_date || '').slice(0, 10)}` : currentYear.admissions_start_date ? 'Configured' : 'Pending Setup',
          examinationStatus: Array.isArray(stg.exam_schedules) && stg.exam_schedules.length > 0 ? `${stg.exam_schedules.length} Exam Cycles Configured` : 'Standard Term Plan',
          feeCollectionStatus: stg.fee_open_date ? `Active (${String(stg.fee_open_date).slice(0, 10)})` : 'Configured',
        };
      }

      return {
        currentYear,
        cards: {
          currentAcademicYear: currentYear?.name || 'Not Set',
          totalAcademicYears: allYears.length,
          upcomingAcademicYears: allYears.filter((y) => (y.status || '').toUpperCase() === 'UPCOMING' || (!y.is_current && !y.is_archived && new Date(y.start_date) > new Date())).length,
          archivedAcademicYears: allYears.filter((y) => y.is_archived || (y.status || '').toUpperCase() === 'ARCHIVED').length,
          activeAdmissionCampaigns: campRes.rows[0]?.cnt || 0,
          upcomingExaminations: examRes.rows[0]?.cnt || 0,
          configuredBranches: brRes.rows[0]?.cnt || 0,
          pendingTransitionTasks: taskRes.rows[0]?.cnt || 0,
        },
        overview,
        periods,
        timelineEvents,
      };
    });
  }

  static async listAcademicYears({ search = '', status = 'all', page = 1, limit = 20, sortBy = 'start_date', sortOrder = 'DESC' } = {}) {
    const conds = ['1=1'];
    const params = [];

    if (search.trim()) {
      params.push(`%${search.trim()}%`);
      conds.push(`(ay.name ILIKE $${params.length} OR COALESCE(ay.code,'') ILIKE $${params.length} OR COALESCE(ay.description,'') ILIKE $${params.length})`);
    }

    if (status && status !== 'all') {
      if (status.toUpperCase() === 'ARCHIVED') {
        conds.push(`(ay.is_archived = TRUE OR UPPER(COALESCE(ay.status,'')) = 'ARCHIVED')`);
      } else {
        params.push(status.toUpperCase());
        conds.push(`UPPER(COALESCE(ay.status,'')) = $${params.length}`);
      }
    }

    const sortable = new Set(['name', 'start_date', 'end_date', 'status', 'created_at', 'updated_at']);
    const col = sortable.has(sortBy) ? `ay.${sortBy}` : 'ay.start_date';
    const dir = String(sortOrder).toUpperCase() === 'ASC' ? 'ASC' : 'DESC';

    const safePage = Math.max(1, parseInt(page, 10) || 1);
    const safeLimit = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
    const offset = (safePage - 1) * safeLimit;

    const [rowsRes, countRes] = await Promise.all([
      db.query(
        `SELECT ay.*,
                u.email AS created_by_email,
                (SELECT COUNT(DISTINCT se.student_id)::int FROM student_enrollments se WHERE se.academic_year_id = ay.id) AS student_count,
                (SELECT COUNT(*)::int FROM academic_year_branches ayb WHERE ayb.academic_year_id = ay.id AND ayb.is_active = TRUE) AS branch_count,
                (SELECT COUNT(*)::int FROM academic_year_sections ays WHERE ays.academic_year_id = ay.id AND ays.is_active = TRUE) AS section_count
         FROM academic_years ay
         LEFT JOIN users u ON u.id = ay.created_by
         WHERE ${conds.join(' AND ')}
         ORDER BY ay.is_current DESC, ${col} ${dir}
         LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
        [...params, safeLimit, offset]
      ),
      db.query(`SELECT COUNT(*)::int AS total FROM academic_years ay WHERE ${conds.join(' AND ')}`, params),
    ]);

    return {
      items: rowsRes.rows,
      pagination: {
        page: safePage,
        limit: safeLimit,
        total: countRes.rows[0]?.total || 0,
        totalPages: Math.max(1, Math.ceil((countRes.rows[0]?.total || 0) / safeLimit)),
      },
    };
  }

  static async getCurrentAcademicYear() {
    return cache.wrap(`${CACHE_PREFIX}current`, 30_000, async () => {
      const res = await db.query(
        `SELECT * FROM academic_years WHERE is_current = TRUE AND COALESCE(is_archived, FALSE) = FALSE LIMIT 1`
      );
      if (res.rows.length > 0) return res.rows[0];
      const fallback = await db.query(`SELECT * FROM academic_years ORDER BY start_date DESC LIMIT 1`);
      return fallback.rows[0] || null;
    });
  }

  static async getAcademicYearById(id) {
    const res = await db.query(`SELECT * FROM academic_years WHERE id = $1`, [Number(id)]);
    if (res.rows.length === 0) throw ApiError.notFound('Academic year not found.');
    const year = res.rows[0];

    const [settingsRes, periodsRes, branchesRes, sectionsRes, eventsRes, holidaysRes] = await Promise.all([
      db.query(`SELECT * FROM academic_year_settings WHERE academic_year_id = $1 LIMIT 1`, [year.id]),
      db.query(`SELECT * FROM academic_periods WHERE academic_year_id = $1 ORDER BY display_order ASC`, [year.id]),
      db.query(
        `SELECT ayb.*, b.code AS branch_code, b.name AS branch_name
         FROM academic_year_branches ayb
         JOIN branches b ON b.id = ayb.branch_id
         WHERE ayb.academic_year_id = $1 ORDER BY b.id ASC`,
        [year.id]
      ),
      db.query(
        `SELECT ays.*, b.code AS branch_code, s.name AS section_name, c.room_number
         FROM academic_year_sections ays
         JOIN branches b ON b.id = ays.branch_id
         JOIN sections s ON s.id = ays.section_id
         LEFT JOIN classrooms c ON c.id = ays.classroom_id
         WHERE ays.academic_year_id = $1 ORDER BY b.id ASC, s.name ASC`,
        [year.id]
      ),
      db.query(`SELECT * FROM academic_calendar_events WHERE academic_year_id = $1 ORDER BY start_date ASC`, [year.id]),
      db.query(`SELECT * FROM college_holidays WHERE academic_year_id = $1 ORDER BY start_date ASC`, [year.id]),
    ]);

    return {
      ...year,
      settings: settingsRes.rows[0] || null,
      periods: periodsRes.rows,
      branches: branchesRes.rows,
      sections: sectionsRes.rows,
      events: eventsRes.rows,
      holidays: holidaysRes.rows,
    };
  }

  // =========================================================================
  // 2. 7-STEP CREATION WIZARD (ATOMIC TRANSACTION)
  // =========================================================================
  static async createAcademicYearFull(payload, actor, meta = {}) {
    const yearName = (payload.name || payload.year_name || '').trim();
    const yearCode = (payload.code || payload.year_code || `AY-${yearName.replace(/[^0-9]/g, '').slice(0, 8)}`).trim().toUpperCase();

    if (!yearName || !payload.start_date || !payload.end_date) {
      throw ApiError.badRequest('Academic year name, start date, and end date are required.');
    }
    if (new Date(payload.end_date) <= new Date(payload.start_date)) {
      throw ApiError.badRequest('Academic year end date must be strictly after start date.');
    }

    const dupCheck = await db.query(
      `SELECT id FROM academic_years WHERE LOWER(name) = LOWER($1) OR LOWER(code) = LOWER($2) LIMIT 1`,
      [yearName, yearCode]
    );
    if (dupCheck.rows.length > 0) {
      throw ApiError.conflict(`Academic year name "${yearName}" or code "${yearCode}" already exists.`, 'DUPLICATE_ACADEMIC_YEAR');
    }

    const created = await withTransaction(async (client) => {
      const ayIns = await client.query(
        `INSERT INTO academic_years (
           college_id, name, code, start_date, end_date, description,
           status, is_current, is_active, is_archived, created_by, updated_by,
           admissions_start_date, admissions_end_date
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,FALSE,TRUE,FALSE,$8,$8,$9,$10)
         RETURNING *`,
        [
          Number(payload.institution_id || 1),
          yearName,
          yearCode,
          payload.start_date,
          payload.end_date,
          payload.description || null,
          payload.status === 'ACTIVE' ? 'UPCOMING' : (payload.status || 'UPCOMING'),
          actor?.userId || null,
          payload.settings?.admission_open_date || null,
          payload.settings?.admission_close_date || null,
        ]
      );
      const yearRow = ayIns.rows[0];
      const stg = payload.settings || {};

      await client.query(
        `INSERT INTO academic_year_settings (
           academic_year_id, institution_id, weekly_holidays, college_start_time, college_end_time,
           break_start_time, break_end_time, academic_structure_type, total_terms, working_days_per_week,
           admission_open_date, admission_close_date, admission_instructions, admission_prospectus_url,
           admission_contact_info, exam_schedules, fee_open_date, fee_close_date, fee_installment_plan,
           notification_settings, configuration_data
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21)`,
        [
          yearRow.id,
          Number(payload.institution_id || 1),
          JSON.stringify(stg.weekly_holidays || ['Sunday']),
          stg.college_start_time || '08:30:00',
          stg.college_end_time || '16:30:00',
          stg.break_start_time || '12:45:00',
          stg.break_end_time || '13:30:00',
          stg.academic_structure_type || 'annual_terms',
          Number(stg.total_terms || (payload.periods?.length || 2)),
          Number(stg.working_days_per_week || 6),
          stg.admission_open_date || null,
          stg.admission_close_date || null,
          stg.admission_instructions || null,
          stg.admission_prospectus_url || null,
          stg.admission_contact_info || null,
          JSON.stringify(stg.exam_schedules || []),
          stg.fee_open_date || null,
          stg.fee_close_date || null,
          JSON.stringify(stg.fee_installment_plan || []),
          JSON.stringify(stg.notification_settings || { notify_students: true, notify_parents: true, notify_faculty: true }),
          JSON.stringify(stg.configuration_data || {}),
        ]
      );

      // Step 2: Terms / Academic Periods
      const periods = Array.isArray(payload.periods) && payload.periods.length > 0
        ? payload.periods
        : [
            { period_name: 'Term 1', period_code: `${yearCode}-T1`, period_type: 'term', start_date: payload.start_date, end_date: payload.end_date, display_order: 1 },
          ];
      for (let i = 0; i < periods.length; i++) {
        const p = periods[i];
        await client.query(
          `INSERT INTO academic_periods (academic_year_id, period_name, period_code, period_type, start_date, end_date, display_order, status)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
          [
            yearRow.id,
            p.period_name,
            p.period_code || `${yearCode}-P${i + 1}`,
            p.period_type || 'term',
            p.start_date || payload.start_date,
            p.end_date || payload.end_date,
            p.display_order || i + 1,
            p.status || 'planned',
          ]
        );
      }

      // Step 3: Branch Availability (preserves branch master cleanly)
      if (Array.isArray(payload.branches) && payload.branches.length > 0) {
        for (const b of payload.branches) {
          await client.query(
            `INSERT INTO academic_year_branches (academic_year_id, branch_id, is_active, coordinator_name, section_capacity, courses_config)
             VALUES ($1,$2,$3,$4,$5,$6)
             ON CONFLICT (academic_year_id, branch_id) DO UPDATE SET
               is_active = EXCLUDED.is_active,
               coordinator_name = EXCLUDED.coordinator_name,
               section_capacity = EXCLUDED.section_capacity`,
            [yearRow.id, Number(b.branch_id), b.is_active !== false, b.coordinator_name || null, Number(b.section_capacity || 60), JSON.stringify(b.courses_config || [])]
          );
        }
      } else {
        await client.query(
          `INSERT INTO academic_year_branches (academic_year_id, branch_id, is_active, coordinator_name, section_capacity)
           SELECT $1, id, is_active, coordinator_name, COALESCE(seat_capacity, 60)
           FROM branches WHERE is_deleted = FALSE
           ON CONFLICT (academic_year_id, branch_id) DO NOTHING`,
          [yearRow.id]
        );
      }

      // Optional section mappings from Step 3
      if (Array.isArray(payload.sections)) {
        for (const sec of payload.sections) {
          await client.query(
            `INSERT INTO academic_year_sections (academic_year_id, branch_id, section_id, is_active, student_capacity, class_teacher_name)
             VALUES ($1,$2,$3,$4,$5,$6)
             ON CONFLICT (academic_year_id, section_id) DO NOTHING`,
            [yearRow.id, Number(sec.branch_id), Number(sec.section_id), sec.is_active !== false, Number(sec.student_capacity || 60), sec.class_teacher_name || null]
          );
        }
      }

      // Seed start & end milestone calendar events
      await client.query(
        `INSERT INTO academic_calendar_events (academic_year_id, event_title, event_description, event_type, start_date, end_date, visibility, status, created_by)
         VALUES ($1, $2, 'Official first day of academic session.', 'ACADEMIC', $3, $3, 'all_portals', 'published', $4)`,
        [yearRow.id, `${yearName} Opening Day`, payload.start_date, actor?.userId || null]
      );

      await AuditRepository.record({
        userId: actor?.userId,
        actorName: actor?.name,
        actorRole: actor?.role,
        action: 'ACADEMIC_YEAR_CREATED',
        module: 'academic_year',
        entityType: 'ACADEMIC_YEAR',
        entityId: yearRow.id,
        newValues: { name: yearName, code: yearCode, start_date: payload.start_date, end_date: payload.end_date },
        requestId: meta.requestId,
        ipAddress: meta.ipAddress,
        client,
      });

      return yearRow;
    });

    this.invalidateCaches();
    return created;
  }

  static async updateAcademicYear(id, payload, actor, meta = {}) {
    const existingRes = await db.query(`SELECT * FROM academic_years WHERE id = $1`, [Number(id)]);
    if (existingRes.rows.length === 0) throw ApiError.notFound('Academic year not found.');
    const existing = existingRes.rows[0];

    if ((existing.is_archived || existing.status === 'ARCHIVED') && !payload.is_controlled_correction) {
      throw ApiError.badRequest('Archived academic years are read-only. Restore first or submit an audited correction.', 'YEAR_ARCHIVED_READONLY');
    }

    const nextStart = payload.start_date || existing.start_date;
    const nextEnd = payload.end_date || existing.end_date;
    if (new Date(nextEnd) <= new Date(nextStart)) {
      throw ApiError.badRequest('End date must be strictly after start date.');
    }

    const upd = await db.query(
      `UPDATE academic_years
       SET name = COALESCE($1, name),
           code = COALESCE($2, code),
           start_date = COALESCE($3, start_date),
           end_date = COALESCE($4, end_date),
           description = COALESCE($5, description),
           status = COALESCE($6, status),
           exams_schedule_notes = COALESCE($7, exams_schedule_notes),
           fee_collection_notes = COALESCE($8, fee_collection_notes),
           calendar_notes = COALESCE($9, calendar_notes),
           updated_by = $10,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $11 RETURNING *`,
      [
        payload.name || null,
        payload.code || null,
        payload.start_date || null,
        payload.end_date || null,
        payload.description !== undefined ? payload.description : null,
        payload.status || null,
        payload.exams_schedule_notes !== undefined ? payload.exams_schedule_notes : null,
        payload.fee_collection_notes !== undefined ? payload.fee_collection_notes : null,
        payload.calendar_notes !== undefined ? payload.calendar_notes : null,
        actor?.userId || null,
        Number(id),
      ]
    );

    await AuditRepository.record({
      userId: actor?.userId,
      actorName: actor?.name,
      actorRole: actor?.role,
      action: 'ACADEMIC_YEAR_UPDATED',
      module: 'academic_year',
      entityType: 'ACADEMIC_YEAR',
      entityId: id,
      previousValues: { name: existing.name, start_date: existing.start_date, end_date: existing.end_date, status: existing.status },
      newValues: upd.rows[0],
      reason: payload.reason || 'Updated academic year details',
      requestId: meta.requestId,
      ipAddress: meta.ipAddress,
    });

    this.invalidateCaches();
    return upd.rows[0];
  }

  static async activateAcademicYear(id, { confirmSwitch = false } = {}, actor, meta = {}) {
    const targetRes = await db.query(`SELECT * FROM academic_years WHERE id = $1`, [Number(id)]);
    if (targetRes.rows.length === 0) throw ApiError.notFound('Academic year not found.');
    const target = targetRes.rows[0];

    if (target.is_archived || target.status === 'ARCHIVED') {
      throw ApiError.badRequest('Archived academic years cannot be activated directly. Restore the year first.', 'YEAR_ARCHIVED');
    }

    const activeRes = await db.query(`SELECT id, name FROM academic_years WHERE is_current = TRUE AND id != $1 LIMIT 1`, [Number(id)]);
    if (activeRes.rows.length > 0 && !confirmSwitch) {
      throw ApiError.conflict(
        `Academic year "${activeRes.rows[0].name}" is already active. Explicit switch confirmation (confirm_switch: true) is required to replace the current year.`,
        'ACTIVE_YEAR_ALREADY_EXISTS'
      );
    }

    const activated = await withTransaction(async (client) => {
      await client.query(
        `UPDATE academic_years
         SET is_current = FALSE,
             status = CASE WHEN status = 'ACTIVE' THEN 'COMPLETED' ELSE status END,
             updated_by = $1,
             updated_at = CURRENT_TIMESTAMP
         WHERE is_current = TRUE AND id != $2`,
        [actor?.userId || null, Number(id)]
      );

      const upd = await client.query(
        `UPDATE academic_years
         SET is_current = TRUE, is_active = TRUE, is_archived = FALSE,
             status = 'ACTIVE', updated_by = $1, updated_at = CURRENT_TIMESTAMP
         WHERE id = $2 RETURNING *`,
        [actor?.userId || null, Number(id)]
      );

      await AuditRepository.record({
        userId: actor?.userId,
        actorName: actor?.name,
        actorRole: actor?.role,
        action: 'ACADEMIC_YEAR_ACTIVATED',
        module: 'academic_year',
        entityType: 'ACADEMIC_YEAR',
        entityId: id,
        previousValues: { replacedYear: activeRes.rows[0]?.name || null },
        newValues: { activeYear: upd.rows[0].name },
        requestId: meta.requestId,
        ipAddress: meta.ipAddress,
        client,
      });

      return upd.rows[0];
    });

    this.invalidateCaches();
    return activated;
  }

  static async archiveAcademicYear(id, actor, meta = {}) {
    const res = await db.query(`SELECT * FROM academic_years WHERE id = $1`, [Number(id)]);
    if (res.rows.length === 0) throw ApiError.notFound('Academic year not found.');
    if (res.rows[0].is_current) {
      throw ApiError.badRequest('Cannot archive the currently active academic year. Activate another academic year first.', 'CANNOT_ARCHIVE_ACTIVE_YEAR');
    }

    const upd = await db.query(
      `UPDATE academic_years
       SET is_archived = TRUE, is_active = FALSE, status = 'ARCHIVED',
           archived_at = CURRENT_TIMESTAMP, updated_by = $1, updated_at = CURRENT_TIMESTAMP
       WHERE id = $2 RETURNING *`,
      [actor?.userId || null, Number(id)]
    );

    await AuditRepository.record({
      userId: actor?.userId,
      actorName: actor?.name,
      actorRole: actor?.role,
      action: 'ACADEMIC_YEAR_ARCHIVED',
      module: 'academic_year',
      entityType: 'ACADEMIC_YEAR',
      entityId: id,
      newValues: { status: 'ARCHIVED' },
      requestId: meta.requestId,
      ipAddress: meta.ipAddress,
    });

    this.invalidateCaches();
    return upd.rows[0];
  }

  static async restoreAcademicYear(id, actor, meta = {}) {
    const upd = await db.query(
      `UPDATE academic_years
       SET is_archived = FALSE, is_active = TRUE, status = 'COMPLETED',
           archived_at = NULL, updated_by = $1, updated_at = CURRENT_TIMESTAMP
       WHERE id = $2 RETURNING *`,
      [actor?.userId || null, Number(id)]
    );
    if (upd.rows.length === 0) throw ApiError.notFound('Academic year not found.');

    await AuditRepository.record({
      userId: actor?.userId,
      actorName: actor?.name,
      actorRole: actor?.role,
      action: 'ACADEMIC_YEAR_RESTORED',
      module: 'academic_year',
      entityType: 'ACADEMIC_YEAR',
      entityId: id,
      newValues: { status: 'COMPLETED' },
      requestId: meta.requestId,
      ipAddress: meta.ipAddress,
    });

    this.invalidateCaches();
    return upd.rows[0];
  }

  // =========================================================================
  // 3. 10-TAB ACADEMIC YEAR SETTINGS
  // =========================================================================
  static async getSettings(yearId) {
    const res = await db.query(`SELECT * FROM academic_year_settings WHERE academic_year_id = $1 LIMIT 1`, [Number(yearId)]);
    return res.rows[0] || null;
  }

  static async updateSettings(yearId, payload, actor, meta = {}) {
    const yearRes = await db.query(`SELECT id, is_archived, status FROM academic_years WHERE id = $1`, [Number(yearId)]);
    if (yearRes.rows.length === 0) throw ApiError.notFound('Academic year not found.');
    if (yearRes.rows[0].is_archived && !payload.is_controlled_correction) {
      throw ApiError.badRequest('Cannot edit settings of an archived academic year directly.');
    }

    const prev = await this.getSettings(yearId);
    const upd = await db.query(
      `INSERT INTO academic_year_settings (
         academic_year_id, weekly_holidays, college_start_time, college_end_time,
         break_start_time, break_end_time, academic_structure_type, total_terms,
         working_days_per_week, admission_open_date, admission_close_date,
         admission_instructions, admission_prospectus_url, admission_contact_info,
         exam_schedules, fee_open_date, fee_close_date, fee_installment_plan,
         notification_settings, configuration_data
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20)
       ON CONFLICT (academic_year_id) DO UPDATE SET
         weekly_holidays = COALESCE(EXCLUDED.weekly_holidays, academic_year_settings.weekly_holidays),
         college_start_time = COALESCE(EXCLUDED.college_start_time, academic_year_settings.college_start_time),
         college_end_time = COALESCE(EXCLUDED.college_end_time, academic_year_settings.college_end_time),
         break_start_time = COALESCE(EXCLUDED.break_start_time, academic_year_settings.break_start_time),
         break_end_time = COALESCE(EXCLUDED.break_end_time, academic_year_settings.break_end_time),
         academic_structure_type = COALESCE(EXCLUDED.academic_structure_type, academic_year_settings.academic_structure_type),
         total_terms = COALESCE(EXCLUDED.total_terms, academic_year_settings.total_terms),
         working_days_per_week = COALESCE(EXCLUDED.working_days_per_week, academic_year_settings.working_days_per_week),
         admission_open_date = COALESCE(EXCLUDED.admission_open_date, academic_year_settings.admission_open_date),
         admission_close_date = COALESCE(EXCLUDED.admission_close_date, academic_year_settings.admission_close_date),
         admission_instructions = COALESCE(EXCLUDED.admission_instructions, academic_year_settings.admission_instructions),
         admission_prospectus_url = COALESCE(EXCLUDED.admission_prospectus_url, academic_year_settings.admission_prospectus_url),
         admission_contact_info = COALESCE(EXCLUDED.admission_contact_info, academic_year_settings.admission_contact_info),
         exam_schedules = COALESCE(EXCLUDED.exam_schedules, academic_year_settings.exam_schedules),
         fee_open_date = COALESCE(EXCLUDED.fee_open_date, academic_year_settings.fee_open_date),
         fee_close_date = COALESCE(EXCLUDED.fee_close_date, academic_year_settings.fee_close_date),
         fee_installment_plan = COALESCE(EXCLUDED.fee_installment_plan, academic_year_settings.fee_installment_plan),
         notification_settings = COALESCE(EXCLUDED.notification_settings, academic_year_settings.notification_settings),
         configuration_data = COALESCE(EXCLUDED.configuration_data, academic_year_settings.configuration_data),
         updated_at = CURRENT_TIMESTAMP
       RETURNING *`,
      [
        Number(yearId),
        payload.weekly_holidays ? JSON.stringify(payload.weekly_holidays) : prev?.weekly_holidays ? JSON.stringify(prev.weekly_holidays) : '["Sunday"]',
        payload.college_start_time || prev?.college_start_time || '08:30:00',
        payload.college_end_time || prev?.college_end_time || '16:30:00',
        payload.break_start_time || prev?.break_start_time || '12:45:00',
        payload.break_end_time || prev?.break_end_time || '13:30:00',
        payload.academic_structure_type || prev?.academic_structure_type || 'annual_terms',
        payload.total_terms ?? prev?.total_terms ?? 2,
        payload.working_days_per_week ?? prev?.working_days_per_week ?? 6,
        payload.admission_open_date !== undefined ? (payload.admission_open_date || null) : (prev?.admission_open_date || null),
        payload.admission_close_date !== undefined ? (payload.admission_close_date || null) : (prev?.admission_close_date || null),
        payload.admission_instructions !== undefined ? payload.admission_instructions : (prev?.admission_instructions || null),
        payload.admission_prospectus_url !== undefined ? payload.admission_prospectus_url : (prev?.admission_prospectus_url || null),
        payload.admission_contact_info !== undefined ? payload.admission_contact_info : (prev?.admission_contact_info || null),
        payload.exam_schedules ? JSON.stringify(payload.exam_schedules) : (prev?.exam_schedules ? JSON.stringify(prev.exam_schedules) : '[]'),
        payload.fee_open_date !== undefined ? (payload.fee_open_date || null) : (prev?.fee_open_date || null),
        payload.fee_close_date !== undefined ? (payload.fee_close_date || null) : (prev?.fee_close_date || null),
        payload.fee_installment_plan ? JSON.stringify(payload.fee_installment_plan) : (prev?.fee_installment_plan ? JSON.stringify(prev.fee_installment_plan) : '[]'),
        payload.notification_settings ? JSON.stringify(payload.notification_settings) : (prev?.notification_settings ? JSON.stringify(prev.notification_settings) : '{}'),
        payload.configuration_data ? JSON.stringify(payload.configuration_data) : (prev?.configuration_data ? JSON.stringify(prev.configuration_data) : '{}'),
      ]
    );

    await AuditRepository.record({
      userId: actor?.userId,
      actorName: actor?.name,
      actorRole: actor?.role,
      action: 'ACADEMIC_YEAR_SETTINGS_UPDATED',
      module: 'academic_year',
      entityType: 'ACADEMIC_YEAR_SETTINGS',
      entityId: yearId,
      previousValues: prev,
      newValues: upd.rows[0],
      requestId: meta.requestId,
      ipAddress: meta.ipAddress,
    });

    this.invalidateCaches();
    return upd.rows[0];
  }

  // =========================================================================
  // 4. ACADEMIC PERIODS (OVERLAP GUARDED)
  // =========================================================================
  static async listPeriods(yearId) {
    const res = await db.query(`SELECT * FROM academic_periods WHERE academic_year_id = $1 ORDER BY display_order ASC, start_date ASC`, [Number(yearId)]);
    return res.rows;
  }

  static async createPeriod(yearId, payload, actor, meta = {}) {
    if (!payload.allow_overlap) {
      const overlap = await db.query(
        `SELECT period_name FROM academic_periods
         WHERE academic_year_id = $1 AND status != 'archived'
           AND daterange(start_date, end_date, '[]') && daterange($2::date, $3::date, '[]')
         LIMIT 1`,
        [Number(yearId), payload.start_date, payload.end_date]
      );
      if (overlap.rows.length > 0) {
        throw ApiError.conflict(`Period overlaps with existing period "${overlap.rows[0].period_name}". Enable overlap override if intended.`);
      }
    }

    const res = await db.query(
      `INSERT INTO academic_periods (academic_year_id, period_name, period_code, period_type, start_date, end_date, display_order, allow_overlap, status)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *`,
      [Number(yearId), payload.period_name, payload.period_code || null, payload.period_type || 'term', payload.start_date, payload.end_date, Number(payload.display_order || 1), Boolean(payload.allow_overlap), payload.status || 'planned']
    );

    await AuditRepository.record({
      userId: actor?.userId, actorName: actor?.name, actorRole: actor?.role,
      action: 'ACADEMIC_PERIOD_CREATED', module: 'academic_year', entityType: 'ACADEMIC_PERIOD',
      entityId: res.rows[0].id, newValues: res.rows[0], requestId: meta.requestId, ipAddress: meta.ipAddress,
    });
    this.invalidateCaches();
    return res.rows[0];
  }

  static async updatePeriod(id, payload) {
    const res = await db.query(
      `UPDATE academic_periods
       SET period_name = COALESCE($1, period_name),
           period_code = COALESCE($2, period_code),
           period_type = COALESCE($3, period_type),
           start_date = COALESCE($4, start_date),
           end_date = COALESCE($5, end_date),
           display_order = COALESCE($6, display_order),
           status = COALESCE($7, status),
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $8 RETURNING *`,
      [payload.period_name || null, payload.period_code || null, payload.period_type || null, payload.start_date || null, payload.end_date || null, payload.display_order || null, payload.status || null, id]
    );
    if (res.rows.length === 0) throw ApiError.notFound('Academic period not found.');
    this.invalidateCaches();
    return res.rows[0];
  }

  static async deletePeriod(id) {
    await db.query(`DELETE FROM academic_periods WHERE id = $1`, [id]);
    this.invalidateCaches();
    return { deleted: true, id };
  }

  // =========================================================================
  // 5. YEAR-SPECIFIC BRANCH & SECTION CONFIGURATIONS
  // =========================================================================
  static async listYearBranches(yearId) {
    const res = await db.query(
      `SELECT b.id AS master_branch_id, b.code, b.name, b.description, b.seat_capacity,
              ayb.id AS year_branch_id, COALESCE(ayb.is_active, FALSE) AS is_enabled_for_year,
              COALESCE(ayb.coordinator_name, b.coordinator_name) AS coordinator_name,
              COALESCE(ayb.section_capacity, b.seat_capacity, 60) AS section_capacity
       FROM branches b
       LEFT JOIN academic_year_branches ayb ON ayb.branch_id = b.id AND ayb.academic_year_id = $1
       WHERE b.is_deleted = FALSE
       ORDER BY b.id ASC`,
      [Number(yearId)]
    );
    return res.rows;
  }

  static async upsertYearBranch(yearId, payload) {
    const res = await db.query(
      `INSERT INTO academic_year_branches (academic_year_id, branch_id, is_active, coordinator_name, section_capacity, courses_config)
       VALUES ($1,$2,$3,$4,$5,$6)
       ON CONFLICT (academic_year_id, branch_id) DO UPDATE SET
         is_active = EXCLUDED.is_active,
         coordinator_name = EXCLUDED.coordinator_name,
         section_capacity = EXCLUDED.section_capacity,
         courses_config = EXCLUDED.courses_config,
         updated_at = CURRENT_TIMESTAMP
       RETURNING *`,
      [Number(yearId), Number(payload.branch_id), payload.is_active !== false, payload.coordinator_name || null, Number(payload.section_capacity || 60), JSON.stringify(payload.courses_config || [])]
    );
    this.invalidateCaches();
    return res.rows[0];
  }

  static async listYearSections(yearId) {
    const res = await db.query(
      `SELECT s.id AS master_section_id, s.name AS section_name, s.branch_id, b.code AS branch_code, b.name AS branch_name,
              y.name AS study_year_name,
              ays.id AS year_section_id, COALESCE(ays.is_active, FALSE) AS is_enabled_for_year,
              COALESCE(ays.student_capacity, s.max_capacity, 60) AS student_capacity,
              COALESCE(ays.class_teacher_name, s.class_teacher_name) AS class_teacher_name,
              c.room_number
       FROM sections s
       JOIN branches b ON b.id = s.branch_id
       LEFT JOIN years y ON y.id = s.year_id
       LEFT JOIN academic_year_sections ays ON ays.section_id = s.id AND ays.academic_year_id = $1
       LEFT JOIN classrooms c ON c.id = COALESCE(ays.classroom_id, s.classroom_id)
       ORDER BY b.id ASC, s.year_id ASC, s.name ASC`,
      [Number(yearId)]
    );
    return res.rows;
  }

  static async upsertYearSection(yearId, payload) {
    // Verify branch is enabled for this academic year
    const brCheck = await db.query(
      `SELECT is_active FROM academic_year_branches WHERE academic_year_id = $1 AND branch_id = $2`,
      [Number(yearId), Number(payload.branch_id)]
    );
    if (brCheck.rows.length > 0 && brCheck.rows[0].is_active === false && payload.is_active !== false) {
      throw ApiError.badRequest('Cannot enable section because its parent branch is disabled for this academic year.');
    }

    const res = await db.query(
      `INSERT INTO academic_year_sections (academic_year_id, branch_id, section_id, is_active, student_capacity, class_teacher_name, classroom_id)
       VALUES ($1,$2,$3,$4,$5,$6,$7)
       ON CONFLICT (academic_year_id, section_id) DO UPDATE SET
         is_active = EXCLUDED.is_active,
         student_capacity = EXCLUDED.student_capacity,
         class_teacher_name = EXCLUDED.class_teacher_name,
         classroom_id = EXCLUDED.classroom_id,
         updated_at = CURRENT_TIMESTAMP
       RETURNING *`,
      [Number(yearId), Number(payload.branch_id), Number(payload.section_id), payload.is_active !== false, Number(payload.student_capacity || 60), payload.class_teacher_name || null, payload.classroom_id ? Number(payload.classroom_id) : null]
    );
    this.invalidateCaches();
    return res.rows[0];
  }

  // =========================================================================
  // 6. ACADEMIC CALENDAR & HOLIDAY MANAGEMENT
  // =========================================================================
  static async listCalendarEvents(yearId, filters = {}, reqUser = null) {
    const conds = [`e.academic_year_id = $1`];
    const params = [Number(yearId)];

    const isPrivileged = reqUser && ['chairman', 'super_admin', 'principal'].includes(reqUser.role);
    if (!isPrivileged) {
      conds.push(`e.status = 'published' AND e.visibility != 'admin_only'`);
      if (reqUser?.role === 'student' || reqUser?.role === 'parent') {
        conds.push(`e.visibility IN ('all_portals', 'students_parents')`);
      } else if (reqUser?.role === 'faculty') {
        conds.push(`e.visibility IN ('all_portals', 'faculty_only')`);
      }
    }

    if (filters.branchId) {
      params.push(Number(filters.branchId));
      conds.push(`(e.branch_id = $${params.length} OR e.branch_id IS NULL)`);
    }
    if (filters.sectionId) {
      params.push(Number(filters.sectionId));
      conds.push(`(e.section_id = $${params.length} OR e.section_id IS NULL)`);
    }
    if (filters.eventType && filters.eventType !== 'ALL') {
      params.push(filters.eventType);
      conds.push(`e.event_type = $${params.length}`);
    }
    if (filters.month) {
      // YYYY-MM filter avoids pulling full year calendar when rendering monthly calendar
      params.push(`${filters.month}%`);
      conds.push(`TO_CHAR(e.start_date, 'YYYY-MM-DD') LIKE $${params.length}`);
    }

    const res = await db.query(
      `SELECT e.*, b.code AS branch_code, s.name AS section_name
       FROM academic_calendar_events e
       LEFT JOIN branches b ON b.id = e.branch_id
       LEFT JOIN sections s ON s.id = e.section_id
       WHERE ${conds.join(' AND ')}
       ORDER BY e.start_date ASC`,
      params
    );
    return res.rows;
  }

  static async createCalendarEvent(payload, actor, meta = {}) {
    const res = await db.query(
      `INSERT INTO academic_calendar_events (
         academic_year_id, branch_id, section_id, event_title, event_description,
         event_type, start_date, end_date, start_time, end_time,
         is_holiday, visibility, status, created_by
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14) RETURNING *`,
      [
        Number(payload.academic_year_id),
        payload.branch_id ? Number(payload.branch_id) : null,
        payload.section_id ? Number(payload.section_id) : null,
        payload.event_title,
        payload.event_description || null,
        payload.event_type || 'ACADEMIC',
        payload.start_date,
        payload.end_date || payload.start_date,
        payload.start_time || null,
        payload.end_time || null,
        Boolean(payload.is_holiday || payload.event_type === 'HOLIDAY'),
        payload.visibility || 'all_portals',
        payload.status || 'published',
        actor?.userId || null,
      ]
    );
    await AuditRepository.record({
      userId: actor?.userId, actorName: actor?.name, actorRole: actor?.role,
      action: 'CALENDAR_EVENT_CREATED', module: 'academic_calendar', entityType: 'CALENDAR_EVENT',
      entityId: res.rows[0].id, newValues: res.rows[0], requestId: meta.requestId, ipAddress: meta.ipAddress,
    });
    this.invalidateCaches();
    return res.rows[0];
  }

  static async updateCalendarEvent(id, payload) {
    const res = await db.query(
      `UPDATE academic_calendar_events
       SET event_title = COALESCE($1, event_title),
           event_description = COALESCE($2, event_description),
           event_type = COALESCE($3, event_type),
           start_date = COALESCE($4, start_date),
           end_date = COALESCE($5, end_date),
           visibility = COALESCE($6, visibility),
           status = COALESCE($7, status),
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $8 RETURNING *`,
      [payload.event_title || null, payload.event_description, payload.event_type || null, payload.start_date || null, payload.end_date || null, payload.visibility || null, payload.status || null, id]
    );
    if (res.rows.length === 0) throw ApiError.notFound('Calendar event not found.');
    this.invalidateCaches();
    return res.rows[0];
  }

  static async deleteCalendarEvent(id) {
    const res = await db.query(`DELETE FROM academic_calendar_events WHERE id = $1 RETURNING id`, [id]);
    if (res.rows.length === 0) throw ApiError.notFound('Calendar event not found.');
    this.invalidateCaches();
    return { deleted: true, id };
  }

  static async listHolidays(yearId = null) {
    const params = [];
    const cond = yearId ? (params.push(Number(yearId)), `WHERE h.academic_year_id = $1`) : '';
    const res = await db.query(`SELECT * FROM college_holidays h ${cond} ORDER BY start_date ASC`, params);
    return res.rows;
  }

  static async createHoliday(payload, actor, meta = {}) {
    let yearId = payload.academic_year_id ? Number(payload.academic_year_id) : null;
    if (!yearId) {
      const cur = await this.getCurrentAcademicYear();
      yearId = cur?.id || 2;
    }

    const dup = await db.query(
      `SELECT id FROM college_holidays WHERE academic_year_id = $1 AND LOWER(holiday_name) = LOWER($2) AND start_date = $3 AND is_active = TRUE LIMIT 1`,
      [yearId, payload.holiday_name, payload.start_date]
    );
    if (dup.rows.length > 0) {
      throw ApiError.conflict(`Holiday "${payload.holiday_name}" on ${payload.start_date} already exists for this academic year.`);
    }

    const sDate = new Date(payload.start_date);
    const eDate = new Date(payload.end_date || payload.start_date);
    const totalDays = Math.max(1, Math.round((eDate - sDate) / (1000 * 60 * 60 * 24)) + 1);

    const res = await db.query(
      `INSERT INTO college_holidays (
         holiday_name, start_date, end_date, total_days, holiday_type,
         applies_to, description, academic_year_id, is_active,
         applicable_branches, applicable_sections, repeat_annually, notice_pdf_url, status
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,TRUE,$9,$10,$11,$12,$13) RETURNING *`,
      [
        payload.holiday_name,
        payload.start_date,
        payload.end_date || payload.start_date,
        totalDays,
        payload.holiday_type || 'Institutional Holiday',
        'All Branches & Sections',
        payload.description || null,
        yearId,
        JSON.stringify(payload.applicable_branches || []),
        JSON.stringify(payload.applicable_sections || []),
        Boolean(payload.repeat_annually),
        payload.notice_pdf_url || null,
        payload.status || 'published',
      ]
    );

    // Sync corresponding calendar event if published
    if ((payload.status || 'published') === 'published') {
      await db.query(
        `INSERT INTO academic_calendar_events (academic_year_id, event_title, event_description, event_type, start_date, end_date, is_holiday, visibility, status, created_by)
         VALUES ($1,$2,$3,'HOLIDAY',$4,$5,TRUE,'all_portals','published',$6)`,
        [yearId, payload.holiday_name, payload.description || payload.holiday_type, payload.start_date, payload.end_date || payload.start_date, actor?.userId || null]
      ).catch(() => {});
    }

    await AuditRepository.record({
      userId: actor?.userId, actorName: actor?.name, actorRole: actor?.role,
      action: 'HOLIDAY_CREATED', module: 'academic_holidays', entityType: 'HOLIDAY',
      entityId: res.rows[0].id, newValues: res.rows[0], requestId: meta.requestId, ipAddress: meta.ipAddress,
    });
    this.invalidateCaches();
    await HomepageSourceEventListener.onHolidayCreated(res.rows[0], actor).catch(() => {});
    return res.rows[0];
  }

  static async updateHoliday(id, payload) {
    const res = await db.query(
      `UPDATE college_holidays
       SET holiday_name = COALESCE($1, holiday_name),
           holiday_type = COALESCE($2, holiday_type),
           start_date = COALESCE($3, start_date),
           end_date = COALESCE($4, end_date),
           description = COALESCE($5, description),
           repeat_annually = COALESCE($6, repeat_annually),
           status = COALESCE($7, status),
           is_active = CASE WHEN $7 = 'archived' THEN FALSE ELSE COALESCE($8, is_active) END,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $9 RETURNING *`,
      [payload.holiday_name || null, payload.holiday_type || null, payload.start_date || null, payload.end_date || null, payload.description, typeof payload.repeat_annually === 'boolean' ? payload.repeat_annually : null, payload.status || null, typeof payload.is_active === 'boolean' ? payload.is_active : null, id]
    );
    if (res.rows.length === 0) throw ApiError.notFound('Holiday record not found.');
    this.invalidateCaches();
    return res.rows[0];
  }

  // =========================================================================
  // 7. 7-STEP GUIDED YEAR TRANSITION CENTRE (IDEMPOTENT + SAFE CARRY-FORWARD)
  // =========================================================================
  static async previewTransition(sourceYearId, destYearId) {
    const srcId = Number(sourceYearId);
    const dstId = Number(destYearId);
    if (srcId === dstId) throw ApiError.badRequest('Source and destination academic years must differ.');

    const [srcRes, dstRes, studentsRes, brSrcRes, brDstRes, secDstRes, feeRes, unverifiedUtrRes, facRes] = await Promise.all([
      db.query(`SELECT * FROM academic_years WHERE id = $1`, [srcId]),
      db.query(`SELECT * FROM academic_years WHERE id = $1`, [dstId]),
      db.query(
        `SELECT sp.id AS student_id, sp.admission_number, COALESCE(se.roll_number, sp.roll_number) AS roll_number,
                sp.first_name || ' ' || COALESCE(sp.last_name,'') AS full_name,
                se.branch_id, b.code AS branch_code, b.name AS branch_name,
                se.year_id, y.name AS study_year_name, se.section_id, s.name AS section_name, se.status
         FROM student_enrollments se
         JOIN student_profiles sp ON sp.id = se.student_id
         LEFT JOIN branches b ON b.id = se.branch_id
         LEFT JOIN years y ON y.id = se.year_id
         LEFT JOIN sections s ON s.id = se.section_id
         WHERE se.academic_year_id = $1 AND se.status = 'active'
         ORDER BY b.id ASC, y.year_number ASC, s.name ASC, sp.first_name ASC`,
        [srcId]
      ),
      db.query(`SELECT COUNT(*)::int AS cnt FROM academic_year_branches WHERE academic_year_id = $1 AND is_active = TRUE`, [srcId]),
      db.query(`SELECT ayb.*, b.code, b.name FROM academic_year_branches ayb JOIN branches b ON b.id = ayb.branch_id WHERE ayb.academic_year_id = $1 AND ayb.is_active = TRUE`, [dstId]),
      db.query(`SELECT ays.*, s.name AS section_name, b.code AS branch_code FROM academic_year_sections ays JOIN sections s ON s.id = ays.section_id JOIN branches b ON b.id = ays.branch_id WHERE ays.academic_year_id = $1 AND ays.is_active = TRUE`, [dstId]),
      db.query(
        `SELECT sfa.student_id, sfa.net_payable, sfa.total_paid, sfa.balance_due, sfa.status
         FROM student_fee_accounts sfa WHERE sfa.academic_year_id = $1`,
        [srcId]
      ).catch(() => ({ rows: [] })),
      db.query(`SELECT COUNT(*)::int AS cnt, COALESCE(SUM(amount),0) AS amt FROM offline_payment_submissions WHERE status = 'pending_verification'`).catch(() => ({ rows: [{ cnt: 0, amt: 0 }] })),
      db.query(`SELECT COUNT(*)::int AS cnt FROM subject_class_assignments`).catch(() => ({ rows: [{ cnt: 0 }] })),
    ]);

    if (srcRes.rows.length === 0 || dstRes.rows.length === 0) {
      throw ApiError.notFound('Source or destination academic year not found.');
    }

    const totalOutstanding = feeRes.rows.reduce((sum, f) => sum + Number(f.balance_due || 0), 0);
    const totalVerifiedPaid = feeRes.rows.reduce((sum, f) => sum + Number(f.total_paid || 0), 0);
    const warnings = [];
    if (brDstRes.rows.length === 0) warnings.push('Destination year has 0 active branches configured.');
    if (Number(unverifiedUtrRes.rows[0]?.cnt || 0) > 0) {
      warnings.push(`${unverifiedUtrRes.rows[0].cnt} unverified UTR submission(s) pending — these will NOT be treated as paid during transition.`);
    }

    return {
      sourceYear: srcRes.rows[0],
      destinationYear: dstRes.rows[0],
      students: studentsRes.rows,
      destinationBranches: brDstRes.rows,
      destinationSections: secDstRes.rows,
      financialSummary: {
        accountsCount: feeRes.rows.length,
        totalVerifiedPaid,
        totalOutstandingDues: totalOutstanding,
        unverifiedUtrCount: Number(unverifiedUtrRes.rows[0]?.cnt || 0),
        unverifiedUtrAmount: Number(unverifiedUtrRes.rows[0]?.amt || 0),
      },
      facultyAssignmentsCount: facRes.rows[0]?.cnt || 0,
      sourceBranchesCount: brSrcRes.rows[0]?.cnt || 0,
      warnings,
    };
  }

  static async executeTransition(payload, actor, meta = {}) {
    const {
      source_academic_year_id,
      destination_academic_year_id,
      student_mappings = [],
      approve_fee_carry_forward = false,
      idempotency_key = null,
    } = payload;

    const srcId = Number(source_academic_year_id);
    const dstId = Number(destination_academic_year_id);

    if (idempotency_key) {
      const existing = await db.query(`SELECT * FROM academic_year_transition_logs WHERE idempotency_key = $1 LIMIT 1`, [idempotency_key]);
      if (existing.rows.length > 0) return this.getTransitionById(existing.rows[0].id);
    }

    return withTransaction(async (client) => {
      const logIns = await client.query(
        `INSERT INTO academic_year_transition_logs (
           institution_id, source_academic_year_id, destination_academic_year_id,
           initiated_by, transition_status, idempotency_key
         ) VALUES (1,$1,$2,$3,'in_progress',$4) RETURNING *`,
        [srcId, dstId, actor?.userId || null, idempotency_key || null]
      );
      const transLog = logIns.rows[0];

      // Task 1: Ensure Branch & Section configuration copied if missing in destination
      await client.query(
        `INSERT INTO academic_year_branches (academic_year_id, branch_id, is_active, coordinator_name, section_capacity)
         SELECT $1, branch_id, is_active, coordinator_name, section_capacity
         FROM academic_year_branches WHERE academic_year_id = $2
         ON CONFLICT (academic_year_id, branch_id) DO NOTHING`,
        [dstId, srcId]
      );
      await client.query(
        `INSERT INTO academic_year_sections (academic_year_id, branch_id, section_id, is_active, student_capacity, class_teacher_name, classroom_id)
         SELECT $1, branch_id, section_id, is_active, student_capacity, class_teacher_name, classroom_id
         FROM academic_year_sections WHERE academic_year_id = $2
         ON CONFLICT (academic_year_id, section_id) DO NOTHING`,
        [dstId, srcId]
      );

      await client.query(
        `INSERT INTO academic_year_transition_tasks (transition_id, task_code, task_name, task_description, task_status, total_records, processed_records, completed_at)
         VALUES ($1, 'SYNC_STRUCTURE', 'Sync Branches & Sections to Destination Year', 'Copied non-destructive branch & section structures.', 'completed', 1, 1, CURRENT_TIMESTAMP)`,
        [transLog.id]
      );

      // Task 2: Explicit Student Progression (Only promoted/repeating/transferred choices, NEVER auto-promoting everyone silently)
      let promotedCount = 0;
      let repeatingCount = 0;
      let leftCount = 0;
      let manualHoldCount = 0;

      for (const m of student_mappings) {
        const decision = String(m.decision || 'promote').toLowerCase();
        if (decision === 'leave' || decision === 'graduated') {
          leftCount++;
          continue;
        }
        if (decision === 'hold' || decision === 'pending') {
          manualHoldCount++;
          continue;
        }
        const targetYearId = decision === 'repeat' ? Number(m.current_year_id || 1) : Number(m.next_year_id || Math.min(2, Number(m.current_year_id || 1) + 1));
        const targetBranchId = Number(m.next_branch_id || m.branch_id);
        const targetSectionId = m.next_section_id ? Number(m.next_section_id) : (m.section_id ? Number(m.section_id) : null);

        // Insert NEW historical enrollment row preserving old year's enrollment untouched
        await client.query(
          `INSERT INTO student_enrollments (student_id, academic_year_id, branch_id, year_id, section_id, roll_number, status)
           SELECT $1, $2, $3, $4, $5, $6, 'active'
           WHERE NOT EXISTS (SELECT 1 FROM student_enrollments WHERE student_id = $1 AND academic_year_id = $2)`,
          [m.student_id, dstId, targetBranchId, targetYearId, targetSectionId, m.roll_number || null]
        );
        if (decision === 'repeat') repeatingCount++;
        else promotedCount++;
      }

      await client.query(
        `INSERT INTO academic_year_transition_tasks (transition_id, task_code, task_name, task_description, task_status, total_records, processed_records, completed_at)
         VALUES ($1, 'STUDENT_PROGRESSION', 'Student Enrollment Progression', $2, 'completed', $3, $4, CURRENT_TIMESTAMP)`,
        [transLog.id, `Promoted: ${promotedCount}, Repeating: ${repeatingCount}, Leaving: ${leftCount}, Hold: ${manualHoldCount}`, student_mappings.length, promotedCount + repeatingCount]
      );

      // Task 3: Financial Carry-Forward (Only if explicitly approved; never duplicates receipts or counts unverified UTRs)
      let carriedDuesCount = 0;
      let carriedDuesTotal = 0;
      if (approve_fee_carry_forward) {
        const dueRes = await client.query(
          `SELECT student_id, balance_due FROM student_fee_accounts WHERE academic_year_id = $1 AND balance_due > 0`,
          [srcId]
        );
        for (const d of dueRes.rows) {
          const insDue = await client.query(
            `INSERT INTO student_fee_accounts (student_id, academic_year_id, total_fee, net_payable, total_paid, balance_due, status)
             VALUES ($1, $2, $3, $3, 0, $3, 'pending')
             ON CONFLICT (student_id, academic_year_id) DO NOTHING
             RETURNING id`,
            [d.student_id, dstId, Number(d.balance_due)]
          ).catch(() => ({ rows: [] }));
          if (insDue.rows.length > 0) {
            carriedDuesCount++;
            carriedDuesTotal += Number(d.balance_due);
          }
        }
      }

      await client.query(
        `INSERT INTO academic_year_transition_tasks (transition_id, task_code, task_name, task_description, task_status, total_records, processed_records, completed_at)
         VALUES ($1, 'FINANCE_CARRY_FORWARD', 'Approved Dues Carry-Forward', $2, 'completed', $3, $3, CURRENT_TIMESTAMP)`,
        [transLog.id, approve_fee_carry_forward ? `Carried ₹${carriedDuesTotal} across ${carriedDuesCount} accounts` : 'Carry-forward skipped (unapproved)', carriedDuesCount]
      );

      const summary = { promotedCount, repeatingCount, leftCount, manualHoldCount, carriedDuesCount, carriedDuesTotal, approve_fee_carry_forward };
      await client.query(
        `UPDATE academic_year_transition_logs
         SET transition_status = 'completed', completed_at = CURRENT_TIMESTAMP, transition_summary = $1
         WHERE id = $2`,
        [JSON.stringify(summary), transLog.id]
      );

      await AuditRepository.record({
        userId: actor?.userId, actorName: actor?.name, actorRole: actor?.role,
        action: 'ACADEMIC_YEAR_TRANSITION_EXECUTED', module: 'academic_year_transition',
        entityType: 'TRANSITION', entityId: transLog.id, newValues: summary,
        requestId: meta.requestId, ipAddress: meta.ipAddress, client,
      });

      this.invalidateCaches();
      return this.getTransitionById(transLog.id, client);
    });
  }

  static async getTransitionById(id, client = null) {
    const runner = client || db;
    const [tRes, tasksRes] = await Promise.all([
      runner.query(`SELECT * FROM academic_year_transition_logs WHERE id = $1`, [id]),
      runner.query(`SELECT * FROM academic_year_transition_tasks WHERE transition_id = $1 ORDER BY created_at ASC`, [id]),
    ]);
    if (tRes.rows.length === 0) throw ApiError.notFound('Transition log not found.');
    return { ...tRes.rows[0], tasks: tasksRes.rows };
  }

  static async listTransitionLogs() {
    const res = await db.query(
      `SELECT l.*, s.name AS source_year_name, d.name AS destination_year_name
       FROM academic_year_transition_logs l
       JOIN academic_years s ON s.id = l.source_academic_year_id
       JOIN academic_years d ON d.id = l.destination_academic_year_id
       ORDER BY l.created_at DESC LIMIT 20`
    );
    return res.rows;
  }

  static async finalizeTransition(id, { archiveSourceYear = false } = {}, actor, meta = {}) {
    const log = await this.getTransitionById(id);
    if (archiveSourceYear) {
      await db.query(
        `UPDATE academic_years SET is_archived = TRUE, status = 'ARCHIVED', archived_at = CURRENT_TIMESTAMP WHERE id = $1 AND is_current = FALSE`,
        [log.source_academic_year_id]
      );
    }
    const upd = await db.query(
      `UPDATE academic_year_transition_logs SET transition_status = 'finalized', updated_at = CURRENT_TIMESTAMP WHERE id = $1 RETURNING *`,
      [id]
    );
    await AuditRepository.record({
      userId: actor?.userId, actorName: actor?.name, actorRole: actor?.role,
      action: 'ACADEMIC_YEAR_TRANSITION_FINALIZED', module: 'academic_year_transition',
      entityType: 'TRANSITION', entityId: id, newValues: { archiveSourceYear },
      requestId: meta.requestId, ipAddress: meta.ipAddress,
    });
    this.invalidateCaches();
    return upd.rows[0];
  }

  // =========================================================================
  // 8. MULTI-YEAR COMPARISON & ARCHIVES SNAPSHOT
  // =========================================================================
  static async compareYears(yearIds = []) {
    const ids = yearIds.map(Number).filter((n) => Number.isInteger(n) && n > 0);
    const yearsRes = ids.length > 0
      ? await db.query(`SELECT * FROM academic_years WHERE id = ANY($1::int[]) ORDER BY start_date ASC`, [ids])
      : await db.query(`SELECT * FROM academic_years ORDER BY start_date ASC LIMIT 4`);

    const comparison = [];
    for (const y of yearsRes.rows) {
      const [enrRes, brRes, secRes, feeRes, admRes] = await Promise.all([
        db.query(`SELECT COUNT(DISTINCT student_id)::int AS students FROM student_enrollments WHERE academic_year_id = $1`, [y.id]),
        db.query(`SELECT b.code, COUNT(DISTINCT se.student_id)::int AS cnt FROM academic_year_branches ayb JOIN branches b ON b.id = ayb.branch_id LEFT JOIN student_enrollments se ON se.branch_id = b.id AND se.academic_year_id = $1 WHERE ayb.academic_year_id = $1 GROUP BY b.code`, [y.id]),
        db.query(`SELECT COUNT(*)::int AS sections FROM academic_year_sections WHERE academic_year_id = $1`, [y.id]),
        db.query(`SELECT COALESCE(SUM(net_payable),0) AS assigned, COALESCE(SUM(total_paid),0) AS collected, COALESCE(SUM(balance_due),0) AS dues FROM student_fee_accounts WHERE academic_year_id = $1`, [y.id]).catch(() => ({ rows: [{ assigned: 0, collected: 0, dues: 0 }] })),
        db.query(`SELECT COUNT(*)::int AS total_apps, COUNT(*) FILTER (WHERE status IN ('approved','enrolled'))::int AS approved_apps FROM admission_applications WHERE academic_year_id = $1`, [y.id]).catch(() => ({ rows: [{ total_apps: 0, approved_apps: 0 }] })),
      ]);
      comparison.push({
        id: y.id,
        name: y.name,
        code: y.code,
        status: y.status,
        is_current: y.is_current,
        studentsCount: enrRes.rows[0]?.students || 0,
        sectionsCount: secRes.rows[0]?.sections || 0,
        branchBreakdown: brRes.rows,
        admissions: admRes.rows[0] || { total_apps: 0, approved_apps: 0 },
        finance: feeRes.rows[0] || { assigned: 0, collected: 0, dues: 0 },
      });
    }
    return comparison;
  }

  static async listArchives(search = '') {
    const conds = [`(ay.is_archived = TRUE OR UPPER(COALESCE(ay.status,'')) IN ('ARCHIVED', 'COMPLETED'))`];
    const params = [];
    if (search.trim()) {
      params.push(`%${search.trim()}%`);
      conds.push(`(ay.name ILIKE $1 OR COALESCE(ay.code,'') ILIKE $1)`);
    }
    const res = await db.query(
      `SELECT ay.*,
              (SELECT COUNT(DISTINCT se.student_id)::int FROM student_enrollments se WHERE se.academic_year_id = ay.id) AS student_count,
              (SELECT COALESCE(SUM(total_paid),0) FROM student_fee_accounts sfa WHERE sfa.academic_year_id = ay.id) AS total_collected
       FROM academic_years ay WHERE ${conds.join(' AND ')} ORDER BY ay.start_date DESC`,
      params
    );
    return res.rows;
  }
}

export default AcademicYearService;
