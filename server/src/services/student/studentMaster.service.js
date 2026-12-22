import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { query, withTransaction } from '../../database/index.js';
import { ApiError } from '../../utils/apiError.js';
import { cache } from '../../utils/cache.js';
import { AuditRepository } from '../../repositories/index.js';
import { generateNextRollNumberTx } from '../section/sectionHelpers.js';
import { sendTransactionalEmail } from '../email.service.js';
import { ROLES } from '../../config/roles.js';

export const invalidateStudentCaches = () => {
  cache.invalidatePrefix('students:');
  cache.invalidatePrefix('sections:');
  cache.invalidatePrefix('branches:');
};

export const assertActorCanAccessStudent = async (actor, studentId) => {
  if (!actor) throw ApiError.unauthorized('Authentication required');
  const role = String(actor.role || '').toLowerCase();

  if ([ROLES.CHAIRMAN, ROLES.SUPER_ADMIN, ROLES.PRINCIPAL, ROLES.ADMIN_STAFF, ROLES.ACCOUNTANT].includes(role)) {
    return true;
  }

  if (role === ROLES.STUDENT) {
    const check = await query('SELECT 1 FROM student_profiles WHERE id = $1 AND user_id = $2', [studentId, actor.id]);
    if (!check.rows.length) throw ApiError.forbidden('Students may only access their own profile');
    return true;
  }

  if (role === ROLES.PARENT) {
    const check = await query(
      `SELECT 1 FROM parent_student_links psl
       JOIN parent_profiles pp ON pp.id = psl.parent_id
       WHERE psl.student_id = $1 AND pp.user_id = $2 AND COALESCE(psl.verification_status,'verified') <> 'revoked'`,
      [studentId, actor.id]
    );
    if (!check.rows.length) throw ApiError.forbidden('Parents may only view linked child records');
    return true;
  }

  if (role === ROLES.FACULTY) {
    const check = await query(
      `SELECT 1 FROM student_enrollments se
       JOIN faculty_profiles fp ON fp.user_id = $2
       WHERE se.student_id = $1
         AND LOWER(COALESCE(se.status,'active')) = 'active'
         AND (
           EXISTS (SELECT 1 FROM section_teacher_assignments sta WHERE sta.section_id = se.section_id AND sta.faculty_id = fp.id AND sta.status = 'ACTIVE')
           OR EXISTS (SELECT 1 FROM faculty_assignments fa WHERE fa.faculty_id = fp.id AND (fa.section_id = se.section_id OR fa.branch_id = se.branch_id) AND COALESCE(fa.status,'active') = 'active')
         )`,
      [studentId, actor.id]
    );
    if (!check.rows.length) throw ApiError.forbidden('Faculty may only access students in assigned classes or sections');
    return true;
  }

  throw ApiError.forbidden('Access denied for this role');
};

