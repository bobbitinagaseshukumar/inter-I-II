import crypto from 'crypto';
import { query, withTransaction } from '../../database/index.js';
import { ApiError } from '../../utils/apiError.js';
import { sendTransactionalEmail } from '../email.service.js';
import { cache } from '../../utils/cache.js';

const CACHE_PREFIX = 'leave:v2:';
export function invalidateLeaveCaches() {
  cache.invalidatePrefix(CACHE_PREFIX);
  cache.invalidatePrefix('attendance:v2:');
}

const genReqNo = (prefix) => `${prefix}-${new Date().getFullYear()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;

export async function calculateWorkingLeaveDays(clientOrQuery, startDate, endDate, branchId = null, academicYearId = null, excludeHolidays = true) {
  const s = new Date(startDate);
  const e = new Date(endDate);
  if (Number.isNaN(s.getTime()) || Number.isNaN(e.getTime()) || e < s) {
    throw ApiError.badRequest('Invalid leave date range: end date must not precede start date.', 'INVALID_DATE_RANGE');
  }
  const calendarDays = Math.round((e - s) / 86400000) + 1;
  if (!excludeHolidays) return { calendarDays, workingDays: calendarDays, holidayDaysExcluded: 0 };

  const runQ = clientOrQuery.query ? clientOrQuery.query.bind(clientOrQuery) : query;
  const holRes = await runQ(
    `SELECT start_date, end_date
     FROM college_holidays
     WHERE COALESCE(is_active, TRUE) = TRUE
       AND LOWER(COALESCE(status, 'published')) = 'published'
       AND ($3::int IS NULL OR academic_year_id = $3)
       AND daterange(start_date, end_date, '[]') && daterange($1::date, $2::date, '[]')`,
    [startDate, endDate, academicYearId || null]
  );

  const holidayDates = new Set();
  for (const h of holRes.rows) {
    const hs = new Date(Math.max(s.getTime(), new Date(h.start_date).getTime()));
    const he = new Date(Math.min(e.getTime(), new Date(h.end_date).getTime()));
    for (let d = new Date(hs); d <= he; d.setUTCDate(d.getUTCDate() + 1)) {
      holidayDates.add(d.toISOString().slice(0, 10));
    }
  }
  // Exclude Sundays / holiday dates safely while preserving minimum 1 if user specifically selects 1 non-holiday
  let holidayCount = 0;
  for (let d = new Date(s); d <= e; d.setUTCDate(d.getUTCDate() + 1)) {
    if (holidayDates.has(d.toISOString().slice(0, 10))) holidayCount++;
  }
  return {
    calendarDays,
    holidayDaysExcluded: holidayCount,
    workingDays: Math.max(0, calendarDays - holidayCount),
  };
}

export const LeaveMasterService = {
  async resolveAuthorizedStudentId(actor, requestedStudentId) {
    const role = String(actor?.role || '').toLowerCase();
    if (['chairman', 'super_admin', 'principal', 'admin_staff'].includes(role)) {
      if (!requestedStudentId) throw ApiError.badRequest('Student ID is required', 'STUDENT_ID_REQUIRED');
      return requestedStudentId;
    }
    if (role === 'student') {
      const own = (await query('SELECT id FROM student_profiles WHERE user_id = $1 AND is_deleted = FALSE LIMIT 1', [actor.id])).rows[0];
      if (!own || (requestedStudentId && own.id !== requestedStudentId)) {
        throw ApiError.forbidden('Students may only access or apply for their own leave requests', 'STUDENT_OWN_LEAVE_ONLY');
      }
      return own.id;
    }
    if (role === 'parent') {
      const linked = (
        await query(
          `SELECT psl.student_id, pp.id AS parent_id
           FROM parent_student_links psl
           JOIN parent_profiles pp ON pp.id = psl.parent_id
           WHERE pp.user_id = $1 AND ($2::uuid IS NULL OR psl.student_id = $2)
           ORDER BY psl.is_primary_contact DESC LIMIT 1`,
          [actor.id, requestedStudentId || null]
        )
      ).rows[0];
      if (!linked) {
        throw ApiError.forbidden('Parents may only apply or view leave for linked children', 'PARENT_UNLINKED_STUDENT');
      }
      return linked.student_id;
    }
    throw ApiError.forbidden('Unauthorized role for student leave access');
  },

  async getReferenceOptions() {
    const [ayRes, brRes, secRes, deptRes, ltRes, polRes, verRes, setRes, facRes] = await Promise.all([
      query('SELECT id, name, code, is_current FROM academic_years WHERE COALESCE(is_archived, FALSE) = FALSE ORDER BY is_current DESC, start_date DESC'),
      query('SELECT id, code, name FROM branches WHERE is_deleted = FALSE AND is_active = TRUE ORDER BY display_order ASC, id ASC'),
      query('SELECT id, code, name, branch_id, academic_year_id FROM sections WHERE COALESCE(is_deleted, FALSE) = FALSE ORDER BY branch_id, name ASC'),
      query('SELECT id, code, name FROM departments WHERE COALESCE(is_active, TRUE) = TRUE ORDER BY name ASC'),
      query('SELECT * FROM leave_types ORDER BY is_active DESC, name ASC'),
      query('SELECT * FROM leave_policies WHERE is_active = TRUE ORDER BY person_type ASC'),
      query('SELECT lpv.*, COALESCE(u.email, \'System\') AS changed_by_email FROM leave_policy_versions lpv LEFT JOIN users u ON u.id = lpv.changed_by ORDER BY lpv.created_at DESC LIMIT 40'),
      query('SELECT * FROM leave_settings WHERE institution_id = 1 LIMIT 1'),
      query("SELECT id, employee_code, TRIM(CONCAT(first_name,' ',last_name)) AS full_name, department_id FROM faculty_profiles WHERE is_deleted = FALSE AND is_active = TRUE ORDER BY first_name ASC"),
    ]);
    return {
      academicYears: ayRes.rows,
      branches: brRes.rows,
      sections: secRes.rows,
      departments: deptRes.rows,
      leaveTypes: ltRes.rows,
      policies: polRes.rows,
      policyVersions: verRes.rows,
      settings: setRes.rows[0] || {},
      faculty: facRes.rows,
    };
  },

  async getOverviewDashboard({ academicYearId = null, branchId = null, departmentId = null, startDate = null, endDate = null } = {}) {
    const ayId = academicYearId ? Number(academicYearId) : null;
    const bId = branchId ? Number(branchId) : null;
    const dId = departmentId ? Number(departmentId) : null;
    const cacheKey = `${CACHE_PREFIX}ov:${ayId || 'all'}:${bId || 'all'}:${dId || 'all'}:${startDate || ''}:${endDate || ''}`;
    const hit = cache.get(cacheKey);
    if (hit) return hit;

    const today = new Date().toISOString().slice(0, 10);
    const [stuStats, empStats, permStats, odStats, holStats, monthTrend, branchDist, deptDist, typeDist] = await Promise.all([
      query(
        `SELECT COUNT(*)::int AS total_stu,
                COUNT(*) FILTER (WHERE slr.created_at::date = $1::date)::int AS today_stu,
                COUNT(*) FILTER (WHERE LOWER(slr.status) IN ('pending','returned','docs_requested'))::int AS pending_stu,
                COUNT(*) FILTER (WHERE LOWER(slr.status) = 'approved')::int AS approved_stu,
                COUNT(*) FILTER (WHERE LOWER(slr.status) = 'rejected')::int AS rejected_stu,
                COUNT(*) FILTER (WHERE LOWER(slr.status) = 'approved' AND $1::date BETWEEN slr.start_date AND slr.end_date)::int AS stu_on_leave_today,
                COUNT(*) FILTER (WHERE COALESCE(slr.is_emergency, FALSE) = TRUE OR LOWER(slr.leave_type) IN ('family_emergency','fem'))::int AS emergency_stu
         FROM student_leave_requests slr
         LEFT JOIN student_enrollments se ON se.id = slr.enrollment_id
         WHERE ($2::int IS NULL OR slr.academic_year_id = $2)
           AND ($3::int IS NULL OR se.branch_id = $3)
           AND ($4::date IS NULL OR slr.start_date >= $4::date)
           AND ($5::date IS NULL OR slr.end_date <= $5::date)`,
        [today, ayId, bId, startDate || null, endDate || null]
      ),
      query(
        `SELECT COUNT(*)::int AS total_emp,
                COUNT(*) FILTER (WHERE created_at::date = $1::date)::int AS today_emp,
                COUNT(*) FILTER (WHERE UPPER(status) IN ('PENDING','RETURNED','DOCS_REQUESTED'))::int AS pending_emp,
                COUNT(*) FILTER (WHERE UPPER(status) = 'APPROVED')::int AS approved_emp,
                COUNT(*) FILTER (WHERE UPPER(status) = 'REJECTED')::int AS rejected_emp,
                COUNT(*) FILTER (WHERE UPPER(status) = 'APPROVED' AND COALESCE(person_type,'faculty') = 'faculty' AND $1::date BETWEEN start_date AND end_date)::int AS fac_on_leave_today,
                COUNT(*) FILTER (WHERE UPPER(status) = 'APPROVED' AND person_type = 'staff' AND $1::date BETWEEN start_date AND end_date)::int AS staff_on_leave_today,
                COUNT(*) FILTER (WHERE COALESCE(is_emergency, FALSE) = TRUE)::int AS emergency_emp
         FROM faculty_leave_requests
         WHERE ($2::int IS NULL OR academic_year_id = $2)
           AND ($3::int IS NULL OR department_id = $3)
           AND ($4::date IS NULL OR start_date >= $4::date)
           AND ($5::date IS NULL OR end_date <= $5::date)`,
        [today, ayId, dId, startDate || null, endDate || null]
      ),
      query(`SELECT COUNT(*) FILTER (WHERE status = 'PENDING')::int AS pending_permissions FROM permission_requests`),
      query(`SELECT COUNT(*) FILTER (WHERE status IN ('PENDING','DEPT_REVIEW'))::int AS pending_od FROM on_duty_requests`),
      query(`SELECT COUNT(*)::int AS upcoming_holidays FROM college_holidays WHERE COALESCE(is_active, TRUE) = TRUE AND LOWER(COALESCE(status,'published')) = 'published' AND start_date >= $1::date`, [today]),
      query(
        `SELECT TO_CHAR(DATE_TRUNC('month', start_date), 'Mon YYYY') AS month_label,
                COUNT(*)::int AS requests_count
         FROM student_leave_requests
         GROUP BY DATE_TRUNC('month', start_date) ORDER BY DATE_TRUNC('month', start_date) ASC LIMIT 12`
      ),
      query(
        `SELECT b.code AS branch_code, b.name AS branch_name, COUNT(slr.id)::int AS count
         FROM branches b
         LEFT JOIN student_enrollments se ON se.branch_id = b.id
         LEFT JOIN student_leave_requests slr ON slr.enrollment_id = se.id
         WHERE b.is_deleted = FALSE GROUP BY b.id, b.code, b.name ORDER BY b.display_order ASC`
      ),
      query(
        `SELECT COALESCE(d.name, 'General Faculty & Staff') AS department_name, COUNT(flr.id)::int AS count
         FROM departments d
         LEFT JOIN faculty_profiles fp ON fp.department_id = d.id
         LEFT JOIN faculty_leave_requests flr ON flr.faculty_id = fp.id OR flr.department_id = d.id
         GROUP BY d.id, d.name ORDER BY count DESC`
      ),
      query(
        `SELECT COALESCE(UPPER(leave_type), 'OTHER') AS leave_type, COUNT(*)::int AS count
         FROM student_leave_requests GROUP BY 1
         UNION ALL
         SELECT leave_type_code AS leave_type, COUNT(*)::int AS count
         FROM faculty_leave_requests GROUP BY 1`
      ),
    ]);

    const s = stuStats.rows[0] || {};
    const e = empStats.rows[0] || {};
    const out = {
      cards: {
        total_requests: (s.total_stu || 0) + (e.total_emp || 0),
        todays_requests: (s.today_stu || 0) + (e.today_emp || 0),
        pending_approvals: (s.pending_stu || 0) + (e.pending_emp || 0),
        approved_leaves: (s.approved_stu || 0) + (e.approved_emp || 0),
        rejected_leaves: (s.rejected_stu || 0) + (e.rejected_emp || 0),
        students_on_leave_today: s.stu_on_leave_today || 0,
        faculty_on_leave_today: e.fac_on_leave_today || 0,
        staff_on_leave_today: e.staff_on_leave_today || 0,
        emergency_requests: (s.emergency_stu || 0) + (e.emergency_emp || 0),
        pending_od_requests: odStats.rows[0]?.pending_od || 0,
        pending_permission_requests: permStats.rows[0]?.pending_permissions || 0,
        upcoming_holidays: holStats.rows[0]?.upcoming_holidays || 0,
      },
      charts: {
        monthlyTrends: monthTrend.rows,
        branchDistribution: branchDist.rows,
        departmentDistribution: deptDist.rows,
        typeDistribution: typeDist.rows,
      },
    };
    cache.set(cacheKey, out, 30);
    return out;
  },

  async saveLeaveType(payload, actor) {
    const code = payload.code.trim().toUpperCase();
    const res = await query(
      `INSERT INTO leave_types (
         code, name, description, applicable_person_types, is_paid, max_days_per_year,
         max_consecutive_days, advance_notice_days, requires_document, deducts_balance,
         approval_workflow, is_emergency_allowed, is_active, created_by
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)
       ON CONFLICT (code) DO UPDATE SET
         name = EXCLUDED.name, description = EXCLUDED.description,
         applicable_person_types = EXCLUDED.applicable_person_types, is_paid = EXCLUDED.is_paid,
         max_days_per_year = EXCLUDED.max_days_per_year, max_consecutive_days = EXCLUDED.max_consecutive_days,
         advance_notice_days = EXCLUDED.advance_notice_days, requires_document = EXCLUDED.requires_document,
         deducts_balance = EXCLUDED.deducts_balance, approval_workflow = EXCLUDED.approval_workflow,
         is_emergency_allowed = EXCLUDED.is_emergency_allowed, is_active = EXCLUDED.is_active, updated_at = CURRENT_TIMESTAMP
       RETURNING *`,
      [
        code,
        payload.name.trim(),
        payload.description || null,
        JSON.stringify(payload.applicablePersonTypes || ['student', 'faculty', 'staff']),
        Boolean(payload.isPaid),
        payload.maxDaysPerYear ?? 12,
        payload.maxConsecutiveDays ?? 15,
        payload.advanceNoticeDays ?? 0,
        Boolean(payload.requiresDocument),
        Boolean(payload.deductsBalance),
        payload.approvalWorkflow || 'PRINCIPAL_APPROVAL',
        Boolean(payload.isEmergencyAllowed),
        Boolean(payload.isActive ?? true),
        actor?.id || null,
      ]
    );
    // Keep legacy faculty_leave_types synced when applicable to faculty
    if ((payload.applicablePersonTypes || []).includes('faculty')) {
      await query(
        `INSERT INTO faculty_leave_types (code, name, max_days_per_year, requires_document, is_paid, is_active)
         VALUES ($1,$2,$3,$4,$5,$6)
         ON CONFLICT (code) DO UPDATE SET name = EXCLUDED.name, max_days_per_year = EXCLUDED.max_days_per_year,
           requires_document = EXCLUDED.requires_document, is_paid = EXCLUDED.is_paid, is_active = EXCLUDED.is_active`,
        [code, payload.name.trim(), Math.round(payload.maxDaysPerYear ?? 12), Boolean(payload.requiresDocument), Boolean(payload.isPaid), Boolean(payload.isActive ?? true)]
      ).catch(() => {});
    }
    invalidateLeaveCaches();
    return res.rows[0];
  },

  async updatePolicyWithVersion(payload, actor) {
    return withTransaction(async (client) => {
      const ayId = payload.academicYearId || (await client.query('SELECT id FROM academic_years WHERE is_current = TRUE ORDER BY id DESC LIMIT 1')).rows[0]?.id || null;
      let pol = (await client.query('SELECT * FROM leave_policies WHERE person_type = $1 AND ($2::int IS NULL OR academic_year_id = $2) LIMIT 1', [payload.personType, ayId])).rows[0];
      if (!pol) {
        pol = (
          await client.query(
            `INSERT INTO leave_policies (policy_name, person_type, academic_year_id, current_version, is_active, created_by)
             VALUES ($1,$2,$3,1,TRUE,$4) RETURNING *`,
            [payload.policyName || `${payload.personType} Leave Policy`, payload.personType, ayId, actor?.id || null]
          )
        ).rows[0];
      }

      const maxVer = (await client.query('SELECT COALESCE(MAX(version_number), 0)::int AS mv FROM leave_policy_versions WHERE policy_id = $1', [pol.id])).rows[0]?.mv || 0;
      const nextVer = maxVer + 1;

      const ver = (
        await client.query(
          `INSERT INTO leave_policy_versions (
             policy_id, version_number, person_type, max_leave_days, advance_notice_days, require_parent_approval,
             medical_cert_after_days, allow_half_day, allow_carry_forward, max_carry_forward_days,
             exclude_holidays_from_count, prevent_overlapping_requests, annual_entitlement_days,
             accrual_frequency, attendance_classification, changed_by, change_reason
           ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17) RETURNING *`,
          [
            pol.id,
            nextVer,
            payload.personType,
            payload.maxLeaveDays,
            payload.advanceNoticeDays ?? 0,
            Boolean(payload.requireParentApproval),
            payload.medicalCertAfterDays ?? 3,
            Boolean(payload.allowHalfDay),
            Boolean(payload.allowCarryForward),
            payload.maxCarryForwardDays ?? 0,
            Boolean(payload.excludeHolidaysFromCount),
            Boolean(payload.preventOverlappingRequests),
            payload.annualEntitlementDays ?? 12,
            payload.accrualFrequency || 'YEARLY',
            payload.attendanceClassification || 'On Leave',
            actor?.id || null,
            payload.changeReason,
          ]
        )
      ).rows[0];

      await client.query('UPDATE leave_policies SET policy_name = COALESCE($2, policy_name), current_version = $3, updated_at = CURRENT_TIMESTAMP WHERE id = $1', [pol.id, payload.policyName || null, nextVer]);
      await client.query(
        `INSERT INTO leave_activity_logs (entity_type, entity_id, action, actor_id, actor_role, details)
         VALUES ('LEAVE_POLICY', $1, 'POLICY_VERSION_CREATED', $2, $3, $4)`,
        [pol.id, actor?.id || null, actor?.role || 'chairman', JSON.stringify({ versionNumber: nextVer, changeReason: payload.changeReason })]
      );
      invalidateLeaveCaches();
      return { policy: pol, version: ver };
    });
  },

  async listBalances({ facultyId = null, staffUserId = null, academicYearId = null } = {}, actor) {
    const role = String(actor?.role || '').toLowerCase();
    let facFilter = facultyId || null;
    let staffFilter = staffUserId || null;
    if (role === 'faculty') {
      const f = (await query('SELECT id FROM faculty_profiles WHERE user_id = $1 AND is_deleted = FALSE LIMIT 1', [actor.id])).rows[0];
      facFilter = f?.id || '00000000-0000-0000-0000-000000000000';
    } else if (['admin_staff', 'accountant', 'librarian', 'admission_staff'].includes(role)) {
      staffFilter = actor.id;
    }

    const [accountsRes, txRes] = await Promise.all([
      query(
        `SELECT lba.*, lt.code AS leave_code, lt.name AS leave_name, lt.is_paid,
                TRIM(CONCAT(fp.first_name,' ',fp.last_name)) AS faculty_name, fp.employee_code,
                u.email AS staff_email, ay.name AS academic_year_name
         FROM leave_balance_accounts lba
         JOIN leave_types lt ON lt.id = lba.leave_type_id
         LEFT JOIN faculty_profiles fp ON fp.id = lba.faculty_id
         LEFT JOIN users u ON u.id = lba.staff_user_id
         LEFT JOIN academic_years ay ON ay.id = lba.academic_year_id
         WHERE ($1::uuid IS NULL OR lba.faculty_id = $1)
           AND ($2::uuid IS NULL OR lba.staff_user_id = $2)
           AND ($3::int IS NULL OR lba.academic_year_id = $3)
         ORDER BY lba.updated_at DESC LIMIT 250`,
        [facFilter, staffFilter, academicYearId ? Number(academicYearId) : null]
      ),
      query(
        `SELECT lbt.*, lt.code AS leave_code, lt.name AS leave_name,
                TRIM(CONCAT(fp.first_name,' ',fp.last_name)) AS faculty_name, u.email AS actor_email
         FROM leave_balance_transactions lbt
         JOIN leave_balance_accounts lba ON lba.id = lbt.balance_account_id
         JOIN leave_types lt ON lt.id = lba.leave_type_id
         LEFT JOIN faculty_profiles fp ON fp.id = lba.faculty_id
         LEFT JOIN users u ON u.id = lbt.created_by
         WHERE ($1::uuid IS NULL OR lba.faculty_id = $1)
           AND ($2::uuid IS NULL OR lba.staff_user_id = $2)
         ORDER BY lbt.created_at DESC LIMIT 150`,
        [facFilter, staffFilter]
      ),
    ]);

    return { accounts: accountsRes.rows, transactions: txRes.rows };
  },

  async recordBalanceAdjustment(payload, actor) {
    return withTransaction(async (client) => {
      const ayId = payload.academicYearId || (await client.query('SELECT id FROM academic_years WHERE is_current = TRUE ORDER BY id DESC LIMIT 1')).rows[0]?.id || null;
      if (payload.personType === 'faculty' && !payload.facultyId) throw ApiError.badRequest('Faculty ID is required', 'FACULTY_ID_REQUIRED');
      if (payload.personType === 'staff' && !payload.staffUserId) throw ApiError.badRequest('Staff User ID is required', 'STAFF_ID_REQUIRED');

      let acc = (
        await client.query(
          `SELECT * FROM leave_balance_accounts
           WHERE person_type = $1::varchar AND leave_type_id = $2::uuid AND ($3::int IS NULL OR academic_year_id = $3::int)
             AND (($1::varchar = 'faculty' AND faculty_id = $4::uuid) OR ($1::varchar = 'staff' AND staff_user_id = $5::uuid))
           LIMIT 1 FOR UPDATE`,
          [payload.personType, payload.leaveTypeId, ayId, payload.facultyId || null, payload.staffUserId || null]
        )
      ).rows[0];

      if (!acc) {
        acc = (
          await client.query(
            `INSERT INTO leave_balance_accounts (person_type, faculty_id, staff_user_id, leave_type_id, academic_year_id)
             VALUES ($1,$2,$3,$4,$5) RETURNING *`,
            [payload.personType, payload.personType === 'faculty' ? payload.facultyId : null, payload.personType === 'staff' ? payload.staffUserId : null, payload.leaveTypeId, ayId]
          )
        ).rows[0];
      }

      const txType = payload.transactionType || 'ADJUSTMENT';
      const delta = Number(payload.daysDelta);
      if (txType === 'OPENING') {
        await client.query('UPDATE leave_balance_accounts SET opening_balance = opening_balance + $2, updated_at = CURRENT_TIMESTAMP WHERE id = $1', [acc.id, delta]);
      } else if (txType === 'ACCRUAL') {
        await client.query('UPDATE leave_balance_accounts SET accrued_days = accrued_days + $2, updated_at = CURRENT_TIMESTAMP WHERE id = $1', [acc.id, delta]);
      } else if (txType === 'CARRY_FORWARD') {
        await client.query('UPDATE leave_balance_accounts SET carry_forward_days = carry_forward_days + $2, updated_at = CURRENT_TIMESTAMP WHERE id = $1', [acc.id, delta]);
      } else {
        await client.query('UPDATE leave_balance_accounts SET adjusted_days = adjusted_days + $2, updated_at = CURRENT_TIMESTAMP WHERE id = $1', [acc.id, delta]);
      }

      const txRow = (
        await client.query(
          `INSERT INTO leave_balance_transactions (balance_account_id, transaction_type, days_delta, reason, created_by)
           VALUES ($1,$2,$3,$4,$5) RETURNING *`,
          [acc.id, txType, delta, payload.reason, actor?.id || null]
        )
      ).rows[0];

      const updated = (await client.query('SELECT * FROM leave_balance_accounts WHERE id = $1', [acc.id])).rows[0];
      invalidateLeaveCaches();
      return { account: updated, transaction: txRow };
    });
  },

  async listLeaveRequests({ personType = null, status = null, branchId = null, departmentId = null, emergencyOnly = false } = {}, actor) {
    const role = String(actor?.role || '').toLowerCase();
    const hideConfidential = role === 'accountant' || role === 'faculty';

    let studentScopeIds = null;
    let facultyScopeId = null;
    let staffScopeUserId = null;

    if (role === 'student') {
      const s = (await query('SELECT id FROM student_profiles WHERE user_id = $1 AND is_deleted = FALSE LIMIT 1', [actor.id])).rows[0];
      studentScopeIds = [s?.id || '00000000-0000-0000-0000-000000000000'];
    } else if (role === 'parent') {
      const wards = await query('SELECT psl.student_id FROM parent_student_links psl JOIN parent_profiles pp ON pp.id = psl.parent_id WHERE pp.user_id = $1', [actor.id]);
      studentScopeIds = wards.rows.map((w) => w.student_id);
      if (!studentScopeIds.length) studentScopeIds = ['00000000-0000-0000-0000-000000000000'];
    } else if (role === 'faculty') {
      const f = (await query('SELECT id FROM faculty_profiles WHERE user_id = $1 AND is_deleted = FALSE LIMIT 1', [actor.id])).rows[0];
      facultyScopeId = f?.id || '00000000-0000-0000-0000-000000000000';
    } else if (['admin_staff', 'librarian', 'admission_staff'].includes(role)) {
      staffScopeUserId = actor.id;
    }

    const stuPromise =
      personType && !['student', 'parent'].includes(personType)
        ? Promise.resolve({ rows: [] })
        : role === 'faculty' || ['admin_staff', 'librarian', 'admission_staff'].includes(role)
        ? Promise.resolve({ rows: [] })
        : query(
            `SELECT slr.*, sp.admission_number, TRIM(CONCAT(sp.first_name,' ',sp.last_name)) AS person_name,
                    b.code AS branch_code, s.code AS section_code, 'student_leave_requests' AS source_table,
                    COALESCE(slr.applicant_type, 'student') AS person_type, lt.name AS leave_type_name
             FROM student_leave_requests slr
             JOIN student_profiles sp ON sp.id = slr.student_id
             LEFT JOIN student_enrollments se ON se.id = slr.enrollment_id
             LEFT JOIN branches b ON b.id = se.branch_id
             LEFT JOIN sections s ON s.id = se.section_id
             LEFT JOIN leave_types lt ON lt.id = slr.leave_type_id
             WHERE ($1::text IS NULL OR UPPER(slr.status) = UPPER($1))
               AND ($2::int IS NULL OR se.branch_id = $2)
               AND ($3::uuid[] IS NULL OR slr.student_id = ANY($3::uuid[]))
               AND ($4::boolean = FALSE OR slr.is_emergency = TRUE)
               AND ($5::text IS NULL OR COALESCE(slr.applicant_type,'student') = $5)
             ORDER BY slr.created_at DESC LIMIT 200`,
            [status || null, branchId ? Number(branchId) : null, studentScopeIds, Boolean(emergencyOnly), personType === 'parent' ? 'parent' : null]
          );

    const empPromise =
      personType === 'student' || personType === 'parent' || ['student', 'parent'].includes(role)
        ? Promise.resolve({ rows: [] })
        : query(
            `SELECT flr.*,
                    COALESCE(TRIM(CONCAT(fp.first_name,' ',fp.last_name)), u.email, 'Staff') AS person_name,
                    COALESCE(fp.employee_code, flr.staff_role, 'STAFF') AS employee_code,
                    COALESCE(d.name, 'Administration') AS department_name,
                    'faculty_leave_requests' AS source_table,
                    COALESCE(flr.person_type, 'faculty') AS person_type,
                    lt.name AS leave_type_name
             FROM faculty_leave_requests flr
             LEFT JOIN faculty_profiles fp ON fp.id = flr.faculty_id
             LEFT JOIN users u ON u.id = flr.staff_user_id
             LEFT JOIN departments d ON d.id = COALESCE(flr.department_id, fp.department_id)
             LEFT JOIN leave_types lt ON lt.id = COALESCE(flr.leave_config_type_id, flr.leave_type_id)
             WHERE ($1::text IS NULL OR UPPER(flr.status) = UPPER($1))
               AND ($2::int IS NULL OR COALESCE(flr.department_id, fp.department_id) = $2)
               AND ($3::uuid IS NULL OR flr.faculty_id = $3)
               AND ($4::uuid IS NULL OR flr.staff_user_id = $4)
               AND ($5::boolean = FALSE OR flr.is_emergency = TRUE)
               AND ($6::text IS NULL OR COALESCE(flr.person_type,'faculty') = $6)
             ORDER BY flr.created_at DESC LIMIT 200`,
            [
              status || null,
              departmentId ? Number(departmentId) : null,
              facultyScopeId,
              staffScopeUserId,
              Boolean(emergencyOnly),
              ['faculty', 'staff'].includes(personType) ? personType : null,
            ]
          );

    const [stuRes, empRes] = await Promise.all([stuPromise, empPromise]);
    const sanitize = (r) => {
      const out = { ...r, status: String(r.status || 'PENDING').toUpperCase() };
      if (hideConfidential && out.is_confidential_medical && out.submitted_by !== actor.id) {
        out.document_url = out.document_url ? '[Confidential Medical Document Restricted]' : null;
        out.reason = role === 'accountant' ? '[Restricted Medical/Personal Reason]' : out.reason;
      }
      return out;
    };

    const merged = [...stuRes.rows.map(sanitize), ...empRes.rows.map(sanitize)].sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
    return merged;
  },

  async applyLeave(payload, actor) {
    const role = String(actor?.role || '').toLowerCase();
    const resolvedPersonType =
      payload.personType || (role === 'parent' ? 'parent' : role === 'student' ? 'student' : role === 'faculty' ? 'faculty' : 'staff');

    return withTransaction(async (client) => {
      const setRes = (await client.query('SELECT * FROM leave_settings WHERE institution_id = 1 LIMIT 1')).rows[0] || { exclude_holidays_in_leave_days: true };

      // Student / Parent Unified Leave Flow (Stores cleanly in canonical student_leave_requests!)
      if (resolvedPersonType === 'student' || resolvedPersonType === 'parent') {
        const stuId = await this.resolveAuthorizedStudentId(actor, payload.studentId || null);
        const enr = (
          await client.query("SELECT id, academic_year_id, branch_id FROM student_enrollments WHERE student_id = $1 AND status = 'enrolled' ORDER BY id DESC LIMIT 1", [stuId])
        ).rows[0];

        const ayId = payload.academicYearId || enr?.academic_year_id || null;
        const pol = (await client.query("SELECT lpv.* FROM leave_policy_versions lpv JOIN leave_policies lp ON lp.id = lpv.policy_id WHERE lp.person_type = 'student' AND lp.is_active = TRUE ORDER BY lpv.version_number DESC LIMIT 1")).rows[0];

        const lt = payload.leaveTypeId
          ? (await client.query('SELECT * FROM leave_types WHERE id = $1 LIMIT 1', [payload.leaveTypeId])).rows[0]
          : payload.leaveTypeCode
          ? (await client.query('SELECT * FROM leave_types WHERE UPPER(code) = UPPER($1) OR LOWER(name) = LOWER($1) LIMIT 1', [payload.leaveTypeCode])).rows[0]
          : null;

        const { calendarDays, workingDays } = await calculateWorkingLeaveDays(client, payload.startDate, payload.endDate, enr?.branch_id, ayId, Boolean(pol?.exclude_holidays_from_count ?? setRes.exclude_holidays_in_leave_days));
        const effectiveDays = workingDays > 0 ? workingDays : calendarDays;

        if (!payload.isEmergency && pol?.max_leave_days && effectiveDays > pol.max_leave_days) {
          throw ApiError.badRequest(`Requested leave (${effectiveDays} days) exceeds policy maximum (${pol.max_leave_days} days).`, 'MAX_LEAVE_DURATION_EXCEEDED');
        }

        const overlap = await client.query(
          `SELECT id, request_number FROM student_leave_requests
           WHERE student_id = $1 AND LOWER(status) IN ('pending','approved','returned','docs_requested')
             AND daterange(start_date, end_date, '[]') && daterange($2::date, $3::date, '[]') LIMIT 1`,
          [stuId, payload.startDate, payload.endDate]
        );
        if (overlap.rows.length) {
          throw ApiError.conflict(`Overlapping student leave already exists (${overlap.rows[0].request_number || overlap.rows[0].id}).`, 'OVERLAPPING_STUDENT_LEAVE');
        }

        let parentId = null;
        if (role === 'parent') {
          parentId = (await client.query('SELECT id FROM parent_profiles WHERE user_id = $1 LIMIT 1', [actor.id])).rows[0]?.id || null;
        }

        const reqNo = genReqNo(payload.isEmergency ? 'EM-STU' : 'LV-STU');
        const ins = (
          await client.query(
            `INSERT INTO student_leave_requests (
               request_number, applicant_type, student_id, enrollment_id, academic_year_id,
               leave_type, leave_type_id, start_date, end_date, total_days, working_days,
               reason, description, document_url, emergency_contact, parent_id, parent_confirmed,
               is_emergency, is_confidential_medical, policy_version_id, status, submitted_by
             ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8::date,$9::date,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,'pending',$21) RETURNING *`,
            [
              reqNo,
              role === 'parent' ? 'parent' : 'student',
              stuId,
              enr?.id || null,
              ayId,
              lt?.code || payload.leaveTypeCode || 'PL',
              lt?.id || null,
              payload.startDate,
              payload.endDate,
              calendarDays,
              effectiveDays,
              payload.reason,
              payload.description || null,
              payload.documentUrl || null,
              payload.emergencyContact || null,
              parentId,
              Boolean(payload.parentConfirmed || role === 'parent'),
              Boolean(payload.isEmergency),
              Boolean(payload.isConfidentialMedical),
              pol?.id || null,
              actor?.id || null,
            ]
          )
        ).rows[0];

        await client.query(
          `INSERT INTO leave_approval_history (entity_type, entity_id, approval_stage, previous_status, new_status, actor_id, actor_role, remarks)
           VALUES ('STUDENT_LEAVE', $1, 'SUBMITTED', 'NEW', 'PENDING', $2, $3, $4)`,
          [ins.id, actor?.id || null, role || 'student', payload.reason]
        );
        invalidateLeaveCaches();
        return { ...ins, source_table: 'student_leave_requests', person_type: ins.applicant_type, status: 'PENDING' };
      }

      // Faculty or Staff Leave Flow (Canonical faculty_leave_requests — zero duplicate employee master!)
      let facRow = null;
      let staffUserId = null;
      let staffRole = null;

      if (resolvedPersonType === 'faculty') {
        if (role === 'faculty' || !payload.facultyId) {
          facRow = (await client.query('SELECT * FROM faculty_profiles WHERE user_id = $1 AND is_deleted = FALSE LIMIT 1', [actor.id])).rows[0];
        } else {
          facRow = (await client.query('SELECT * FROM faculty_profiles WHERE id = $1 AND is_deleted = FALSE LIMIT 1', [payload.facultyId])).rows[0];
        }
        if (!facRow) throw ApiError.badRequest('Authenticated faculty profile not found', 'FACULTY_PROFILE_MISSING');
      } else {
        staffUserId = actor?.id;
        staffRole = role || 'staff';
      }

      const overlap = await client.query(
        `SELECT id, request_number FROM faculty_leave_requests
         WHERE (($1::text = 'faculty' AND faculty_id = $2::uuid) OR ($1::text = 'staff' AND staff_user_id = $3::uuid))
           AND UPPER(status) IN ('PENDING','APPROVED','RETURNED','DOCS_REQUESTED')
           AND daterange(start_date, end_date, '[]') && daterange($4::date, $5::date, '[]') LIMIT 1`,
        [resolvedPersonType, facRow?.id || null, staffUserId || null, payload.startDate, payload.endDate]
      );
      if (overlap.rows.length) {
        throw ApiError.conflict(`Overlapping ${resolvedPersonType} leave request exists (${overlap.rows[0].request_number || overlap.rows[0].id}).`, 'OVERLAPPING_EMPLOYEE_LEAVE');
      }

      const lt = payload.leaveTypeId
        ? (await client.query('SELECT * FROM leave_types WHERE id = $1 LIMIT 1', [payload.leaveTypeId])).rows[0]
        : (await client.query('SELECT * FROM leave_types WHERE UPPER(code) = UPPER($1) LIMIT 1', [payload.leaveTypeCode || 'CL'])).rows[0];
      if (!lt) throw ApiError.badRequest('Configured leave type not found', 'LEAVE_TYPE_NOT_FOUND');

      const curAy = payload.academicYearId || (await client.query('SELECT id FROM academic_years WHERE is_current = TRUE ORDER BY id DESC LIMIT 1')).rows[0]?.id || null;
      const pol = (await client.query('SELECT lpv.* FROM leave_policy_versions lpv JOIN leave_policies lp ON lp.id = lpv.policy_id WHERE lp.person_type = $1 AND lp.is_active = TRUE ORDER BY lpv.version_number DESC LIMIT 1', [resolvedPersonType])).rows[0];

      const { calendarDays, workingDays } = await calculateWorkingLeaveDays(client, payload.startDate, payload.endDate, null, curAy, Boolean(pol?.exclude_holidays_from_count ?? true));
      const effectiveDays = payload.isHalfDay ? 0.5 : workingDays > 0 ? workingDays : calendarDays;

      // Count affected timetable classes when Faculty applies (no permanent timetable overwrite!)
      let timetableConflictCount = 0;
      if (facRow?.id) {
        timetableConflictCount = (
          await client.query(
            `SELECT COUNT(*)::int AS cnt FROM timetable_schedule_entries
             WHERE faculty_id = $1 AND UPPER(COALESCE(status,'ACTIVE')) IN ('SCHEDULED','ACTIVE','PUBLISHED')`,
            [facRow.id]
          )
        ).rows[0]?.cnt || 0;
      }

      const reqNo = genReqNo(resolvedPersonType === 'staff' ? 'LV-STF' : 'LV-FAC');
      const ins = (
        await client.query(
          `INSERT INTO faculty_leave_requests (
             request_number, person_type, faculty_id, staff_user_id, staff_role, leave_config_type_id,
             leave_type_code, academic_year_id, department_id, start_date, end_date, total_days, working_days,
             reason, supporting_doc_url, is_emergency, is_half_day, half_day_session,
             substitute_required, is_confidential_medical, policy_version_id, status, submitted_by, timetable_conflict_count
           ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10::date,$11::date,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,'PENDING',$22,$23) RETURNING *`,
          [
            reqNo,
            resolvedPersonType,
            facRow?.id || null,
            staffUserId,
            staffRole,
            lt.id,
            lt.code,
            curAy,
            facRow?.department_id || null,
            payload.startDate,
            payload.endDate,
            calendarDays,
            effectiveDays,
            payload.reason,
            payload.documentUrl || null,
            Boolean(payload.isEmergency),
            Boolean(payload.isHalfDay),
            payload.halfDaySession || null,
            Boolean(payload.substituteRequired || timetableConflictCount > 0),
            Boolean(payload.isConfidentialMedical),
            pol?.id || null,
            actor?.id || null,
            timetableConflictCount,
          ]
        )
      ).rows[0];

      await client.query(
        `INSERT INTO leave_approval_history (entity_type, entity_id, approval_stage, previous_status, new_status, actor_id, actor_role, remarks)
         VALUES ($1, $2, 'SUBMITTED', 'NEW', 'PENDING', $3, $4, $5)`,
        [resolvedPersonType === 'staff' ? 'STAFF_LEAVE' : 'FACULTY_LEAVE', ins.id, actor?.id || null, role || resolvedPersonType, payload.reason]
      );
      invalidateLeaveCaches();
      return { ...ins, source_table: 'faculty_leave_requests' };
    });
  },

  async decideLeaveRequest(sourceTable, leaveId, { decision, remarks = '', forwardToRole = null }, actor) {
    const out = await withTransaction(async (client) => {
      const setRes = (await client.query('SELECT * FROM leave_settings WHERE institution_id = 1 LIMIT 1')).rows[0] || { allow_self_approval: false };

      if (sourceTable === 'student_leave_requests') {
        const lr = (await client.query('SELECT * FROM student_leave_requests WHERE id = $1 FOR UPDATE', [leaveId])).rows[0];
        if (!lr) throw ApiError.notFound('Student leave request not found');
        if (!setRes.allow_self_approval && lr.submitted_by === actor.id) {
          throw ApiError.forbidden('Requesters cannot approve or decide their own leave application.', 'SELF_APPROVAL_FORBIDDEN');
        }
        const prev = String(lr.status).toUpperCase();
        const dbStatus = decision === 'FORWARDED' ? 'pending' : decision.toLowerCase();
        const upd = (
          await client.query(
            `UPDATE student_leave_requests
             SET status = $2::varchar,
                 current_approver_role = COALESCE($3::varchar, current_approver_role),
                 reviewed_by = $4::uuid, reviewed_at = CURRENT_TIMESTAMP, review_remarks = $5::text,
                 requested_docs_note = CASE WHEN $2::varchar = 'docs_requested' THEN COALESCE($5::text, requested_docs_note) ELSE requested_docs_note END,
                 updated_at = CURRENT_TIMESTAMP
             WHERE id = $1 RETURNING *`,
            [leaveId, dbStatus, forwardToRole || null, actor?.id || null, remarks || null]
          )
        ).rows[0];

        await client.query(
          `INSERT INTO leave_approval_history (entity_type, entity_id, approval_stage, previous_status, new_status, actor_id, actor_role, remarks)
           VALUES ('STUDENT_LEAVE', $1, $2, $3, $4, $5, $6, $7)`,
          [leaveId, lr.approval_stage || 'PRINCIPAL', prev, decision, actor?.id || null, actor?.role || 'principal', remarks || decision]
        );

        const stu = (
          await client.query(
            `SELECT sp.first_name, sp.user_id, sp.college_email, pp.user_id AS parent_user_id, COALESCE(pp.email, pp.father_email) AS parent_email
             FROM student_profiles sp
             LEFT JOIN parent_student_links psl ON psl.student_id = sp.id AND psl.is_primary_contact = TRUE
             LEFT JOIN parent_profiles pp ON pp.id = psl.parent_id
             WHERE sp.id = $1 LIMIT 1`,
            [lr.student_id]
          )
        ).rows[0];

        const noteMsg = `Student leave request ${lr.request_number || ''} (${String(lr.start_date).slice(0, 10)}) marked ${decision}. ${remarks || ''}`.trim();
        if (stu?.user_id) {
          await client.query(`INSERT INTO notifications (user_id, title, message, notification_type, action_url) VALUES ($1,$2,$3,'LEAVE_DECISION','/dashboard/student/leaves')`, [stu.user_id, `Leave Request ${decision}`, noteMsg]).catch(() => {});
        }
        if (stu?.parent_user_id) {
          await client.query(`INSERT INTO notifications (user_id, title, message, notification_type, action_url) VALUES ($1,$2,$3,'LEAVE_DECISION','/dashboard/parent/leaves')`, [stu.parent_user_id, `Child Leave ${decision}`, noteMsg]).catch(() => {});
        }

        invalidateLeaveCaches();
        return { updated: upd, recipientEmail: stu?.parent_email || stu?.college_email || null, recipientUserId: stu?.parent_user_id || stu?.user_id || null, reqNo: lr.request_number };
      }

      // Faculty / Staff Leave Decision + Transaction-Based Balance Deduction + Attendance/Timetable Hook
      const lr = (await client.query('SELECT * FROM faculty_leave_requests WHERE id = $1 FOR UPDATE', [leaveId])).rows[0];
      if (!lr) throw ApiError.notFound('Faculty/Staff leave request not found');

      if (!setRes.allow_self_approval && (lr.submitted_by === actor.id || lr.staff_user_id === actor.id)) {
        throw ApiError.forbidden('Requesters cannot approve or decide their own leave application.', 'SELF_APPROVAL_FORBIDDEN');
      }
      if (lr.faculty_id && !setRes.allow_self_approval) {
        const selfFac = (await client.query('SELECT user_id FROM faculty_profiles WHERE id = $1 LIMIT 1', [lr.faculty_id])).rows[0];
        if (selfFac?.user_id === actor.id) {
          throw ApiError.forbidden('Faculty members cannot approve their own leave application.', 'SELF_APPROVAL_FORBIDDEN');
        }
      }

      const prev = String(lr.status).toUpperCase();
      const nextStatus = decision === 'FORWARDED' ? 'PENDING' : decision;

      // Transaction-safe balance deduction strictly on APPROVED transition!
      if (nextStatus === 'APPROVED' && prev !== 'APPROVED') {
        const lt = lr.leave_config_type_id
          ? (await client.query('SELECT * FROM leave_types WHERE id = $1 LIMIT 1', [lr.leave_config_type_id])).rows[0]
          : (await client.query('SELECT * FROM leave_types WHERE UPPER(code) = UPPER($1) LIMIT 1', [lr.leave_type_code])).rows[0];

        if (lt?.deducts_balance) {
          const daysToDeduct = Number(lr.working_days ?? lr.total_days ?? 1);
          const pType = lr.person_type === 'staff' ? 'staff' : 'faculty';
          const acc = (
            await client.query(
              `SELECT * FROM leave_balance_accounts
               WHERE person_type = $1::varchar AND leave_type_id = $2::uuid
                 AND ($3::int IS NULL OR academic_year_id = $3::int)
                 AND (($1::varchar = 'faculty' AND faculty_id = $4::uuid) OR ($1::varchar = 'staff' AND staff_user_id = $5::uuid))
               LIMIT 1 FOR UPDATE`,
              [pType, lt.id, lr.academic_year_id || null, lr.faculty_id || null, lr.staff_user_id || null]
            )
          ).rows[0];

          if (acc) {
            if (Number(acc.available_balance) < daysToDeduct) {
              throw ApiError.conflict(`Insufficient ${lt.name} balance (${acc.available_balance} available vs ${daysToDeduct} requested).`, 'INSUFFICIENT_LEAVE_BALANCE');
            }
            await client.query('UPDATE leave_balance_accounts SET used_days = used_days + $2, updated_at = CURRENT_TIMESTAMP WHERE id = $1', [acc.id, daysToDeduct]);
            await client.query(
              `INSERT INTO leave_balance_transactions (balance_account_id, transaction_type, days_delta, reference_leave_id, reason, created_by)
               VALUES ($1,'APPROVED_DEDUCTION',$2,$3,$4,$5)`,
              [acc.id, -daysToDeduct, lr.id, `Approved ${lr.request_number || lt.code} (${daysToDeduct}d)`, actor?.id || null]
            );
          }
        }

        // Integration with Prompt 13 Faculty Attendance (marks On Leave per date, preserves history & does not change salary!)
        if (lr.faculty_id) {
          const s = new Date(lr.start_date);
          const e = new Date(lr.end_date);
          for (let d = new Date(s); d <= e; d.setUTCDate(d.getUTCDate() + 1)) {
            const dtStr = d.toISOString().slice(0, 10);
            await client.query(
              `INSERT INTO faculty_attendance (institution_id, faculty_id, academic_year_id, attendance_date, status, remarks, marked_by, updated_by)
               VALUES (1,$1,$2,$3::date,'On Leave',$4,$5,$5)
               ON CONFLICT (faculty_id, attendance_date) DO UPDATE SET status = 'On Leave', remarks = COALESCE($4, faculty_attendance.remarks), updated_by = $5, updated_at = CURRENT_TIMESTAMP`,
              [lr.faculty_id, lr.academic_year_id || null, dtStr, `Approved Leave (${lr.request_number || lr.leave_type_code})`, actor?.id || null]
            );
          }
        }
      }

      const upd = (
        await client.query(
          `UPDATE faculty_leave_requests
           SET status = $2::varchar, current_approver_role = COALESCE($3::varchar, current_approver_role),
               reviewed_by = $4::uuid, reviewed_at = CURRENT_TIMESTAMP, review_remarks = $5::text,
               requested_docs_note = CASE WHEN $2::varchar = 'DOCS_REQUESTED' THEN COALESCE($5::text, requested_docs_note) ELSE requested_docs_note END,
               updated_at = CURRENT_TIMESTAMP
           WHERE id = $1 RETURNING *`,
          [leaveId, nextStatus, forwardToRole || null, actor?.id || null, remarks || null]
        )
      ).rows[0];

      await client.query(
        `INSERT INTO leave_approval_history (entity_type, entity_id, approval_stage, previous_status, new_status, actor_id, actor_role, remarks)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [lr.person_type === 'staff' ? 'STAFF_LEAVE' : 'FACULTY_LEAVE', leaveId, lr.approval_stage || 'PRINCIPAL', prev, decision, actor?.id || null, actor?.role || 'principal', remarks || decision]
      );

      let recUserId = lr.staff_user_id || null;
      let recEmail = null;
      if (lr.faculty_id) {
        const fp = (await client.query('SELECT user_id, official_email, personal_email FROM faculty_profiles WHERE id = $1', [lr.faculty_id])).rows[0];
        recUserId = fp?.user_id || recUserId;
        recEmail = fp?.official_email || fp?.personal_email || null;
      }
      if (recUserId) {
        await client.query(`INSERT INTO notifications (user_id, title, message, notification_type) VALUES ($1,$2,$3,'LEAVE_DECISION')`, [recUserId, `Leave Request ${decision}`, `Your leave (${lr.request_number || ''}) was marked ${decision}. ${remarks || ''}`]).catch(() => {});
      }

      invalidateLeaveCaches();
      return { updated: upd, recipientEmail: recEmail, recipientUserId: recUserId, reqNo: lr.request_number };
    });

    if (out.recipientEmail) {
      const mail = await sendTransactionalEmail({
        to: out.recipientEmail,
        subject: `Leave Application Update (${out.reqNo || ''})`,
        textContent: `Your leave request status is now ${decision}. Remarks: ${remarks || 'None'}.`,
      }).catch((e) => ({ ok: false, error: e.message }));
      await query(
        `INSERT INTO leave_notifications (entity_type, entity_id, recipient_user_id, recipient_email, subject, message, delivery_status, provider_message_id, error_message)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
        [
          sourceTable === 'student_leave_requests' ? 'STUDENT_LEAVE' : 'FACULTY_LEAVE',
          leaveId,
          out.recipientUserId,
          out.recipientEmail,
          `Leave Application Update (${out.reqNo || ''})`,
          `Status updated to ${decision}`,
          mail?.success || mail?.messageId ? 'SENT' : 'FAILED',
          mail?.messageId || null,
          mail?.error || null,
        ]
      ).catch(() => {});
    }
    return out.updated;
  },
};
