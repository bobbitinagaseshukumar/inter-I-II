import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { query, withTransaction } from '../../database/index.js';
import { ApiError } from '../../utils/apiError.js';
import { AuditRepository } from '../../repositories/index.js';
import { StorageService } from '../storage.service.js';
import { sendTransactionalEmail } from '../email.service.js';
import { cache } from '../../utils/cache.js';

const CACHE_PREFIX = 'faculty:';
export function invalidateFacultyCaches() {
  cache.invalidatePrefix(CACHE_PREFIX);
}

const ALLOWED_FACULTY_DOC_MIMES = new Set(['application/pdf', 'image/jpeg', 'image/jpg', 'image/png']);
export function validateFacultyDocMeta(doc) {
  const name = String(doc.originalFilename || '').trim();
  const ext = name.includes('.') ? name.split('.').pop().toLowerCase() : '';
  const mime = String(doc.mimeType || '').toLowerCase();
  if (!['pdf', 'jpg', 'jpeg', 'png'].includes(ext) || !ALLOWED_FACULTY_DOC_MIMES.has(mime)) {
    throw ApiError.badRequest(`Unsupported file format for "${name}". Allowed: PDF, JPG, JPEG, PNG`, 'INVALID_FILE_TYPE');
  }
  if (Number(doc.fileSizeBytes || 0) > 8 * 1024 * 1024) {
    throw ApiError.badRequest(`File "${name}" exceeds 8 MB limit`, 'FILE_TOO_LARGE');
  }
}

export async function assertActorCanAccessFaculty(actor, facultyId, { section = 'general' } = {}) {
  const role = String(actor?.role || '').toLowerCase();
  if (['chairman', 'super_admin', 'principal'].includes(role)) return;

  if (role === 'accountant') {
    if (['salary', 'directory'].includes(section)) return;
    throw ApiError.forbidden('Accountant access is restricted to permitted faculty identity and salary information', 'ACCOUNTANT_SCOPE_RESTRICTED');
  }

  if (role === 'faculty') {
    const own = (
      await query('SELECT 1 FROM faculty_profiles WHERE id = $1 AND user_id = $2 AND is_deleted = FALSE', [facultyId, actor?.id])
    ).rows.length;
    if (!own) {
      throw ApiError.forbidden('Faculty members may only access their own faculty record', 'FACULTY_OWN_RECORD_ONLY');
    }
    return;
  }

  throw ApiError.forbidden(`Role "${role}" is not permitted to access private faculty HR records`);
}

