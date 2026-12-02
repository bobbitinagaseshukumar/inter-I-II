import { query, withTransaction } from '../../database/index.js';
import { ApiError } from '../../utils/apiError.js';
import { AuditRepository } from '../../repositories/index.js';
import { sendTransactionalEmail } from '../email.service.js';
import { assertActorCanAccessFaculty, invalidateFacultyCaches } from './facultyMaster.service.js';

export const FacultyAssignmentsService = {
  // ------------------ 1. Departments ------------------
  async listDepartments() {
    const res = await query(
      `SELECT d.*,
              TRIM(CONCAT(hp.first_name,' ',hp.last_name)) AS head_name,
              hp.employee_code AS head_code,
              COUNT(DISTINCT fp.id) FILTER (WHERE fp.is_deleted = FALSE)::int AS faculty_count
       FROM departments d
       LEFT JOIN faculty_profiles fp ON fp.department_id = d.id AND fp.is_deleted = FALSE
       LEFT JOIN faculty_profiles hp ON hp.id = d.head_faculty_id
       GROUP BY d.id, hp.first_name, hp.last_name, hp.employee_code
       ORDER BY d.name ASC`
    );
    return res.rows;
  },

  async upsertDepartment(id, payload, actor) {
    const code = payload.code.trim().toUpperCase();
    return withTransaction(async (client) => {
      const dup = await client.query(
        'SELECT id FROM departments WHERE UPPER(TRIM(code)) = $1 AND ($2::int IS NULL OR id <> $2)',
        [code, id ? Number(id) : null]
      );
      if (dup.rows.length) throw ApiError.conflict(`Department code "${code}" already exists`, 'DUPLICATE_DEPARTMENT_CODE');

      if (payload.headFacultyId) {
        const hod = await client.query('SELECT id FROM faculty_profiles WHERE id = $1 AND is_deleted = FALSE', [payload.headFacultyId]);
        if (!hod.rows.length) throw ApiError.notFound('Selected Head of Department faculty profile not found');
      }

      let row;
      if (id) {
        row = (
          await client.query(
            `UPDATE departments
             SET name = $2, code = $3, description = $4, head_faculty_id = $5, is_active = $6, updated_by = $7, updated_at = CURRENT_TIMESTAMP
             WHERE id = $1 RETURNING *`,
            [Number(id), payload.name.trim(), code, payload.description || null, payload.headFacultyId || null, payload.isActive !== false, actor?.id || null]
          )
        ).rows[0];
        if (!row) throw ApiError.notFound('Department not found');
      } else {
        row = (
          await client.query(
            `INSERT INTO departments (institution_id, name, code, description, head_faculty_id, is_active, updated_by)
             VALUES (1,$1,$2,$3,$4,$5,$6) RETURNING *`,
            [payload.name.trim(), code, payload.description || null, payload.headFacultyId || null, payload.isActive !== false, actor?.id || null]
          )
        ).rows[0];
      }

      invalidateFacultyCaches();
      return row;
    });
  },

  // ------------------ 2. Branch Assignments ------------------
  async listBranchAssignments({ facultyId = null, branchId = null, academicYearId = null, status = 'ACTIVE' } = {}) {
    const res = await query(
      `SELECT fba.*, TRIM(CONCAT(fp.first_name,' ',fp.last_name)) AS faculty_name, fp.employee_code,
              b.code AS branch_code, b.name AS branch_name, ay.name AS academic_year_name, d.name AS department_name
       FROM faculty_branch_assignments fba
       JOIN faculty_profiles fp ON fp.id = fba.faculty_id
       JOIN branches b ON b.id = fba.branch_id
       JOIN academic_years ay ON ay.id = fba.academic_year_id
       LEFT JOIN departments d ON d.id = fba.department_id
       WHERE ($1::uuid IS NULL OR fba.faculty_id = $1)
         AND ($2::int IS NULL OR fba.branch_id = $2)
         AND ($3::int IS NULL OR fba.academic_year_id = $3)
         AND ($4::text = 'ALL' OR UPPER(fba.status) = UPPER($4))
       ORDER BY fba.status = 'ACTIVE' DESC, fba.start_date DESC`,
      [facultyId || null, branchId ? Number(branchId) : null, academicYearId ? Number(academicYearId) : null, status || 'ACTIVE']
    );
    return res.rows;
  },

  async assignBranch(payload, actor) {
    const row = await withTransaction(async (client) => {
      const fp = (await client.query('SELECT * FROM faculty_profiles WHERE id = $1 AND is_deleted = FALSE', [payload.facultyId])).rows[0];
      if (!fp || !fp.is_active) throw ApiError.badRequest('Faculty profile must exist and be active');

      const [ay, br] = await Promise.all([
        client.query('SELECT id, name FROM academic_years WHERE id = $1', [payload.academicYearId]),
        client.query('SELECT id, code, name FROM branches WHERE id = $1 AND is_deleted = FALSE', [payload.branchId]),
      ]);
      if (!ay.rows.length) throw ApiError.notFound('Academic year not found');
      if (!br.rows.length) throw ApiError.notFound('Branch not found');

      const exist = await client.query(
        "SELECT id FROM faculty_branch_assignments WHERE faculty_id = $1 AND branch_id = $2 AND academic_year_id = $3 AND UPPER(status) = 'ACTIVE'",
        [payload.facultyId, payload.branchId, payload.academicYearId]
      );
      if (exist.rows.length) throw ApiError.conflict(`Faculty is already actively assigned to ${br.rows[0].code} in ${ay.rows[0].name}`, 'DUPLICATE_BRANCH_ASSIGNMENT');

      const ins = (
        await client.query(
          `INSERT INTO faculty_branch_assignments (
             faculty_id, academic_year_id, branch_id, department_id, role_title, start_date, status, assigned_by, remarks
           ) VALUES ($1,$2,$3,$4,$5,COALESCE($6::date, CURRENT_DATE),'ACTIVE',$7,$8) RETURNING *`,
          [payload.facultyId, payload.academicYearId, payload.branchId, payload.departmentId || fp.department_id || null, payload.roleTitle || 'Lecturer', payload.startDate || null, actor?.id || null, payload.remarks || null]
        )
      ).rows[0];

      await client.query(
        `INSERT INTO faculty_assignment_history (faculty_id, academic_year_id, branch_id, assignment_action, assignment_role, assigned_by, notes)
         VALUES ($1,$2,$3,'BRANCH_ASSIGNED',$4,$5,$6)`,
        [payload.facultyId, payload.academicYearId, payload.branchId, payload.roleTitle || 'Lecturer', actor?.id || null, payload.remarks || '']
      );

      await client.query(
        `INSERT INTO faculty_activity_logs (faculty_id, actor_id, actor_role, action, new_value, reason)
         VALUES ($1,$2,$3,'BRANCH_ASSIGNED',$4,$5)`,
        [payload.facultyId, actor?.id || null, actor?.role || 'chairman', JSON.stringify({ branchId: payload.branchId, academicYearId: payload.academicYearId }), payload.remarks || 'Branch assigned']
      );

      invalidateFacultyCaches();
      return { assignment: ins, fp, branch: br.rows[0], ay: ay.rows[0] };
    });

    if (row.fp.official_email) {
      await sendTransactionalEmail({
        to: row.fp.official_email,
        subject: `Branch Assignment Updated — ${row.branch.code}`,
        textContent: `Hello ${row.fp.first_name}, you have been assigned to ${row.branch.name} (${row.branch.code}) for ${row.ay.name}.`,
      });
    }
    return row.assignment;
  },

  async endBranchAssignment(assignmentId, remarks, actor) {
    return withTransaction(async (client) => {
      const upd = (
        await client.query(
          `UPDATE faculty_branch_assignments
           SET status = 'ENDED', end_date = CURRENT_DATE, remarks = COALESCE($2, remarks), updated_at = CURRENT_TIMESTAMP
           WHERE id = $1 RETURNING *`,
          [assignmentId, remarks || 'Assignment ended']
        )
      ).rows[0];
      if (!upd) throw ApiError.notFound('Branch assignment not found');
      await client.query(
        `INSERT INTO faculty_assignment_history (faculty_id, academic_year_id, branch_id, assignment_action, assigned_by, notes)
         VALUES ($1,$2,$3,'BRANCH_ENDED',$4,$5)`,
        [upd.faculty_id, upd.academic_year_id, upd.branch_id, actor?.id || null, remarks || 'Ended']
      );
      invalidateFacultyCaches();
      return upd;
    });
  },

  // ------------------ 3. Subject & Section Assignments (Canonical section_subject_assignments) ------------------
  async listSubjectAssignments({ facultyId = null, branchId = null, sectionId = null, academicYearId = null } = {}) {
    const res = await query(
      `SELECT ssa.*, TRIM(CONCAT(fp.first_name,' ',fp.last_name)) AS faculty_name, fp.employee_code,
              s.code AS section_code, s.name AS section_name, b.id AS branch_id, b.code AS branch_code, b.name AS branch_name,
              sub.code AS subject_code, sub.name AS subject_name, sub.weekly_hours, ay.name AS academic_year_name
       FROM section_subject_assignments ssa
       JOIN sections s ON s.id = ssa.section_id
       JOIN branches b ON b.id = s.branch_id
       JOIN subjects sub ON sub.id = ssa.subject_id
       LEFT JOIN faculty_profiles fp ON fp.id = ssa.faculty_id
       LEFT JOIN academic_years ay ON ay.id = ssa.academic_year_id
       WHERE ssa.status = 'ACTIVE'
         AND ($1::uuid IS NULL OR ssa.faculty_id = $1)
         AND ($2::int IS NULL OR b.id = $2)
         AND ($3::int IS NULL OR ssa.section_id = $3)
         AND ($4::int IS NULL OR ssa.academic_year_id = $4)
       ORDER BY b.display_order ASC, s.name ASC, sub.name ASC`,
      [facultyId || null, branchId ? Number(branchId) : null, sectionId ? Number(sectionId) : null, academicYearId ? Number(academicYearId) : null]
    );
    return res.rows;
  },

  async assignSubject(payload, actor) {
    const row = await withTransaction(async (client) => {
      const [fpRes, secRes, subRes] = await Promise.all([
        client.query('SELECT * FROM faculty_profiles WHERE id = $1 AND is_deleted = FALSE', [payload.facultyId]),
        client.query('SELECT * FROM sections WHERE id = $1 AND COALESCE(is_deleted, FALSE) = FALSE', [payload.sectionId]),
        client.query('SELECT * FROM subjects WHERE id = $1 AND is_active = TRUE', [payload.subjectId]),
      ]);
      const fp = fpRes.rows[0];
      const sec = secRes.rows[0];
      const sub = subRes.rows[0];
      if (!fp || !fp.is_active) throw ApiError.badRequest('Selected faculty member must be active');
      if (!sec) throw ApiError.notFound('Selected section not found');
      if (!sub) throw ApiError.notFound('Selected subject not found');
      if (Number(sec.branch_id) !== Number(payload.branchId)) {
        throw ApiError.badRequest('Section does not belong to the selected branch', 'SECTION_BRANCH_MISMATCH');
      }

      const exist = await client.query(
        "SELECT id, faculty_id FROM section_subject_assignments WHERE section_id = $1 AND subject_id = $2 AND academic_year_id = $3 AND UPPER(status) = 'ACTIVE'",
        [payload.sectionId, payload.subjectId, payload.academicYearId]
      );

      let ssa;
      if (exist.rows.length) {
        if (exist.rows[0].faculty_id === payload.facultyId) {
          throw ApiError.conflict(`Subject "${sub.name}" is already actively assigned to this faculty in ${sec.code}`, 'DUPLICATE_SUBJECT_ASSIGNMENT');
        }
        ssa = (
          await client.query(
            `UPDATE section_subject_assignments SET faculty_id = $2, updated_at = CURRENT_TIMESTAMP WHERE id = $1 RETURNING *`,
            [exist.rows[0].id, payload.facultyId]
          )
        ).rows[0];
      } else {
        ssa = (
          await client.query(
            `INSERT INTO section_subject_assignments (
               section_id, subject_id, academic_year_id, faculty_id, is_compulsory, display_order, status, created_by
             ) VALUES ($1,$2,$3,$4,$5,0,'ACTIVE',$6) RETURNING *`,
            [payload.sectionId, payload.subjectId, payload.academicYearId, payload.facultyId, payload.isCompulsory !== false, actor?.id || null]
          )
        ).rows[0];
      }

      await client.query(
        `INSERT INTO faculty_assignment_history (faculty_id, academic_year_id, branch_id, section_id, subject_id, assignment_action, assignment_role, assigned_by, notes)
         VALUES ($1,$2,$3,$4,$5,'SUBJECT_ASSIGNED','Subject Teacher',$6,$7)`,
        [payload.facultyId, payload.academicYearId, payload.branchId, payload.sectionId, payload.subjectId, actor?.id || null, payload.remarks || '']
      );

      await client.query(
        `INSERT INTO faculty_activity_logs (faculty_id, actor_id, actor_role, action, new_value, reason)
         VALUES ($1,$2,$3,'SUBJECT_ASSIGNED',$4,$5)`,
        [payload.facultyId, actor?.id || null, actor?.role || 'chairman', JSON.stringify({ sectionId: payload.sectionId, subjectId: payload.subjectId }), payload.remarks || 'Subject assigned']
      );

      invalidateFacultyCaches();
      return { ssa, fp, sec, sub };
    });

    if (row.fp.official_email) {
      await sendTransactionalEmail({
        to: row.fp.official_email,
        subject: `Subject Allocation: ${row.sub.name} (${row.sec.code})`,
        textContent: `Hello ${row.fp.first_name}, you have been assigned to teach "${row.sub.name}" for section "${row.sec.code}".`,
      });
    }
    return row.ssa;
  },

  // ------------------ 4. Class Teacher Assignments (Canonical section_teacher_assignments) ------------------
  async listClassTeachers({ academicYearId = null, branchId = null } = {}) {
    const res = await query(
      `SELECT sta.*, TRIM(CONCAT(fp.first_name,' ',fp.last_name)) AS faculty_name, fp.employee_code, fp.designation,
              s.code AS section_code, s.name AS section_name, b.code AS branch_code, ay.name AS academic_year_name
       FROM section_teacher_assignments sta
       JOIN faculty_profiles fp ON fp.id = sta.faculty_id
       JOIN sections s ON s.id = sta.section_id
       JOIN branches b ON b.id = s.branch_id
       LEFT JOIN academic_years ay ON ay.id = sta.academic_year_id
       WHERE ($1::int IS NULL OR sta.academic_year_id = $1)
         AND ($2::int IS NULL OR s.branch_id = $2)
       ORDER BY sta.status = 'ACTIVE' DESC, b.display_order ASC, s.name ASC, sta.created_at DESC`,
      [academicYearId ? Number(academicYearId) : null, branchId ? Number(branchId) : null]
    );
    return res.rows;
  },

  // ------------------ 5. Real Workload Calculation & Conflict Detection ------------------
  async getWorkloadSummary({ academicYearId = null, departmentId = null, branchId = null, facultyId = null } = {}) {
    const ayId = academicYearId ? Number(academicYearId) : null;
    const dId = departmentId ? Number(departmentId) : null;
    const bId = branchId ? Number(branchId) : null;

    const [facultyRes, timetableRes, conflictsRes] = await Promise.all([
      query(
        `SELECT fp.id, fp.employee_code, TRIM(CONCAT(fp.first_name,' ',fp.last_name)) AS full_name,
                fp.designation, d.name AS department_name, fp.max_weekly_periods, fp.max_daily_periods,
                COUNT(DISTINCT ssa.subject_id) FILTER (WHERE ssa.status = 'ACTIVE')::int AS assigned_subjects_count,
                COUNT(DISTINCT ssa.section_id) FILTER (WHERE ssa.status = 'ACTIVE')::int AS assigned_sections_count,
                COALESCE(te_agg.weekly_scheduled_periods, 0)::int AS weekly_scheduled_periods,
                COALESCE(te_agg.unique_slot_count, 0)::int AS unique_slot_count,
                COALESCE(te_agg.est_weekly_hours, 0)::numeric(8,1) AS est_weekly_hours
         FROM faculty_profiles fp
         LEFT JOIN departments d ON d.id = fp.department_id
         LEFT JOIN section_subject_assignments ssa ON ssa.faculty_id = fp.id AND ssa.status = 'ACTIVE' AND ($1::int IS NULL OR ssa.academic_year_id = $1)
         LEFT JOIN (
           SELECT tse.faculty_id,
                  COUNT(DISTINCT tse.id)::int AS weekly_scheduled_periods,
                  COUNT(DISTINCT CONCAT(tse.day_of_week, ':', COALESCE(tp.period_number, 0)))::int AS unique_slot_count,
                  ROUND(SUM(COALESCE(EXTRACT(EPOCH FROM (tse.end_time - tse.start_time)) / 3600.0, 0.75))::numeric, 1) AS est_weekly_hours
           FROM timetable_schedule_entries tse
           JOIN timetable_configs tc ON tc.id = tse.timetable_config_id
           LEFT JOIN timetable_periods tp ON tp.id = tse.period_id
           WHERE UPPER(COALESCE(tse.status,'ACTIVE')) IN ('SCHEDULED','ACTIVE','PUBLISHED')
             AND ($1::int IS NULL OR tc.academic_year_id = $1)
           GROUP BY tse.faculty_id
         ) te_agg ON te_agg.faculty_id = fp.id
         WHERE fp.is_deleted = FALSE
           AND ($2::int IS NULL OR fp.department_id = $2)
           AND ($3::int IS NULL OR EXISTS (SELECT 1 FROM faculty_branch_assignments fba WHERE fba.faculty_id = fp.id AND fba.branch_id = $3 AND UPPER(fba.status) = 'ACTIVE'))
           AND ($4::uuid IS NULL OR fp.id = $4)
         GROUP BY fp.id, d.name, te_agg.weekly_scheduled_periods, te_agg.unique_slot_count, te_agg.est_weekly_hours
         ORDER BY weekly_scheduled_periods DESC, fp.first_name ASC`,
        [ayId, dId, bId, facultyId || null]
      ),
      query(
        `SELECT tse.faculty_id, tse.day_of_week, COUNT(DISTINCT COALESCE(tp.period_number, 0))::int AS day_periods
         FROM timetable_schedule_entries tse
         LEFT JOIN timetable_periods tp ON tp.id = tse.period_id
         WHERE UPPER(COALESCE(tse.status,'ACTIVE')) IN ('SCHEDULED','ACTIVE','PUBLISHED')
         GROUP BY tse.faculty_id, tse.day_of_week`
      ),
      query(
        `SELECT tse.faculty_id, tse.day_of_week, COALESCE(tp.period_number, 0) AS period_number, COUNT(*)::int AS overlap_count
         FROM timetable_schedule_entries tse
         LEFT JOIN timetable_periods tp ON tp.id = tse.period_id
         WHERE UPPER(COALESCE(tse.status,'ACTIVE')) IN ('SCHEDULED','ACTIVE','PUBLISHED')
         GROUP BY tse.faculty_id, tse.day_of_week, tp.period_number
         HAVING COUNT(*) > 1`
      ),
    ]);

    const maxDayMap = new Map();
    for (const r of timetableRes.rows) {
      maxDayMap.set(r.faculty_id, Math.max(maxDayMap.get(r.faculty_id) || 0, r.day_periods));
    }
    const conflictMap = new Map();
    for (const c of conflictsRes.rows) {
      conflictMap.set(c.faculty_id, (conflictMap.get(c.faculty_id) || 0) + 1);
    }

    return facultyRes.rows.map((f) => {
      const peakDaily = maxDayMap.get(f.id) || 0;
      const doubleBookedSlots = conflictMap.get(f.id) || 0;
      const warnings = [];
      if (f.unique_slot_count > f.max_weekly_periods) warnings.push(`Weekly Overload (${f.unique_slot_count}/${f.max_weekly_periods})`);
      if (peakDaily > f.max_daily_periods) warnings.push(`Daily Overload (${peakDaily}/${f.max_daily_periods})`);
      if (doubleBookedSlots > 0) warnings.push(`${doubleBookedSlots} Double-Booked Period(s)`);
      if (f.assigned_subjects_count === 0) warnings.push('No Subject Assigned');
      else if (f.weekly_scheduled_periods === 0) warnings.push('Missing Timetable Entries');

      return {
        ...f,
        peak_daily_periods: peakDaily,
        remaining_weekly_capacity: Math.max(0, f.max_weekly_periods - f.unique_slot_count),
        double_booked_slots: doubleBookedSlots,
        warnings,
      };
    });
  },

  async getFacultyTimetable(facultyId, academicYearId = null, actor) {
    await assertActorCanAccessFaculty(actor, facultyId, { section: 'general' });
    const res = await query(
      `SELECT tse.*, tp.period_number, tp.period_name, tc.academic_year_id, ay.name AS academic_year_name,
              s.code AS section_code, s.name AS section_name,
              b.code AS branch_code, b.name AS branch_name,
              sub.code AS subject_code, sub.name AS subject_name,
              c.room_number, c.classroom_name
       FROM timetable_schedule_entries tse
       JOIN timetable_configs tc ON tc.id = tse.timetable_config_id
       LEFT JOIN timetable_periods tp ON tp.id = tse.period_id
       LEFT JOIN academic_years ay ON ay.id = tc.academic_year_id
       LEFT JOIN sections s ON s.id = tse.section_id
       LEFT JOIN branches b ON b.id = COALESCE(tse.branch_id, s.branch_id)
       LEFT JOIN subjects sub ON sub.id = tse.subject_id
       LEFT JOIN classrooms c ON c.id = tse.classroom_id
       WHERE tse.faculty_id = $1
         AND UPPER(COALESCE(tse.status,'ACTIVE')) IN ('SCHEDULED','ACTIVE','PUBLISHED')
         AND ($2::int IS NULL OR tc.academic_year_id = $2)
       ORDER BY tse.day_of_week ASC, tp.period_number ASC, tse.start_time ASC`,
      [facultyId, academicYearId ? Number(academicYearId) : null]
    );
    return res.rows;
  },
};