export const StudentMasterService = {
  async getOverviewDashboard({ academicYearId = null, branchId = null, sectionId = null, status = '', dateFrom = null, dateTo = null } = {}) {
    const yearRes = academicYearId
      ? await query('SELECT id, name, code FROM academic_years WHERE id = $1', [Number(academicYearId)])
      : await query('SELECT id, name, code FROM academic_years WHERE COALESCE(is_archived, FALSE) = FALSE ORDER BY is_current DESC, id DESC LIMIT 1');
    const year = yearRes.rows[0] || null;
    const yearId = year?.id || null;
    const bid = branchId ? Number(branchId) : null;
    const sid = sectionId ? Number(sectionId) : null;
    const cacheKey = `students:overview:${yearId || 'all'}:${bid || 'all'}:${sid || 'all'}:${status || 'all'}:${dateFrom || ''}:${dateTo || ''}`;

    return cache.wrap(cacheKey, 15000, async () => {
      const baseWhere = `
        WHERE sp.is_deleted = FALSE
          AND ($1::int IS NULL OR se.academic_year_id = $1 OR se.id IS NULL)
          AND ($2::int IS NULL OR se.branch_id = $2)
          AND ($3::int IS NULL OR se.section_id = $3)
          AND ($4::text = '' OR LOWER(sp.status) = LOWER($4))
          AND ($5::date IS NULL OR sp.admission_date >= $5::date)
          AND ($6::date IS NULL OR sp.admission_date <= $6::date)
      `;
      const params = [yearId, bid, sid, status || '', dateFrom || null, dateTo || null];

      const [kpiRes, branchRes, sectionRes, yearDistRes, monthlyRes, genderRes] = await Promise.all([
        query(
          `SELECT
             COUNT(DISTINCT sp.id)::int AS total_students,
             COUNT(DISTINCT sp.id) FILTER (WHERE LOWER(sp.status) = 'active')::int AS active_students,
             COUNT(DISTINCT sp.id) FILTER (WHERE se.year_id = 1 AND LOWER(sp.status) = 'active')::int AS first_year_students,
             COUNT(DISTINCT sp.id) FILTER (WHERE se.year_id = 2 AND LOWER(sp.status) = 'active')::int AS second_year_students,
             COUNT(DISTINCT sp.id) FILTER (WHERE sp.admission_date >= (CURRENT_DATE - INTERVAL '30 days'))::int AS new_admissions,
             COUNT(DISTINCT sp.id) FILTER (WHERE LOWER(sp.status) = 'on leave')::int AS on_leave_students,
             COUNT(DISTINCT sp.id) FILTER (WHERE LOWER(sp.status) = 'transferred')::int AS transferred_students,
             COUNT(DISTINCT sp.id) FILTER (WHERE LOWER(sp.status) IN ('discontinued','withdrawn'))::int AS discontinued_students,
             COUNT(DISTINCT sp.id) FILTER (WHERE LOWER(sp.status) IN ('completed','graduated'))::int AS completed_students,
             COUNT(DISTINCT sp.id) FILTER (WHERE sp.user_id IS NULL AND NOT EXISTS (SELECT 1 FROM student_account_links sal WHERE sal.student_id = sp.id AND sal.user_id IS NOT NULL))::int AS without_login_accounts,
             (SELECT COUNT(DISTINCT sd.student_id)::int FROM student_documents sd JOIN student_profiles sp2 ON sp2.id = sd.student_id WHERE sp2.is_deleted = FALSE AND LOWER(COALESCE(sd.verification_status,'pending')) IN ('pending','resubmission_required')) AS pending_document_verification
           FROM student_profiles sp
           LEFT JOIN student_enrollments se ON se.student_id = sp.id AND LOWER(COALESCE(se.status,'active')) = 'active'
           ${baseWhere}`,
          params
        ),
        query(
          `SELECT b.code, b.name, COUNT(DISTINCT se.student_id)::int AS student_count
           FROM branches b
           LEFT JOIN student_enrollments se ON se.branch_id = b.id AND LOWER(COALESCE(se.status,'active')) = 'active'
             AND ($1::int IS NULL OR se.academic_year_id = $1)
           WHERE b.is_deleted = FALSE
           GROUP BY b.id, b.code, b.name, b.display_order
           ORDER BY b.display_order ASC, b.code ASC`,
          [yearId]
        ),
        query(
          `SELECT s.id, s.code, s.name, b.code AS branch_code, COUNT(DISTINCT se.student_id)::int AS student_count
           FROM sections s
           JOIN branches b ON b.id = s.branch_id
           LEFT JOIN student_enrollments se ON se.section_id = s.id AND LOWER(COALESCE(se.status,'active')) = 'active'
           WHERE COALESCE(s.is_deleted, FALSE) = FALSE AND ($1::int IS NULL OR s.academic_year_id = $1)
           GROUP BY s.id, s.code, s.name, b.code, b.display_order
           ORDER BY b.display_order ASC, s.name ASC LIMIT 12`,
          [yearId]
        ),
        query(
          `SELECT ay.name AS academic_year, COUNT(DISTINCT se.student_id)::int AS student_count
           FROM academic_years ay
           LEFT JOIN student_enrollments se ON se.academic_year_id = ay.id AND LOWER(COALESCE(se.status,'active')) IN ('active','promoted','completed')
           WHERE COALESCE(ay.is_archived, FALSE) = FALSE
           GROUP BY ay.id, ay.name, ay.start_date
           ORDER BY ay.start_date ASC`,
          []
        ),
        query(
          `SELECT TO_CHAR(DATE_TRUNC('month', COALESCE(admission_date, created_at::date)), 'YYYY-MM') AS month_key,
                  COUNT(*)::int AS count
           FROM student_profiles
           WHERE is_deleted = FALSE
           GROUP BY DATE_TRUNC('month', COALESCE(admission_date, created_at::date))
           ORDER BY month_key ASC LIMIT 12`,
          []
        ),
        query(
          `SELECT COALESCE(NULLIF(TRIM(gender),''), 'Not Specified') AS gender, COUNT(*)::int AS count
           FROM student_profiles
           WHERE is_deleted = FALSE
           GROUP BY COALESCE(NULLIF(TRIM(gender),''), 'Not Specified')`,
          []
        ),
      ]);

      const k = kpiRes.rows[0] || {};
      return {
        academicYear: year,
        kpis: {
          ...k,
          inactive_or_other: Math.max(0, (k.total_students || 0) - (k.active_students || 0)),
        },
        charts: {
          byBranch: branchRes.rows,
          bySection: sectionRes.rows,
          byAcademicYear: yearDistRes.rows,
          monthlyAdmissions: monthlyRes.rows,
          byGender: genderRes.rows,
        },
      };
    });
  },

  async listStudentsDirectory(filters = {}, actor = null) {
    const safePage = Math.max(1, Number(filters.page) || 1);
    const safeLimit = Math.min(200, Math.max(1, Number(filters.limit) || 20));
    const offset = (safePage - 1) * safeLimit;

    const params = [];
    const where = ['sp.is_deleted = FALSE'];

    const role = String(actor?.role || '').toLowerCase();
    if (role === ROLES.STUDENT) {
      params.push(actor.id);
      where.push(`sp.user_id = $${params.length}`);
    } else if (role === ROLES.PARENT) {
      params.push(actor.id);
      where.push(
        `EXISTS (SELECT 1 FROM parent_student_links psl JOIN parent_profiles pp ON pp.id = psl.parent_id WHERE psl.student_id = sp.id AND pp.user_id = $${params.length} AND COALESCE(psl.verification_status,'verified') <> 'revoked')`
      );
    } else if (role === ROLES.FACULTY) {
      params.push(actor.id);
      where.push(
        `EXISTS (
           SELECT 1 FROM faculty_profiles fp
           WHERE fp.user_id = $${params.length}
             AND (
               EXISTS (SELECT 1 FROM section_teacher_assignments sta WHERE sta.section_id = se.section_id AND sta.faculty_id = fp.id AND sta.status = 'ACTIVE')
               OR EXISTS (SELECT 1 FROM faculty_assignments fa WHERE fa.faculty_id = fp.id AND (fa.section_id = se.section_id OR fa.branch_id = se.branch_id) AND COALESCE(fa.status,'active') = 'active')
             )
         )`
      );
    }

    if (filters.academicYearId) {
      params.push(Number(filters.academicYearId));
      where.push(`se.academic_year_id = $${params.length}`);
    }
    if (filters.branchId) {
      params.push(Number(filters.branchId));
      where.push(`se.branch_id = $${params.length}`);
    }
    if (filters.sectionId) {
      params.push(Number(filters.sectionId));
      where.push(`se.section_id = $${params.length}`);
    }
    if (filters.yearId) {
      params.push(Number(filters.yearId));
      where.push(`se.year_id = $${params.length}`);
    }
    if (filters.gender) {
      params.push(filters.gender.trim().toLowerCase());
      where.push(`LOWER(COALESCE(sp.gender,'')) = $${params.length}`);
    }
    if (filters.status && filters.status !== 'ALL') {
      params.push(filters.status.trim().toLowerCase());
      where.push(`LOWER(sp.status) = $${params.length}`);
    }
    if (filters.accountStatus === 'has_login') {
      where.push('(sp.user_id IS NOT NULL OR sal.user_id IS NOT NULL)');
    } else if (filters.accountStatus === 'no_login') {
      where.push('(sp.user_id IS NULL AND sal.user_id IS NULL)');
    }
    if (filters.docStatus === 'pending') {
      where.push(`EXISTS (SELECT 1 FROM student_documents sd WHERE sd.student_id = sp.id AND LOWER(COALESCE(sd.verification_status,'pending')) IN ('pending','resubmission_required'))`);
    } else if (filters.docStatus === 'verified') {
      where.push(`EXISTS (SELECT 1 FROM student_documents sd WHERE sd.student_id = sp.id AND LOWER(sd.verification_status) = 'verified')`);
    }
    if (filters.search) {
      params.push(`%${filters.search.trim()}%`);
      where.push(
        `(sp.first_name ILIKE $${params.length}
          OR sp.last_name ILIKE $${params.length}
          OR sp.admission_number ILIKE $${params.length}
          OR COALESCE(se.roll_number, sp.roll_number, '') ILIKE $${params.length}
          OR sp.primary_phone ILIKE $${params.length}
          OR COALESCE(sp.personal_email, sp.college_email, '') ILIKE $${params.length}
          OR COALESCE(pp.father_name, pp.guardian_name, '') ILIKE $${params.length}
          OR COALESCE(pp.father_phone, pp.guardian_phone, '') ILIKE $${params.length})`
      );
    }

    const whereSql = `WHERE ${where.join(' AND ')}`;
    const sortMap = {
      name: 'sp.first_name',
      admission_number: 'sp.admission_number',
      roll_number: 'se.roll_number',
      admission_date: 'sp.admission_date',
      status: 'sp.status',
      created_at: 'sp.created_at',
    };
    const sortCol = sortMap[filters.sortBy] || 'sp.created_at';
    const dir = String(filters.sortOrder).toUpperCase() === 'ASC' ? 'ASC' : 'DESC';

    const fromJoin = `
      FROM student_profiles sp
      LEFT JOIN LATERAL (
        SELECT * FROM student_enrollments se_in
        WHERE se_in.student_id = sp.id
        ORDER BY (LOWER(COALESCE(se_in.status,'active')) = 'active') DESC, se_in.academic_year_id DESC, se_in.id DESC
        LIMIT 1
      ) se ON TRUE
      LEFT JOIN academic_years ay ON ay.id = se.academic_year_id
      LEFT JOIN branches b ON b.id = se.branch_id
      LEFT JOIN sections s ON s.id = se.section_id
      LEFT JOIN years y ON y.id = se.year_id
      LEFT JOIN student_account_links sal ON sal.student_id = sp.id
      LEFT JOIN users u ON u.id = COALESCE(sp.user_id, sal.user_id)
      LEFT JOIN LATERAL (
        SELECT pp_in.id, pp_in.father_name, pp_in.father_phone, pp_in.mother_name, pp_in.guardian_name, pp_in.guardian_phone
        FROM parent_student_links psl
        JOIN parent_profiles pp_in ON pp_in.id = psl.parent_id
        WHERE psl.student_id = sp.id
        ORDER BY psl.is_primary_contact DESC, psl.created_at ASC LIMIT 1
      ) pp ON TRUE
    `;

    const [cntRes, rowsRes] = await Promise.all([
      query(`SELECT COUNT(*)::int AS total ${fromJoin} ${whereSql}`, params),
      query(
        `SELECT
           sp.id, sp.admission_number, COALESCE(se.roll_number, sp.roll_number) AS roll_number,
           sp.first_name, sp.last_name, sp.gender, sp.date_of_birth, sp.primary_phone,
           sp.personal_email, sp.college_email, sp.profile_photo_url, sp.status, sp.admission_date,
           se.academic_year_id, ay.name AS academic_year_name,
           se.branch_id, b.code AS branch_code, b.name AS branch_name,
           se.section_id, s.name AS section_name, s.code AS section_code,
           se.year_id, y.name AS study_year_name, se.status AS enrollment_status,
           COALESCE(pp.guardian_name, pp.father_name, pp.mother_name) AS guardian_name,
           COALESCE(pp.guardian_phone, pp.father_phone) AS guardian_phone,
           u.id AS account_user_id, u.username AS account_username,
           COALESCE(sal.portal_access_status, CASE WHEN u.is_active THEN 'active' ELSE 'not_created' END) AS account_status
         ${fromJoin}
         ${whereSql}
         ORDER BY ${sortCol} ${dir}, sp.id ASC
         LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
        [...params, safeLimit, offset]
      ),
    ]);

    return {
      students: rowsRes.rows,
      pagination: {
        page: safePage,
        limit: safeLimit,
        total: cntRes.rows[0]?.total || 0,
        totalPages: Math.max(1, Math.ceil((cntRes.rows[0]?.total || 0) / safeLimit)),
      },
    };
  },

  async searchParents(searchText = '') {
    const q = `%${searchText.trim()}%`;
    const res = await query(
      `SELECT pp.*, u.email AS account_email, u.username,
              (SELECT COUNT(*)::int FROM parent_student_links psl WHERE psl.parent_id = pp.id) AS linked_children_count
       FROM parent_profiles pp
       LEFT JOIN users u ON u.id = pp.user_id
       WHERE ($1 = '%%' OR COALESCE(pp.father_name,'') ILIKE $1 OR COALESCE(pp.mother_name,'') ILIKE $1
              OR COALESCE(pp.guardian_name,'') ILIKE $1 OR COALESCE(pp.father_phone,'') ILIKE $1
              OR COALESCE(pp.guardian_phone,'') ILIKE $1 OR COALESCE(pp.email,'') ILIKE $1)
       ORDER BY pp.created_at DESC LIMIT 30`,
      [q]
    );
    return res.rows;
  },

  async registerStudentWizard(payload, actor) {
    return withTransaction(async (client) => {
      const cleanAdm = payload.admissionNumber.trim().toUpperCase();

      // 1. Unique admission number check
      const dupAdm = await client.query(
        `SELECT id FROM student_profiles WHERE UPPER(TRIM(admission_number)) = $1 AND is_deleted = FALSE`,
        [cleanAdm]
      );
      if (dupAdm.rows.length) {
        throw ApiError.conflict(`Admission number "${cleanAdm}" is already registered`, 'DUPLICATE_ADMISSION_NUMBER');
      }

      // 2. Branch & Section validation
      const brRes = await client.query('SELECT id, code, name, is_active FROM branches WHERE id = $1 AND is_deleted = FALSE', [payload.branchId]);
      if (!brRes.rows.length) throw ApiError.notFound('Selected branch not found', 'BRANCH_NOT_FOUND');

      let sec = null;
      if (payload.sectionId) {
        const secRes = await client.query(
          `SELECT s.*, b.code AS branch_code, COALESCE(sc.maximum_capacity, s.max_capacity, 60) AS maximum_capacity
           FROM sections s
           JOIN branches b ON b.id = s.branch_id
           LEFT JOIN section_configurations sc ON sc.section_id = s.id
           WHERE s.id = $1 AND COALESCE(s.is_deleted, FALSE) = FALSE`,
          [payload.sectionId]
        );
        if (!secRes.rows.length) throw ApiError.notFound('Selected section not found', 'SECTION_NOT_FOUND');
        sec = secRes.rows[0];
        if (Number(sec.branch_id) !== Number(payload.branchId)) {
          throw ApiError.badRequest('Selected section does not belong to the chosen branch', 'SECTION_BRANCH_MISMATCH');
        }
        if (!sec.is_active || String(sec.status).toUpperCase() !== 'ACTIVE') {
          throw ApiError.badRequest(`Section "${sec.code}" is not ACTIVE`, 'SECTION_INACTIVE');
        }
        const curCnt = (
          await client.query(
            "SELECT COUNT(*)::int AS cnt FROM student_enrollments WHERE section_id = $1 AND LOWER(COALESCE(status,'active')) = 'active'",
            [sec.id]
          )
        ).rows[0].cnt;
        if (curCnt >= Number(sec.maximum_capacity)) {
          throw ApiError.conflict(`Section "${sec.code}" is already at full capacity (${curCnt}/${sec.maximum_capacity})`, 'SECTION_CAPACITY_FULL');
        }
      }

      // 3. Optional Login Account creation / linking (never plain-text password returned or stored)
      let userId = null;
      let tempSetupToken = null;
      const loginEmail = (payload.accountEmail || payload.personalEmail || `${cleanAdm.toLowerCase()}@student.college.edu`).trim().toLowerCase();

      if (payload.accountMode === 'link' && payload.existingUserId) {
        const uCheck = await client.query('SELECT id FROM users WHERE id = $1 AND is_deleted = FALSE', [payload.existingUserId]);
        if (!uCheck.rows.length) throw ApiError.notFound('Selected existing login account not found');
        userId = uCheck.rows[0].id;
      } else if (payload.accountMode === 'create') {
        const stRole = (await client.query("SELECT id FROM roles WHERE LOWER(name) = 'student' LIMIT 1")).rows[0];
        const dupUser = await client.query('SELECT id FROM users WHERE LOWER(email) = LOWER($1)', [loginEmail]);
        if (dupUser.rows.length) {
          throw ApiError.conflict(`An account with email "${loginEmail}" already exists. Use Link Existing Account instead.`, 'DUPLICATE_USER_EMAIL');
        }
        const rawRandom = crypto.randomBytes(24).toString('hex');
        const passwordHash = await bcrypt.hash(rawRandom, 10);
        const username = (payload.accountUsername || cleanAdm.toLowerCase().replace(/[^a-z0-9_]/g, '_')).slice(0, 60);
        const uIns = await client.query(
          `INSERT INTO users (email, phone, password_hash, role_id, username, student_id, is_active, force_password_reset)
           VALUES ($1,$2,$3,$4,$5,$6,TRUE,TRUE) RETURNING id`,
          [loginEmail, payload.primaryPhone, passwordHash, stRole.id, username, cleanAdm]
        );
        userId = uIns.rows[0].id;

        tempSetupToken = crypto.randomBytes(24).toString('hex');
        const tokenHash = crypto.createHash('sha256').update(tempSetupToken).digest('hex');
        await client.query(
          `INSERT INTO password_reset_tokens (user_id, token_hash, expires_at)
           VALUES ($1,$2,CURRENT_TIMESTAMP + INTERVAL '7 days')`,
          [userId, tokenHash]
        );
      }

      // 4. Determine Roll Number
      let finalRoll = payload.rollNumber ? payload.rollNumber.trim() : null;
      if (finalRoll && sec) {
        const dupRoll = await client.query(
          `SELECT 1 FROM student_enrollments
           WHERE academic_year_id = $1 AND branch_id = $2 AND section_id = $3
             AND roll_number = $4 AND LOWER(COALESCE(status,'active')) = 'active'`,
          [payload.academicYearId, payload.branchId, sec.id, finalRoll]
        );
        if (dupRoll.rows.length) {
          throw ApiError.conflict(`Roll number "${finalRoll}" already exists in section "${sec.code}"`, 'DUPLICATE_ROLL_NUMBER');
        }
      } else if (!finalRoll && sec) {
        finalRoll = await generateNextRollNumberTx(client, { section: sec, academicYearId: payload.academicYearId });
      }

      // 5. Create Canonical Student Master Profile
      const stuIns = await client.query(
        `INSERT INTO student_profiles (
           institution_id, user_id, admission_number, roll_number, first_name, last_name,
           gender, date_of_birth, blood_group, aadhaar_number, nationality, mother_tongue,
           category, primary_phone, emergency_contact, personal_email, college_email,
           present_address, permanent_address, previous_school, previous_qualification,
           previous_board, tenth_gpa_or_marks, profile_photo_url, admission_date,
           admission_category, status, custom_fields, created_by, updated_by
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,COALESCE($25::date, CURRENT_DATE),$26,'Active',$27,$28,$28)
         RETURNING *`,
        [
          1,
          userId,
          cleanAdm,
          finalRoll,
          payload.firstName.trim(),
          (payload.lastName || '').trim(),
          payload.gender,
          payload.dateOfBirth,
          payload.bloodGroup || null,
          payload.aadhaarNumber || null,
          payload.nationality || 'Indian',
          payload.motherTongue || null,
          payload.category || 'General',
          payload.primaryPhone.trim(),
          payload.emergencyContact || null,
          payload.personalEmail || null,
          loginEmail,
          payload.presentAddress || '',
          payload.permanentAddress || payload.presentAddress || '',
          payload.previousSchool || '',
          payload.previousQualification || 'SSC',
          payload.previousBoard || '',
          payload.tenthGpaOrMarks || '',
          payload.profilePhotoUrl || null,
          payload.admissionDate || null,
          payload.admissionCategory || 'Convenor / Merit',
          JSON.stringify(payload.customValues || {}),
          actor?.id || null,
        ]
      );
      const student = stuIns.rows[0];

      // 6. Create Academic Enrollment
      await client.query(
        `INSERT INTO student_enrollments (
           institution_id, student_id, academic_year_id, year_id, branch_id, section_id,
           roll_number, enrollment_date, status, allocated_by, remarks
         ) VALUES (1,$1,$2,$3,$4,$5,$6,COALESCE($7::date, CURRENT_DATE),'active',$8,'Initial registration enrollment')`,
        [
          student.id,
          payload.academicYearId,
          payload.yearId || 1,
          payload.branchId,
          sec?.id || null,
          finalRoll,
          payload.admissionDate || null,
          actor?.id || null,
        ]
      );

      // 7. Link Existing Parent or Create Non-Duplicate Parent Profile
      let parentId = payload.existingParentId || null;
      if (!parentId && (payload.fatherPhone || payload.guardianPhone || payload.fatherName || payload.guardianName)) {
        const lookupPhone = (payload.fatherPhone || payload.guardianPhone || '').trim();
        const existingParent = lookupPhone
          ? await client.query(
              'SELECT id FROM parent_profiles WHERE father_phone = $1 OR guardian_phone = $1 LIMIT 1',
              [lookupPhone]
            )
          : { rows: [] };

        if (existingParent.rows.length) {
          parentId = existingParent.rows[0].id;
        } else {
          const pIns = await client.query(
            `INSERT INTO parent_profiles (
               father_name, father_phone, father_email, mother_name, mother_phone, mother_email,
               guardian_name, guardian_relation, guardian_phone, guardian_email, guardian_address, email, address
             ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13) RETURNING id`,
            [
              payload.fatherName || null,
              payload.fatherPhone || null,
              payload.fatherEmail || null,
              payload.motherName || null,
              payload.motherPhone || null,
              payload.motherEmail || null,
              payload.guardianName || payload.fatherName || payload.motherName || 'Parent/Guardian',
              payload.guardianRelation || 'Father',
              payload.guardianPhone || payload.fatherPhone || payload.motherPhone || null,
              payload.guardianEmail || null,
              payload.guardianAddress || payload.permanentAddress || null,
              payload.guardianEmail || payload.fatherEmail || null,
              payload.guardianAddress || payload.permanentAddress || null,
            ]
          );
          parentId = pIns.rows[0].id;
        }
      }

      if (parentId) {
        await client.query(
          `INSERT INTO parent_student_links (parent_id, student_id, relationship_type, is_primary_contact, verification_status, verified_by, verified_at)
           VALUES ($1,$2,$3,TRUE,'verified',$4,CURRENT_TIMESTAMP)`,
          [parentId, student.id, payload.guardianRelation || 'Father', actor?.id || null]
        );
      }

      // 8. Save Login Link & Custom Values & Initial Documents
      if (userId) {
        await client.query(
          `INSERT INTO student_account_links (student_id, user_id, portal_access_status, invitation_sent_at)
           VALUES ($1,$2,'active',$3)`,
          [student.id, userId, tempSetupToken ? new Date() : null]
        );
      }

      for (const [fid, val] of Object.entries(payload.customValues || {})) {
        if (!/^[0-9a-f-]{36}$/i.test(fid)) continue;
        await client.query(
          `INSERT INTO student_custom_field_values (student_id, field_id, value_json, updated_by)
           VALUES ($1,$2,$3,$4) ON CONFLICT (student_id, field_id) DO UPDATE SET value_json = EXCLUDED.value_json`,
          [student.id, fid, JSON.stringify({ value: val }), actor?.id || null]
        );
      }

      for (const doc of payload.documents || []) {
        await client.query(
          `INSERT INTO student_documents (
             student_id, document_category, document_title, file_name, file_url,
             mime_type, file_size_bytes, is_restricted, verification_status, uploaded_by
           ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'pending',$9)`,
          [
            student.id,
            doc.documentCategory,
            doc.documentTitle,
            doc.fileName,
            doc.fileUrl || `private://students/${student.id}/${doc.fileName}`,
            doc.mimeType,
            doc.fileSizeBytes,
            doc.isRestricted !== false,
            actor?.id || null,
          ]
        );
      }

      await client.query(
        `INSERT INTO student_status_history (student_id, previous_status, new_status, reason, changed_by)
         VALUES ($1, NULL, 'Active', 'Student registered into canonical profile & enrolled', $2)`,
        [student.id, actor?.id || null]
      );

      await client.query(
        `INSERT INTO student_audit_logs (actor_id, actor_role, action, student_id, new_value, reason)
         VALUES ($1,$2,'STUDENT_REGISTERED',$3,$4,'Registered via Student Management Wizard')`,
        [actor?.id || null, actor?.role || 'chairman', student.id, JSON.stringify({ admissionNumber: cleanAdm, branchId: payload.branchId, sectionId: sec?.id })]
      );

      await AuditRepository.record({
        userId: actor?.id,
        actorName: actor?.name || actor?.email,
        actorRole: actor?.role,
        action: 'STUDENT_REGISTERED',
        module: 'students',
        entityType: 'STUDENT',
        entityId: student.id,
        newValues: { admissionNumber: cleanAdm, branchId: payload.branchId, sectionId: sec?.id, accountCreated: Boolean(tempSetupToken) },
        reason: 'Student registration completed',
        client,
      });

      invalidateStudentCaches();

      // Post-commit safe email dispatch (logged explicitly; never stores raw token inside student tables)
      let emailDelivery = null;
      if (tempSetupToken && payload.sendActivationEmail !== false) {
        const resEmail = await sendTransactionalEmail({
          to: loginEmail,
          subject: 'Welcome! Activate Your Student Portal Account',
          htmlContent: `<p>Dear ${student.first_name},</p><p>Your Admission Number is <strong>${cleanAdm}</strong>. Use your secure password-setup token to activate your student portal login.</p>`,
          textContent: `Welcome ${student.first_name}. Admission No: ${cleanAdm}.`,
        });
        await query(
          `INSERT INTO email_dispatch_logs (recipient_group, recipient_count, recipients_list, subject, status, provider_message_id, error_message, sent_by)
           VALUES ('student_activation', 1, $1, 'Welcome! Activate Your Student Portal Account', $2, $3, $4, $5)`,
          [JSON.stringify([loginEmail]), resEmail.success ? 'sent' : 'failed', resEmail.messageId || null, resEmail.error || null, actor?.id || null]
        ).catch(() => {});
        emailDelivery = resEmail;
      }

      return { student, rollNumber: finalRoll, accountCreated: Boolean(tempSetupToken), emailDelivery };
    });
  },

  async getStudentProfileOverview(studentId, actor) {
    await assertActorCanAccessStudent(actor, studentId);
    const res = await query(
      `SELECT sp.*,
              se.id AS current_enrollment_id, se.academic_year_id, ay.name AS academic_year_name,
              se.branch_id, b.code AS branch_code, b.name AS branch_name,
              se.section_id, s.name AS section_name, s.code AS section_code,
              se.year_id, y.name AS study_year_name, COALESCE(se.roll_number, sp.roll_number) AS active_roll_number,
              se.status AS enrollment_status,
              u.username, u.is_active AS user_active, u.last_login_at,
              sal.portal_access_status
       FROM student_profiles sp
       LEFT JOIN LATERAL (
         SELECT * FROM student_enrollments WHERE student_id = sp.id
         ORDER BY (LOWER(COALESCE(status,'active')) = 'active') DESC, academic_year_id DESC, id DESC LIMIT 1
       ) se ON TRUE
       LEFT JOIN academic_years ay ON ay.id = se.academic_year_id
       LEFT JOIN branches b ON b.id = se.branch_id
       LEFT JOIN sections s ON s.id = se.section_id
       LEFT JOIN years y ON y.id = se.year_id
       LEFT JOIN student_account_links sal ON sal.student_id = sp.id
       LEFT JOIN users u ON u.id = COALESCE(sp.user_id, sal.user_id)
       WHERE sp.id = $1 AND sp.is_deleted = FALSE`,
      [studentId]
    );
    if (!res.rows.length) throw ApiError.notFound('Student record not found', 'STUDENT_NOT_FOUND');

    const [customValsRes] = await Promise.all([
      query(
        `SELECT scf.id AS field_id, scf.field_key, scf.field_label, scf.field_type, scfv.value_json
         FROM student_custom_fields scf
         LEFT JOIN student_custom_field_values scfv ON scfv.field_id = scf.id AND scfv.student_id = $1
         WHERE scf.is_active = TRUE ORDER BY scf.display_order ASC`,
        [studentId]
      ),
    ]);

    return { student: res.rows[0], customFields: customValsRes.rows };
  },

  async updateStudentProfile(studentId, payload, actor) {
    await assertActorCanAccessStudent(actor, studentId);
    const existing = (await query('SELECT * FROM student_profiles WHERE id = $1 AND is_deleted = FALSE', [studentId])).rows[0];
    if (!existing) throw ApiError.notFound('Student not found');

    const fields = {
      first_name: payload.firstName,
      last_name: payload.lastName,
      date_of_birth: payload.dateOfBirth,
      gender: payload.gender,
      blood_group: payload.bloodGroup,
      nationality: payload.nationality,
      mother_tongue: payload.motherTongue,
      category: payload.category,
      primary_phone: payload.primaryPhone,
      emergency_contact: payload.emergencyContact,
      personal_email: payload.personalEmail,
      college_email: payload.collegeEmail,
      present_address: payload.presentAddress,
      permanent_address: payload.permanentAddress,
      previous_school: payload.previousSchool,
      previous_qualification: payload.previousQualification,
      profile_photo_url: payload.profilePhotoUrl,
    };

    const sets = ['updated_by = $2'];
    const params = [studentId, actor?.id || null];
    for (const [col, val] of Object.entries(fields)) {
      if (val !== undefined) {
        params.push(val);
        sets.push(`${col} = $${params.length}`);
      }
    }

    const updRes = await query(`UPDATE student_profiles SET ${sets.join(', ')} WHERE id = $1 RETURNING *`, params);
    await query(
      `INSERT INTO student_audit_logs (actor_id, actor_role, action, student_id, previous_value, new_value, reason)
       VALUES ($1,$2,'STUDENT_PROFILE_UPDATED',$3,$4,$5,$6)`,
      [actor?.id || null, actor?.role || 'chairman', studentId, JSON.stringify({ primary_phone: existing.primary_phone }), JSON.stringify(payload), payload.reason || 'Profile updated']
    );
    invalidateStudentCaches();
    return updRes.rows[0];
  },

  async getStudentTabParents(studentId, actor) {
    await assertActorCanAccessStudent(actor, studentId);
    const res = await query(
      `SELECT psl.id AS link_id, psl.relationship_type, psl.is_primary_contact, psl.verification_status, psl.created_at AS linked_at,
              pp.*, u.email AS account_email, u.username, u.is_active AS portal_active
       FROM parent_student_links psl
       JOIN parent_profiles pp ON pp.id = psl.parent_id
       LEFT JOIN users u ON u.id = pp.user_id
       WHERE psl.student_id = $1
       ORDER BY psl.is_primary_contact DESC, psl.created_at ASC`,
      [studentId]
    );
    return res.rows;
  },

  async linkParentToStudent(studentId, payload, actor) {
    const stu = (await query('SELECT id FROM student_profiles WHERE id = $1 AND is_deleted = FALSE', [studentId])).rows[0];
    if (!stu) throw ApiError.notFound('Student not found');

    return withTransaction(async (client) => {
      let parentId = payload.existingParentId || null;
      if (!parentId) {
        const phone = (payload.fatherPhone || payload.guardianPhone || payload.motherPhone || '').trim();
        if (phone) {
          const dup = await client.query('SELECT id FROM parent_profiles WHERE father_phone = $1 OR guardian_phone = $1 LIMIT 1', [phone]);
          if (dup.rows.length) parentId = dup.rows[0].id;
        }
        if (!parentId) {
          const ins = await client.query(
            `INSERT INTO parent_profiles (father_name, father_phone, father_email, mother_name, mother_phone, mother_email, guardian_name, guardian_relation, guardian_phone, guardian_email, address, email)
             VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING id`,
            [
              payload.fatherName || null,
              payload.fatherPhone || null,
              payload.fatherEmail || null,
              payload.motherName || null,
              payload.motherPhone || null,
              payload.motherEmail || null,
              payload.guardianName || payload.fatherName || payload.motherName || 'Parent',
              payload.relationshipType || 'Father',
              payload.guardianPhone || payload.fatherPhone || null,
              payload.guardianEmail || null,
              payload.address || null,
              payload.guardianEmail || payload.fatherEmail || null,
            ]
          );
          parentId = ins.rows[0].id;
        }
      }

      const dupLink = await client.query('SELECT id FROM parent_student_links WHERE parent_id = $1 AND student_id = $2', [parentId, studentId]);
      if (dupLink.rows.length) {
        throw ApiError.conflict('This parent profile is already linked to this student', 'DUPLICATE_PARENT_LINK');
      }

      const linkRes = await client.query(
        `INSERT INTO parent_student_links (parent_id, student_id, relationship_type, is_primary_contact, verification_status, verified_by, verified_at)
         VALUES ($1,$2,$3,$4,'verified',$5,CURRENT_TIMESTAMP) RETURNING *`,
        [parentId, studentId, payload.relationshipType, Boolean(payload.isPrimaryContact), actor?.id || null]
      );

      await client.query(
        `INSERT INTO student_audit_logs (actor_id, actor_role, action, student_id, new_value, reason)
         VALUES ($1,$2,'PARENT_LINKED',$3,$4,'Linked canonical parent profile')`,
        [actor?.id || null, actor?.role || 'chairman', studentId, JSON.stringify({ parentId, relationshipType: payload.relationshipType })]
      );
      return linkRes.rows[0];
    });
  },

  async getStudentTabAcademics(studentId, actor) {
    await assertActorCanAccessStudent(actor, studentId);
    const res = await query(
      `SELECT se.*, ay.name AS academic_year_name, b.code AS branch_code, b.name AS branch_name,
              s.name AS section_name, s.code AS section_code, y.name AS study_year_name
       FROM student_enrollments se
       LEFT JOIN academic_years ay ON ay.id = se.academic_year_id
       LEFT JOIN branches b ON b.id = se.branch_id
       LEFT JOIN sections s ON s.id = se.section_id
       LEFT JOIN years y ON y.id = se.year_id
       WHERE se.student_id = $1
       ORDER BY se.academic_year_id DESC, se.id DESC`,
      [studentId]
    );
    return res.rows;
  },

  async addAcademicEnrollment(studentId, payload, actor) {
    const stu = (await query('SELECT id FROM student_profiles WHERE id = $1 AND is_deleted = FALSE', [studentId])).rows[0];
    if (!stu) throw ApiError.notFound('Student not found');

    const dup = await query(
      "SELECT id FROM student_enrollments WHERE student_id = $1 AND academic_year_id = $2 AND LOWER(COALESCE(status,'active')) = 'active'",
      [studentId, payload.academicYearId]
    );
    if (dup.rows.length) {
      throw ApiError.conflict('Student already has an active enrollment for this academic year. Use Transfer or Promotion instead.', 'DUPLICATE_ACTIVE_ENROLLMENT');
    }

    const res = await query(
      `INSERT INTO student_enrollments (institution_id, student_id, academic_year_id, year_id, branch_id, section_id, roll_number, enrollment_date, status, allocated_by, remarks)
       VALUES (1,$1,$2,$3,$4,$5,$6,COALESCE($7::date, CURRENT_DATE),'active',$8,$9) RETURNING *`,
      [studentId, payload.academicYearId, payload.yearId, payload.branchId, payload.sectionId || null, payload.rollNumber || null, payload.enrollmentDate || null, actor?.id || null, payload.remarks || 'Enrolled via Student Management']
    );
    invalidateStudentCaches();
    return res.rows[0];
  },

  async getStudentTabAttendance(studentId, actor) {
    await assertActorCanAccessStudent(actor, studentId);
    const [sumRes, monthlyRes, subjectRes, recentRes, polRes] = await Promise.all([
      query(
        `SELECT COUNT(ar.id) FILTER (WHERE COALESCE(ats.is_cancelled_class, FALSE) = FALSE AND LOWER(ar.status) NOT IN ('holiday','not marked'))::int AS total_sessions,
                COUNT(ar.id) FILTER (WHERE COALESCE(ats.is_cancelled_class, FALSE) = FALSE AND LOWER(ar.status) = 'present')::int AS present_days,
                COUNT(ar.id) FILTER (WHERE COALESCE(ats.is_cancelled_class, FALSE) = FALSE AND LOWER(ar.status) = 'absent')::int AS absent_days,
                COUNT(ar.id) FILTER (WHERE COALESCE(ats.is_cancelled_class, FALSE) = FALSE AND LOWER(ar.status) IN ('on leave','medical leave'))::int AS leave_days,
                COUNT(ar.id) FILTER (WHERE COALESCE(ats.is_cancelled_class, FALSE) = FALSE AND (LOWER(ar.status) = 'late' OR ar.is_late = TRUE))::int AS late_days,
                COUNT(ar.id) FILTER (WHERE COALESCE(ats.is_cancelled_class, FALSE) = FALSE AND LOWER(ar.status) = 'half day')::int AS half_days,
                COUNT(ar.id) FILTER (WHERE COALESCE(ats.is_cancelled_class, FALSE) = FALSE AND LOWER(ar.status) = 'on duty')::int AS od_days,
                CASE WHEN COUNT(ar.id) FILTER (WHERE COALESCE(ats.is_cancelled_class, FALSE) = FALSE AND LOWER(ar.status) NOT IN ('holiday','not marked')) > 0
                     THEN ROUND((COUNT(ar.id) FILTER (WHERE COALESCE(ats.is_cancelled_class, FALSE) = FALSE AND LOWER(ar.status) IN ('present','late','on duty'))::numeric
                          + COUNT(ar.id) FILTER (WHERE COALESCE(ats.is_cancelled_class, FALSE) = FALSE AND LOWER(ar.status) = 'half day')::numeric * 0.5)
                          / COUNT(ar.id) FILTER (WHERE COALESCE(ats.is_cancelled_class, FALSE) = FALSE AND LOWER(ar.status) NOT IN ('holiday','not marked')) * 100, 1)
                     ELSE 0 END AS attendance_pct
         FROM attendance_records ar
         JOIN attendance_sessions ats ON ats.id = ar.session_id
         WHERE ar.student_id = $1`,
        [studentId]
      ),
      query(
        `SELECT TO_CHAR(DATE_TRUNC('month', ats.session_date), 'YYYY-MM') AS month_key,
                COUNT(ar.id) FILTER (WHERE COALESCE(ats.is_cancelled_class, FALSE) = FALSE)::int AS total,
                COUNT(ar.id) FILTER (WHERE COALESCE(ats.is_cancelled_class, FALSE) = FALSE AND LOWER(ar.status) IN ('present','late','on duty'))::int AS present,
                COUNT(ar.id) FILTER (WHERE COALESCE(ats.is_cancelled_class, FALSE) = FALSE AND LOWER(ar.status) = 'absent')::int AS absent,
                COUNT(ar.id) FILTER (WHERE COALESCE(ats.is_cancelled_class, FALSE) = FALSE AND LOWER(ar.status) IN ('on leave','medical leave'))::int AS on_leave
         FROM attendance_records ar
         JOIN attendance_sessions ats ON ats.id = ar.session_id
         WHERE ar.student_id = $1
         GROUP BY DATE_TRUNC('month', ats.session_date)
         ORDER BY month_key DESC LIMIT 12`,
        [studentId]
      ),
      query(
        `SELECT COALESCE(sub.code, 'GEN') AS subject_code, COALESCE(sub.name, 'General / Daily') AS subject_name,
                COUNT(ar.id) FILTER (WHERE COALESCE(ats.is_cancelled_class, FALSE) = FALSE AND LOWER(ar.status) NOT IN ('holiday','not marked'))::int AS total,
                COUNT(ar.id) FILTER (WHERE COALESCE(ats.is_cancelled_class, FALSE) = FALSE AND LOWER(ar.status) IN ('present','late','on duty'))::int AS attended,
                COUNT(ar.id) FILTER (WHERE COALESCE(ats.is_cancelled_class, FALSE) = FALSE AND LOWER(ar.status) = 'absent')::int AS absent
         FROM attendance_records ar
         JOIN attendance_sessions ats ON ats.id = ar.session_id
         LEFT JOIN subjects sub ON sub.id = ats.subject_id
         WHERE ar.student_id = $1
         GROUP BY sub.id, sub.code, sub.name
         ORDER BY sub.name NULLS LAST`,
        [studentId]
      ),
      query(
        `SELECT ar.id, ats.session_date, ats.session_period, ats.session_type, ar.status, ar.is_late, ar.late_minutes, ar.remarks,
                COALESCE(sub.name, 'Daily Session') AS subject_name
         FROM attendance_records ar
         JOIN attendance_sessions ats ON ats.id = ar.session_id
         LEFT JOIN subjects sub ON sub.id = ats.subject_id
         WHERE ar.student_id = $1
         ORDER BY ats.session_date DESC, ats.session_period ASC NULLS LAST LIMIT 45`,
        [studentId]
      ),
      query(`SELECT minimum_percentage, warning_percentage, critical_percentage FROM attendance_policies WHERE is_active = TRUE ORDER BY created_at DESC LIMIT 1`),
    ]);
    return {
      summary: sumRes.rows[0],
      monthly: monthlyRes.rows,
      subjectWise: subjectRes.rows,
      recent: recentRes.rows,
      policy: polRes.rows[0] || { minimum_percentage: 75, warning_percentage: 80, critical_percentage: 65 },
    };
  },

  async getStudentTabExams(studentId, actor) {
    await assertActorCanAccessStudent(actor, studentId);
    const res = await query(
      `SELECT m.id, m.marks_obtained, m.grade, m.is_absent, m.remarks,
              ex.title AS exam_title, ex.name AS exam_name, ex.exam_type, ex.start_date,
              sub.code AS subject_code, sub.name AS subject_name, es.maximum_marks, es.passing_marks
       FROM marks m
       JOIN examination_subjects es ON es.id = m.examination_subject_id
       JOIN examinations ex ON ex.id = es.examination_id
       JOIN subjects sub ON sub.id = es.subject_id
       WHERE m.student_id = $1
       ORDER BY ex.start_date DESC NULLS LAST, sub.name ASC`,
      [studentId]
    );
    return res.rows;
  },

  async getStudentTabFees(studentId, actor) {
    await assertActorCanAccessStudent(actor, studentId);
    const [accRes, payRes] = await Promise.all([
      query(
        `SELECT sfa.*, ay.name AS academic_year_name, fs.name AS fee_structure_name
         FROM student_fee_accounts sfa
         LEFT JOIN academic_years ay ON ay.id = sfa.academic_year_id
         LEFT JOIN fee_structures fs ON fs.id = sfa.fee_structure_id
         WHERE sfa.student_id = $1
         ORDER BY sfa.created_at DESC`,
        [studentId]
      ),
      query(
        `SELECT id, amount, payment_mode, payment_method, status, verification_status,
                transaction_reference, receipt_number, receipt_url, transaction_date, created_at
         FROM payments WHERE student_id = $1 ORDER BY created_at DESC`,
        [studentId]
      ),
    ]);

    const verifiedPaid = payRes.rows
      .filter((p) => ['completed', 'verified', 'success', 'captured'].includes(String(p.status).toLowerCase()) || String(p.verification_status).toLowerCase() === 'verified')
      .reduce((sum, p) => sum + Number(p.amount || 0), 0);

    const totalAssigned = accRes.rows.reduce((sum, a) => sum + Number(a.net_payable || a.total_fee || 0), 0);
    return {
      accounts: accRes.rows,
      payments: payRes.rows,
      summary: {
        totalAssigned,
        verifiedPaid,
        pendingBalance: Math.max(0, totalAssigned - verifiedPaid),
      },
    };
  },

  async getStudentTabActivity(studentId, actor) {
    await assertActorCanAccessStudent(actor, studentId);
    const [audRes, stRes] = await Promise.all([
      query('SELECT * FROM student_audit_logs WHERE student_id = $1 ORDER BY created_at DESC LIMIT 100', [studentId]),
      query('SELECT * FROM student_status_history WHERE student_id = $1 ORDER BY created_at DESC LIMIT 30', [studentId]),
    ]);
    return { activityLogs: audRes.rows, statusHistory: stRes.rows };
  },
};
