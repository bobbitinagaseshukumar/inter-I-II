import { query, withTransaction } from '../../database/index.js';
import { ApiError } from '../../utils/apiError.js';
import { AuditRepository } from '../../repositories/index.js';
import {
  invalidateBranchCaches,
  resolveAcademicYearId,
  ensureBranchExists,
  syncAcademicYearBranches,
  fetchActiveEnrollmentCount,
} from './branchHelpers.js';

export const BranchOperationsService = {
  async listYearConfigurations({ branchId = null, academicYearId = null } = {}) {
    const params = [];
    const where = ['b.is_deleted = FALSE'];
    if (branchId) {
      params.push(Number(branchId));
      where.push(`byc.branch_id = $${params.length}`);
    }
    if (academicYearId) {
      params.push(Number(academicYearId));
      where.push(`byc.academic_year_id = $${params.length}`);
    }
    const res = await query(
      `SELECT byc.*, b.code AS branch_code, b.name AS branch_name,
              ay.name AS academic_year_name, ay.code AS academic_year_code, ay.status AS academic_year_status,
              (SELECT COUNT(*)::int FROM student_enrollments se
               WHERE se.branch_id = byc.branch_id AND se.academic_year_id = byc.academic_year_id
                 AND COALESCE(LOWER(se.status),'active') NOT IN ('withdrawn','cancelled','deleted','transferred')) AS enrolled_count
       FROM branch_year_configurations byc
       JOIN branches b ON b.id = byc.branch_id
       JOIN academic_years ay ON ay.id = byc.academic_year_id
       WHERE ${where.join(' AND ')}
       ORDER BY ay.start_date DESC, b.display_order ASC, b.id ASC`,
      params
    );
    return res.rows;
  },

  async upsertYearConfiguration(branchId, payload, actor) {
    return withTransaction(async (client) => {
      const branch = await ensureBranchExists(client, branchId, { allowArchived: false });
      const year = await resolveAcademicYearId(client, payload.academicYearId);
      const enrolledCount = await fetchActiveEnrollmentCount(client, branch.id, year.id);

      const prevRes = await client.query(
        'SELECT * FROM branch_year_configurations WHERE branch_id = $1 AND academic_year_id = $2',
        [branch.id, year.id]
      );
      const prev = prevRes.rows[0] || null;

      if (payload.reservedCapacity > payload.totalCapacity) {
        throw ApiError.badRequest('Reserved capacity cannot exceed total capacity', 'INVALID_CAPACITY_SPLIT');
      }

      const upRes = await client.query(
        `INSERT INTO branch_year_configurations (
           branch_id, academic_year_id, is_available, is_admission_open,
           total_capacity, admission_capacity, reserved_capacity, min_target_enrollment,
           course_duration, min_attendance_percentage, exam_pattern, academic_instructions,
           admission_open_date, admission_close_date, configuration, status, created_by, updated_by
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$17)
         ON CONFLICT (branch_id, academic_year_id)
         DO UPDATE SET
           is_available = EXCLUDED.is_available,
           is_admission_open = EXCLUDED.is_admission_open,
           total_capacity = EXCLUDED.total_capacity,
           admission_capacity = EXCLUDED.admission_capacity,
           reserved_capacity = EXCLUDED.reserved_capacity,
           min_target_enrollment = EXCLUDED.min_target_enrollment,
           course_duration = EXCLUDED.course_duration,
           min_attendance_percentage = EXCLUDED.min_attendance_percentage,
           exam_pattern = EXCLUDED.exam_pattern,
           academic_instructions = EXCLUDED.academic_instructions,
           admission_open_date = EXCLUDED.admission_open_date,
           admission_close_date = EXCLUDED.admission_close_date,
           configuration = EXCLUDED.configuration,
           status = EXCLUDED.status,
           updated_by = EXCLUDED.updated_by
         RETURNING *`,
        [
          branch.id,
          year.id,
          Boolean(payload.isAvailable),
          Boolean(payload.isAdmissionOpen && payload.isAvailable),
          Number(payload.totalCapacity),
          Number(payload.admissionCapacity),
          Number(payload.reservedCapacity || 0),
          Number(payload.minTargetEnrollment || 0),
          payload.courseDuration || '2 Years',
          Number(payload.minAttendancePercentage ?? 75),
          payload.examPattern || 'Board Annual + Internal Assessments',
          payload.academicInstructions || '',
          payload.admissionOpenDate || null,
          payload.admissionCloseDate || null,
          JSON.stringify(payload.configuration || {}),
          payload.status || 'ACTIVE',
          actor?.id || null,
        ]
      );

      await syncAcademicYearBranches(client, {
        branchId: branch.id,
        academicYearId: year.id,
        isActive: Boolean(payload.isAvailable && branch.is_active),
        totalCapacity: Number(payload.totalCapacity),
        coursesConfig: payload.configuration || {},
      });

      if (!prev || Number(prev.total_capacity) !== Number(payload.totalCapacity)) {
        await client.query(
          `INSERT INTO branch_capacity_history (
             branch_id, academic_year_id, previous_capacity, new_capacity,
             previous_admission_capacity, new_admission_capacity, enrolled_at_change,
             override_below_enrollment, reason, changed_by, changed_by_name
           ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
          [
            branch.id,
            year.id,
            Number(prev?.total_capacity ?? branch.seat_capacity ?? 0),
            Number(payload.totalCapacity),
            Number(prev?.admission_capacity ?? 0),
            Number(payload.admissionCapacity),
            enrolledCount,
            Number(payload.totalCapacity) < enrolledCount,
            payload.reason || `Academic Year ${year.name} configuration updated`,
            actor?.id || null,
            actor?.name || actor?.email || 'Chairman',
          ]
        );
      }

      await AuditRepository.record({
        userId: actor?.id,
        actorName: actor?.name || actor?.email,
        actorRole: actor?.role,
        action: 'BRANCH_YEAR_CONFIG_UPSERTED',
        module: 'branches',
        entityType: 'BRANCH_YEAR_CONFIG',
        entityId: `${branch.id}:${year.id}`,
        previousValues: prev,
        newValues: upRes.rows[0],
        reason: payload.reason || 'Branch year configuration saved',
        client,
      });

      invalidateBranchCaches();
      return { config: upRes.rows[0], enrolledCount };
    });
  },

  async toggleAdmissionAvailability(branchId, payload, actor) {
    return withTransaction(async (client) => {
      const branch = await ensureBranchExists(client, branchId, { allowArchived: false });
      if (!branch.is_active && payload.isAdmissionOpen) {
        throw ApiError.badRequest('Cannot open admissions for an inactive branch. Activate the branch first.', 'BRANCH_INACTIVE');
      }
      const year = await resolveAcademicYearId(client, payload.academicYearId);
      const enrolledCount = await fetchActiveEnrollmentCount(client, branch.id, year.id);

      const curRes = await client.query(
        'SELECT * FROM branch_year_configurations WHERE branch_id = $1 AND academic_year_id = $2',
        [branch.id, year.id]
      );
      const cur = curRes.rows[0];
      const nextAdmCap = payload.admissionCapacity !== undefined ? Number(payload.admissionCapacity) : Number(cur?.admission_capacity ?? branch.seat_capacity ?? 120);
      const totalCap = Math.max(Number(cur?.total_capacity ?? branch.seat_capacity ?? 120), nextAdmCap);

      const res = await client.query(
        `INSERT INTO branch_year_configurations (
           branch_id, academic_year_id, is_available, is_admission_open,
           total_capacity, admission_capacity, admission_open_date, admission_close_date, updated_by
         ) VALUES ($1,$2,TRUE,$3,$4,$5,$6,$7,$8)
         ON CONFLICT (branch_id, academic_year_id)
         DO UPDATE SET
           is_admission_open = EXCLUDED.is_admission_open,
           admission_capacity = EXCLUDED.admission_capacity,
           total_capacity = GREATEST(branch_year_configurations.total_capacity, EXCLUDED.admission_capacity),
           admission_open_date = COALESCE(EXCLUDED.admission_open_date, branch_year_configurations.admission_open_date),
           admission_close_date = COALESCE(EXCLUDED.admission_close_date, branch_year_configurations.admission_close_date),
           updated_by = EXCLUDED.updated_by
         RETURNING *`,
        [
          branch.id,
          year.id,
          Boolean(payload.isAdmissionOpen),
          totalCap,
          nextAdmCap,
          payload.admissionOpenDate || null,
          payload.admissionCloseDate || null,
          actor?.id || null,
        ]
      );

      await AuditRepository.record({
        userId: actor?.id,
        actorName: actor?.name || actor?.email,
        actorRole: actor?.role,
        action: payload.isAdmissionOpen ? 'BRANCH_ADMISSIONS_OPENED' : 'BRANCH_ADMISSIONS_CLOSED',
        module: 'branches',
        entityType: 'BRANCH_ADMISSION_CONFIG',
        entityId: `${branch.id}:${year.id}`,
        newValues: { isAdmissionOpen: payload.isAdmissionOpen, admissionCapacity: nextAdmCap, enrolledCount },
        reason: payload.reason || 'Admission availability toggled',
        client,
      });

      invalidateBranchCaches();
      return {
        config: res.rows[0],
        enrolledCount,
        remainingSeats: Math.max(0, nextAdmCap - enrolledCount),
      };
    });
  },

  async listAdmissionAvailability({ academicYearId = null } = {}) {
    const year = await resolveAcademicYearId(null, academicYearId);
    const yearId = year?.id || null;
    const res = await query(
      `SELECT
         b.id AS branch_id, b.code, b.name, b.status AS branch_status, b.is_active AS branch_active,
         COALESCE(byc.is_available, b.is_active) AS is_available,
         COALESCE(byc.is_admission_open, FALSE) AS is_admission_open,
         COALESCE(byc.total_capacity, b.seat_capacity, 0) AS total_capacity,
         COALESCE(byc.admission_capacity, b.seat_capacity, 0) AS admission_capacity,
         COALESCE(byc.reserved_capacity, 0) AS reserved_capacity,
         byc.admission_open_date, byc.admission_close_date,
         (SELECT COUNT(*)::int FROM student_enrollments se
          WHERE se.branch_id = b.id AND ($1::int IS NULL OR se.academic_year_id = $1)
            AND COALESCE(LOWER(se.status),'active') NOT IN ('withdrawn','cancelled','deleted','transferred')) AS enrolled_count,
         (SELECT COUNT(*)::int FROM admission_applications aa
          WHERE (aa.target_branch_id = b.id OR aa.allocated_branch_id = b.id)
            AND ($1::int IS NULL OR aa.academic_year_id = $1)) AS applicants_count,
         (SELECT COUNT(*)::int FROM admission_applications aa
          WHERE (aa.target_branch_id = b.id OR aa.allocated_branch_id = b.id)
            AND LOWER(COALESCE(aa.status,'')) IN ('waitlisted','waitlist')
            AND ($1::int IS NULL OR aa.academic_year_id = $1)) AS waitlist_count
       FROM branches b
       LEFT JOIN branch_year_configurations byc ON byc.branch_id = b.id AND ($1::int IS NULL OR byc.academic_year_id = $1)
       WHERE b.is_deleted = FALSE
       ORDER BY b.display_order ASC, b.id ASC`,
      [yearId]
    );
    return {
      academicYear: year,
      branches: res.rows.map((r) => ({
        ...r,
        remaining_seats: Math.max(0, Number(r.admission_capacity || 0) - Number(r.enrolled_count || 0)),
      })),
    };
  },

  // ------------------ Branch Subjects ------------------
  async listBranchSubjects(branchId = null, { academicYearId = null } = {}) {
    const year = await resolveAcademicYearId(null, academicYearId);
    const params = [year?.id || null];
    let branchWhere = '';
    if (branchId) {
      params.push(Number(branchId));
      branchWhere = `AND bs.branch_id = $${params.length}`;
    }

    const res = await query(
      `SELECT bs.*, b.code AS branch_code, b.name AS branch_name,
              s.code AS subject_code, s.name AS subject_name, s.is_practical,
              y.name AS study_year_name, ay.name AS academic_year_name
       FROM branch_subjects bs
       JOIN branches b ON b.id = bs.branch_id AND b.is_deleted = FALSE
       JOIN subjects s ON s.id = bs.subject_id
       LEFT JOIN years y ON y.id = bs.year_id
       LEFT JOIN academic_years ay ON ay.id = bs.academic_year_id
       WHERE ($1::int IS NULL OR bs.academic_year_id = $1)
         ${branchWhere}
       ORDER BY b.display_order ASC, bs.is_mandatory DESC, s.name ASC`,
      params
    );
    return res.rows;
  },

  async assignSubjectToBranch(branchId, payload, actor) {
    return withTransaction(async (client) => {
      const branch = await ensureBranchExists(client, branchId, { allowArchived: false });
      const year = await resolveAcademicYearId(client, payload.academicYearId);
      let subjectId = payload.subjectId ? Number(payload.subjectId) : null;

      if (!subjectId && payload.newSubject) {
        const cleanCode = payload.newSubject.code.trim().toUpperCase();
        const existingSub = await client.query('SELECT id FROM subjects WHERE UPPER(TRIM(code)) = $1 LIMIT 1', [cleanCode]);
        if (existingSub.rows.length) {
          subjectId = existingSub.rows[0].id;
        } else {
          const insSub = await client.query(
            `INSERT INTO subjects (
               branch_id, year_id, code, name, is_practical, total_marks, passing_marks,
               credits, weekly_hours, is_active
             ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,TRUE)
             RETURNING id`,
            [
              branch.id,
              payload.newSubject.yearId || payload.yearId || 1,
              cleanCode,
              payload.newSubject.name.trim(),
              Boolean(payload.newSubject.isPractical),
              Number(payload.newSubject.totalMarks || 100),
              Number(payload.newSubject.passingMarks || 35),
              Number(payload.newSubject.credits || 4),
              Number(payload.newSubject.weeklyHours || 5),
            ]
          );
          subjectId = insSub.rows[0].id;
        }
      }

      const sRes = await client.query('SELECT * FROM subjects WHERE id = $1', [subjectId]);
      if (!sRes.rows.length) {
        throw ApiError.notFound('Subject not found in master subjects catalog', 'SUBJECT_NOT_FOUND');
      }
      const sub = sRes.rows[0];
      const mapYearId = payload.yearId || sub.year_id || null;

      const dup = await client.query(
        `SELECT id FROM branch_subjects
         WHERE branch_id = $1 AND academic_year_id = $2 AND subject_id = $3 AND COALESCE(year_id, 0) = COALESCE($4::int, 0)`,
        [branch.id, year.id, sub.id, mapYearId]
      );
      if (dup.rows.length) {
        throw ApiError.conflict(`Subject "${sub.name}" is already assigned to this branch for ${year.name}`, 'DUPLICATE_BRANCH_SUBJECT');
      }

      const ins = await client.query(
        `INSERT INTO branch_subjects (
           branch_id, academic_year_id, subject_id, year_id, subject_type,
           is_mandatory, is_active, credits, weekly_hours, max_marks, pass_marks, syllabus_summary, created_by
         ) VALUES ($1,$2,$3,$4,$5,$6,TRUE,$7,$8,$9,$10,$11,$12)
         RETURNING *`,
        [
          branch.id,
          year.id,
          sub.id,
          mapYearId,
          payload.subjectType || (sub.is_practical ? 'lab' : 'core'),
          payload.isMandatory !== false,
          Number(payload.credits || sub.credits || 4),
          Number(payload.weeklyHours || sub.weekly_hours || 5),
          Number(payload.maxMarks || sub.total_marks || 100),
          Number(payload.passMarks || sub.passing_marks || 35),
          payload.syllabusSummary || '',
          actor?.id || null,
        ]
      );

      invalidateBranchCaches();
      return { mapping: ins.rows[0], subject: sub };
    });
  },

  async removeBranchSubject(mappingId, actor) {
    const res = await query('DELETE FROM branch_subjects WHERE id = $1 RETURNING *', [mappingId]);
    if (!res.rows.length) throw ApiError.notFound('Branch subject mapping not found');
    await AuditRepository.record({
      userId: actor?.id,
      actorName: actor?.name || actor?.email,
      actorRole: actor?.role,
      action: 'BRANCH_SUBJECT_REMOVED',
      module: 'branches',
      entityType: 'BRANCH_SUBJECT',
      entityId: res.rows[0].branch_id,
      previousValues: res.rows[0],
    });
    invalidateBranchCaches();
    return res.rows[0];
  },

  // ------------------ Branch Sections ------------------
  async listBranchSections(branchId = null, { academicYearId = null } = {}) {
    const year = await resolveAcademicYearId(null, academicYearId);
    const params = [year?.id || null];
    let branchWhere = '';
    if (branchId) {
      params.push(Number(branchId));
      branchWhere = `AND bs.branch_id = $${params.length}`;
    }

    const res = await query(
      `SELECT bs.*, b.code AS branch_code, b.name AS branch_name,
              ay.name AS academic_year_name, y.name AS study_year_name,
              c.room_number AS classroom_code, CONCAT(c.room_number, ' (', COALESCE(c.building, ''), ')') AS classroom_name,
              TRIM(CONCAT(fp.first_name, ' ', fp.last_name)) AS teacher_full_name,
              (SELECT COUNT(*)::int FROM student_enrollments se
               WHERE se.section_id = bs.section_id AND se.academic_year_id = bs.academic_year_id
                 AND COALESCE(LOWER(se.status),'active') NOT IN ('withdrawn','cancelled','deleted','transferred')) AS enrolled_count
       FROM branch_sections bs
       JOIN branches b ON b.id = bs.branch_id AND b.is_deleted = FALSE
       LEFT JOIN academic_years ay ON ay.id = bs.academic_year_id
       LEFT JOIN years y ON y.id = bs.year_id
       LEFT JOIN classrooms c ON c.id = bs.classroom_id
       LEFT JOIN faculty_profiles fp ON fp.id = bs.class_teacher_id
       WHERE ($1::int IS NULL OR bs.academic_year_id = $1)
         ${branchWhere}
       ORDER BY b.display_order ASC, bs.section_name ASC`,
      params
    );
    return res.rows;
  },

  async upsertBranchSection(branchId, payload, actor) {
    return withTransaction(async (client) => {
      const branch = await ensureBranchExists(client, branchId, { allowArchived: false });
      const year = await resolveAcademicYearId(client, payload.academicYearId);

      // Verify branch is enabled for this academic year
      const byc = await client.query(
        'SELECT is_available, status FROM branch_year_configurations WHERE branch_id = $1 AND academic_year_id = $2',
        [branch.id, year.id]
      );
      if (byc.rows.length && byc.rows[0].is_available === false) {
        throw ApiError.badRequest(`Branch "${branch.code}" is not enabled for Academic Year ${year.name}`, 'BRANCH_DISABLED_FOR_YEAR');
      }

      let teacherName = null;
      let teacherUserId = null;
      if (payload.classTeacherId) {
        const fp = await client.query("SELECT user_id, TRIM(CONCAT(first_name, ' ', last_name)) AS full_name, is_active FROM faculty_profiles WHERE id = $1", [payload.classTeacherId]);
        if (!fp.rows.length) throw ApiError.notFound('Class teacher faculty profile not found');
        if (fp.rows[0].is_active === false) throw ApiError.badRequest('Cannot assign inactive faculty as class teacher');
        teacherName = fp.rows[0].full_name;
        teacherUserId = fp.rows[0].user_id;
      }

      let sectionId = payload.sectionId ? Number(payload.sectionId) : null;
      const cleanCode = (payload.sectionCode || `${branch.code}-${payload.sectionName}`).trim().toUpperCase();

      if (!sectionId) {
        const secIns = await client.query(
          `INSERT INTO sections (
             branch_id, year_id, academic_year_id, name, code, max_capacity,
             classroom_id, class_teacher_id, class_teacher_name, is_active, status
           ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,'active')
           RETURNING id`,
          [
            branch.id,
            payload.yearId || 1,
            year.id,
            payload.sectionName.trim(),
            cleanCode,
            Number(payload.capacity || 40),
            payload.classroomId || null,
            teacherUserId,
            teacherName,
            payload.isActive !== false,
          ]
        );
        sectionId = secIns.rows[0].id;
      } else {
        await client.query(
          `UPDATE sections
           SET name = $2, code = $3, max_capacity = $4, classroom_id = $5,
               class_teacher_id = $6, class_teacher_name = $7, is_active = $8
           WHERE id = $1`,
          [
            sectionId,
            payload.sectionName.trim(),
            cleanCode,
            Number(payload.capacity || 40),
            payload.classroomId || null,
            teacherUserId,
            teacherName,
            payload.isActive !== false,
          ]
        );
      }

      const bsRes = await client.query(
        `INSERT INTO branch_sections (
           branch_id, academic_year_id, section_id, year_id, classroom_id,
           section_code, section_name, capacity, class_teacher_id, class_teacher_name, is_active, created_by, updated_by
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$12)
         ON CONFLICT (branch_id, academic_year_id, section_id)
         DO UPDATE SET
           section_code = EXCLUDED.section_code,
           section_name = EXCLUDED.section_name,
           capacity = EXCLUDED.capacity,
           classroom_id = EXCLUDED.classroom_id,
           class_teacher_id = EXCLUDED.class_teacher_id,
           class_teacher_name = EXCLUDED.class_teacher_name,
           is_active = EXCLUDED.is_active,
           updated_by = EXCLUDED.updated_by
         RETURNING *`,
        [
          branch.id,
          year.id,
          sectionId,
          payload.yearId || 1,
          payload.classroomId || null,
          cleanCode,
          payload.sectionName.trim(),
          Number(payload.capacity || 40),
          payload.classTeacherId || null,
          teacherName,
          payload.isActive !== false,
          actor?.id || null,
        ]
      );

      await client.query(
        `INSERT INTO academic_year_sections (
           academic_year_id, branch_id, section_id, is_active, student_capacity, class_teacher_id, class_teacher_name, classroom_id
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
         ON CONFLICT (academic_year_id, section_id)
         DO UPDATE SET
           is_active = EXCLUDED.is_active,
           student_capacity = EXCLUDED.student_capacity,
           class_teacher_id = EXCLUDED.class_teacher_id,
           class_teacher_name = EXCLUDED.class_teacher_name,
           classroom_id = EXCLUDED.classroom_id`,
        [year.id, branch.id, sectionId, payload.isActive !== false, Number(payload.capacity || 40), teacherUserId, teacherName, payload.classroomId || null]
      );

      invalidateBranchCaches();
      return bsRes.rows[0];
    });
  },

  async transferSectionStudents(branchId, payload, actor) {
    return withTransaction(async (client) => {
      const branch = await ensureBranchExists(client, branchId, { allowArchived: false });
      if (Number(payload.sourceSectionId) === Number(payload.targetSectionId)) {
        throw ApiError.badRequest('Source and target sections must be different');
      }

      const secCheck = await client.query(
        `SELECT section_id, section_name, capacity FROM branch_sections
         WHERE branch_id = $1 AND academic_year_id = $2 AND section_id IN ($3, $4)`,
        [branch.id, Number(payload.academicYearId), Number(payload.sourceSectionId), Number(payload.targetSectionId)]
      );
      if (secCheck.rows.length < 2) {
        throw ApiError.notFound('Both source and target sections must belong to this branch and academic year');
      }

      const params = [Number(payload.targetSectionId), branch.id, Number(payload.academicYearId), Number(payload.sourceSectionId)];
      let studentFilter = '';
      if (payload.studentIds?.length) {
        params.push(payload.studentIds);
        studentFilter = ` AND student_id = ANY($${params.length}::uuid[])`;
      }

      const movedRes = await client.query(
        `UPDATE student_enrollments
         SET section_id = $1, updated_at = CURRENT_TIMESTAMP
         WHERE branch_id = $2 AND academic_year_id = $3 AND section_id = $4
           AND COALESCE(LOWER(status),'active') NOT IN ('withdrawn','cancelled','deleted','transferred')
           ${studentFilter}
         RETURNING id, student_id`,
        params
      );

      await AuditRepository.record({
        userId: actor?.id,
        actorName: actor?.name || actor?.email,
        actorRole: actor?.role,
        action: 'BRANCH_SECTION_STUDENTS_TRANSFERRED',
        module: 'branches',
        entityType: 'BRANCH_SECTION',
        entityId: branch.id,
        newValues: {
          sourceSectionId: payload.sourceSectionId,
          targetSectionId: payload.targetSectionId,
          movedCount: movedRes.rows.length,
        },
        reason: payload.reason,
        client,
      });

      invalidateBranchCaches();
      return { movedCount: movedRes.rows.length };
    });
  },

  // ------------------ Faculty Assignments (reusing faculty_assignments + faculty_assignment_history) ------------------
  async listBranchFaculty(branchId = null, { academicYearId = null } = {}) {
    const year = await resolveAcademicYearId(null, academicYearId);
    const params = [year?.id || null];
    let branchWhere = '';
    if (branchId) {
      params.push(Number(branchId));
      branchWhere = `AND fa.branch_id = $${params.length}`;
    }

    const res = await query(
      `SELECT fa.*, b.code AS branch_code, b.name AS branch_name,
              ay.name AS academic_year_name,
              s.name AS section_name, sub.code AS subject_code, sub.name AS subject_name,
              fp.employee_code, fp.designation, fp.qualifications, fp.contact_phone, fp.is_active AS faculty_active,
              TRIM(CONCAT(fp.first_name, ' ', fp.last_name)) AS faculty_name
       FROM faculty_assignments fa
       JOIN branches b ON b.id = fa.branch_id AND b.is_deleted = FALSE
       JOIN faculty_profiles fp ON fp.id = fa.faculty_id
       LEFT JOIN academic_years ay ON ay.id = fa.academic_year_id
       LEFT JOIN sections s ON s.id = fa.section_id
       LEFT JOIN subjects sub ON sub.id = fa.subject_id
       WHERE ($1::int IS NULL OR fa.academic_year_id = $1)
         ${branchWhere}
       ORDER BY COALESCE(fa.status,'active') = 'active' DESC, fa.is_class_teacher DESC, fp.first_name ASC`,
      params
    );
    return res.rows;
  },

  async assignFacultyToBranch(branchId, payload, actor) {
    return withTransaction(async (client) => {
      const branch = await ensureBranchExists(client, branchId, { allowArchived: false });
      const year = await resolveAcademicYearId(client, payload.academicYearId);

      const fpRes = await client.query(
        `SELECT id, TRIM(CONCAT(first_name, ' ', last_name)) AS full_name, is_active
         FROM faculty_profiles WHERE id = $1`,
        [payload.facultyId]
      );
      if (!fpRes.rows.length) throw ApiError.notFound('Faculty profile not found', 'FACULTY_NOT_FOUND');
      if (fpRes.rows[0].is_active === false) {
        throw ApiError.badRequest('Inactive faculty cannot be assigned to a branch', 'INACTIVE_FACULTY');
      }

      const dup = await client.query(
        `SELECT id FROM faculty_assignments
         WHERE branch_id = $1
           AND academic_year_id = $2
           AND faculty_id = $3
           AND COALESCE(section_id, 0) = COALESCE($4::int, 0)
           AND COALESCE(subject_id, 0) = COALESCE($5::int, 0)
           AND COALESCE(status, 'active') = 'active'`,
        [branch.id, year.id, payload.facultyId, payload.sectionId || null, payload.subjectId || null]
      );
      if (dup.rows.length) {
        throw ApiError.conflict('This exact active faculty assignment already exists for this branch and year', 'DUPLICATE_FACULTY_ASSIGNMENT');
      }

      const insRes = await client.query(
        `INSERT INTO faculty_assignments (
           faculty_id, academic_year_id, branch_id, year_id, section_id, subject_id,
           is_class_teacher, assignment_role, assignment_start, assignment_end, status, assigned_by, remarks
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,COALESCE($9::date, CURRENT_DATE),$10,'active',$11,$12)
         RETURNING *`,
        [
          payload.facultyId,
          year.id,
          branch.id,
          payload.yearId || 1,
          payload.sectionId || null,
          payload.subjectId || null,
          Boolean(payload.isClassTeacher),
          payload.assignmentRole || (payload.isClassTeacher ? 'class_teacher' : 'subject_faculty'),
          payload.assignmentStart || null,
          payload.assignmentEnd || null,
          actor?.id || null,
          payload.remarks || null,
        ]
      );

      if (payload.isClassTeacher && payload.sectionId) {
        await client.query(
          `UPDATE branch_sections SET class_teacher_id = $1, class_teacher_name = $2
           WHERE branch_id = $3 AND academic_year_id = $4 AND section_id = $5`,
          [payload.facultyId, fpRes.rows[0].full_name, branch.id, year.id, Number(payload.sectionId)]
        );
      }

      await client.query(
        `INSERT INTO faculty_assignment_history (
           faculty_id, branch_id, subject_id, section_id, academic_year_id, assignment_action, assignment_role, assigned_by, notes, reason
         ) VALUES ($1,$2,$3,$4,$5,'ASSIGNED',$6,$7,$8,$9)`,
        [
          payload.facultyId,
          branch.id,
          payload.subjectId || null,
          payload.sectionId || null,
          year.id,
          payload.assignmentRole || 'subject_faculty',
          actor?.id || null,
          payload.remarks || 'Assigned to branch',
          payload.remarks || 'Faculty assigned via Branch Management',
        ]
      );

      invalidateBranchCaches();
      return insRes.rows[0];
    });
  },

  async removeFacultyAssignment(assignmentId, { reason = 'Ended by Chairman' } = {}, actor) {
    return withTransaction(async (client) => {
      const prev = await client.query('SELECT * FROM faculty_assignments WHERE id = $1', [Number(assignmentId)]);
      if (!prev.rows.length) throw ApiError.notFound('Faculty assignment not found');
      const row = prev.rows[0];

      const upd = await client.query(
        `UPDATE faculty_assignments
         SET status = 'ended', assignment_end = COALESCE(assignment_end, CURRENT_DATE), remarks = COALESCE($2, remarks)
         WHERE id = $1 RETURNING *`,
        [Number(assignmentId), reason]
      );

      await client.query(
        `INSERT INTO faculty_assignment_history (
           faculty_id, branch_id, subject_id, section_id, academic_year_id, assignment_action, assignment_role, assigned_by, notes, reason
         ) VALUES ($1,$2,$3,$4,$5,'ENDED',$6,$7,$8,$9)`,
        [
          row.faculty_id,
          row.branch_id,
          row.subject_id,
          row.section_id,
          row.academic_year_id,
          row.assignment_role,
          actor?.id || null,
          reason,
          reason,
        ]
      );

      invalidateBranchCaches();
      return upd.rows[0];
    });
  },
};
