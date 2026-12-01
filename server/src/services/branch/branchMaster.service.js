import { query, withTransaction } from '../../database/index.js';
import { ApiError } from '../../utils/apiError.js';
import { cache } from '../../utils/cache.js';
import { AuditRepository } from '../../repositories/index.js';
import {
  invalidateBranchCaches,
  resolveAcademicYearId,
  ensureBranchExists,
  syncAcademicYearBranches,
  fetchActiveEnrollmentCount,
} from './branchHelpers.js';

const PROTECTED_BRANCH_FIELDS = new Set([
  'id',
  'code',
  'institution_id',
  'created_at',
  'created_by',
  'is_deleted',
  'deleted_at',
]);

export const BranchMasterService = {
  async getDashboard({ academicYearId = null } = {}) {
    const year = await resolveAcademicYearId(null, academicYearId);
    const yearId = year?.id || null;
    const cacheKey = `branches:dashboard:${yearId || 'all'}`;

    return cache.wrap(cacheKey, 20000, async () => {
      const statsRes = await query(
        `WITH active_branches AS (
           SELECT b.id, b.code, b.name, b.display_name, b.is_active, b.status,
                  b.seat_capacity, b.coordinator_id, b.coordinator_name, b.show_on_website,
                  b.duration_years, b.branch_category, b.display_order,
                  byc.total_capacity, byc.admission_capacity, byc.reserved_capacity,
                  byc.is_available, byc.is_admission_open
           FROM branches b
           LEFT JOIN branch_year_configurations byc
             ON byc.branch_id = b.id AND ($1::int IS NULL OR byc.academic_year_id = $1)
           WHERE b.is_deleted = FALSE
         )
         SELECT
           (SELECT COUNT(*)::int FROM branches WHERE is_deleted = FALSE) AS total_branches,
           (SELECT COUNT(*)::int FROM branches WHERE is_deleted = FALSE AND is_active = TRUE AND status = 'ACTIVE') AS active_branches,
           (SELECT COUNT(*)::int FROM branches WHERE is_deleted = TRUE) AS archived_branches,
           (SELECT COUNT(*)::int FROM branch_sections bs WHERE bs.is_active = TRUE AND ($1::int IS NULL OR bs.academic_year_id = $1)) AS total_sections,
           (SELECT COUNT(DISTINCT bs.subject_id)::int FROM branch_subjects bs WHERE bs.is_active = TRUE AND ($1::int IS NULL OR bs.academic_year_id = $1)) AS total_subjects,
           (SELECT COUNT(DISTINCT fa.faculty_id)::int FROM faculty_assignments fa WHERE COALESCE(fa.status,'active') = 'active' AND ($1::int IS NULL OR fa.academic_year_id = $1)) AS total_faculty,
           (SELECT COUNT(*)::int FROM student_enrollments se WHERE COALESCE(LOWER(se.status),'active') NOT IN ('withdrawn','cancelled','deleted','transferred') AND ($1::int IS NULL OR se.academic_year_id = $1)) AS total_enrolled_students,
           COALESCE((SELECT SUM(COALESCE(total_capacity, seat_capacity, 0))::int FROM active_branches WHERE is_active = TRUE), 0) AS total_seat_capacity`,
        [yearId]
      );

      const branchCardsRes = await query(
        `SELECT
           b.id, b.code, b.name, COALESCE(b.display_name, b.name) AS display_name,
           b.description, b.branch_category, b.status, b.is_active, b.duration_years,
           b.show_on_website, b.coordinator_id,
           COALESCE(
             NULLIF(TRIM(CONCAT(fp.first_name, ' ', fp.last_name)), ''),
             b.coordinator_name
           ) AS coordinator_name,
           COALESCE(byc.total_capacity, b.seat_capacity, 0) AS total_capacity,
           COALESCE(byc.admission_capacity, b.seat_capacity, 0) AS admission_capacity,
           COALESCE(byc.is_available, b.is_active) AS is_available,
           COALESCE(byc.is_admission_open, b.is_active) AS is_admission_open,
           (SELECT COUNT(*)::int FROM branch_sections bsec WHERE bsec.branch_id = b.id AND bsec.is_active = TRUE AND ($1::int IS NULL OR bsec.academic_year_id = $1)) AS section_count,
           (SELECT COUNT(DISTINCT bsub.subject_id)::int FROM branch_subjects bsub WHERE bsub.branch_id = b.id AND bsub.is_active = TRUE AND ($1::int IS NULL OR bsub.academic_year_id = $1)) AS subject_count,
           (SELECT COUNT(DISTINCT fa.faculty_id)::int FROM faculty_assignments fa WHERE fa.branch_id = b.id AND COALESCE(fa.status,'active') = 'active' AND ($1::int IS NULL OR fa.academic_year_id = $1)) AS faculty_count,
           (SELECT COUNT(*)::int FROM student_enrollments se WHERE se.branch_id = b.id AND COALESCE(LOWER(se.status),'active') NOT IN ('withdrawn','cancelled','deleted','transferred') AND ($1::int IS NULL OR se.academic_year_id = $1)) AS enrolled_count
         FROM branches b
         LEFT JOIN branch_year_configurations byc
           ON byc.branch_id = b.id AND ($1::int IS NULL OR byc.academic_year_id = $1)
         LEFT JOIN branch_coordinator_assignments bca
           ON bca.branch_id = b.id AND bca.is_active = TRUE AND bca.is_primary = TRUE
           AND ($1::int IS NULL OR bca.academic_year_id IS NULL OR bca.academic_year_id = $1)
         LEFT JOIN faculty_profiles fp ON (fp.id = bca.faculty_id OR (bca.faculty_id IS NULL AND fp.user_id = b.coordinator_id))
         WHERE b.is_deleted = FALSE
         ORDER BY b.display_order ASC, b.id ASC`,
        [yearId]
      );

      const recentActivityRes = await query(
        `SELECT id, action, entity_type, entity_id, actor_role, new_values, created_at
         FROM audit_logs
         WHERE module = 'branches'
         ORDER BY created_at DESC
         LIMIT 8`
      );

      const summary = statsRes.rows[0] || {};
      const cap = Number(summary.total_seat_capacity || 0);
      const enrolled = Number(summary.total_enrolled_students || 0);

      return {
        academicYear: year,
        kpis: {
          totalBranches: summary.total_branches || 0,
          activeBranches: summary.active_branches || 0,
          archivedBranches: summary.archived_branches || 0,
          totalSections: summary.total_sections || 0,
          totalSubjects: summary.total_subjects || 0,
          totalFaculty: summary.total_faculty || 0,
          totalEnrolledStudents: enrolled,
          totalSeatCapacity: cap,
          availableSeats: Math.max(0, cap - enrolled),
          seatUtilizationPct: cap > 0 ? Number(((enrolled / cap) * 100).toFixed(1)) : 0,
        },
        branches: branchCardsRes.rows.map((b) => ({
          ...b,
          available_seats: Math.max(0, Number(b.total_capacity || 0) - Number(b.enrolled_count || 0)),
          utilization_pct:
            Number(b.total_capacity || 0) > 0
              ? Number(((Number(b.enrolled_count || 0) / Number(b.total_capacity || 0)) * 100).toFixed(1))
              : 0,
        })),
        recentActivity: recentActivityRes.rows,
      };
    });
  },

  async listBranches({
    academicYearId = null,
    search = '',
    status = '',
    includeArchived = false,
    admissionOpen = '',
    coordinatorId = '',
    page = 1,
    limit = 20,
    sortBy = 'display_order',
    sortOrder = 'ASC',
    publicOnly = false,
  } = {}) {
    const year = await resolveAcademicYearId(null, academicYearId);
    const yearId = year?.id || null;
    const safePage = Math.max(1, Number(page) || 1);
    const safeLimit = Math.min(100, Math.max(1, Number(limit) || 20));
    const offset = (safePage - 1) * safeLimit;

    const sortMap = {
      display_order: 'b.display_order',
      name: 'b.name',
      code: 'b.code',
      status: 'b.status',
      capacity: 'total_capacity',
      enrolled: 'enrolled_count',
      created_at: 'b.created_at',
    };
    const safeSortCol = sortMap[sortBy] || 'b.display_order';
    const safeSortDir = String(sortOrder).toUpperCase() === 'DESC' ? 'DESC' : 'ASC';

    const params = [yearId];
    const where = [];

    if (publicOnly) {
      where.push('b.is_deleted = FALSE AND b.is_active = TRUE AND COALESCE(b.show_on_website, TRUE) = TRUE');
    } else if (!includeArchived) {
      where.push('b.is_deleted = FALSE');
    }

    if (status && status !== 'ALL') {
      params.push(String(status).toUpperCase());
      where.push(`UPPER(b.status) = $${params.length}`);
    }

    if (search) {
      params.push(`%${search.trim()}%`);
      where.push(
        `(b.name ILIKE $${params.length} OR b.code ILIKE $${params.length} OR COALESCE(b.display_name, '') ILIKE $${params.length} OR COALESCE(b.description, '') ILIKE $${params.length})`
      );
    }

    if (admissionOpen === 'true' || admissionOpen === 'false') {
      params.push(admissionOpen === 'true');
      where.push(`COALESCE(byc.is_admission_open, b.is_active) = $${params.length}`);
    }

    if (coordinatorId) {
      params.push(coordinatorId);
      where.push(`(bca.faculty_id = $${params.length} OR fp.id = $${params.length})`);
    }

    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';

    const countRes = await query(
      `SELECT COUNT(*)::int AS total
       FROM branches b
       LEFT JOIN branch_year_configurations byc ON byc.branch_id = b.id AND ($1::int IS NULL OR byc.academic_year_id = $1)
       LEFT JOIN branch_coordinator_assignments bca ON bca.branch_id = b.id AND bca.is_active = TRUE AND bca.is_primary = TRUE
         AND ($1::int IS NULL OR bca.academic_year_id IS NULL OR bca.academic_year_id = $1)
       LEFT JOIN faculty_profiles fp ON (fp.id = bca.faculty_id OR (bca.faculty_id IS NULL AND fp.user_id = b.coordinator_id))
       ${whereSql}`,
      params
    );

    const dataParams = [...params, safeLimit, offset];
    const rowsRes = await query(
      `SELECT
         b.id, b.code, b.name, COALESCE(b.display_name, b.name) AS display_name,
         b.description, b.eligibility_criteria, b.branch_category,
         b.department_id, d.name AS department_name,
         b.course_id, co.name AS course_name,
         b.duration_years, b.seat_capacity, b.display_order, b.icon_url,
         b.is_active, b.is_deleted, b.status, b.archived_at, b.show_on_website,
         b.created_at, b.updated_at,
         COALESCE(byc.total_capacity, b.seat_capacity, 0) AS total_capacity,
         COALESCE(byc.admission_capacity, b.seat_capacity, 0) AS admission_capacity,
         COALESCE(byc.reserved_capacity, 0) AS reserved_capacity,
         COALESCE(byc.is_available, b.is_active) AS is_available,
         COALESCE(byc.is_admission_open, b.is_active) AS is_admission_open,
         COALESCE(bca.faculty_id, fp.id) AS coordinator_id,
         COALESCE(NULLIF(TRIM(CONCAT(fp.first_name, ' ', fp.last_name)), ''), b.coordinator_name) AS coordinator_name,
         fp.employee_code AS coordinator_employee_code,
         (SELECT COUNT(*)::int FROM branch_sections bsec WHERE bsec.branch_id = b.id AND bsec.is_active = TRUE AND ($1::int IS NULL OR bsec.academic_year_id = $1)) AS section_count,
         (SELECT COUNT(DISTINCT bsub.subject_id)::int FROM branch_subjects bsub WHERE bsub.branch_id = b.id AND bsub.is_active = TRUE AND ($1::int IS NULL OR bsub.academic_year_id = $1)) AS subject_count,
         (SELECT COUNT(DISTINCT fa.faculty_id)::int FROM faculty_assignments fa WHERE fa.branch_id = b.id AND COALESCE(fa.status,'active') = 'active' AND ($1::int IS NULL OR fa.academic_year_id = $1)) AS faculty_count,
         (SELECT COUNT(*)::int FROM student_enrollments se WHERE se.branch_id = b.id AND COALESCE(LOWER(se.status),'active') NOT IN ('withdrawn','cancelled','deleted','transferred') AND ($1::int IS NULL OR se.academic_year_id = $1)) AS enrolled_count
       FROM branches b
       LEFT JOIN departments d ON d.id = b.department_id
       LEFT JOIN courses co ON co.id = b.course_id
       LEFT JOIN branch_year_configurations byc
         ON byc.branch_id = b.id AND ($1::int IS NULL OR byc.academic_year_id = $1)
       LEFT JOIN branch_coordinator_assignments bca
         ON bca.branch_id = b.id AND bca.is_active = TRUE AND bca.is_primary = TRUE
         AND ($1::int IS NULL OR bca.academic_year_id IS NULL OR bca.academic_year_id = $1)
       LEFT JOIN faculty_profiles fp ON (fp.id = bca.faculty_id OR (bca.faculty_id IS NULL AND fp.user_id = b.coordinator_id))
       ${whereSql}
       ORDER BY ${safeSortCol} ${safeSortDir}, b.id ASC
       LIMIT $${dataParams.length - 1} OFFSET $${dataParams.length}`,
      dataParams
    );

    const branches = rowsRes.rows.map((r) => ({
      ...r,
      seatCapacity: Number(r.total_capacity || r.seat_capacity || 0),
      isActive: r.is_active,
      available_seats: Math.max(0, Number(r.total_capacity || 0) - Number(r.enrolled_count || 0)),
    }));

    return {
      academicYear: year,
      branches,
      pagination: {
        page: safePage,
        limit: safeLimit,
        total: countRes.rows[0]?.total || 0,
        totalPages: Math.max(1, Math.ceil((countRes.rows[0]?.total || 0) / safeLimit)),
      },
    };
  },

  async listArchives() {
    const res = await query(
      `SELECT
         b.*,
         (SELECT COUNT(*)::int FROM student_enrollments se WHERE se.branch_id = b.id) AS historical_enrollments,
         (SELECT COUNT(*)::int FROM branch_sections bsec WHERE bsec.branch_id = b.id) AS historical_sections,
         (SELECT COUNT(DISTINCT bsub.subject_id)::int FROM branch_subjects bsub WHERE bsub.branch_id = b.id) AS historical_subjects
       FROM branches b
       WHERE b.is_deleted = TRUE OR UPPER(b.status) = 'ARCHIVED'
       ORDER BY COALESCE(b.archived_at, b.deleted_at, b.updated_at) DESC`
    );
    return res.rows;
  },

  async createBranchWizard(payload, actor) {
    return withTransaction(async (client) => {
      const institutionId = Number(payload.institutionId || 1);
      const cleanCode = String(payload.code).trim().toUpperCase();
      const dup = await client.query(
        `SELECT id FROM branches
         WHERE COALESCE(institution_id, 1) = $1
           AND UPPER(TRIM(code)) = $2
           AND is_deleted = FALSE`,
        [institutionId, cleanCode]
      );
      if (dup.rows.length > 0) {
        throw ApiError.conflict(`Branch code "${cleanCode}" already exists in this institution`, 'DUPLICATE_BRANCH_CODE');
      }

      const year = await resolveAcademicYearId(client, payload.academicYearId);
      let coordName = null;
      let coordUserId = null;
      if (payload.coordinatorFacultyId) {
        const fp = await client.query(
          `SELECT id, user_id, TRIM(CONCAT(first_name, ' ', last_name)) AS full_name, is_active
           FROM faculty_profiles WHERE id = $1`,
          [payload.coordinatorFacultyId]
        );
        if (!fp.rows.length) {
          throw ApiError.notFound('Selected coordinator faculty profile not found', 'FACULTY_NOT_FOUND');
        }
        if (fp.rows[0].is_active === false) {
          throw ApiError.badRequest('Cannot assign an inactive faculty member as coordinator', 'INACTIVE_FACULTY');
        }
        coordName = fp.rows[0].full_name;
        coordUserId = fp.rows[0].user_id;
      }

      const isActive = payload.status !== 'INACTIVE';
      const totalCapacity = Number(payload.seatCapacity ?? 120);
      const admissionCapacity = Number(payload.admissionCapacity ?? totalCapacity);
      const reservedCapacity = Math.min(Number(payload.reservedCapacity ?? 0), totalCapacity);

      const branchRes = await client.query(
        `INSERT INTO branches (
           institution_id, department_id, course_id, code, name, display_name,
           branch_category, description, eligibility_criteria, seat_capacity,
           duration_years, display_order, icon_url, show_on_website,
           is_active, status, coordinator_id, coordinator_name,
           academic_year_id, created_by, updated_by
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$20)
         RETURNING *`,
        [
          institutionId,
          payload.departmentId || null,
          payload.courseId || null,
          cleanCode,
          payload.name.trim(),
          (payload.displayName || payload.name).trim(),
          payload.branchCategory || 'Intermediate / Pre-University',
          payload.description || '',
          payload.eligibilityCriteria || '',
          totalCapacity,
          Number(payload.durationYears || 2),
          Number(payload.displayOrder || 0),
          payload.iconUrl || null,
          payload.showOnWebsite !== false,
          isActive,
          payload.status || 'ACTIVE',
          coordUserId || null,
          coordName,
          year?.id || null,
          actor?.id || null,
        ]
      );
      const branch = branchRes.rows[0];

      // Step 2: Year Configuration + sync academic_year_branches
      if (year?.id) {
        await client.query(
          `INSERT INTO branch_year_configurations (
             branch_id, academic_year_id, is_available, is_admission_open,
             total_capacity, admission_capacity, reserved_capacity, min_target_enrollment,
             course_duration, min_attendance_percentage, exam_pattern, academic_instructions,
             admission_open_date, admission_close_date, status, created_by, updated_by
           ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$16)`,
          [
            branch.id,
            year.id,
            payload.isAvailableInYear !== false,
            payload.isAdmissionOpen !== false,
            totalCapacity,
            admissionCapacity,
            reservedCapacity,
            Number(payload.minTargetEnrollment || 0),
            `${Number(payload.durationYears || 2)} Years`,
            Number(payload.minAttendancePercentage ?? 75),
            payload.examPattern || 'Board Annual + Internal Assessments',
            payload.academicInstructions || '',
            payload.admissionOpenDate || null,
            payload.admissionCloseDate || null,
            payload.status || 'ACTIVE',
            actor?.id || null,
          ]
        );

        await syncAcademicYearBranches(client, {
          branchId: branch.id,
          academicYearId: year.id,
          isActive: payload.isAvailableInYear !== false && isActive,
          totalCapacity,
          coordinatorId: coordUserId || null,
          coordinatorName: coordName,
        });

        await client.query(
          `INSERT INTO branch_capacity_history (
             branch_id, academic_year_id, previous_capacity, new_capacity,
             previous_admission_capacity, new_admission_capacity, enrolled_at_change,
             override_below_enrollment, reason, changed_by, changed_by_name
           ) VALUES ($1,$2,0,$3,0,$4,0,FALSE,$5,$6,$7)`,
          [
            branch.id,
            year.id,
            totalCapacity,
            admissionCapacity,
            'Initial capacity configured during branch creation wizard',
            actor?.id || null,
            actor?.name || actor?.email || 'Chairman',
          ]
        );
      }

      // Step 3: Initial Coordinator Assignment record
      if (payload.coordinatorFacultyId) {
        await client.query(
          `INSERT INTO branch_coordinator_assignments (
             branch_id, academic_year_id, faculty_id, role_title,
             assigned_from, is_primary, is_active, assignment_reason, assigned_by
           ) VALUES ($1,$2,$3,$4,CURRENT_DATE,TRUE,TRUE,$5,$6)`,
          [
            branch.id,
            year?.id || null,
            payload.coordinatorFacultyId,
            payload.coordinatorRoleTitle || 'Head of Department / Coordinator',
            'Assigned during branch creation',
            actor?.id || null,
          ]
        );
      }

      // Step 4: Attach existing & new subjects (if any) cleanly
      if (year?.id) {
        for (const sid of payload.subjectIds || []) {
          const sCheck = await client.query(
            'SELECT id, year_id, is_practical, credits, weekly_hours, total_marks, passing_marks FROM subjects WHERE id = $1',
            [Number(sid)]
          );
          if (sCheck.rows.length) {
            const sub = sCheck.rows[0];
            await client.query(
              `INSERT INTO branch_subjects (
                 branch_id, academic_year_id, subject_id, year_id, subject_type,
                 is_mandatory, is_active, credits, weekly_hours, max_marks, pass_marks, created_by
               ) VALUES ($1,$2,$3,$4,$5,TRUE,TRUE,$6,$7,$8,$9,$10)
               ON CONFLICT (branch_id, academic_year_id, subject_id, COALESCE(year_id, 0)) DO NOTHING`,
              [
                branch.id,
                year.id,
                sub.id,
                sub.year_id || null,
                sub.is_practical ? 'lab' : 'core',
                sub.credits || 4,
                sub.weekly_hours || 5,
                sub.total_marks || 100,
                sub.passing_marks || 35,
                actor?.id || null,
              ]
            );
          }
        }

        for (const ns of payload.newSubjects || []) {
          const code = ns.code.trim().toUpperCase();
          const subRes = await client.query(
            `INSERT INTO subjects (
               branch_id, year_id, code, name, is_practical, total_marks, passing_marks,
               credits, weekly_hours, is_active
             ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,TRUE)
             ON CONFLICT DO NOTHING
             RETURNING *`,
            [
              branch.id,
              ns.yearId || 1,
              code,
              ns.name.trim(),
              Boolean(ns.isPractical),
              Number(ns.totalMarks || 100),
              Number(ns.passingMarks || 35),
              Number(ns.credits || 4),
              Number(ns.weeklyHours || 5),
            ]
          );
          let createdSub = subRes.rows[0];
          if (!createdSub) {
            const existingSub = await client.query('SELECT * FROM subjects WHERE UPPER(code) = $1 LIMIT 1', [code]);
            createdSub = existingSub.rows[0];
          }
          if (createdSub) {
            await client.query(
              `INSERT INTO branch_subjects (
                 branch_id, academic_year_id, subject_id, year_id, subject_type,
                 is_mandatory, is_active, credits, weekly_hours, max_marks, pass_marks, created_by
               ) VALUES ($1,$2,$3,$4,$5,TRUE,TRUE,$6,$7,$8,$9,$10)
               ON CONFLICT (branch_id, academic_year_id, subject_id, COALESCE(year_id, 0)) DO NOTHING`,
              [
                branch.id,
                year.id,
                createdSub.id,
                ns.yearId || createdSub.year_id || null,
                ns.subjectType || (ns.isPractical ? 'lab' : 'core'),
                Number(ns.credits || 4),
                Number(ns.weeklyHours || 5),
                Number(ns.totalMarks || 100),
                Number(ns.passingMarks || 35),
                actor?.id || null,
              ]
            );
          }
        }

        // Step 5: Initial Sections
        for (const sec of payload.sections || []) {
          const secCode = (sec.code || `${cleanCode}-${sec.name}`).trim().toUpperCase();
          let teacherUserId = null;
          let teacherName = null;
          if (sec.classTeacherId) {
            const ctRes = await client.query("SELECT user_id, TRIM(CONCAT(first_name, ' ', last_name)) AS full_name FROM faculty_profiles WHERE id = $1", [sec.classTeacherId]);
            teacherUserId = ctRes.rows[0]?.user_id || null;
            teacherName = ctRes.rows[0]?.full_name || null;
          }
          const masterSecRes = await client.query(
            `INSERT INTO sections (
               branch_id, year_id, academic_year_id, name, code, max_capacity,
               classroom_id, class_teacher_id, class_teacher_name, is_active, status
             ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,TRUE,'active')
             RETURNING *`,
            [
              branch.id,
              sec.yearId || 1,
              year.id,
              sec.name.trim(),
              secCode,
              Number(sec.capacity || 40),
              sec.classroomId || null,
              teacherUserId,
              teacherName,
            ]
          );
          const masterSec = masterSecRes.rows[0];
          await client.query(
            `INSERT INTO branch_sections (
               branch_id, academic_year_id, section_id, year_id, classroom_id,
               section_code, section_name, capacity, class_teacher_id, class_teacher_name, is_active, created_by
             ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,TRUE,$11)`,
            [
              branch.id,
              year.id,
              masterSec.id,
              sec.yearId || 1,
              sec.classroomId || null,
              secCode,
              sec.name.trim(),
              Number(sec.capacity || 40),
              sec.classTeacherId || null,
              teacherName,
              actor?.id || null,
            ]
          );
          await client.query(
            `INSERT INTO academic_year_sections (
               academic_year_id, branch_id, section_id, is_active, student_capacity, class_teacher_id, class_teacher_name, classroom_id
             ) VALUES ($1,$2,$3,TRUE,$4,$5,$6,$7)
             ON CONFLICT (academic_year_id, section_id) DO NOTHING`,
            [year.id, branch.id, masterSec.id, Number(sec.capacity || 40), teacherUserId, teacherName, sec.classroomId || null]
          );
        }
      }

      // Step 6: Custom field values
      for (const [fieldId, val] of Object.entries(payload.customValues || {})) {
        await client.query(
          `INSERT INTO branch_custom_field_values (branch_id, field_id, academic_year_id, value_text, value_json, updated_by)
           VALUES ($1,$2,$3,$4,$5,$6)
           ON CONFLICT (branch_id, field_id, COALESCE(academic_year_id, 0))
           DO UPDATE SET value_text = EXCLUDED.value_text, value_json = EXCLUDED.value_json, updated_by = EXCLUDED.updated_by`,
          [
            branch.id,
            fieldId,
            year?.id || null,
            val !== null && val !== undefined ? String(val) : null,
            JSON.stringify({ value: val }),
            actor?.id || null,
          ]
        );
      }

      await AuditRepository.record({
        userId: actor?.id,
        actorName: actor?.name || actor?.email,
        actorRole: actor?.role,
        action: 'BRANCH_CREATED',
        module: 'branches',
        entityType: 'BRANCH',
        entityId: branch.id,
        newValues: { code: branch.code, name: branch.name, capacity: totalCapacity, academicYearId: year?.id },
        reason: 'Created via Branch Wizard',
        client,
      });

      invalidateBranchCaches();
      return branch;
    });
  },

  async getBranchOverview(branchId, { academicYearId = null } = {}) {
    const branch = await ensureBranchExists(null, branchId);
    const year = await resolveAcademicYearId(null, academicYearId);
    const yearId = year?.id || null;

    const [bycRes, coordRes, countsRes, customValsRes] = await Promise.all([
      query(
        `SELECT * FROM branch_year_configurations WHERE branch_id = $1 AND academic_year_id = $2`,
        [branch.id, yearId]
      ),
      query(
        `SELECT bca.*, fp.employee_code, fp.designation, fp.qualifications, fp.contact_phone,
                TRIM(CONCAT(fp.first_name, ' ', fp.last_name)) AS faculty_name
         FROM branch_coordinator_assignments bca
         JOIN faculty_profiles fp ON fp.id = bca.faculty_id
         WHERE bca.branch_id = $1
           AND bca.is_active = TRUE
           AND ($2::int IS NULL OR bca.academic_year_id IS NULL OR bca.academic_year_id = $2)
         ORDER BY bca.is_primary DESC, bca.created_at DESC`,
        [branch.id, yearId]
      ),
      query(
        `SELECT
           (SELECT COUNT(*)::int FROM branch_sections WHERE branch_id = $1 AND is_active = TRUE AND ($2::int IS NULL OR academic_year_id = $2)) AS sections_count,
           (SELECT COUNT(DISTINCT subject_id)::int FROM branch_subjects WHERE branch_id = $1 AND is_active = TRUE AND ($2::int IS NULL OR academic_year_id = $2)) AS subjects_count,
           (SELECT COUNT(DISTINCT faculty_id)::int FROM faculty_assignments WHERE branch_id = $1 AND COALESCE(status,'active') = 'active' AND ($2::int IS NULL OR academic_year_id = $2)) AS faculty_count,
           (SELECT COUNT(*)::int FROM student_enrollments WHERE branch_id = $1 AND COALESCE(LOWER(status),'active') NOT IN ('withdrawn','cancelled','deleted','transferred') AND ($2::int IS NULL OR academic_year_id = $2)) AS enrolled_students_count,
           (SELECT COUNT(*)::int FROM admission_applications WHERE (target_branch_id = $1 OR allocated_branch_id = $1) AND ($2::int IS NULL OR academic_year_id = $2)) AS admission_applications_count`,
        [branch.id, yearId]
      ),
      query(
        `SELECT bcf.id AS field_id, bcf.field_key, bcf.field_label, bcf.field_type, bcf.options_json, bcfv.value_text, bcfv.value_json
         FROM branch_custom_fields bcf
         LEFT JOIN branch_custom_field_values bcfv
           ON bcfv.field_id = bcf.id AND bcfv.branch_id = $1 AND ($2::int IS NULL OR bcfv.academic_year_id IS NULL OR bcfv.academic_year_id = $2)
         WHERE bcf.is_active = TRUE
         ORDER BY bcf.sort_order ASC, bcf.created_at ASC`,
        [branch.id, yearId]
      ),
    ]);

    const yearConfig = bycRes.rows[0] || null;
    const totalCapacity = Number(yearConfig?.total_capacity ?? branch.seat_capacity ?? 0);
    const enrolled = countsRes.rows[0]?.enrolled_students_count || 0;

    return {
      branch,
      academicYear: year,
      yearConfig,
      activeCoordinators: coordRes.rows,
      counts: {
        ...countsRes.rows[0],
        total_capacity: totalCapacity,
        admission_capacity: Number(yearConfig?.admission_capacity ?? totalCapacity),
        available_seats: Math.max(0, totalCapacity - enrolled),
      },
      customFields: customValsRes.rows,
    };
  },

  async updateBranch(branchId, payload, actor) {
    return withTransaction(async (client) => {
      const existing = await ensureBranchExists(client, branchId, { allowArchived: false });
      const updates = [];
      const params = [];

      const push = (col, val) => {
        params.push(val);
        updates.push(`${col} = $${params.length}`);
      };

      if (payload.code !== undefined && payload.code.trim().toUpperCase() !== existing.code) {
        const cleanCode = payload.code.trim().toUpperCase();
        const dup = await client.query(
          `SELECT id FROM branches WHERE COALESCE(institution_id, 1) = $1 AND UPPER(TRIM(code)) = $2 AND is_deleted = FALSE AND id <> $3`,
          [existing.institution_id || 1, cleanCode, existing.id]
        );
        if (dup.rows.length) {
          throw ApiError.conflict(`Branch code "${cleanCode}" is already used by another branch`, 'DUPLICATE_BRANCH_CODE');
        }
        push('code', cleanCode);
      }
      if (payload.departmentId !== undefined) push('department_id', payload.departmentId);
      if (payload.courseId !== undefined) push('course_id', payload.courseId);
      if (payload.name !== undefined) push('name', payload.name.trim());
      if (payload.displayName !== undefined) push('display_name', payload.displayName.trim());
      if (payload.branchCategory !== undefined) push('branch_category', payload.branchCategory.trim());
      if (payload.description !== undefined) push('description', payload.description);
      if (payload.eligibilityCriteria !== undefined) push('eligibility_criteria', payload.eligibilityCriteria);
      if (payload.durationYears !== undefined) push('duration_years', Number(payload.durationYears));
      if (payload.seatCapacity !== undefined) push('seat_capacity', Number(payload.seatCapacity));
      if (payload.displayOrder !== undefined) push('display_order', Number(payload.displayOrder));
      if (payload.iconUrl !== undefined) push('icon_url', payload.iconUrl);
      if (payload.showOnWebsite !== undefined) push('show_on_website', Boolean(payload.showOnWebsite));
      if (payload.status !== undefined) {
        push('status', payload.status);
        push('is_active', payload.status === 'ACTIVE');
      }
      push('updated_by', actor?.id || null);

      params.push(existing.id);
      const updRes = await client.query(
        `UPDATE branches SET ${updates.join(', ')} WHERE id = $${params.length} RETURNING *`,
        params
      );

      await AuditRepository.record({
        userId: actor?.id,
        actorName: actor?.name || actor?.email,
        actorRole: actor?.role,
        action: 'BRANCH_UPDATED',
        module: 'branches',
        entityType: 'BRANCH',
        entityId: existing.id,
        previousValues: { code: existing.code, name: existing.name, status: existing.status, seat_capacity: existing.seat_capacity },
        newValues: payload,
        reason: payload.reason || 'Branch details updated',
        client,
      });

      invalidateBranchCaches();
      return updRes.rows[0];
    });
  },

  async changeBranchLifecycle(branchId, targetStatus, { reason = '', actor }) {
    return withTransaction(async (client) => {
      const existing = await ensureBranchExists(client, branchId, { allowArchived: true });
      const activeEnrolled = await fetchActiveEnrollmentCount(client, existing.id);

      if (targetStatus === 'ARCHIVED') {
        const res = await client.query(
          `UPDATE branches
           SET status = 'ARCHIVED', is_active = FALSE, is_deleted = TRUE, deleted_at = CURRENT_TIMESTAMP,
               archived_at = CURRENT_TIMESTAMP, updated_by = $2
           WHERE id = $1 RETURNING *`,
          [existing.id, actor?.id || null]
        );
        await client.query(
          `UPDATE branch_year_configurations SET is_admission_open = FALSE, is_available = FALSE, status = 'INACTIVE' WHERE branch_id = $1`,
          [existing.id]
        );
        await AuditRepository.record({
          userId: actor?.id,
          actorName: actor?.name || actor?.email,
          actorRole: actor?.role,
          action: 'BRANCH_ARCHIVED',
          module: 'branches',
          entityType: 'BRANCH',
          entityId: existing.id,
          previousValues: { status: existing.status, activeEnrolled },
          newValues: { status: 'ARCHIVED' },
          reason: reason || 'Branch archived by Chairman',
          client,
        });
        invalidateBranchCaches();
        return { branch: res.rows[0], historicalStudentsPreserved: activeEnrolled };
      }

      if (targetStatus === 'RESTORE' || targetStatus === 'ACTIVE') {
        const res = await client.query(
          `UPDATE branches
           SET status = 'ACTIVE', is_active = TRUE, is_deleted = FALSE, deleted_at = NULL,
               archived_at = NULL, updated_by = $2
           WHERE id = $1 RETURNING *`,
          [existing.id, actor?.id || null]
        );
        await AuditRepository.record({
          userId: actor?.id,
          actorName: actor?.name || actor?.email,
          actorRole: actor?.role,
          action: targetStatus === 'RESTORE' ? 'BRANCH_RESTORED' : 'BRANCH_ACTIVATED',
          module: 'branches',
          entityType: 'BRANCH',
          entityId: existing.id,
          previousValues: { status: existing.status },
          newValues: { status: 'ACTIVE' },
          reason: reason || 'Branch activated',
          client,
        });
        invalidateBranchCaches();
        return { branch: res.rows[0] };
      }

      // INACTIVE
      const res = await client.query(
        `UPDATE branches
         SET status = 'INACTIVE', is_active = FALSE, updated_by = $2
         WHERE id = $1 RETURNING *`,
        [existing.id, actor?.id || null]
      );
      await client.query(
        `UPDATE branch_year_configurations SET is_admission_open = FALSE WHERE branch_id = $1`,
        [existing.id]
      );
      await AuditRepository.record({
        userId: actor?.id,
        actorName: actor?.name || actor?.email,
        actorRole: actor?.role,
        action: 'BRANCH_DEACTIVATED',
        module: 'branches',
        entityType: 'BRANCH',
        entityId: existing.id,
        previousValues: { status: existing.status, activeEnrolled },
        newValues: { status: 'INACTIVE' },
        reason: reason || 'Branch deactivated by Chairman',
        client,
      });
      invalidateBranchCaches();
      return { branch: res.rows[0], historicalStudentsPreserved: activeEnrolled };
    });
  },

  async updateCapacity(branchId, payload, actor) {
    return withTransaction(async (client) => {
      const branch = await ensureBranchExists(client, branchId, { allowArchived: false });
      const year = await resolveAcademicYearId(client, payload.academicYearId);
      const yearId = year?.id || null;

      const enrolledCount = await fetchActiveEnrollmentCount(client, branch.id, yearId);
      const newCapacity = Number(payload.newCapacity);

      if (newCapacity < enrolledCount && !payload.overrideBelowEnrollment) {
        throw ApiError.conflict(
          `Requested capacity (${newCapacity}) is below current active student enrollment (${enrolledCount}). Confirm explicit override with mandatory reason to proceed without removing existing students.`,
          'CAPACITY_BELOW_ENROLLMENT',
          { enrolledCount, requestedCapacity: newCapacity }
        );
      }

      const prevCfgRes = yearId
        ? await client.query(
            'SELECT total_capacity, admission_capacity FROM branch_year_configurations WHERE branch_id = $1 AND academic_year_id = $2',
            [branch.id, yearId]
          )
        : { rows: [] };

      const prevCapacity = Number(prevCfgRes.rows[0]?.total_capacity ?? branch.seat_capacity ?? 0);
      const prevAdmissionCap = Number(prevCfgRes.rows[0]?.admission_capacity ?? prevCapacity);
      const nextAdmissionCap =
        payload.admissionCapacity !== undefined ? Number(payload.admissionCapacity) : Math.max(0, newCapacity - Number(payload.reservedCapacity || 0));

      if (yearId) {
        await client.query(
          `INSERT INTO branch_year_configurations (
             branch_id, academic_year_id, total_capacity, admission_capacity, reserved_capacity, updated_by
           ) VALUES ($1,$2,$3,$4,$5,$6)
           ON CONFLICT (branch_id, academic_year_id)
           DO UPDATE SET
             total_capacity = EXCLUDED.total_capacity,
             admission_capacity = EXCLUDED.admission_capacity,
             reserved_capacity = EXCLUDED.reserved_capacity,
             updated_by = EXCLUDED.updated_by`,
          [branch.id, yearId, newCapacity, nextAdmissionCap, Number(payload.reservedCapacity || 0), actor?.id || null]
        );

        await syncAcademicYearBranches(client, {
          branchId: branch.id,
          academicYearId: yearId,
          isActive: branch.is_active,
          totalCapacity: newCapacity,
        });
      }

      await client.query('UPDATE branches SET seat_capacity = $2, updated_by = $3 WHERE id = $1', [
        branch.id,
        newCapacity,
        actor?.id || null,
      ]);

      const histRes = await client.query(
        `INSERT INTO branch_capacity_history (
           branch_id, academic_year_id, previous_capacity, new_capacity,
           previous_admission_capacity, new_admission_capacity, enrolled_at_change,
           override_below_enrollment, reason, changed_by, changed_by_name
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
         RETURNING *`,
        [
          branch.id,
          yearId,
          prevCapacity,
          newCapacity,
          prevAdmissionCap,
          nextAdmissionCap,
          enrolledCount,
          Boolean(newCapacity < enrolledCount && payload.overrideBelowEnrollment),
          payload.reason,
          actor?.id || null,
          actor?.name || actor?.email || 'Chairman',
        ]
      );

      await AuditRepository.record({
        userId: actor?.id,
        actorName: actor?.name || actor?.email,
        actorRole: actor?.role,
        action: 'BRANCH_CAPACITY_UPDATED',
        module: 'branches',
        entityType: 'BRANCH_CAPACITY',
        entityId: branch.id,
        previousValues: { totalCapacity: prevCapacity, admissionCapacity: prevAdmissionCap },
        newValues: { totalCapacity: newCapacity, admissionCapacity: nextAdmissionCap, enrolledCount },
        reason: payload.reason,
        client,
      });

      invalidateBranchCaches();
      return {
        historyEntry: histRes.rows[0],
        enrolledCount,
        availableSeats: Math.max(0, newCapacity - enrolledCount),
        overCapacityWarning: newCapacity < enrolledCount,
      };
    });
  },

  async getCapacityHistory(branchId, { academicYearId = null } = {}) {
    await ensureBranchExists(null, branchId);
    const res = await query(
      `SELECT bch.*, ay.name AS academic_year_name
       FROM branch_capacity_history bch
       LEFT JOIN academic_years ay ON ay.id = bch.academic_year_id
       WHERE bch.branch_id = $1
         AND ($2::int IS NULL OR bch.academic_year_id = $2)
       ORDER BY bch.changed_at DESC`,
      [Number(branchId), academicYearId ? Number(academicYearId) : null]
    );
    return res.rows;
  },

  async assignCoordinator(branchId, payload, actor) {
    return withTransaction(async (client) => {
      const branch = await ensureBranchExists(client, branchId, { allowArchived: false });
      const year = payload.academicYearId ? await resolveAcademicYearId(client, payload.academicYearId) : null;
      const yearId = year?.id || null;

      const fpRes = await client.query(
        `SELECT id, user_id, TRIM(CONCAT(first_name, ' ', last_name)) AS full_name, employee_code, is_active
         FROM faculty_profiles WHERE id = $1`,
        [payload.facultyId]
      );
      if (!fpRes.rows.length) {
        throw ApiError.notFound('Coordinator faculty profile not found', 'FACULTY_NOT_FOUND');
      }
      if (fpRes.rows[0].is_active === false) {
        throw ApiError.badRequest('Inactive faculty cannot be assigned as branch coordinator', 'INACTIVE_FACULTY');
      }
      const faculty = fpRes.rows[0];

      // End any previous active primary coordinator for this branch + year scope without deleting history
      if (payload.isPrimary !== false) {
        await client.query(
          `UPDATE branch_coordinator_assignments
           SET is_active = FALSE, assigned_to = COALESCE(assigned_to, CURRENT_DATE), ended_by = $3
           WHERE branch_id = $1
             AND COALESCE(academic_year_id, 0) = COALESCE($2::int, 0)
             AND is_active = TRUE
             AND is_primary = TRUE`,
          [branch.id, yearId, actor?.id || null]
        );
      }

      const insRes = await client.query(
        `INSERT INTO branch_coordinator_assignments (
           branch_id, academic_year_id, faculty_id, role_title,
           assigned_from, is_primary, is_active, assignment_reason, remarks, assigned_by
         ) VALUES ($1,$2,$3,$4,COALESCE($5::date, CURRENT_DATE),$6,TRUE,$7,$8,$9)
         RETURNING *`,
        [
          branch.id,
          yearId,
          faculty.id,
          payload.roleTitle || 'Head of Department / Coordinator',
          payload.assignedFrom || null,
          payload.isPrimary !== false,
          payload.reason || 'Coordinator assigned by Chairman',
          payload.remarks || null,
          actor?.id || null,
        ]
      );

      if (payload.isPrimary !== false) {
        await client.query(
          `UPDATE branches SET coordinator_id = $2, coordinator_name = $3, updated_by = $4 WHERE id = $1`,
          [branch.id, faculty.user_id || null, faculty.full_name, actor?.id || null]
        );
        if (yearId) {
          await syncAcademicYearBranches(client, {
            branchId: branch.id,
            academicYearId: yearId,
            isActive: branch.is_active,
            totalCapacity: branch.seat_capacity,
            coordinatorId: faculty.user_id || null,
            coordinatorName: faculty.full_name,
          });
        }
      }

      await AuditRepository.record({
        userId: actor?.id,
        actorName: actor?.name || actor?.email,
        actorRole: actor?.role,
        action: 'BRANCH_COORDINATOR_ASSIGNED',
        module: 'branches',
        entityType: 'BRANCH_COORDINATOR',
        entityId: branch.id,
        newValues: { facultyId: faculty.id, facultyName: faculty.full_name, academicYearId: yearId },
        reason: payload.reason || 'Coordinator assignment updated',
        client,
      });

      invalidateBranchCaches();
      return { assignment: insRes.rows[0], coordinator: faculty };
    });
  },

  async listCoordinators(branchId = null, { academicYearId = null } = {}) {
    const params = [];
    let filter = 'WHERE b.is_deleted = FALSE';
    if (branchId) {
      params.push(Number(branchId));
      filter += ` AND bca.branch_id = $${params.length}`;
    }
    if (academicYearId) {
      params.push(Number(academicYearId));
      filter += ` AND (bca.academic_year_id IS NULL OR bca.academic_year_id = $${params.length})`;
    }
    const res = await query(
      `SELECT bca.*, b.code AS branch_code, b.name AS branch_name, ay.name AS academic_year_name,
              fp.employee_code, fp.designation, fp.qualifications, fp.contact_phone,
              TRIM(CONCAT(fp.first_name, ' ', fp.last_name)) AS faculty_name
       FROM branch_coordinator_assignments bca
       JOIN branches b ON b.id = bca.branch_id
       JOIN faculty_profiles fp ON fp.id = bca.faculty_id
       LEFT JOIN academic_years ay ON ay.id = bca.academic_year_id
       ${filter}
       ORDER BY bca.is_active DESC, bca.created_at DESC`,
      params
    );
    return res.rows;
  },

  async endCoordinatorAssignment(assignmentId, { reason = 'Assignment ended' } = {}, actor) {
    return withTransaction(async (client) => {
      const prev = await client.query('SELECT * FROM branch_coordinator_assignments WHERE id = $1', [assignmentId]);
      if (!prev.rows.length) {
        throw ApiError.notFound('Coordinator assignment not found', 'COORDINATOR_NOT_FOUND');
      }
      const row = prev.rows[0];
      const upd = await client.query(
        `UPDATE branch_coordinator_assignments
         SET is_active = FALSE, assigned_to = COALESCE(assigned_to, CURRENT_DATE), ended_by = $2, remarks = COALESCE($3, remarks)
         WHERE id = $1 RETURNING *`,
        [assignmentId, actor?.id || null, reason]
      );
      if (row.is_primary) {
        await client.query(
          `UPDATE branches SET coordinator_id = NULL, coordinator_name = NULL, updated_by = $2 WHERE id = $1 AND coordinator_id = $3`,
          [row.branch_id, actor?.id || null, row.faculty_id]
        );
      }
      invalidateBranchCaches();
      return upd.rows[0];
    });
  },

  async listCustomFields() {
    const res = await query(
      `SELECT * FROM branch_custom_fields WHERE is_active = TRUE ORDER BY sort_order ASC, created_at ASC`
    );
    return res.rows;
  },

  async createCustomField(payload, actor) {
    const safeKey = String(payload.fieldKey).trim().toLowerCase();
    if (PROTECTED_BRANCH_FIELDS.has(safeKey)) {
      throw ApiError.badRequest(`Field key "${safeKey}" is a protected core branch column and cannot be overridden`, 'PROTECTED_FIELD_KEY');
    }
    const res = await query(
      `INSERT INTO branch_custom_fields (
         institution_id, field_key, field_label, field_type, placeholder, help_text,
         options_json, default_value, is_required, is_visible, is_active, sort_order, created_by, updated_by
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$13)
       RETURNING *`,
      [
        Number(payload.institutionId || 1),
        safeKey,
        payload.fieldLabel.trim(),
        payload.fieldType || 'text',
        payload.placeholder || '',
        payload.helpText || '',
        JSON.stringify(payload.optionsJson || []),
        payload.defaultValue || '',
        Boolean(payload.isRequired),
        payload.isVisible !== false,
        payload.isActive !== false,
        Number(payload.sortOrder || 0),
        actor?.id || null,
      ]
    );
    invalidateBranchCaches();
    return res.rows[0];
  },

  async updateCustomField(fieldId, payload, actor) {
    const existing = await query('SELECT * FROM branch_custom_fields WHERE id = $1', [fieldId]);
    if (!existing.rows.length) throw ApiError.notFound('Custom field not found');
    const res = await query(
      `UPDATE branch_custom_fields
       SET field_label = COALESCE($2, field_label),
           field_type = COALESCE($3, field_type),
           placeholder = COALESCE($4, placeholder),
           help_text = COALESCE($5, help_text),
           options_json = COALESCE($6, options_json),
           default_value = COALESCE($7, default_value),
           is_required = COALESCE($8, is_required),
           is_visible = COALESCE($9, is_visible),
           is_active = COALESCE($10, is_active),
           sort_order = COALESCE($11, sort_order),
           updated_by = $12
       WHERE id = $1 RETURNING *`,
      [
        fieldId,
        payload.fieldLabel ?? null,
        payload.fieldType ?? null,
        payload.placeholder ?? null,
        payload.helpText ?? null,
        payload.optionsJson ? JSON.stringify(payload.optionsJson) : null,
        payload.defaultValue ?? null,
        payload.isRequired ?? null,
        payload.isVisible ?? null,
        payload.isActive ?? null,
        payload.sortOrder ?? null,
        actor?.id || null,
      ]
    );
    invalidateBranchCaches();
    return res.rows[0];
  },

  async upsertBranchCustomValues(branchId, payload, actor) {
    await ensureBranchExists(null, branchId, { allowArchived: false });
    const yearId = payload.academicYearId ? Number(payload.academicYearId) : null;

    return withTransaction(async (client) => {
      const saved = [];
      for (const [fieldId, val] of Object.entries(payload.values || {})) {
        const fCheck = await client.query('SELECT id, field_label, is_required FROM branch_custom_fields WHERE id = $1 AND is_active = TRUE', [fieldId]);
        if (!fCheck.rows.length) continue;
        if (fCheck.rows[0].is_required && (val === '' || val === null || val === undefined)) {
          throw ApiError.badRequest(`Custom field "${fCheck.rows[0].field_label}" is required`);
        }
        const res = await client.query(
          `INSERT INTO branch_custom_field_values (branch_id, field_id, academic_year_id, value_text, value_json, updated_by)
           VALUES ($1,$2,$3,$4,$5,$6)
           ON CONFLICT (branch_id, field_id, COALESCE(academic_year_id, 0))
           DO UPDATE SET value_text = EXCLUDED.value_text, value_json = EXCLUDED.value_json, updated_by = EXCLUDED.updated_by
           RETURNING *`,
          [
            Number(branchId),
            fieldId,
            yearId,
            val !== null && val !== undefined ? String(val) : null,
            JSON.stringify({ value: val }),
            actor?.id || null,
          ]
        );
        saved.push(res.rows[0]);
      }
      invalidateBranchCaches();
      return saved;
    });
  },

  async getBranchAuditLogs(branchId) {
    await ensureBranchExists(null, branchId);
    const res = await query(
      `SELECT id, action, entity_type, entity_id, actor_role, old_values, new_values, created_at
       FROM audit_logs
       WHERE module = 'branches' AND entity_id = $1
       ORDER BY created_at DESC
       LIMIT 100`,
      [String(branchId)]
    );
    return res.rows;
  },

  async listReferenceOptions() {
    const [yearsRes, facultyRes, subjectsRes, deptsRes, coursesRes, roomsRes, studyYearsRes] = await Promise.all([
      query('SELECT id, name, code, status, is_current FROM academic_years WHERE COALESCE(is_archived, FALSE) = FALSE ORDER BY is_current DESC, id DESC'),
      query("SELECT id, employee_code, TRIM(CONCAT(first_name, ' ', last_name)) AS full_name, designation, is_active FROM faculty_profiles ORDER BY is_active DESC, first_name ASC"),
      query('SELECT id, code, name, branch_id, year_id, is_practical, credits, weekly_hours, total_marks, passing_marks FROM subjects WHERE is_active = TRUE ORDER BY name ASC'),
      query('SELECT id, code, name FROM departments WHERE is_active = TRUE ORDER BY name ASC'),
      query('SELECT id, code, name, duration_years FROM courses WHERE is_active = TRUE ORDER BY name ASC'),
      query("SELECT id, room_number AS code, CONCAT(room_number, ' (', COALESCE(building, ''), ')') AS name, capacity FROM classrooms WHERE is_active = TRUE ORDER BY room_number ASC").catch(() => ({ rows: [] })),
      query('SELECT id, name, year_number FROM years WHERE is_active = TRUE ORDER BY year_number ASC'),
    ]);
    return {
      academicYears: yearsRes.rows,
      faculty: facultyRes.rows,
      subjects: subjectsRes.rows,
      departments: deptsRes.rows,
      courses: coursesRes.rows,
      classrooms: roomsRes.rows,
      studyYears: studyYearsRes.rows,
    };
  },
};
