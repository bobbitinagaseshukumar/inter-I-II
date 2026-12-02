import { query, withTransaction } from '../../database/index.js';
import { ApiError } from '../../utils/apiError.js';
import { AuditRepository } from '../../repositories/index.js';
import {
  invalidateSectionCaches,
  resolveAcademicYear,
  ensureSectionExists,
  syncSectionAcrossTables,
} from './sectionHelpers.js';

export const SectionResourcesService = {
  // ------------------ Teacher Assignments ------------------
  async listSectionTeachers(sectionId = null, { academicYearId = null } = {}) {
    const params = [];
    const where = ['1=1'];
    if (sectionId) {
      params.push(Number(sectionId));
      where.push(`sta.section_id = $${params.length}`);
    }
    if (academicYearId) {
      params.push(Number(academicYearId));
      where.push(`sta.academic_year_id = $${params.length}`);
    }

    const res = await query(
      `SELECT sta.*, s.code AS section_code, s.name AS section_name, b.code AS branch_code,
              ay.name AS academic_year_name,
              fp.employee_code, fp.designation, fp.contact_phone,
              TRIM(CONCAT(fp.first_name, ' ', fp.last_name)) AS faculty_name,
              d.name AS department_name
       FROM section_teacher_assignments sta
       JOIN sections s ON s.id = sta.section_id
       JOIN branches b ON b.id = s.branch_id
       JOIN faculty_profiles fp ON fp.id = sta.faculty_id
       LEFT JOIN departments d ON d.id = fp.department_id
       LEFT JOIN academic_years ay ON ay.id = sta.academic_year_id
       WHERE ${where.join(' AND ')}
       ORDER BY sta.status = 'ACTIVE' DESC, sta.assignment_type ASC, sta.created_at DESC`,
      params
    );
    return res.rows;
  },

  async assignSectionTeacher(sectionId, payload, actor) {
    return withTransaction(async (client) => {
      const sec = await ensureSectionExists(client, sectionId, { allowArchived: false });
      const yearId = Number(payload.academicYearId || sec.academic_year_id);

      const fpRes = await client.query(
        "SELECT id, user_id, is_active, TRIM(CONCAT(first_name,' ',last_name)) AS full_name FROM faculty_profiles WHERE id = $1",
        [payload.facultyId]
      );
      if (!fpRes.rows.length) throw ApiError.notFound('Faculty profile not found');
      if (fpRes.rows[0].is_active === false) {
        throw ApiError.badRequest('Inactive faculty account cannot be assigned to a section');
      }
      const faculty = fpRes.rows[0];

      // Replace previous active primary CLASS_TEACHER cleanly without deleting history
      if (payload.assignmentType === 'CLASS_TEACHER') {
        await client.query(
          `UPDATE section_teacher_assignments
           SET status = 'REPLACED', effective_until = COALESCE(effective_until, CURRENT_DATE)
           WHERE section_id = $1 AND academic_year_id = $2 AND assignment_type = 'CLASS_TEACHER' AND status = 'ACTIVE'`,
          [sec.id, yearId]
        );
      } else {
        // Prevent exact active duplicate for Assistant/Coordinator
        const dup = await client.query(
          `SELECT id FROM section_teacher_assignments
           WHERE section_id = $1 AND academic_year_id = $2 AND faculty_id = $3
             AND assignment_type = $4 AND status = 'ACTIVE'`,
          [sec.id, yearId, faculty.id, payload.assignmentType]
        );
        if (dup.rows.length) {
          throw ApiError.conflict(`Faculty already holds active "${payload.assignmentType}" role in this section`);
        }
      }

      const insRes = await client.query(
        `INSERT INTO section_teacher_assignments (
           section_id, faculty_id, academic_year_id, assignment_type,
           effective_from, effective_until, status, assigned_by, remarks
         ) VALUES ($1,$2,$3,$4,COALESCE($5::date, CURRENT_DATE),$6,'ACTIVE',$7,$8) RETURNING *`,
        [
          sec.id,
          faculty.id,
          yearId,
          payload.assignmentType,
          payload.effectiveFrom || null,
          payload.effectiveUntil || null,
          actor?.id || null,
          payload.remarks || 'Assigned via Section Management',
        ]
      );

      if (payload.assignmentType === 'CLASS_TEACHER') {
        await client.query(
          'UPDATE sections SET class_teacher_id = $2, class_teacher_name = $3, updated_by = $4 WHERE id = $1',
          [sec.id, faculty.user_id || null, faculty.full_name, actor?.id || null]
        );
        await syncSectionAcrossTables(client, {
          sectionId: sec.id,
          branchId: sec.branch_id,
          academicYearId: yearId,
          yearId: sec.year_id,
          sectionName: sec.name,
          sectionCode: sec.code,
          capacity: sec.max_capacity,
          classroomId: sec.classroom_id,
          classTeacherProfileId: faculty.id,
          classTeacherUserId: faculty.user_id,
          classTeacherName: faculty.full_name,
          isActive: sec.is_active,
          status: sec.status,
          actorId: actor?.id || null,
        });
      }

      await AuditRepository.record({
        userId: actor?.id,
        actorName: actor?.name || actor?.email,
        actorRole: actor?.role,
        action: 'SECTION_TEACHER_ASSIGNED',
        module: 'sections',
        entityType: 'SECTION_TEACHER',
        entityId: sec.id,
        newValues: { facultyId: faculty.id, facultyName: faculty.full_name, assignmentType: payload.assignmentType },
        reason: payload.remarks || 'Teacher assigned to section',
        client,
      });

      invalidateSectionCaches();
      return insRes.rows[0];
    });
  },

  async endTeacherAssignment(assignmentId, { reason = 'Ended by Chairman' } = {}, actor) {
    return withTransaction(async (client) => {
      const prev = await client.query('SELECT * FROM section_teacher_assignments WHERE id = $1', [assignmentId]);
      if (!prev.rows.length) throw ApiError.notFound('Teacher assignment not found');
      const row = prev.rows[0];

      const upd = await client.query(
        `UPDATE section_teacher_assignments
         SET status = 'ENDED', effective_until = COALESCE(effective_until, CURRENT_DATE), remarks = COALESCE($2, remarks)
         WHERE id = $1 RETURNING *`,
        [assignmentId, reason]
      );

      if (row.assignment_type === 'CLASS_TEACHER') {
        await client.query('UPDATE sections SET class_teacher_id = NULL, class_teacher_name = NULL, updated_by = $2 WHERE id = $1', [
          row.section_id,
          actor?.id || null,
        ]);
      }

      invalidateSectionCaches();
      return upd.rows[0];
    });
  },

  // ------------------ Subject Mapping ------------------
  async listSectionSubjects(sectionId = null, { academicYearId = null } = {}) {
    const params = [];
    const where = ['ssa.status = \'ACTIVE\''];
    if (sectionId) {
      params.push(Number(sectionId));
      where.push(`ssa.section_id = $${params.length}`);
    }
    if (academicYearId) {
      params.push(Number(academicYearId));
      where.push(`ssa.academic_year_id = $${params.length}`);
    }

    const res = await query(
      `SELECT ssa.*, sec.code AS section_code, sec.name AS section_name, b.code AS branch_code,
              sub.code AS subject_code, sub.name AS subject_name, sub.is_practical, sub.credits, sub.weekly_hours,
              TRIM(CONCAT(fp.first_name,' ',fp.last_name)) AS faculty_name, fp.employee_code
       FROM section_subject_assignments ssa
       JOIN sections sec ON sec.id = ssa.section_id
       JOIN branches b ON b.id = sec.branch_id
       JOIN subjects sub ON sub.id = ssa.subject_id
       LEFT JOIN faculty_profiles fp ON fp.id = ssa.faculty_id
       WHERE ${where.join(' AND ')}
       ORDER BY ssa.display_order ASC, sub.name ASC`,
      params
    );
    return res.rows;
  },

  async assignSectionSubject(sectionId, payload, actor) {
    return withTransaction(async (client) => {
      const sec = await ensureSectionExists(client, sectionId, { allowArchived: false });
      const yearId = Number(payload.academicYearId || sec.academic_year_id);

      const subRes = await client.query('SELECT * FROM subjects WHERE id = $1 AND is_active = TRUE', [payload.subjectId]);
      if (!subRes.rows.length) throw ApiError.notFound('Master subject not found or inactive');

      const dup = await client.query(
        `SELECT id FROM section_subject_assignments
         WHERE section_id = $1 AND subject_id = $2 AND academic_year_id = $3 AND status = 'ACTIVE'`,
        [sec.id, payload.subjectId, yearId]
      );
      if (dup.rows.length) {
        throw ApiError.conflict(`Subject "${subRes.rows[0].name}" is already assigned to section "${sec.code}"`, 'DUPLICATE_SECTION_SUBJECT');
      }

      const insRes = await client.query(
        `INSERT INTO section_subject_assignments (
           section_id, subject_id, academic_year_id, faculty_id, is_compulsory, display_order, status, created_by
         ) VALUES ($1,$2,$3,$4,$5,$6,'ACTIVE',$7) RETURNING *`,
        [
          sec.id,
          payload.subjectId,
          yearId,
          payload.facultyId || null,
          payload.isCompulsory !== false,
          Number(payload.displayOrder || 0),
          actor?.id || null,
        ]
      );

      // Sync subject_class_assignments cleanly if faculty provided
      if (payload.facultyId) {
        await client.query(
          `INSERT INTO subject_class_assignments (academic_year_id, section_id, subject_id, faculty_id, status)
           VALUES ($1,$2,$3,$4,'active')`,
          [yearId, sec.id, payload.subjectId, payload.facultyId]
        );
      }

      invalidateSectionCaches();
      return insRes.rows[0];
    });
  },

  async updateOrRemoveSectionSubject(assignmentId, payload) {
    if (payload.status === 'INACTIVE' || payload.remove) {
      const del = await query("UPDATE section_subject_assignments SET status = 'INACTIVE' WHERE id = $1 RETURNING *", [assignmentId]);
      if (!del.rows.length) throw ApiError.notFound('Subject mapping not found');
      invalidateSectionCaches();
      return del.rows[0];
    }
    const upd = await query(
      `UPDATE section_subject_assignments
       SET faculty_id = COALESCE($2, faculty_id),
           is_compulsory = COALESCE($3, is_compulsory),
           display_order = COALESCE($4, display_order)
       WHERE id = $1 RETURNING *`,
      [assignmentId, payload.facultyId ?? null, payload.isCompulsory ?? null, payload.displayOrder ?? null]
    );
    if (!upd.rows.length) throw ApiError.notFound('Subject mapping not found');
    invalidateSectionCaches();
    return upd.rows[0];
  },

  // ------------------ Classroom Master & Allocation ------------------
  async listClassrooms() {
    const res = await query(
      `SELECT c.*,
              (SELECT json_agg(json_build_object('section_id', s.id, 'section_code', s.code, 'section_name', s.name, 'branch_code', b.code))
               FROM section_classroom_assignments sca
               JOIN sections s ON s.id = sca.section_id AND COALESCE(s.is_deleted, FALSE) = FALSE
               JOIN branches b ON b.id = s.branch_id
               WHERE sca.classroom_id = c.id AND sca.status = 'ACTIVE') AS active_allocations
       FROM classrooms c
       ORDER BY c.building ASC, c.room_number ASC`
    );
    return res.rows;
  },

  async createClassroom(payload) {
    const cleanRoom = payload.roomNumber.trim();
    const dup = await query('SELECT id FROM classrooms WHERE LOWER(TRIM(room_number)) = LOWER($1)', [cleanRoom]);
    if (dup.rows.length) {
      throw ApiError.conflict(`Classroom room number "${cleanRoom}" already exists`, 'DUPLICATE_CLASSROOM');
    }
    const res = await query(
      `INSERT INTO classrooms (
         institution_id, room_number, building, floor, classroom_name,
         capacity, room_type, facilities_json, photo_url, status, is_active
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING *`,
      [
        Number(payload.institutionId || 1),
        cleanRoom,
        payload.building.trim(),
        payload.floor || 'Ground Floor',
        payload.classroomName || `${cleanRoom} — ${payload.building.trim()}`,
        Number(payload.capacity || 60),
        payload.roomType || 'lecture_hall',
        JSON.stringify(payload.facilitiesJson || []),
        payload.photoUrl || null,
        payload.status || 'ACTIVE',
        payload.status !== 'INACTIVE',
      ]
    );
    invalidateSectionCaches();
    return res.rows[0];
  },

  async updateClassroom(classroomId, payload) {
    const res = await query(
      `UPDATE classrooms
       SET room_number = COALESCE($2, room_number),
           building = COALESCE($3, building),
           floor = COALESCE($4, floor),
           classroom_name = COALESCE($5, classroom_name),
           capacity = COALESCE($6, capacity),
           room_type = COALESCE($7, room_type),
           facilities_json = COALESCE($8, facilities_json),
           photo_url = COALESCE($9, photo_url),
           status = COALESCE($10, status),
           is_active = CASE WHEN $10 IS NULL THEN is_active ELSE ($10 = 'ACTIVE') END
       WHERE id = $1 RETURNING *`,
      [
        Number(classroomId),
        payload.roomNumber ?? null,
        payload.building ?? null,
        payload.floor ?? null,
        payload.classroomName ?? null,
        payload.capacity ?? null,
        payload.roomType ?? null,
        payload.facilitiesJson ? JSON.stringify(payload.facilitiesJson) : null,
        payload.photoUrl ?? null,
        payload.status ?? null,
      ]
    );
    if (!res.rows.length) throw ApiError.notFound('Classroom not found');
    invalidateSectionCaches();
    return res.rows[0];
  },

  async assignSectionClassroom(sectionId, payload, actor) {
    return withTransaction(async (client) => {
      const sec = await ensureSectionExists(client, sectionId, { allowArchived: false });
      const yearId = Number(payload.academicYearId || sec.academic_year_id);

      const roomRes = await client.query('SELECT * FROM classrooms WHERE id = $1', [payload.classroomId]);
      if (!roomRes.rows.length) throw ApiError.notFound('Classroom not found');
      const room = roomRes.rows[0];
      if (!room.is_active) throw ApiError.badRequest('Inactive/maintenance classroom cannot be assigned');

      // Check active room conflict with another section in same academic year
      const conflictRes = await client.query(
        `SELECT sca.section_id, s.code AS section_code
         FROM section_classroom_assignments sca
         JOIN sections s ON s.id = sca.section_id
         WHERE sca.classroom_id = $1 AND sca.academic_year_id = $2
           AND sca.section_id <> $3 AND sca.status = 'ACTIVE'`,
        [room.id, yearId, sec.id]
      );
      if (conflictRes.rows.length && !payload.allowOverlapOverride) {
        throw ApiError.conflict(
          `Classroom "${room.room_number}" is already actively assigned to "${conflictRes.rows[0].section_code}". Resolve conflict or authorize override.`,
          'CLASSROOM_CONFLICT'
        );
      }

      // Close previous classroom assignment for this section & keep history
      await client.query(
        `UPDATE section_classroom_assignments SET status = 'ENDED', effective_until = COALESCE(effective_until, CURRENT_DATE)
         WHERE section_id = $1 AND academic_year_id = $2 AND status = 'ACTIVE'`,
        [sec.id, yearId]
      );

      const insRes = await client.query(
        `INSERT INTO section_classroom_assignments (
           section_id, classroom_id, academic_year_id, effective_from, effective_until, status, notes, assigned_by
         ) VALUES ($1,$2,$3,COALESCE($4::date, CURRENT_DATE),$5,'ACTIVE',$6,$7) RETURNING *`,
        [sec.id, room.id, yearId, payload.effectiveFrom || null, payload.effectiveUntil || null, payload.notes || 'Assigned classroom', actor?.id || null]
      );

      await client.query('UPDATE sections SET classroom_id = $2, updated_by = $3 WHERE id = $1', [sec.id, room.id, actor?.id || null]);
      await syncSectionAcrossTables(client, {
        sectionId: sec.id,
        branchId: sec.branch_id,
        academicYearId: yearId,
        yearId: sec.year_id,
        sectionName: sec.name,
        sectionCode: sec.code,
        capacity: sec.max_capacity,
        classroomId: room.id,
        isActive: sec.is_active,
        status: sec.status,
        actorId: actor?.id || null,
      });

      invalidateSectionCaches();
      return { assignment: insRes.rows[0], classroom: room };
    });
  },

  // ------------------ Section-Level Academic Views (Existing Tables Only) ------------------
  async getSectionTimetable(sectionId) {
    await ensureSectionExists(null, sectionId);
    const [legacyRes, v2Res] = await Promise.all([
      query(
        `SELECT te.day_of_week, te.period_number, te.start_time, te.end_time,
                s.code AS subject_code, s.name AS subject_name,
                TRIM(CONCAT(fp.first_name,' ',fp.last_name)) AS faculty_name,
                c.room_number
         FROM timetable t
         JOIN timetable_entries te ON te.timetable_id = t.id
         LEFT JOIN subjects s ON s.id = te.subject_id
         LEFT JOIN faculty_profiles fp ON fp.id = te.faculty_id
         LEFT JOIN classrooms c ON c.id = te.classroom_id
         WHERE t.section_id = $1 AND t.is_active = TRUE
         ORDER BY te.day_of_week ASC, te.period_number ASC`,
        [Number(sectionId)]
      ),
      query(
        `SELECT tse.day_of_week, tse.start_time, tse.end_time, tse.class_type,
                s.code AS subject_code, s.name AS subject_name,
                TRIM(CONCAT(fp.first_name,' ',fp.last_name)) AS faculty_name,
                c.room_number
         FROM timetable_schedule_entries tse
         LEFT JOIN subjects s ON s.id = tse.subject_id
         LEFT JOIN faculty_profiles fp ON fp.id = tse.faculty_id
         LEFT JOIN classrooms c ON c.id = tse.classroom_id
         WHERE tse.section_id = $1 AND COALESCE(tse.status,'active') = 'active'
         ORDER BY tse.day_of_week ASC, tse.start_time ASC`,
        [Number(sectionId)]
      ),
    ]);
    return [...v2Res.rows, ...legacyRes.rows];
  },

  async getSectionAttendance(sectionId = null, { academicYearId = null } = {}) {
    if (sectionId) await ensureSectionExists(null, sectionId);
    const year = await resolveAcademicYear(null, academicYearId);
    const yearId = year?.id || null;
    const sid = sectionId ? Number(sectionId) : null;

    const [summaryRes, dateRes, stuRes] = await Promise.all([
      query(
        `SELECT
           s.id AS section_id, s.code AS section_code, s.name AS section_name, b.code AS branch_code,
           COUNT(DISTINCT ats.id)::int AS total_sessions,
           COUNT(ar.id)::int AS total_marks,
           COUNT(ar.id) FILTER (WHERE LOWER(ar.status) IN ('present','late'))::int AS present_count,
           COUNT(ar.id) FILTER (WHERE LOWER(ar.status) = 'absent')::int AS absent_count,
           CASE WHEN COUNT(ar.id) > 0
             THEN ROUND((COUNT(ar.id) FILTER (WHERE LOWER(ar.status) IN ('present','late'))::numeric / COUNT(ar.id)) * 100, 1)
             ELSE 0 END AS attendance_pct
         FROM sections s
         JOIN branches b ON b.id = s.branch_id
         LEFT JOIN attendance_sessions ats ON ats.section_id = s.id AND ($1::int IS NULL OR ats.academic_year_id = $1)
         LEFT JOIN attendance_records ar ON ar.session_id = ats.id
         WHERE COALESCE(s.is_deleted, FALSE) = FALSE
           AND ($2::int IS NULL OR s.id = $2)
           AND ($1::int IS NULL OR s.academic_year_id = $1)
         GROUP BY s.id, s.code, s.name, b.code, b.display_order
         ORDER BY b.display_order ASC, s.name ASC`,
        [yearId, sid]
      ),
      sid
        ? query(
            `SELECT ats.session_date,
                    COUNT(ar.id) FILTER (WHERE LOWER(ar.status) IN ('present','late'))::int AS present_count,
                    COUNT(ar.id) FILTER (WHERE LOWER(ar.status) = 'absent')::int AS absent_count
             FROM attendance_sessions ats
             JOIN attendance_records ar ON ar.session_id = ats.id
             WHERE ats.section_id = $1
             GROUP BY ats.session_date
             ORDER BY ats.session_date DESC LIMIT 20`,
            [sid]
          )
        : Promise.resolve({ rows: [] }),
      sid
        ? query(
            `SELECT sp.id AS student_id, sp.first_name, sp.last_name, se.roll_number,
                    COUNT(ar.id)::int AS total_days,
                    COUNT(ar.id) FILTER (WHERE LOWER(ar.status) IN ('present','late'))::int AS present_days,
                    CASE WHEN COUNT(ar.id) > 0
                      THEN ROUND((COUNT(ar.id) FILTER (WHERE LOWER(ar.status) IN ('present','late'))::numeric / COUNT(ar.id)) * 100, 1)
                      ELSE 0 END AS attendance_pct
             FROM student_enrollments se
             JOIN student_profiles sp ON sp.id = se.student_id
             LEFT JOIN attendance_sessions ats ON ats.section_id = se.section_id
             LEFT JOIN attendance_records ar ON ar.session_id = ats.id AND ar.student_id = se.student_id
             WHERE se.section_id = $1 AND LOWER(COALESCE(se.status,'active')) = 'active'
             GROUP BY sp.id, sp.first_name, sp.last_name, se.roll_number
             ORDER BY se.roll_number ASC NULLS LAST, sp.first_name ASC`,
            [sid]
          )
        : Promise.resolve({ rows: [] }),
    ]);

    return { academicYear: year, summary: summaryRes.rows, dateWise: dateRes.rows, studentWise: stuRes.rows };
  },

  async getSectionExaminations(sectionId = null, { academicYearId = null } = {}) {
    if (sectionId) await ensureSectionExists(null, sectionId);
    const year = await resolveAcademicYear(null, academicYearId);
    const yearId = year?.id || null;
    const sid = sectionId ? Number(sectionId) : null;

    const [bySecRes, examPapersRes] = await Promise.all([
      query(
        `SELECT
           s.id AS section_id, s.code AS section_code, s.name AS section_name, b.code AS branch_code,
           COUNT(DISTINCT es.examination_id)::int AS exams_count,
           COUNT(m.id)::int AS total_entries,
           COUNT(m.id) FILTER (WHERE COALESCE(m.is_absent, FALSE) = FALSE AND m.marks_obtained >= COALESCE(es.passing_marks, 35))::int AS passed_count,
           ROUND(AVG(CASE WHEN COALESCE(m.is_absent, FALSE) = FALSE AND COALESCE(es.maximum_marks, 100) > 0
             THEN (m.marks_obtained / es.maximum_marks) * 100 ELSE NULL END), 1) AS avg_percentage,
           CASE WHEN COUNT(m.id) > 0
             THEN ROUND((COUNT(m.id) FILTER (WHERE COALESCE(m.is_absent, FALSE) = FALSE AND m.marks_obtained >= COALESCE(es.passing_marks, 35))::numeric / COUNT(m.id)) * 100, 1)
             ELSE 0 END AS pass_pct
         FROM sections s
         JOIN branches b ON b.id = s.branch_id
         LEFT JOIN student_enrollments se ON se.section_id = s.id AND LOWER(COALESCE(se.status,'active')) = 'active'
         LEFT JOIN marks m ON m.student_id = se.student_id
         LEFT JOIN examination_subjects es ON es.id = m.examination_subject_id
         LEFT JOIN examinations ex ON ex.id = es.examination_id AND ($1::int IS NULL OR ex.academic_year_id = $1)
         WHERE COALESCE(s.is_deleted, FALSE) = FALSE
           AND ($2::int IS NULL OR s.id = $2)
           AND ($1::int IS NULL OR s.academic_year_id = $1)
         GROUP BY s.id, s.code, s.name, b.code, b.display_order
         ORDER BY b.display_order ASC, s.name ASC`,
        [yearId, sid]
      ),
      sid
        ? query(
            `SELECT ex.id, ex.title, ex.name, ex.exam_type, ex.start_date, ex.is_published,
                    sub.code AS subject_code, sub.name AS subject_name, es.maximum_marks, es.passing_marks
             FROM examination_subjects es
             JOIN examinations ex ON ex.id = es.examination_id
             JOIN subjects sub ON sub.id = es.subject_id
             WHERE es.section_id = $1 OR (es.section_id IS NULL AND es.branch_id = (SELECT branch_id FROM sections WHERE id = $1))
             ORDER BY ex.start_date DESC NULLS LAST LIMIT 30`,
            [sid]
          )
        : Promise.resolve({ rows: [] }),
    ]);

    return {
      academicYear: year,
      summary: bySecRes.rows.map((r) => ({ ...r, avg_percentage: Number(r.avg_percentage || 0), pass_pct: Number(r.pass_pct || 0) })),
      examPapers: examPapersRes.rows,
    };
  },

  async getSectionFees(sectionId = null, { academicYearId = null } = {}) {
    if (sectionId) await ensureSectionExists(null, sectionId);
    const year = await resolveAcademicYear(null, academicYearId);
    const yearId = year?.id || null;
    const sid = sectionId ? Number(sectionId) : null;

    // Strictly count verified/completed payments only; exclude unverified pending UTR queue
    const res = await query(
      `WITH verified_payments AS (
         SELECT p.student_fee_account_id, SUM(p.amount) AS verified_paid
         FROM payments p
         WHERE LOWER(COALESCE(p.status,'')) IN ('completed', 'verified', 'success', 'captured')
            OR LOWER(COALESCE(p.verification_status,'')) = 'verified'
         GROUP BY p.student_fee_account_id
       ),
       pending_utrs AS (
         SELECT p.student_fee_account_id, SUM(p.amount) AS unverified_amt
         FROM payments p
         WHERE LOWER(COALESCE(p.verification_status,'')) IN ('pending', 'submitted')
            OR LOWER(COALESCE(p.status,'')) IN ('pending', 'submitted', 'under_verification')
         GROUP BY p.student_fee_account_id
       )
       SELECT
         s.id AS section_id, s.code AS section_code, s.name AS section_name, b.code AS branch_code,
         COUNT(DISTINCT se.student_id)::int AS enrolled_students,
         COALESCE(SUM(COALESCE(sfa.net_payable, sfa.total_fee, 0)), 0)::numeric(14,2) AS total_assigned_fees,
         COALESCE(SUM(COALESCE(vp.verified_paid, 0)), 0)::numeric(14,2) AS verified_collected,
         COALESCE(SUM(GREATEST(0, COALESCE(sfa.net_payable, sfa.total_fee, 0) - COALESCE(vp.verified_paid, 0))), 0)::numeric(14,2) AS outstanding_balance,
         COALESCE(SUM(COALESCE(pu.unverified_amt, 0)), 0)::numeric(14,2) AS unverified_utr_pending
       FROM sections s
       JOIN branches b ON b.id = s.branch_id
       LEFT JOIN student_enrollments se ON se.section_id = s.id AND LOWER(COALESCE(se.status,'active')) = 'active'
       LEFT JOIN student_fee_accounts sfa ON sfa.student_id = se.student_id AND ($1::int IS NULL OR sfa.academic_year_id = $1)
       LEFT JOIN verified_payments vp ON vp.student_fee_account_id = sfa.id
       LEFT JOIN pending_utrs pu ON pu.student_fee_account_id = sfa.id
       WHERE COALESCE(s.is_deleted, FALSE) = FALSE
         AND ($2::int IS NULL OR s.id = $2)
         AND ($1::int IS NULL OR s.academic_year_id = $1)
       GROUP BY s.id, s.code, s.name, b.code, b.display_order
       ORDER BY b.display_order ASC, s.name ASC`,
      [yearId, sid]
    );

    const sections = res.rows.map((r) => {
      const assigned = Number(r.total_assigned_fees || 0);
      const collected = Number(r.verified_collected || 0);
      return {
        ...r,
        total_assigned_fees: assigned,
        verified_collected: collected,
        outstanding_balance: Number(r.outstanding_balance || 0),
        unverified_utr_pending: Number(r.unverified_utr_pending || 0),
        collection_pct: assigned > 0 ? Number(((collected / assigned) * 100).toFixed(1)) : 0,
      };
    });

    return { academicYear: year, sections };
  },

  async getSectionDocuments(sectionId) {
    await ensureSectionExists(null, sectionId);
    const res = await query(
      `SELECT id, title, material_type, subject_name, faculty_name, file_url, file_name, status, published_at, created_at
       FROM academic_learning_materials
       WHERE section_id = $1
       ORDER BY created_at DESC LIMIT 50`,
      [Number(sectionId)]
    );
    return res.rows;
  },

  async getSectionAuditLogs(sectionId) {
    await ensureSectionExists(null, sectionId);
    const res = await query(
      `SELECT id, action, entity_type, entity_id, actor_role, old_values, new_values, created_at
       FROM audit_logs
       WHERE module = 'sections' AND entity_id = $1
       ORDER BY created_at DESC LIMIT 100`,
      [String(sectionId)]
    );
    return res.rows;
  },

  async compareSections({ sectionIds = [], branchId = null, academicYearId = null } = {}) {
    const year = await resolveAcademicYear(null, academicYearId);
    const yearId = year?.id || null;
    const ids = sectionIds.map(Number).filter((n) => Number.isInteger(n) && n > 0);
    const bid = branchId ? Number(branchId) : null;

    const [att, exm, fee, metaRes] = await Promise.all([
      this.getSectionAttendance(null, { academicYearId: yearId }),
      this.getSectionExaminations(null, { academicYearId: yearId }),
      this.getSectionFees(null, { academicYearId: yearId }),
      query(
        `SELECT s.id AS section_id, s.code, s.name, s.status, b.code AS branch_code, b.name AS branch_name,
                COALESCE(sc.maximum_capacity, s.max_capacity, 60) AS maximum_capacity,
                COALESCE(NULLIF(TRIM(CONCAT(fp.first_name,' ',fp.last_name)), ''), s.class_teacher_name) AS class_teacher_name,
                c.room_number,
                (SELECT COUNT(*)::int FROM student_enrollments se WHERE se.section_id = s.id AND LOWER(COALESCE(se.status,'active')) = 'active') AS student_count,
                (SELECT COUNT(*)::int FROM section_subject_assignments ssa WHERE ssa.section_id = s.id AND ssa.status = 'ACTIVE') AS subject_count,
                (SELECT COUNT(*)::int FROM section_teacher_assignments sta WHERE sta.section_id = s.id AND sta.status = 'ACTIVE') AS faculty_count
         FROM sections s
         JOIN branches b ON b.id = s.branch_id
         LEFT JOIN section_configurations sc ON sc.section_id = s.id
         LEFT JOIN faculty_profiles fp ON fp.user_id = s.class_teacher_id
         LEFT JOIN classrooms c ON c.id = s.classroom_id
         WHERE COALESCE(s.is_deleted, FALSE) = FALSE
           AND ($1::int IS NULL OR s.academic_year_id = $1)
           AND ($2::int IS NULL OR s.branch_id = $2)
           ${ids.length ? `AND s.id = ANY($3::int[])` : ''}
         ORDER BY b.display_order ASC, s.name ASC`,
        ids.length ? [yearId, bid, ids] : [yearId, bid]
      ),
    ]);

    const attMap = new Map(att.summary.map((r) => [r.section_id, r]));
    const exmMap = new Map(exm.summary.map((r) => [r.section_id, r]));
    const feeMap = new Map(fee.sections.map((r) => [r.section_id, r]));

    return {
      academicYear: year,
      comparison: metaRes.rows.map((m) => {
        const cap = Number(m.maximum_capacity || 60);
        const cnt = Number(m.student_count || 0);
        const a = attMap.get(m.section_id) || {};
        const e = exmMap.get(m.section_id) || {};
        const f = feeMap.get(m.section_id) || {};
        return {
          ...m,
          available_seats: Math.max(0, cap - cnt),
          utilization_pct: cap > 0 ? Number(((cnt / cap) * 100).toFixed(1)) : 0,
          attendance_pct: Number(a.attendance_pct || 0),
          exam_pass_pct: Number(e.pass_pct || 0),
          exam_avg_pct: Number(e.avg_percentage || 0),
          fee_assigned: Number(f.total_assigned_fees || 0),
          fee_collected: Number(f.verified_collected || 0),
          fee_collection_pct: Number(f.collection_pct || 0),
        };
      }),
    };
  },
};