export const FacultyMasterService = {
  async getReferenceOptions() {
    const [ayRes, brRes, secRes, subRes, deptRes, leaveTypesRes, setRes] = await Promise.all([
      query('SELECT id, name, code, start_date, end_date, status, is_current FROM academic_years WHERE COALESCE(is_archived, FALSE) = FALSE ORDER BY is_current DESC, start_date DESC'),
      query('SELECT id, code, name, is_active FROM branches WHERE is_deleted = FALSE ORDER BY display_order ASC, id ASC'),
      query('SELECT id, code, name, branch_id, academic_year_id, year_id FROM sections WHERE COALESCE(is_deleted, FALSE) = FALSE AND UPPER(COALESCE(status,\'ACTIVE\')) <> \'ARCHIVED\' ORDER BY branch_id, name ASC'),
      query('SELECT id, code, name, branch_id, year_id, weekly_hours FROM subjects WHERE is_active = TRUE ORDER BY name ASC'),
      query(
        `SELECT d.*, TRIM(CONCAT(fp.first_name,' ',fp.last_name)) AS head_name
         FROM departments d
         LEFT JOIN faculty_profiles fp ON fp.id = d.head_faculty_id
         ORDER BY d.name ASC`
      ),
      query('SELECT * FROM faculty_leave_types WHERE is_active = TRUE ORDER BY code ASC'),
      query('SELECT * FROM faculty_settings WHERE institution_id = 1 LIMIT 1'),
    ]);

    return {
      academicYears: ayRes.rows,
      branches: brRes.rows,
      sections: secRes.rows,
      subjects: subRes.rows,
      departments: deptRes.rows,
      leaveTypes: leaveTypesRes.rows,
      settings: setRes.rows[0] || {},
    };
  },

  async getOverviewDashboard({ academicYearId = null, departmentId = null, branchId = null, employmentStatus = null, designation = null } = {}) {
    const ayId = academicYearId ? Number(academicYearId) : null;
    const dId = departmentId ? Number(departmentId) : null;
    const bId = branchId ? Number(branchId) : null;

    const cacheKey = `${CACHE_PREFIX}overview:${ayId || 'all'}:${dId || 'all'}:${bId || 'all'}:${employmentStatus || 'all'}:${designation || 'all'}`;
    const hit = cache.get(cacheKey);
    if (hit) return hit;

    const filterSql = `
      WHERE fp.is_deleted = FALSE
        AND ($1::int IS NULL OR fp.department_id = $1)
        AND ($2::int IS NULL OR EXISTS (
          SELECT 1 FROM faculty_branch_assignments fba WHERE fba.faculty_id = fp.id AND fba.branch_id = $2 AND UPPER(fba.status) = 'ACTIVE'
            AND ($3::int IS NULL OR fba.academic_year_id = $3)
        ))
        AND ($4::text IS NULL OR LOWER(COALESCE(fp.employment_status,'active')) = LOWER($4))
        AND ($5::text IS NULL OR LOWER(COALESCE(fp.designation,'')) = LOWER($5))
    `;
    const params = [dId, bId, ayId, employmentStatus || null, designation || null];

    const [kpiRes, byDeptRes, byBranchRes, byStatusRes, workloadRes, monthlyJoinRes, attSummaryRes] = await Promise.all([
      query(
        `SELECT
           COUNT(DISTINCT fp.id)::int AS total_faculty,
           COUNT(DISTINCT fp.id) FILTER (WHERE LOWER(COALESCE(fp.employment_status,'active')) = 'active' AND fp.is_active = TRUE)::int AS active_faculty,
           COUNT(DISTINCT fp.id) FILTER (WHERE LOWER(COALESCE(fp.employment_status,'')) IN ('inactive','resigned','retired','suspended') OR fp.is_active = FALSE)::int AS inactive_faculty,
           COUNT(DISTINCT fp.id) FILTER (WHERE fp.date_of_joining >= CURRENT_DATE - INTERVAL '60 days')::int AS newly_joined,
           COUNT(DISTINCT fp.id) FILTER (WHERE LOWER(COALESCE(fp.employment_status,'')) = 'on leave' OR EXISTS (
             SELECT 1 FROM faculty_leave_requests flr WHERE flr.faculty_id = fp.id AND flr.status = 'APPROVED' AND CURRENT_DATE BETWEEN flr.start_date AND flr.end_date
           ))::int AS on_leave,
           COUNT(DISTINCT fp.id) FILTER (WHERE fp.user_id IS NULL)::int AS without_login_accounts,
           COUNT(DISTINCT fp.id) FILTER (WHERE EXISTS (
             SELECT 1 FROM faculty_branch_assignments fba WHERE fba.faculty_id = fp.id AND UPPER(fba.status) = 'ACTIVE'
           ))::int AS assigned_to_branches,
           COUNT(DISTINCT fp.id) FILTER (WHERE NOT EXISTS (
             SELECT 1 FROM section_subject_assignments ssa WHERE ssa.faculty_id = fp.id AND UPPER(ssa.status) = 'ACTIVE'
           ) AND NOT EXISTS (
             SELECT 1 FROM faculty_assignments fa WHERE fa.faculty_id = fp.id AND UPPER(COALESCE(fa.status,'ACTIVE')) = 'ACTIVE' AND fa.subject_id IS NOT NULL
           ))::int AS without_subject_assignments,
           COUNT(DISTINCT fp.id) FILTER (WHERE NOT EXISTS (
             SELECT 1 FROM timetable_entries te WHERE te.faculty_id = fp.id
           ))::int AS without_timetable_assignments,
           COUNT(DISTINCT fp.id) FILTER (WHERE EXISTS (
             SELECT 1 FROM faculty_documents fd WHERE fd.faculty_id = fp.id AND UPPER(fd.verification_status) IN ('PENDING','RESUBMISSION_REQUIRED')
           ))::int AS pending_doc_verification
         FROM faculty_profiles fp
         ${filterSql}`,
        params
      ),
      query(
        `SELECT COALESCE(d.name, 'Unassigned') AS department_name, COUNT(fp.id)::int AS count
         FROM faculty_profiles fp
         LEFT JOIN departments d ON d.id = fp.department_id
         WHERE fp.is_deleted = FALSE
         GROUP BY d.id, d.name ORDER BY count DESC`
      ),
      query(
        `SELECT b.code AS branch_code, b.name AS branch_name, COUNT(DISTINCT fba.faculty_id)::int AS count
         FROM branches b
         LEFT JOIN faculty_branch_assignments fba ON fba.branch_id = b.id AND UPPER(fba.status) = 'ACTIVE'
           AND ($1::int IS NULL OR fba.academic_year_id = $1)
         WHERE b.is_deleted = FALSE
         GROUP BY b.id, b.code, b.name, b.display_order ORDER BY b.display_order ASC`,
        [ayId]
      ),
      query(
        `SELECT COALESCE(employment_status, CASE WHEN is_active THEN 'Active' ELSE 'Inactive' END) AS status, COUNT(*)::int AS count
         FROM faculty_profiles WHERE is_deleted = FALSE
         GROUP BY 1 ORDER BY count DESC`
      ),
      query(
        `SELECT fp.id, TRIM(CONCAT(fp.first_name,' ',fp.last_name)) AS faculty_name, fp.employee_code,
                fp.max_weekly_periods,
                COUNT(DISTINCT te.id)::int AS weekly_periods
         FROM faculty_profiles fp
         LEFT JOIN timetable_entries te ON te.faculty_id = fp.id
         WHERE fp.is_deleted = FALSE
         GROUP BY fp.id ORDER BY weekly_periods DESC, fp.first_name ASC LIMIT 12`
      ),
      query(
        `SELECT TO_CHAR(DATE_TRUNC('month', COALESCE(date_of_joining, created_at::date)), 'YYYY-MM') AS month_key,
                COUNT(*)::int AS joined_count
         FROM faculty_profiles WHERE is_deleted = FALSE
         GROUP BY 1 ORDER BY 1 ASC LIMIT 12`
      ),
      query(
        `SELECT status, COUNT(*)::int AS count
         FROM faculty_attendance
         WHERE attendance_date >= CURRENT_DATE - INTERVAL '30 days'
         GROUP BY status`
      ),
    ]);

    const data = {
      cards: kpiRes.rows[0] || {},
      charts: {
        byDepartment: byDeptRes.rows,
        byBranch: byBranchRes.rows,
        byStatus: byStatusRes.rows,
        workloadDistribution: workloadRes.rows,
        monthlyJoining: monthlyJoinRes.rows,
        attendanceSummary: attSummaryRes.rows,
      },
    };
    cache.set(cacheKey, data, 20000);
    return data;
  },

  async listFaculty({
    search = '',
    departmentId = null,
    branchId = null,
    subjectId = null,
    designation = null,
    employmentStatus = null,
    academicYearId = null,
    accountStatus = null,
    page = 1,
    limit = 20,
    sortBy = 'first_name',
    sortDir = 'ASC',
  } = {}) {
    const sortMap = {
      first_name: "TRIM(CONCAT(fp.first_name,' ',fp.last_name))",
      employee_code: 'fp.employee_code',
      date_of_joining: 'fp.date_of_joining',
      designation: 'fp.designation',
      created_at: 'fp.created_at',
    };
    const sortExpr = sortMap[sortBy] || sortMap.first_name;
    const dir = String(sortDir).toUpperCase() === 'DESC' ? 'DESC' : 'ASC';

    const pageNum = Math.max(1, Number(page) || 1);
    const pageLimit = Math.min(100, Math.max(1, Number(limit) || 20));
    const offset = (pageNum - 1) * pageLimit;
    const sp = search?.trim() ? `%${search.trim()}%` : null;

    const params = [
      sp,
      departmentId ? Number(departmentId) : null,
      branchId ? Number(branchId) : null,
      subjectId ? Number(subjectId) : null,
      designation || null,
      employmentStatus || null,
      academicYearId ? Number(academicYearId) : null,
      accountStatus || null,
    ];

    const where = `
      WHERE fp.is_deleted = FALSE
        AND ($1::text IS NULL OR CONCAT(fp.first_name,' ',fp.last_name) ILIKE $1 OR fp.employee_code ILIKE $1 OR COALESCE(fp.official_email, u.email, '') ILIKE $1 OR fp.contact_phone ILIKE $1 OR COALESCE(d.name,'') ILIKE $1)
        AND ($2::int IS NULL OR fp.department_id = $2)
        AND ($3::int IS NULL OR EXISTS (SELECT 1 FROM faculty_branch_assignments fba WHERE fba.faculty_id = fp.id AND fba.branch_id = $3 AND UPPER(fba.status) = 'ACTIVE' AND ($7::int IS NULL OR fba.academic_year_id = $7)))
        AND ($4::int IS NULL OR EXISTS (SELECT 1 FROM section_subject_assignments ssa WHERE ssa.faculty_id = fp.id AND ssa.subject_id = $4 AND UPPER(ssa.status) = 'ACTIVE'))
        AND ($5::text IS NULL OR LOWER(COALESCE(fp.designation,'')) = LOWER($5))
        AND ($6::text IS NULL OR LOWER(COALESCE(fp.employment_status,'active')) = LOWER($6))
        AND ($8::text IS NULL OR (
          ($8 = 'linked' AND fp.user_id IS NOT NULL AND COALESCE(u.is_active, TRUE) = TRUE)
          OR ($8 = 'unlinked' AND fp.user_id IS NULL)
          OR ($8 = 'inactive' AND fp.user_id IS NOT NULL AND u.is_active = FALSE)
        ))
    `;

    const [cntRes, rowsRes] = await Promise.all([
      query(
        `SELECT COUNT(DISTINCT fp.id)::int AS total
         FROM faculty_profiles fp
         LEFT JOIN departments d ON d.id = fp.department_id
         LEFT JOIN users u ON u.id = fp.user_id
         ${where}`,
        params
      ),
      query(
        `SELECT fp.id, fp.user_id, fp.employee_code, fp.first_name, fp.last_name,
                TRIM(CONCAT(fp.first_name,' ',fp.last_name)) AS full_name,
                fp.profile_photo_url, fp.designation, fp.department_id, d.name AS department_name, d.code AS department_code,
                fp.employment_type, fp.employment_status, fp.date_of_joining, fp.contact_phone,
                COALESCE(fp.official_email, u.email) AS official_email,
                fp.is_active, u.is_active AS login_active, u.username, u.last_login_at,
                (SELECT STRING_AGG(DISTINCT b.code, ', ') FROM faculty_branch_assignments fba JOIN branches b ON b.id = fba.branch_id WHERE fba.faculty_id = fp.id AND UPPER(fba.status) = 'ACTIVE') AS assigned_branches,
                (SELECT STRING_AGG(DISTINCT sub.name, ', ') FROM section_subject_assignments ssa JOIN subjects sub ON sub.id = ssa.subject_id WHERE ssa.faculty_id = fp.id AND UPPER(ssa.status) = 'ACTIVE') AS assigned_subjects
         FROM faculty_profiles fp
         LEFT JOIN departments d ON d.id = fp.department_id
         LEFT JOIN users u ON u.id = fp.user_id
         ${where}
         ORDER BY ${sortExpr} ${dir}, fp.id ASC
         LIMIT $9 OFFSET $10`,
        [...params, pageLimit, offset]
      ),
    ]);

    return {
      faculty: rowsRes.rows,
      pagination: {
        total: cntRes.rows[0].total,
        page: pageNum,
        limit: pageLimit,
        pages: Math.max(1, Math.ceil(cntRes.rows[0].total / pageLimit)),
      },
    };
  },

  async registerFaculty(payload, actor) {
    const cleanCode = payload.employeeCode.trim().toUpperCase();
    const cleanEmail = (payload.officialEmail || payload.personalEmail || `${cleanCode.toLowerCase()}@faculty.college.edu`).trim().toLowerCase();

    for (const doc of payload.documents || []) {
      validateFacultyDocMeta(doc);
    }

    const created = await withTransaction(async (client) => {
      const dupCode = await client.query(
        'SELECT id FROM faculty_profiles WHERE UPPER(TRIM(employee_code)) = $1 AND is_deleted = FALSE',
        [cleanCode]
      );
      if (dupCode.rows.length) {
        throw ApiError.conflict(`Faculty ID "${cleanCode}" is already registered`, 'DUPLICATE_FACULTY_ID');
      }

      if (payload.officialEmail) {
        const dupEmail = await client.query(
          'SELECT id FROM faculty_profiles WHERE LOWER(TRIM(official_email)) = $1 AND is_deleted = FALSE',
          [cleanEmail]
        );
        if (dupEmail.rows.length) {
          throw ApiError.conflict(`Official email "${cleanEmail}" is already assigned to another faculty profile`, 'DUPLICATE_FACULTY_EMAIL');
        }
      }

      if (payload.departmentId) {
        const dep = await client.query('SELECT id FROM departments WHERE id = $1', [payload.departmentId]);
        if (!dep.rows.length) throw ApiError.notFound('Selected primary department not found');
      }

      // Optional login account creation / linking (never plaintext password)
      let userId = null;
      let inviteToken = null;
      if (payload.accountMode === 'link' && payload.existingUserId) {
        const uRes = await client.query('SELECT id FROM users WHERE id = $1 AND is_deleted = FALSE', [payload.existingUserId]);
        if (!uRes.rows.length) throw ApiError.notFound('Selected existing login user account not found');
        userId = uRes.rows[0].id;
      } else if (payload.accountMode === 'create') {
        const existUsr = await client.query('SELECT id FROM users WHERE LOWER(email) = $1', [cleanEmail]);
        if (existUsr.rows.length) {
          throw ApiError.conflict(`A login user account with email "${cleanEmail}" already exists. Use Link Existing Account instead.`, 'DUPLICATE_USER_EMAIL');
        }
        const facRole = (await client.query("SELECT id FROM roles WHERE LOWER(name) = 'faculty' LIMIT 1")).rows[0];
        const passHash = await bcrypt.hash(crypto.randomBytes(20).toString('hex'), 10);
        const uName = cleanCode.toLowerCase().replace(/[^a-z0-9_]/g, '_');
        const uIns = await client.query(
          `INSERT INTO users (email, phone, password_hash, role_id, username, faculty_id, is_active, force_password_reset)
           VALUES ($1,$2,$3,$4,$5,$6,TRUE,TRUE) RETURNING id`,
          [cleanEmail, payload.contactPhone, passHash, facRole.id, uName, cleanCode]
        );
        userId = uIns.rows[0].id;

        inviteToken = crypto.randomBytes(20).toString('hex');
        const tokenHash = crypto.createHash('sha256').update(inviteToken).digest('hex');
        await client.query(
          'INSERT INTO password_reset_tokens (user_id, token_hash, expires_at) VALUES ($1,$2,CURRENT_TIMESTAMP + INTERVAL \'7 days\')',
          [userId, tokenHash]
        );
      }

      // Insert Canonical Faculty Profile
      const qualSummary = (payload.qualifications || []).map((q) => q.degree).join(', ') || 'Postgraduate';
      const fpIns = await client.query(
        `INSERT INTO faculty_profiles (
           institution_id, user_id, employee_code, first_name, last_name, designation, department_id,
           qualifications, specialization, years_of_experience, date_of_joining, contact_phone, bio,
           profile_photo_url, date_of_birth, gender, blood_group, personal_email, official_email,
           present_address, permanent_address, emergency_contact, employment_type, employment_status,
           previous_institution, previous_designation, max_weekly_periods, max_daily_periods,
           custom_fields, is_active, created_by, updated_by
         ) VALUES (
           1,$1,$2,$3,$4,$5,$6,$7,$8,$9,COALESCE($10::date, CURRENT_DATE),$11,$12,$13,$14::date,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25,$26,$27,$28,TRUE,$29,$29
         ) RETURNING *`,
        [
          userId,
          cleanCode,
          payload.firstName.trim(),
          (payload.lastName || '').trim(),
          payload.designation || 'Lecturer',
          payload.departmentId || null,
          qualSummary,
          payload.specialization || null,
          payload.yearsOfExperience ?? 0,
          payload.joiningDate || null,
          payload.contactPhone.trim(),
          payload.bio || null,
          payload.profilePhotoUrl || null,
          payload.dateOfBirth || null,
          payload.gender || null,
          payload.bloodGroup || null,
          payload.personalEmail || null,
          cleanEmail,
          payload.presentAddress || null,
          payload.permanentAddress || null,
          payload.emergencyContact || null,
          payload.employmentType || 'Permanent',
          payload.employmentStatus || 'Active',
          payload.previousInstitution || null,
          payload.previousDesignation || null,
          payload.maxWeeklyPeriods || 24,
          payload.maxDailyPeriods || 6,
          JSON.stringify(payload.customValues || {}),
          actor?.id || null,
        ]
      );
      const faculty = fpIns.rows[0];

      // Qualifications
      for (const q of payload.qualifications || []) {
        await client.query(
          `INSERT INTO faculty_qualifications (faculty_id, degree, specialization, institution, university, completion_year, percentage_or_cgpa, certificate_url)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
          [faculty.id, q.degree, q.specialization || null, q.institution, q.university || null, q.completionYear || null, q.percentageOrCgpa || null, q.certificateUrl || null]
        );
      }

      // Primary + Additional Departments
      const deptIds = [...new Set([payload.departmentId, ...(payload.additionalDepartmentIds || [])].filter(Boolean))];
      for (const did of deptIds) {
        await client.query(
          `INSERT INTO faculty_department_assignments (faculty_id, department_id, is_primary, assigned_by)
           VALUES ($1,$2,$3,$4) ON CONFLICT (faculty_id, department_id) DO NOTHING`,
          [faculty.id, did, Number(did) === Number(payload.departmentId), actor?.id || null]
        );
      }

      // Academic Year Branch Assignments
      const ayId =
        payload.academicYearId ||
        (await client.query('SELECT id FROM academic_years WHERE is_current = TRUE ORDER BY id DESC LIMIT 1')).rows[0]?.id;
      if (ayId && Array.isArray(payload.branchAssignments)) {
        for (const ba of payload.branchAssignments) {
          const brOk = (await client.query('SELECT id FROM branches WHERE id = $1 AND is_deleted = FALSE', [ba.branchId])).rows.length;
          if (!brOk) throw ApiError.notFound(`Branch #${ba.branchId} not found`);
          await client.query(
            `INSERT INTO faculty_branch_assignments (
               faculty_id, academic_year_id, branch_id, department_id, role_title, status, assigned_by
             ) VALUES ($1,$2,$3,$4,$5,'ACTIVE',$6)`,
            [faculty.id, ayId, ba.branchId, ba.departmentId || payload.departmentId || null, ba.roleTitle || 'Lecturer', actor?.id || null]
          );
        }
      }

      // Private Documents
      for (const d of payload.documents || []) {
        const stored = await StorageService.uploadFile(
          {
            original_filename: d.originalFilename,
            mime_type: d.mimeType,
            data_base64: d.dataBase64 || null,
            external_url: d.externalUrl || null,
            domain: 'faculty',
            entity_type: 'faculty_document',
            entity_id: faculty.id,
            is_private: true,
          },
          actor
        );
        await client.query(
          `INSERT INTO faculty_documents (
             faculty_id, document_type, document_title, original_filename, storage_bucket, storage_path,
             mime_type, file_size_bytes, verification_status, uploaded_by
           ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'PENDING',$9)`,
          [faculty.id, d.documentType, d.documentTitle, d.originalFilename, stored.bucket || 'erp-private', stored.object_path || `faculty/${faculty.id}/${d.originalFilename}`, d.mimeType, d.fileSizeBytes, actor?.id || null]
        );
      }

      // Salary Structure Profile
      if (payload.salaryProfile) {
        await client.query(
          `INSERT INTO faculty_salary_profiles (faculty_id, pay_grade, basic_pay, allowances, deductions, bank_account_masked, updated_by)
           VALUES ($1,$2,$3,$4,$5,$6,$7)`,
          [
            faculty.id,
            payload.salaryProfile.payGrade || 'Lecturer Grade I',
            payload.salaryProfile.basicPay || 0,
            payload.salaryProfile.allowances || 0,
            payload.salaryProfile.deductions || 0,
            payload.salaryProfile.bankAccountMasked || null,
            actor?.id || null,
          ]
        );
      }

      // Custom field values
      for (const [fid, val] of Object.entries(payload.customValues || {})) {
        if (!/^[0-9a-f-]{36}$/i.test(fid)) continue;
        await client.query(
          `INSERT INTO faculty_custom_field_values (faculty_id, field_id, value_json, updated_by)
           VALUES ($1,$2,$3,$4) ON CONFLICT (faculty_id, field_id) DO UPDATE SET value_json = EXCLUDED.value_json`,
          [faculty.id, fid, JSON.stringify(val), actor?.id || null]
        );
      }

      await client.query(
        `INSERT INTO faculty_status_history (faculty_id, previous_status, new_status, reason, changed_by)
         VALUES ($1, NULL, $2, 'Initial faculty registration', $3)`,
        [faculty.id, payload.employmentStatus || 'Active', actor?.id || null]
      );

      await client.query(
        `INSERT INTO faculty_activity_logs (faculty_id, actor_id, actor_role, action, new_value, reason)
         VALUES ($1,$2,$3,'FACULTY_REGISTERED',$4,'Registered via Faculty Management System')`,
        [faculty.id, actor?.id || null, actor?.role || 'chairman', JSON.stringify({ employeeCode: cleanCode, designation: faculty.designation })]
      );

      await AuditRepository.record({
        userId: actor?.id,
        actorName: actor?.name || actor?.email,
        actorRole: actor?.role,
        action: 'FACULTY_REGISTERED',
        module: 'faculty',
        entityType: 'FACULTY',
        entityId: faculty.id,
        newValues: { employeeCode: cleanCode, officialEmail: cleanEmail, departmentId: payload.departmentId },
        reason: 'Created canonical faculty profile',
        client,
      });

      invalidateFacultyCaches();
      return { faculty, inviteToken, cleanEmail };
    });

    if (created.inviteToken && payload.sendInviteEmail !== false) {
      const emailRes = await sendTransactionalEmail({
        to: created.cleanEmail,
        subject: 'Faculty Portal Invitation — Account Ready',
        htmlContent: `<p>Welcome ${created.faculty.first_name}, your faculty portal profile (${cleanCode}) is ready.</p>`,
        textContent: `Welcome ${created.faculty.first_name}. Employee ID: ${cleanCode}.`,
      });
      await query(
        `INSERT INTO email_dispatch_logs (recipient_group, recipient_count, recipients_list, subject, body_html, status, provider_message_id, error_message, sent_by)
         VALUES ('faculty_invite', 1, $1, 'Faculty Portal Invitation — Account Ready', '<p>Faculty invite sent</p>', $2, $3, $4, $5)`,
        [JSON.stringify([created.cleanEmail]), emailRes.success ? 'sent' : 'failed', emailRes.messageId || null, emailRes.error || null, actor?.id || null]
      ).catch(() => {});
    }

    return created.faculty;
  },

  async getFullProfile(facultyId, actor) {
    await assertActorCanAccessFaculty(actor, facultyId, { section: 'general' });

    const role = String(actor?.role || '').toLowerCase();
    const canSeeSalary = ['chairman', 'super_admin', 'principal', 'accountant', 'faculty'].includes(role);
    const canSeePerf = ['chairman', 'super_admin', 'principal', 'faculty'].includes(role);

    const fpRes = await query(
      `SELECT fp.*, d.name AS department_name, d.code AS department_code,
              u.username AS login_username, u.email AS login_email, u.is_active AS login_active, u.last_login_at
       FROM faculty_profiles fp
       LEFT JOIN departments d ON d.id = fp.department_id
       LEFT JOIN users u ON u.id = fp.user_id
       WHERE fp.id = $1 AND fp.is_deleted = FALSE`,
      [facultyId]
    );
    if (!fpRes.rows.length) throw ApiError.notFound('Faculty member not found');

    const [
      qualRes,
      deptAssignRes,
      branchAssignRes,
      subjAssignRes,
      classTeacherRes,
      timetableRes,
      docsRes,
      attRes,
      leavesRes,
      perfRes,
      salProfileRes,
      salPayoutsRes,
      logsRes,
      customRes,
    ] = await Promise.all([
      query('SELECT * FROM faculty_qualifications WHERE faculty_id = $1 ORDER BY completion_year DESC NULLS LAST', [facultyId]),
      query(
        `SELECT fda.*, d.name AS department_name, d.code AS department_code
         FROM faculty_department_assignments fda JOIN departments d ON d.id = fda.department_id
         WHERE fda.faculty_id = $1`,
        [facultyId]
      ),
      query(
        `SELECT fba.*, b.code AS branch_code, b.name AS branch_name, ay.name AS academic_year_name, d.name AS department_name
         FROM faculty_branch_assignments fba
         JOIN branches b ON b.id = fba.branch_id
         JOIN academic_years ay ON ay.id = fba.academic_year_id
         LEFT JOIN departments d ON d.id = fba.department_id
         WHERE fba.faculty_id = $1 ORDER BY fba.status = 'ACTIVE' DESC, fba.start_date DESC`,
        [facultyId]
      ),
      query(
        `SELECT ssa.*, s.code AS section_code, s.name AS section_name, b.code AS branch_code,
                sub.code AS subject_code, sub.name AS subject_name, sub.weekly_hours, ay.name AS academic_year_name
         FROM section_subject_assignments ssa
         JOIN sections s ON s.id = ssa.section_id
         JOIN branches b ON b.id = s.branch_id
         JOIN subjects sub ON sub.id = ssa.subject_id
         LEFT JOIN academic_years ay ON ay.id = ssa.academic_year_id
         WHERE ssa.faculty_id = $1 ORDER BY ssa.status = 'ACTIVE' DESC, s.name ASC`,
        [facultyId]
      ),
      query(
        `SELECT sta.*, s.code AS section_code, s.name AS section_name, b.code AS branch_code, ay.name AS academic_year_name
         FROM section_teacher_assignments sta
         JOIN sections s ON s.id = sta.section_id
         JOIN branches b ON b.id = s.branch_id
         LEFT JOIN academic_years ay ON ay.id = sta.academic_year_id
         WHERE sta.faculty_id = $1 ORDER BY sta.status = 'ACTIVE' DESC, sta.effective_from DESC`,
        [facultyId]
      ),
      query(
        `SELECT te.*, t.academic_year_id, s.code AS section_code, s.name AS section_name, b.code AS branch_code,
                sub.code AS subject_code, sub.name AS subject_name, c.room_number
         FROM timetable_entries te
         JOIN timetable t ON t.id = te.timetable_id
         LEFT JOIN sections s ON s.id = t.section_id
         LEFT JOIN branches b ON b.id = COALESCE(t.branch_id, s.branch_id)
         LEFT JOIN subjects sub ON sub.id = te.subject_id
         LEFT JOIN classrooms c ON c.id = te.classroom_id
         WHERE te.faculty_id = $1
         ORDER BY te.day_of_week ASC, te.period_number ASC`,
        [facultyId]
      ),
      query('SELECT * FROM faculty_documents WHERE faculty_id = $1 ORDER BY created_at DESC', [facultyId]),
      query('SELECT * FROM faculty_attendance WHERE faculty_id = $1 ORDER BY attendance_date DESC LIMIT 60', [facultyId]),
      query('SELECT * FROM faculty_leave_requests WHERE faculty_id = $1 ORDER BY created_at DESC LIMIT 30', [facultyId]),
      canSeePerf ? query('SELECT * FROM faculty_performance_reviews WHERE faculty_id = $1 ORDER BY review_date DESC', [facultyId]) : Promise.resolve({ rows: [] }),
      canSeeSalary ? query('SELECT * FROM faculty_salary_profiles WHERE faculty_id = $1 LIMIT 1', [facultyId]) : Promise.resolve({ rows: [] }),
      canSeeSalary
        ? query("SELECT * FROM college_expenses WHERE faculty_id = $1 ORDER BY expense_date DESC LIMIT 24", [facultyId])
        : Promise.resolve({ rows: [] }),
      query('SELECT * FROM faculty_activity_logs WHERE faculty_id = $1 ORDER BY created_at DESC LIMIT 60', [facultyId]),
      query(
        `SELECT fcf.id AS field_id, fcf.field_key, fcf.field_label, fcf.field_type, fcfv.value_json
         FROM faculty_custom_fields fcf
         LEFT JOIN faculty_custom_field_values fcfv ON fcfv.field_id = fcf.id AND fcfv.faculty_id = $1
         WHERE fcf.is_active = TRUE ORDER BY fcf.display_order ASC`,
        [facultyId]
      ),
    ]);

    return {
      profile: fpRes.rows[0],
      qualifications: qualRes.rows,
      departments: deptAssignRes.rows,
      branchAssignments: branchAssignRes.rows,
      subjectAssignments: subjAssignRes.rows,
      classTeacherRoles: classTeacherRes.rows,
      timetable: timetableRes.rows,
      documents: docsRes.rows,
      attendance: attRes.rows,
      leaveRequests: leavesRes.rows,
      performanceReviews: perfRes.rows,
      salaryProfile: salProfileRes.rows[0] || null,
      salaryPayouts: salPayoutsRes.rows,
      activityLogs: logsRes.rows,
      customFields: customRes.rows,
    };
  },

  async updateProfile(facultyId, payload, actor) {
    await assertActorCanAccessFaculty(actor, facultyId, { section: 'general' });
    const role = String(actor?.role || '').toLowerCase();
    const isAdmin = ['chairman', 'super_admin', 'principal'].includes(role);

    if (!isAdmin) {
      const settings = (await query('SELECT allow_faculty_self_profile_edit FROM faculty_settings WHERE institution_id = 1')).rows[0];
      if (settings?.allow_faculty_self_profile_edit === false) {
        throw ApiError.forbidden('Self-service profile updates are disabled by administration');
      }
    }

    return withTransaction(async (client) => {
      const cur = (await client.query('SELECT * FROM faculty_profiles WHERE id = $1 AND is_deleted = FALSE FOR UPDATE', [facultyId])).rows[0];
      if (!cur) throw ApiError.notFound('Faculty member not found');

      // Faculty can only edit safe contact/personal details; admins can edit HR fields too
      const upd = (
        await client.query(
          `UPDATE faculty_profiles
           SET contact_phone = COALESCE($2, contact_phone),
               personal_email = COALESCE($3, personal_email),
               present_address = COALESCE($4, present_address),
               emergency_contact = COALESCE($5, emergency_contact),
               bio = COALESCE($6, bio),
               first_name = CASE WHEN $7 THEN COALESCE($8, first_name) ELSE first_name END,
               last_name = CASE WHEN $7 THEN COALESCE($9, last_name) ELSE last_name END,
               designation = CASE WHEN $7 THEN COALESCE($10, designation) ELSE designation END,
               department_id = CASE WHEN $7 THEN COALESCE($11, department_id) ELSE department_id END,
               employment_type = CASE WHEN $7 THEN COALESCE($12, employment_type) ELSE employment_type END,
               employment_status = CASE WHEN $7 THEN COALESCE($13, employment_status) ELSE employment_status END,
               max_weekly_periods = CASE WHEN $7 THEN COALESCE($14, max_weekly_periods) ELSE max_weekly_periods END,
               max_daily_periods = CASE WHEN $7 THEN COALESCE($15, max_daily_periods) ELSE max_daily_periods END,
               updated_by = $16,
               updated_at = CURRENT_TIMESTAMP
           WHERE id = $1 RETURNING *`,
          [
            facultyId,
            payload.contactPhone ?? null,
            payload.personalEmail ?? null,
            payload.presentAddress ?? null,
            payload.emergencyContact ?? null,
            payload.bio ?? null,
            isAdmin,
            payload.firstName ?? null,
            payload.lastName ?? null,
            payload.designation ?? null,
            payload.departmentId ?? null,
            payload.employmentType ?? null,
            payload.employmentStatus ?? null,
            payload.maxWeeklyPeriods ?? null,
            payload.maxDailyPeriods ?? null,
            actor?.id || null,
          ]
        )
      ).rows[0];

      await client.query(
        `INSERT INTO faculty_activity_logs (faculty_id, actor_id, actor_role, action, previous_value, new_value, reason)
         VALUES ($1,$2,$3,'FACULTY_PROFILE_UPDATED',$4,$5,'Updated faculty profile')`,
        [facultyId, actor?.id || null, role, JSON.stringify({ designation: cur.designation, status: cur.employment_status }), JSON.stringify(payload)]
      );

      invalidateFacultyCaches();
      return upd;
    });
  },
};
