import { query, withTransaction } from '../../database/index.js';
import { ApiError } from '../../utils/apiError.js';
import { cache } from '../../utils/cache.js';
import { AuditRepository } from '../../repositories/index.js';
import {
  invalidateSectionCaches,
  resolveAcademicYear,
  ensureSectionExists,
  getSectionActiveStudentCount,
  syncSectionAcrossTables,
} from './sectionHelpers.js';

const PROTECTED_SECTION_KEYS = new Set([
  'id',
  'institution_id',
  'branch_id',
  'academic_year_id',
  'section_code',
  'section_name',
  'name',
  'code',
  'status',
  'max_capacity',
]);

export const SectionMasterService = {
  async getDashboard({ academicYearId = null, branchId = null } = {}) {
    const year = await resolveAcademicYear(null, academicYearId);
    const yearId = year?.id || null;
    const bid = branchId ? Number(branchId) : null;
    const cacheKey = `sections:dashboard:${yearId || 'all'}:${bid || 'all'}`;

    return cache.wrap(cacheKey, 15000, async () => {
      const kpiRes = await query(
        `WITH scoped AS (
           SELECT
             s.id, s.branch_id, s.academic_year_id, s.status, s.is_active, s.is_deleted,
             s.class_teacher_id,
             COALESCE(sc.maximum_capacity, s.max_capacity, 60) AS max_cap,
             COALESCE(sc.capacity_warning_threshold, 90) AS warn_pct,
             (SELECT COUNT(*)::int FROM student_enrollments se
              WHERE se.section_id = s.id AND LOWER(COALESCE(se.status,'active')) = 'active'
                AND ($1::int IS NULL OR se.academic_year_id = $1)) AS allocated_cnt
           FROM sections s
           LEFT JOIN section_configurations sc ON sc.section_id = s.id
           WHERE COALESCE(s.is_deleted, FALSE) = FALSE
             AND ($2::int IS NULL OR s.branch_id = $2)
         )
         SELECT
           COUNT(*)::int AS total_sections,
           COUNT(*) FILTER (WHERE is_active = TRUE AND UPPER(COALESCE(status,'ACTIVE')) = 'ACTIVE')::int AS active_sections,
           COUNT(*) FILTER (WHERE ($1::int IS NULL OR academic_year_id = $1))::int AS current_year_sections,
           COALESCE(SUM(allocated_cnt) FILTER (WHERE ($1::int IS NULL OR academic_year_id = $1)), 0)::int AS total_allocated_students,
           COALESCE(SUM(GREATEST(0, max_cap - allocated_cnt)) FILTER (WHERE is_active = TRUE AND ($1::int IS NULL OR academic_year_id = $1)), 0)::int AS available_seats,
           COUNT(*) FILTER (WHERE class_teacher_id IS NOT NULL AND ($1::int IS NULL OR academic_year_id = $1))::int AS assigned_class_teachers,
           COUNT(*) FILTER (WHERE ($1::int IS NULL OR academic_year_id = $1)
             AND (class_teacher_id IS NULL OR (max_cap > 0 AND (allocated_cnt::numeric / max_cap) * 100 >= warn_pct)))::int AS sections_requiring_attention,
           (SELECT COUNT(*)::int FROM student_enrollments se2
            WHERE se2.section_id IS NULL
              AND LOWER(COALESCE(se2.status,'active')) = 'active'
              AND ($1::int IS NULL OR se2.academic_year_id = $1)
              AND ($2::int IS NULL OR se2.branch_id = $2)) AS unallocated_enrolled_count
         FROM scoped`,
        [yearId, bid]
      );

      const sectionsRes = await query(
        `SELECT
           s.id, s.name, s.code, COALESCE(s.display_name, s.name) AS display_name,
           s.branch_id, b.code AS branch_code, b.name AS branch_name,
           s.academic_year_id, ay.name AS academic_year_name,
           s.year_id AS study_level, y.name AS study_year_name,
           s.status, s.is_active, s.classroom_id,
           c.room_number, c.building, c.classroom_name,
           COALESCE(sc.maximum_capacity, s.max_capacity, 60) AS maximum_capacity,
           COALESCE(sc.capacity_warning_threshold, 90) AS capacity_warning_threshold,
           COALESCE(NULLIF(TRIM(CONCAT(fp.first_name, ' ', fp.last_name)), ''), s.class_teacher_name) AS class_teacher_name,
           (SELECT COUNT(*)::int FROM student_enrollments se
            WHERE se.section_id = s.id AND LOWER(COALESCE(se.status,'active')) = 'active') AS student_count
         FROM sections s
         JOIN branches b ON b.id = s.branch_id AND b.is_deleted = FALSE
         LEFT JOIN academic_years ay ON ay.id = s.academic_year_id
         LEFT JOIN years y ON y.id = s.year_id
         LEFT JOIN section_configurations sc ON sc.section_id = s.id
         LEFT JOIN classrooms c ON c.id = s.classroom_id
         LEFT JOIN faculty_profiles fp ON fp.user_id = s.class_teacher_id
         WHERE COALESCE(s.is_deleted, FALSE) = FALSE
           AND ($1::int IS NULL OR s.academic_year_id = $1)
           AND ($2::int IS NULL OR s.branch_id = $2)
         ORDER BY b.display_order ASC, b.code ASC, s.year_id ASC, s.display_order ASC, s.name ASC`,
        [yearId, bid]
      );

      const recentActivityRes = await query(
        `SELECT id, action, entity_type, entity_id, actor_role, new_values, created_at
         FROM audit_logs
         WHERE module = 'sections'
         ORDER BY created_at DESC
         LIMIT 8`
      );

      const enriched = sectionsRes.rows.map((sec) => {
        const cap = Number(sec.maximum_capacity || 60);
        const cnt = Number(sec.student_count || 0);
        return {
          ...sec,
          available_seats: Math.max(0, cap - cnt),
          utilization_pct: cap > 0 ? Number(((cnt / cap) * 100).toFixed(1)) : 0,
        };
      });

      return {
        academicYear: year,
        kpis: kpiRes.rows[0] || {},
        sections: enriched,
        recentActivity: recentActivityRes.rows,
      };
    });
  },

  async listSections({
    academicYearId = null,
    branchId = null,
    status = 'ALL',
    classTeacherId = null,
    capacityFilter = '',
    search = '',
    includeArchived = false,
    page = 1,
    limit = 20,
    sortBy = 'display_order',
    sortOrder = 'ASC',
  } = {}) {
    const safePage = Math.max(1, Number(page) || 1);
    const safeLimit = Math.min(200, Math.max(1, Number(limit) || 20));
    const offset = (safePage - 1) * safeLimit;

    const params = [];
    const where = ['b.is_deleted = FALSE'];

    if (!includeArchived) {
      where.push("COALESCE(s.is_deleted, FALSE) = FALSE AND UPPER(COALESCE(s.status,'ACTIVE')) <> 'ARCHIVED'");
    }
    if (academicYearId) {
      params.push(Number(academicYearId));
      where.push(`s.academic_year_id = $${params.length}`);
    }
    if (branchId) {
      params.push(Number(branchId));
      where.push(`s.branch_id = $${params.length}`);
    }
    if (status && status !== 'ALL') {
      params.push(String(status).toUpperCase());
      where.push(`UPPER(COALESCE(s.status,'ACTIVE')) = $${params.length}`);
    }
    if (classTeacherId) {
      params.push(classTeacherId);
      where.push(`(fp.id::text = $${params.length} OR s.class_teacher_id::text = $${params.length})`);
    }
    if (search) {
      params.push(`%${search.trim()}%`);
      where.push(`(s.name ILIKE $${params.length} OR COALESCE(s.code,'') ILIKE $${params.length} OR b.code ILIKE $${params.length} OR b.name ILIKE $${params.length})`);
    }
    if (capacityFilter === 'full') {
      where.push(`(SELECT COUNT(*) FROM student_enrollments se WHERE se.section_id = s.id AND LOWER(COALESCE(se.status,'active')) = 'active') >= COALESCE(sc.maximum_capacity, s.max_capacity, 60)`);
    } else if (capacityFilter === 'available') {
      where.push(`(SELECT COUNT(*) FROM student_enrollments se WHERE se.section_id = s.id AND LOWER(COALESCE(se.status,'active')) = 'active') < COALESCE(sc.maximum_capacity, s.max_capacity, 60)`);
    } else if (capacityFilter === 'near_full') {
      where.push(`(SELECT COUNT(*) FROM student_enrollments se WHERE se.section_id = s.id AND LOWER(COALESCE(se.status,'active')) = 'active') >= (COALESCE(sc.maximum_capacity, s.max_capacity, 60) * COALESCE(sc.capacity_warning_threshold, 90) / 100.0)`);
    }

    const whereSql = `WHERE ${where.join(' AND ')}`;
    const sortMap = {
      display_order: 'b.display_order ASC, s.display_order ASC, s.name',
      code: 's.code',
      name: 's.name',
      branch: 'b.code',
      capacity: 'maximum_capacity',
      students: 'student_count',
      created_at: 's.created_at',
    };
    const sortCol = sortMap[sortBy] || 'b.display_order ASC, s.display_order ASC, s.name';
    const dir = String(sortOrder).toUpperCase() === 'DESC' ? 'DESC' : 'ASC';

    const countRes = await query(
      `SELECT COUNT(*)::int AS total
       FROM sections s
       JOIN branches b ON b.id = s.branch_id
       LEFT JOIN section_configurations sc ON sc.section_id = s.id
       LEFT JOIN faculty_profiles fp ON fp.user_id = s.class_teacher_id
       ${whereSql}`,
      params
    );

    const dataParams = [...params, safeLimit, offset];
    const rowsRes = await query(
      `SELECT
         s.*, b.code AS branch_code, b.name AS branch_name,
         ay.name AS academic_year_name, ay.code AS academic_year_code,
         y.name AS study_year_name,
         c.room_number, c.building, c.classroom_name, c.capacity AS room_capacity,
         COALESCE(sc.maximum_capacity, s.max_capacity, 60) AS maximum_capacity,
         COALESCE(sc.minimum_enrollment_target, 0) AS minimum_enrollment_target,
         COALESCE(sc.admission_seat_capacity, s.max_capacity, 60) AS admission_seat_capacity,
         COALESCE(sc.reserved_seat_capacity, 0) AS reserved_seat_capacity,
         COALESCE(sc.capacity_warning_threshold, 90) AS capacity_warning_threshold,
         fp.id AS class_teacher_profile_id,
         COALESCE(NULLIF(TRIM(CONCAT(fp.first_name, ' ', fp.last_name)), ''), s.class_teacher_name) AS resolved_teacher_name,
         (SELECT COUNT(*)::int FROM student_enrollments se
          WHERE se.section_id = s.id AND LOWER(COALESCE(se.status,'active')) = 'active') AS student_count,
         (SELECT COUNT(*)::int FROM section_subject_assignments ssa
          WHERE ssa.section_id = s.id AND ssa.status = 'ACTIVE') AS subject_count
       FROM sections s
       JOIN branches b ON b.id = s.branch_id
       LEFT JOIN academic_years ay ON ay.id = s.academic_year_id
       LEFT JOIN years y ON y.id = s.year_id
       LEFT JOIN section_configurations sc ON sc.section_id = s.id
       LEFT JOIN classrooms c ON c.id = s.classroom_id
       LEFT JOIN faculty_profiles fp ON fp.user_id = s.class_teacher_id
       ${whereSql}
       ORDER BY ${sortCol} ${dir}, s.id ASC
       LIMIT $${dataParams.length - 1} OFFSET $${dataParams.length}`,
      dataParams
    );

    return {
      sections: rowsRes.rows.map((s) => {
        const cap = Number(s.maximum_capacity || 60);
        const cnt = Number(s.student_count || 0);
        return {
          ...s,
          class_teacher_name: s.resolved_teacher_name || null,
          available_seats: Math.max(0, cap - cnt),
          utilization_pct: cap > 0 ? Number(((cnt / cap) * 100).toFixed(1)) : 0,
        };
      }),
      pagination: {
        page: safePage,
        limit: safeLimit,
        total: countRes.rows[0]?.total || 0,
        totalPages: Math.max(1, Math.ceil((countRes.rows[0]?.total || 0) / safeLimit)),
      },
    };
  },

  async listArchivedSections() {
    const res = await query(
      `SELECT s.*, b.code AS branch_code, b.name AS branch_name, ay.name AS academic_year_name,
              (SELECT COUNT(*)::int FROM student_enrollments se WHERE se.section_id = s.id) AS historical_students,
              (SELECT COUNT(*)::int FROM attendance_sessions ats WHERE ats.section_id = s.id) AS historical_attendance_sessions
       FROM sections s
       JOIN branches b ON b.id = s.branch_id
       LEFT JOIN academic_years ay ON ay.id = s.academic_year_id
       WHERE COALESCE(s.is_deleted, FALSE) = TRUE OR UPPER(COALESCE(s.status,'')) = 'ARCHIVED'
       ORDER BY COALESCE(s.archived_at, s.updated_at) DESC`
    );
    return res.rows;
  },

  async getReferenceOptions() {
    const [yearsRes, branchesRes, studyYearsRes, facultyRes, classroomsRes, subjectsRes, settingsRes, customFieldsRes] =
      await Promise.all([
        query('SELECT id, name, code, status, is_current FROM academic_years WHERE COALESCE(is_archived, FALSE) = FALSE ORDER BY is_current DESC, id DESC'),
        query('SELECT id, code, name, is_active, status FROM branches WHERE is_deleted = FALSE ORDER BY display_order ASC, id ASC'),
        query('SELECT id, name, year_number FROM years WHERE is_active = TRUE ORDER BY year_number ASC'),
        query(
          `SELECT fp.id, fp.user_id, fp.employee_code, fp.designation, fp.department_id,
                  fp.contact_phone, fp.is_active, TRIM(CONCAT(fp.first_name, ' ', fp.last_name)) AS full_name,
                  d.name AS department_name,
                  (SELECT COUNT(*)::int FROM section_teacher_assignments sta WHERE sta.faculty_id = fp.id AND sta.status = 'ACTIVE') AS active_section_roles
           FROM faculty_profiles fp
           LEFT JOIN departments d ON d.id = fp.department_id
           ORDER BY fp.is_active DESC, fp.first_name ASC`
        ),
        query('SELECT id, room_number, building, floor, classroom_name, capacity, room_type, facilities_json, status, is_active FROM classrooms WHERE is_active = TRUE ORDER BY room_number ASC'),
        query('SELECT id, code, name, branch_id, year_id, is_practical, credits, weekly_hours FROM subjects WHERE is_active = TRUE ORDER BY name ASC'),
        query('SELECT * FROM section_settings ORDER BY id ASC LIMIT 1'),
        query('SELECT * FROM section_custom_fields WHERE is_active = TRUE ORDER BY display_order ASC, created_at ASC'),
      ]);

    return {
      academicYears: yearsRes.rows,
      branches: branchesRes.rows,
      studyYears: studyYearsRes.rows,
      faculty: facultyRes.rows,
      classrooms: classroomsRes.rows,
      subjects: subjectsRes.rows,
      settings: settingsRes.rows[0] || null,
      customFields: customFieldsRes.rows,
    };
  },

  async createSectionWizard(payload, actor) {
    return withTransaction(async (client) => {
      const year = await resolveAcademicYear(client, payload.academicYearId);
      const branchRes = await client.query('SELECT * FROM branches WHERE id = $1 AND is_deleted = FALSE', [payload.branchId]);
      if (!branchRes.rows.length) {
        throw ApiError.notFound('Target branch not found or archived', 'BRANCH_NOT_FOUND');
      }
      const branch = branchRes.rows[0];

      // Check branch availability in selected academic year
      const bycRes = await client.query(
        'SELECT is_available FROM branch_year_configurations WHERE branch_id = $1 AND academic_year_id = $2',
        [branch.id, year.id]
      );
      if (bycRes.rows.length && bycRes.rows[0].is_available === false) {
        throw ApiError.badRequest(
          `Branch "${branch.code}" is disabled in Academic Year ${year.name}. Enable it in Branch Management first.`,
          'BRANCH_DISABLED_IN_YEAR'
        );
      }

      const cleanName = payload.sectionName.trim();
      const cleanCode = payload.sectionCode.trim().toUpperCase();
      const institutionId = Number(payload.institutionId || branch.institution_id || 1);

      const dupCode = await client.query(
        `SELECT id FROM sections
         WHERE COALESCE(institution_id, 1) = $1
           AND COALESCE(academic_year_id, 0) = $2
           AND UPPER(TRIM(code)) = $3
           AND COALESCE(is_deleted, FALSE) = FALSE`,
        [institutionId, year.id, cleanCode]
      );
      if (dupCode.rows.length) {
        throw ApiError.conflict(`Section code "${cleanCode}" already exists in Academic Year ${year.name}`, 'DUPLICATE_SECTION_CODE');
      }

      const dupName = await client.query(
        `SELECT id FROM sections
         WHERE branch_id = $1 AND COALESCE(academic_year_id, 0) = $2
           AND COALESCE(year_id, 1) = $3 AND LOWER(TRIM(name)) = LOWER($4)
           AND COALESCE(is_deleted, FALSE) = FALSE`,
        [branch.id, year.id, Number(payload.studyLevel || 1), cleanName]
      );
      if (dupName.rows.length) {
        throw ApiError.conflict(`Section "${cleanName}" already exists in ${branch.code} (${year.name})`, 'DUPLICATE_SECTION_NAME');
      }

      if (payload.reservedSeatCapacity > payload.maximumCapacity) {
        throw ApiError.badRequest('Reserved seat capacity cannot exceed maximum capacity');
      }

      // Resolve primary class teacher if provided
      let ctProfile = null;
      if (payload.classTeacherId) {
        const fp = await client.query(
          "SELECT id, user_id, is_active, TRIM(CONCAT(first_name, ' ', last_name)) AS full_name FROM faculty_profiles WHERE id = $1",
          [payload.classTeacherId]
        );
        if (!fp.rows.length) throw ApiError.notFound('Selected Class Teacher not found');
        if (fp.rows[0].is_active === false) throw ApiError.badRequest('Inactive faculty cannot be assigned as Class Teacher');
        ctProfile = fp.rows[0];
      }

      // Validate classroom conflict if selected
      if (payload.classroomId) {
        const roomCheck = await client.query('SELECT id, room_number, is_active FROM classrooms WHERE id = $1', [payload.classroomId]);
        if (!roomCheck.rows.length) throw ApiError.notFound('Selected classroom not found');
        const activeRoomUse = await client.query(
          `SELECT sca.section_id, s.code AS section_code
           FROM section_classroom_assignments sca
           JOIN sections s ON s.id = sca.section_id
           WHERE sca.classroom_id = $1 AND sca.academic_year_id = $2 AND sca.status = 'ACTIVE'`,
          [payload.classroomId, year.id]
        );
        if (activeRoomUse.rows.length && !payload.allowClassroomOverride) {
          throw ApiError.conflict(
            `Classroom "${roomCheck.rows[0].room_number}" is already assigned to section "${activeRoomUse.rows[0].section_code}" in ${year.name}. Enable conflict override if intentionally sharing across shifts.`,
            'CLASSROOM_CONFLICT'
          );
        }
      }

      const isActive = payload.status === 'ACTIVE';
      const secIns = await client.query(
        `INSERT INTO sections (
           institution_id, branch_id, academic_year_id, year_id,
           name, code, display_name, description, display_order,
           max_capacity, classroom_id, class_teacher_id, class_teacher_name,
           is_active, status, created_by, updated_by
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$16)
         RETURNING *`,
        [
          institutionId,
          branch.id,
          year.id,
          Number(payload.studyLevel || 1),
          cleanName,
          cleanCode,
          (payload.displayName || cleanName).trim(),
          payload.description || '',
          Number(payload.displayOrder || 0),
          Number(payload.maximumCapacity || 60),
          payload.classroomId || null,
          ctProfile?.user_id || null,
          ctProfile?.full_name || null,
          isActive,
          payload.status || 'ACTIVE',
          actor?.id || null,
        ]
      );
      const section = secIns.rows[0];

      // Section Configuration
      await client.query(
        `INSERT INTO section_configurations (
           section_id, maximum_capacity, minimum_enrollment_target,
           admission_seat_capacity, reserved_seat_capacity, capacity_warning_threshold
         ) VALUES ($1,$2,$3,$4,$5,$6)`,
        [
          section.id,
          Number(payload.maximumCapacity || 60),
          Number(payload.minimumEnrollmentTarget || 0),
          Number(payload.admissionSeatCapacity || payload.maximumCapacity || 60),
          Number(payload.reservedSeatCapacity || 0),
          Number(payload.capacityWarningThreshold || 90),
        ]
      );

      // Keep branch_sections & academic_year_sections synced
      await syncSectionAcrossTables(client, {
        sectionId: section.id,
        branchId: branch.id,
        academicYearId: year.id,
        yearId: Number(payload.studyLevel || 1),
        sectionName: cleanName,
        sectionCode: cleanCode,
        capacity: Number(payload.maximumCapacity || 60),
        classroomId: payload.classroomId || null,
        classTeacherProfileId: ctProfile?.id || null,
        classTeacherUserId: ctProfile?.user_id || null,
        classTeacherName: ctProfile?.full_name || null,
        isActive,
        status: payload.status || 'ACTIVE',
        actorId: actor?.id || null,
      });

      // Step 3: Optional Faculty Assignments
      const teacherPairs = [
        { type: 'CLASS_TEACHER', facultyId: payload.classTeacherId },
        { type: 'ASSISTANT_TEACHER', facultyId: payload.assistantTeacherId },
        { type: 'SECTION_COORDINATOR', facultyId: payload.coordinatorId },
      ];
      for (const tp of teacherPairs) {
        if (!tp.facultyId) continue;
        await client.query(
          `INSERT INTO section_teacher_assignments (
             section_id, faculty_id, academic_year_id, assignment_type, status, assigned_by, remarks
           ) VALUES ($1,$2,$3,$4,'ACTIVE',$5,'Assigned during section creation')`,
          [section.id, tp.facultyId, year.id, tp.type, actor?.id || null]
        );
      }

      // Step 4: Classroom Assignment record
      if (payload.classroomId) {
        await client.query(
          `INSERT INTO section_classroom_assignments (
             section_id, classroom_id, academic_year_id, status, assigned_by, notes
           ) VALUES ($1,$2,$3,'ACTIVE',$4,'Assigned during section creation')`,
          [section.id, payload.classroomId, year.id, actor?.id || null]
        );
      }

      // Step 5: Subject Assignments
      for (const sub of payload.subjects || []) {
        await client.query(
          `INSERT INTO section_subject_assignments (
             section_id, subject_id, academic_year_id, faculty_id, is_compulsory, display_order, status, created_by
           ) VALUES ($1,$2,$3,$4,$5,$6,'ACTIVE',$7)
           ON CONFLICT (section_id, subject_id, academic_year_id) WHERE status = 'ACTIVE' DO NOTHING`,
          [
            section.id,
            Number(sub.subjectId),
            year.id,
            sub.facultyId || null,
            sub.isCompulsory !== false,
            Number(sub.displayOrder || 0),
            actor?.id || null,
          ]
        );
      }

      // Step 6: Roll Sequence & Custom Field Values
      const rollPrefix = (payload.rollPrefix || `${branch.code}-${cleanName.replace(/\s+/g, '')}`).trim().toUpperCase();
      await client.query(
        `INSERT INTO section_roll_number_sequences (
           institution_id, academic_year_id, branch_id, section_id, prefix, separator, start_number, next_number, number_padding
         ) VALUES ($1,$2,$3,$4,$5,$6,1,1,$7)
         ON CONFLICT (section_id, academic_year_id) DO NOTHING`,
        [institutionId, year.id, branch.id, section.id, rollPrefix, payload.rollSeparator || '-', Number(payload.rollPadding || 3)]
      );

      for (const [fieldId, val] of Object.entries(payload.customValues || {})) {
        await client.query(
          `INSERT INTO section_custom_field_values (section_id, custom_field_id, value, updated_by)
           VALUES ($1,$2,$3,$4)
           ON CONFLICT (section_id, custom_field_id) DO UPDATE SET value = EXCLUDED.value, updated_by = EXCLUDED.updated_by`,
          [section.id, fieldId, JSON.stringify({ value: val }), actor?.id || null]
        );
      }

      await client.query(
        `INSERT INTO section_capacity_history (section_id, previous_capacity, new_capacity, allocated_at_change, reason, changed_by, changed_by_name)
         VALUES ($1,0,$2,0,'Initial section capacity configured',$3,$4)`,
        [section.id, Number(payload.maximumCapacity || 60), actor?.id || null, actor?.name || actor?.email || 'Chairman']
      );

      await AuditRepository.record({
        userId: actor?.id,
        actorName: actor?.name || actor?.email,
        actorRole: actor?.role,
        action: 'SECTION_CREATED',
        module: 'sections',
        entityType: 'SECTION',
        entityId: section.id,
        newValues: { code: cleanCode, name: cleanName, branchId: branch.id, academicYearId: year.id },
        reason: 'Created via Section Creation Wizard',
        client,
      });

      invalidateSectionCaches();
      return section;
    });
  },

  async getSectionSummary(sectionId) {
    const section = await ensureSectionExists(null, sectionId);
    const [allocatedCount, teachersRes, subjectsCountRes, customValsRes, attRes, upcomingExamRes] = await Promise.all([
      getSectionActiveStudentCount(null, section.id, section.academic_year_id),
      query(
        `SELECT sta.*, fp.employee_code, fp.designation, TRIM(CONCAT(fp.first_name,' ',fp.last_name)) AS faculty_name
         FROM section_teacher_assignments sta
         JOIN faculty_profiles fp ON fp.id = sta.faculty_id
         WHERE sta.section_id = $1 AND sta.status = 'ACTIVE'
         ORDER BY sta.assignment_type ASC`,
        [section.id]
      ),
      query("SELECT COUNT(*)::int AS cnt FROM section_subject_assignments WHERE section_id = $1 AND status = 'ACTIVE'", [section.id]),
      query(
        `SELECT scf.id AS custom_field_id, scf.field_key, scf.field_name, scf.field_type, scf.options, scfv.value
         FROM section_custom_fields scf
         LEFT JOIN section_custom_field_values scfv ON scfv.custom_field_id = scf.id AND scfv.section_id = $1
         WHERE scf.is_active = TRUE
         ORDER BY scf.display_order ASC, scf.created_at ASC`,
        [section.id]
      ),
      query(
        `SELECT CASE WHEN COUNT(ar.id) > 0
           THEN ROUND((COUNT(ar.id) FILTER (WHERE LOWER(ar.status) IN ('present','late'))::numeric / COUNT(ar.id)) * 100, 1)
           ELSE 0 END AS attendance_avg
         FROM attendance_sessions ats
         JOIN attendance_records ar ON ar.session_id = ats.id
         WHERE ats.section_id = $1`,
        [section.id]
      ),
      query(
        `SELECT COUNT(DISTINCT ex.id)::int AS upcoming_exams
         FROM examinations ex
         JOIN examination_subjects es ON es.examination_id = ex.id
         WHERE (es.section_id = $1 OR (es.section_id IS NULL AND es.branch_id = $2))
           AND COALESCE(ex.start_date, CURRENT_DATE) >= CURRENT_DATE`,
        [section.id, section.branch_id]
      ),
    ]);

    const maxCap = Number(section.maximum_capacity ?? section.max_capacity ?? 60);
    return {
      section,
      metrics: {
        allocatedStudents: allocatedCount,
        maximumCapacity: maxCap,
        availableSeats: Math.max(0, maxCap - allocatedCount),
        utilizationPct: maxCap > 0 ? Number(((allocatedCount / maxCap) * 100).toFixed(1)) : 0,
        subjectsCount: subjectsCountRes.rows[0]?.cnt || 0,
        attendanceAveragePct: Number(attRes.rows[0]?.attendance_avg || 0),
        upcomingExaminationsCount: upcomingExamRes.rows[0]?.upcoming_exams || 0,
        needsClassTeacher: !section.class_teacher_id,
      },
      activeTeachers: teachersRes.rows,
      customFields: customValsRes.rows,
    };
  },

  async updateSection(sectionId, payload, actor) {
    return withTransaction(async (client) => {
      const existing = await ensureSectionExists(client, sectionId, { allowArchived: false });
      const updates = [];
      const params = [];
      const push = (col, val) => {
        params.push(val);
        updates.push(`${col} = $${params.length}`);
      };

      if (payload.sectionCode !== undefined && payload.sectionCode.trim().toUpperCase() !== existing.code) {
        const cleanCode = payload.sectionCode.trim().toUpperCase();
        const dup = await client.query(
          `SELECT id FROM sections
           WHERE COALESCE(institution_id, 1) = $1 AND COALESCE(academic_year_id, 0) = $2
             AND UPPER(TRIM(code)) = $3 AND id <> $4 AND COALESCE(is_deleted, FALSE) = FALSE`,
          [existing.institution_id || 1, existing.academic_year_id || 0, cleanCode, existing.id]
        );
        if (dup.rows.length) throw ApiError.conflict(`Section code "${cleanCode}" already exists`, 'DUPLICATE_SECTION_CODE');
        push('code', cleanCode);
      }

      if (payload.sectionName !== undefined) push('name', payload.sectionName.trim());
      if (payload.displayName !== undefined) push('display_name', payload.displayName.trim());
      if (payload.description !== undefined) push('description', payload.description);
      if (payload.studyLevel !== undefined) push('year_id', Number(payload.studyLevel));
      if (payload.displayOrder !== undefined) push('display_order', Number(payload.displayOrder));
      if (payload.status !== undefined) {
        push('status', payload.status);
        push('is_active', payload.status === 'ACTIVE');
      }
      push('updated_by', actor?.id || null);

      params.push(existing.id);
      const updRes = await client.query(`UPDATE sections SET ${updates.join(', ')} WHERE id = $${params.length} RETURNING *`, params);
      const updated = updRes.rows[0];

      await syncSectionAcrossTables(client, {
        sectionId: updated.id,
        branchId: updated.branch_id,
        academicYearId: updated.academic_year_id,
        yearId: updated.year_id,
        sectionName: updated.name,
        sectionCode: updated.code,
        capacity: updated.max_capacity,
        classroomId: updated.classroom_id,
        isActive: updated.is_active,
        status: updated.status,
        actorId: actor?.id || null,
      });

      await AuditRepository.record({
        userId: actor?.id,
        actorName: actor?.name || actor?.email,
        actorRole: actor?.role,
        action: 'SECTION_UPDATED',
        module: 'sections',
        entityType: 'SECTION',
        entityId: updated.id,
        previousValues: { name: existing.name, code: existing.code, status: existing.status },
        newValues: payload,
        reason: payload.reason || 'Section metadata updated',
        client,
      });

      invalidateSectionCaches();
      return updated;
    });
  },

  async changeLifecycle(sectionId, targetStatus, { reason = '', actor }) {
    return withTransaction(async (client) => {
      const existing = await ensureSectionExists(client, sectionId, { allowArchived: true });
      const activeCnt = await getSectionActiveStudentCount(client, existing.id, existing.academic_year_id);

      let res;
      if (targetStatus === 'ARCHIVED') {
        res = await client.query(
          `UPDATE sections SET status = 'ARCHIVED', is_active = FALSE, is_deleted = TRUE, archived_at = CURRENT_TIMESTAMP, updated_by = $2
           WHERE id = $1 RETURNING *`,
          [existing.id, actor?.id || null]
        );
      } else {
        const nextStatus = targetStatus === 'INACTIVE' ? 'INACTIVE' : 'ACTIVE';
        const nextActive = nextStatus === 'ACTIVE';
        res = await client.query(
          `UPDATE sections SET status = $2, is_active = $3, is_deleted = FALSE, archived_at = NULL, updated_by = $4
           WHERE id = $1 RETURNING *`,
          [existing.id, nextStatus, nextActive, actor?.id || null]
        );
      }

      const sec = res.rows[0];
      await syncSectionAcrossTables(client, {
        sectionId: sec.id,
        branchId: sec.branch_id,
        academicYearId: sec.academic_year_id,
        yearId: sec.year_id,
        sectionName: sec.name,
        sectionCode: sec.code,
        capacity: sec.max_capacity,
        isActive: sec.is_active,
        status: sec.status,
        actorId: actor?.id || null,
      });

      await AuditRepository.record({
        userId: actor?.id,
        actorName: actor?.name || actor?.email,
        actorRole: actor?.role,
        action: `SECTION_${targetStatus}`,
        module: 'sections',
        entityType: 'SECTION',
        entityId: sec.id,
        previousValues: { status: existing.status, activeStudents: activeCnt },
        newValues: { status: sec.status },
        reason: reason || `Section status changed to ${targetStatus}`,
        client,
      });

      invalidateSectionCaches();
      return { section: sec, historicalStudentsPreserved: activeCnt };
    });
  },

  async getSectionCapacity(sectionId) {
    const sec = await ensureSectionExists(null, sectionId);
    const allocated = await getSectionActiveStudentCount(null, sec.id, sec.academic_year_id);
    const histRes = await query(
      'SELECT * FROM section_capacity_history WHERE section_id = $1 ORDER BY changed_at DESC LIMIT 30',
      [sec.id]
    );
    const maxCap = Number(sec.maximum_capacity ?? sec.max_capacity ?? 60);
    return {
      sectionId: sec.id,
      sectionCode: sec.code,
      sectionName: sec.name,
      branchCode: sec.branch_code,
      academicYearName: sec.academic_year_name,
      maximumCapacity: maxCap,
      minimumEnrollmentTarget: Number(sec.minimum_enrollment_target || 0),
      admissionSeatCapacity: Number(sec.admission_seat_capacity ?? maxCap),
      reservedSeatCapacity: Number(sec.reserved_seat_capacity || 0),
      warningThreshold: Number(sec.capacity_warning_threshold || 90),
      allocatedStudents: allocated,
      availableSeats: Math.max(0, maxCap - allocated),
      utilizationPct: maxCap > 0 ? Number(((allocated / maxCap) * 100).toFixed(1)) : 0,
      history: histRes.rows,
    };
  },

  async updateCapacity(sectionId, payload, actor) {
    return withTransaction(async (client) => {
      const sec = await ensureSectionExists(client, sectionId, { allowArchived: false });
      const allocated = await getSectionActiveStudentCount(client, sec.id, sec.academic_year_id);
      const nextCap = Number(payload.maximumCapacity);

      if (payload.reservedSeatCapacity > nextCap) {
        throw ApiError.badRequest('Reserved seat capacity cannot exceed maximum capacity');
      }

      if (nextCap < allocated && !payload.overrideBelowAllocation) {
        throw ApiError.conflict(
          `Requested capacity (${nextCap}) is below active allocated student count (${allocated}). Enable explicit override with reason to update without removing students.`,
          'CAPACITY_BELOW_ALLOCATION',
          { allocated, requestedCapacity: nextCap }
        );
      }

      const prevCap = Number(sec.maximum_capacity ?? sec.max_capacity ?? 60);
      await client.query(
        `INSERT INTO section_configurations (
           section_id, maximum_capacity, minimum_enrollment_target,
           admission_seat_capacity, reserved_seat_capacity, capacity_warning_threshold
         ) VALUES ($1,$2,$3,$4,$5,$6)
         ON CONFLICT (section_id) DO UPDATE SET
           maximum_capacity = EXCLUDED.maximum_capacity,
           minimum_enrollment_target = EXCLUDED.minimum_enrollment_target,
           admission_seat_capacity = EXCLUDED.admission_seat_capacity,
           reserved_seat_capacity = EXCLUDED.reserved_seat_capacity,
           capacity_warning_threshold = EXCLUDED.capacity_warning_threshold`,
        [
          sec.id,
          nextCap,
          Number(payload.minimumEnrollmentTarget || 0),
          Number(payload.admissionSeatCapacity ?? nextCap),
          Number(payload.reservedSeatCapacity || 0),
          Number(payload.capacityWarningThreshold || 90),
        ]
      );

      await client.query('UPDATE sections SET max_capacity = $2, updated_by = $3 WHERE id = $1', [sec.id, nextCap, actor?.id || null]);
      await syncSectionAcrossTables(client, {
        sectionId: sec.id,
        branchId: sec.branch_id,
        academicYearId: sec.academic_year_id,
        yearId: sec.year_id,
        sectionName: sec.name,
        sectionCode: sec.code,
        capacity: nextCap,
        isActive: sec.is_active,
        status: sec.status,
        actorId: actor?.id || null,
      });

      const histRes = await client.query(
        `INSERT INTO section_capacity_history (
           section_id, previous_capacity, new_capacity, allocated_at_change,
           override_below_allocation, reason, changed_by, changed_by_name
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
        [
          sec.id,
          prevCap,
          nextCap,
          allocated,
          Boolean(nextCap < allocated && payload.overrideBelowAllocation),
          payload.reason,
          actor?.id || null,
          actor?.name || actor?.email || 'Chairman',
        ]
      );

      await AuditRepository.record({
        userId: actor?.id,
        actorName: actor?.name || actor?.email,
        actorRole: actor?.role,
        action: 'SECTION_CAPACITY_UPDATED',
        module: 'sections',
        entityType: 'SECTION_CAPACITY',
        entityId: sec.id,
        previousValues: { maximumCapacity: prevCap },
        newValues: { maximumCapacity: nextCap, allocated },
        reason: payload.reason,
        client,
      });

      invalidateSectionCaches();
      return {
        history: histRes.rows[0],
        allocatedStudents: allocated,
        availableSeats: Math.max(0, nextCap - allocated),
      };
    });
  },

  // ------------------ Custom Fields & Settings ------------------
  async listCustomFields() {
    const res = await query('SELECT * FROM section_custom_fields ORDER BY display_order ASC, created_at ASC');
    return res.rows;
  },

  async createCustomField(payload, actor) {
    const cleanKey = payload.fieldKey.trim().toLowerCase();
    if (PROTECTED_SECTION_KEYS.has(cleanKey)) {
      throw ApiError.badRequest(`Field key "${cleanKey}" is a protected core column name`, 'PROTECTED_FIELD_KEY');
    }
    const res = await query(
      `INSERT INTO section_custom_fields (
         institution_id, field_name, field_key, field_type, placeholder, help_text,
         is_required, options, display_order, is_active, created_by
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING *`,
      [
        Number(payload.institutionId || 1),
        payload.fieldName.trim(),
        cleanKey,
        payload.fieldType || 'text',
        payload.placeholder || '',
        payload.helpText || '',
        Boolean(payload.isRequired),
        JSON.stringify(payload.options || []),
        Number(payload.displayOrder || 0),
        payload.isActive !== false,
        actor?.id || null,
      ]
    );
    invalidateSectionCaches();
    return res.rows[0];
  },

  async updateCustomField(fieldId, payload) {
    const cur = await query('SELECT * FROM section_custom_fields WHERE id = $1', [fieldId]);
    if (!cur.rows.length) throw ApiError.notFound('Custom field not found');
    const res = await query(
      `UPDATE section_custom_fields
       SET field_name = COALESCE($2, field_name),
           field_type = COALESCE($3, field_type),
           placeholder = COALESCE($4, placeholder),
           help_text = COALESCE($5, help_text),
           is_required = COALESCE($6, is_required),
           options = COALESCE($7, options),
           display_order = COALESCE($8, display_order),
           is_active = COALESCE($9, is_active)
       WHERE id = $1 RETURNING *`,
      [
        fieldId,
        payload.fieldName ?? null,
        payload.fieldType ?? null,
        payload.placeholder ?? null,
        payload.helpText ?? null,
        payload.isRequired ?? null,
        payload.options ? JSON.stringify(payload.options) : null,
        payload.displayOrder ?? null,
        payload.isActive ?? null,
      ]
    );
    invalidateSectionCaches();
    return res.rows[0];
  },

  async saveCustomFieldValues(sectionId, payload, actor) {
    await ensureSectionExists(null, sectionId, { allowArchived: false });
    return withTransaction(async (client) => {
      const saved = [];
      for (const [fieldId, val] of Object.entries(payload.values || {})) {
        const fCheck = await client.query('SELECT id, field_name, is_required FROM section_custom_fields WHERE id = $1 AND is_active = TRUE', [fieldId]);
        if (!fCheck.rows.length) continue;
        if (fCheck.rows[0].is_required && (val === '' || val === null || val === undefined)) {
          throw ApiError.badRequest(`Custom field "${fCheck.rows[0].field_name}" is required`);
        }
        const res = await client.query(
          `INSERT INTO section_custom_field_values (section_id, custom_field_id, value, updated_by)
           VALUES ($1,$2,$3,$4)
           ON CONFLICT (section_id, custom_field_id)
           DO UPDATE SET value = EXCLUDED.value, updated_by = EXCLUDED.updated_by
           RETURNING *`,
          [Number(sectionId), fieldId, JSON.stringify({ value: val }), actor?.id || null]
        );
        saved.push(res.rows[0]);
      }
      invalidateSectionCaches();
      return saved;
    });
  },

  async getSettings() {
    const res = await query('SELECT * FROM section_settings ORDER BY id ASC LIMIT 1');
    return res.rows[0] || null;
  },

  async updateSettings(payload, actor) {
    const res = await query(
      `INSERT INTO section_settings (
         institution_id, default_max_capacity, default_warning_threshold,
         require_transfer_approval, auto_generate_roll_on_allocation,
         prevent_classroom_conflict, preserve_roll_on_transfer, updated_by
       ) VALUES (1,$1,$2,$3,$4,$5,$6,$7)
       ON CONFLICT (institution_id) DO UPDATE SET
         default_max_capacity = EXCLUDED.default_max_capacity,
         default_warning_threshold = EXCLUDED.default_warning_threshold,
         require_transfer_approval = EXCLUDED.require_transfer_approval,
         auto_generate_roll_on_allocation = EXCLUDED.auto_generate_roll_on_allocation,
         prevent_classroom_conflict = EXCLUDED.prevent_classroom_conflict,
         preserve_roll_on_transfer = EXCLUDED.preserve_roll_on_transfer,
         updated_by = EXCLUDED.updated_by
       RETURNING *`,
      [
        Number(payload.defaultMaxCapacity || 60),
        Number(payload.defaultWarningThreshold || 90),
        Boolean(payload.requireTransferApproval),
        Boolean(payload.autoGenerateRollOnAllocation),
        Boolean(payload.preventClassroomConflict),
        Boolean(payload.preserveRollOnTransfer),
        actor?.id || null,
      ]
    );
    invalidateSectionCaches();
    return res.rows[0];
  },
};
