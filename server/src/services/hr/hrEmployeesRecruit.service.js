import bcrypt from 'bcryptjs';
import { query, withTransaction } from '../../database/index.js';
import { ApiError } from '../../utils/apiError.js';
import { ROLES } from '../../config/roles.js';

export async function logHrAuditTx(client, actor, action, entityType, entityId, employeeId = null, details = {}) {
  await client.query(
    `INSERT INTO hr_activity_logs (actor_id, actor_role, employee_id, action, entity_type, entity_id, details_json)
     VALUES ($1,$2,$3,$4,$5,$6,$7::jsonb)`,
    [actor?.id || null, actor?.role || null, employeeId || null, action, entityType, String(entityId || ''), JSON.stringify(details)]
  );
}

export async function dispatchHrNotificationTx(client, userId, title, message, actionUrl = '/dashboard/chairman/hr/overview') {
  if (!userId) return;
  await client.query(
    `INSERT INTO notifications (user_id, title, message, notification_type, action_url)
     VALUES ($1,$2,$3,'hr',$4)`,
    [userId, title, message, actionUrl]
  );
}

export const HREmployeesRecruitService = {
  async getReferenceOptions() {
    const [cats, desigs, depts, brs, ays, roles, setRes] = await Promise.all([
      query(`SELECT * FROM hr_employee_categories WHERE is_active = TRUE ORDER BY name ASC`),
      query(`SELECT d.*, c.name AS category_name FROM hr_designations d LEFT JOIN hr_employee_categories c ON c.id = d.category_id WHERE d.is_active = TRUE ORDER BY d.name ASC`),
      query(`SELECT d.*, TRIM(CONCAT(fp.first_name,' ',fp.last_name)) AS head_name FROM departments d LEFT JOIN faculty_profiles fp ON fp.id = d.head_faculty_id ORDER BY d.name ASC`),
      query(`SELECT id, code, name FROM branches WHERE COALESCE(is_deleted, FALSE) = FALSE AND is_active = TRUE ORDER BY name ASC`),
      query(`SELECT id, name, is_current FROM academic_years ORDER BY start_date DESC`),
      query(`SELECT id, name, description FROM roles ORDER BY name ASC`),
      query(`SELECT * FROM hr_settings WHERE id = 1 LIMIT 1`),
    ]);
    return {
      categories: cats.rows,
      designations: desigs.rows,
      departments: depts.rows,
      branches: brs.rows,
      academic_years: ays.rows,
      roles: roles.rows,
      settings: setRes.rows[0] || null,
    };
  },

  async getOverview(actor, filters = {}) {
    const role = String(actor?.role || '').toLowerCase();
    let hodDeptId = null;
    if (role === ROLES.DEPARTMENT_HEAD) {
      hodDeptId = (
        await query(
          `SELECT department_id FROM hr_employee_profiles WHERE user_id = $1 AND is_archived = FALSE
           UNION SELECT department_id FROM faculty_profiles WHERE user_id = $1 AND is_deleted = FALSE LIMIT 1`,
          [actor.id]
        )
      ).rows[0]?.department_id || -1;
    }

    const params = [];
    const empConds = ['is_archived = FALSE'];
    const empCondsE = ['e.is_archived = FALSE'];
    if (hodDeptId) {
      params.push(hodDeptId);
      empConds.push(`department_id = $${params.length}`);
      empCondsE.push(`e.department_id = $${params.length}`);
    } else if (filters.departmentId) {
      params.push(Number(filters.departmentId));
      empConds.push(`department_id = $${params.length}`);
      empCondsE.push(`e.department_id = $${params.length}`);
    }
    if (filters.branchId) {
      params.push(Number(filters.branchId));
      empConds.push(`branch_id = $${params.length}`);
      empCondsE.push(`e.branch_id = $${params.length}`);
    }
    if (filters.designationId) {
      params.push(filters.designationId);
      empConds.push(`designation_id = $${params.length}`);
      empCondsE.push(`e.designation_id = $${params.length}`);
    }
    if (filters.employmentType) {
      params.push(filters.employmentType);
      empConds.push(`LOWER(employment_type) = LOWER($${params.length})`);
      empCondsE.push(`LOWER(e.employment_type) = LOWER($${params.length})`);
    }
    if (filters.status) {
      params.push(filters.status);
      empConds.push(`LOWER(employment_status) = LOWER($${params.length})`);
      empCondsE.push(`LOWER(e.employment_status) = LOWER($${params.length})`);
    }
    const scopeWhere = empConds.join(' AND ');
    const scopeWhereE = empCondsE.join(' AND ');

    const [kpiRes, extraKpiRes, deptBreakRes, branchBreakRes, settingsRes] = await Promise.all([
      query(
        `SELECT
           (SELECT COUNT(*)::int FROM hr_employee_profiles WHERE ${scopeWhere}) AS total_employees,
           (SELECT COUNT(*)::int FROM hr_employee_profiles WHERE ${scopeWhere} AND employment_status = 'Active') AS active_employees,
           (SELECT COUNT(*)::int FROM hr_employee_profiles WHERE ${scopeWhere} AND employment_status IN ('Inactive','Suspended','Resigned','Retired','Terminated')) AS inactive_employees,
           (SELECT COUNT(*)::int FROM hr_employee_profiles WHERE ${scopeWhere} AND joining_date >= CURRENT_DATE - INTERVAL '30 days') AS new_employees,
           (SELECT COUNT(*)::int FROM hr_employee_profiles WHERE ${scopeWhere} AND employee_scope = 'teaching') AS teaching_faculty,
           (SELECT COUNT(*)::int FROM hr_employee_profiles WHERE ${scopeWhere} AND employee_scope = 'non_teaching') AS non_teaching_staff,
           (SELECT COUNT(*)::int FROM hr_employee_profiles WHERE ${scopeWhere} AND employee_scope IN ('administrative','management')) AS admin_staff,
           (SELECT COUNT(*)::int FROM hr_employee_profiles WHERE ${scopeWhere} AND employment_status = 'On Leave') AS employees_on_leave,
           (SELECT COUNT(*)::int FROM hr_job_vacancies WHERE status = 'published') AS open_vacancies,
           (SELECT COUNT(*)::int FROM hr_job_applications WHERE status IN ('applied','under_review','shortlisted','interview_scheduled')) AS active_applications,
           (SELECT COUNT(*)::int FROM hr_interviews WHERE status IN ('scheduled','rescheduled') AND interview_date >= CURRENT_DATE) AS pending_interviews,
           (SELECT COUNT(*)::int FROM hr_employment_contracts WHERE status = 'active' AND end_date IS NOT NULL AND end_date <= CURRENT_DATE + INTERVAL '45 days') AS expiring_contracts,
           (SELECT COUNT(*)::int FROM hr_resignation_requests WHERE status IN ('submitted','manager_reviewed','hr_validated')) AS pending_resignations,
           (SELECT COUNT(*)::int FROM hr_exit_clearance_items WHERE status = 'pending') AS pending_clearances,
           (SELECT COALESCE(SUM(total_net), 0)::numeric(14,2) FROM hr_payroll_runs WHERE status = 'paid') AS total_payroll_paid,
           (SELECT COUNT(*)::int FROM hr_payroll_items WHERE payment_status IN ('pending','approved')) AS pending_salary_payments,
           (SELECT COUNT(*)::int FROM hr_recruitment_requests WHERE status IN ('submitted','principal_reviewed')) AS pending_approvals`,
        params
      ),
      query(
        `SELECT
           (SELECT COUNT(*)::int FROM faculty_attendance WHERE attendance_date = CURRENT_DATE AND status IN ('Present','Late','Half Day')) AS today_faculty_present,
           (SELECT COUNT(*)::int FROM faculty_attendance WHERE attendance_date = CURRENT_DATE AND status = 'Absent') AS today_faculty_absent,
           (SELECT COUNT(*)::int FROM faculty_attendance WHERE attendance_date = CURRENT_DATE AND (status = 'Late' OR is_late = TRUE)) AS today_late_arrivals,
           (SELECT COUNT(*)::int FROM faculty_leave_requests WHERE status = 'PENDING') AS pending_leave_requests,
           (SELECT total_net::numeric(14,2) FROM hr_payroll_runs WHERE status <> 'cancelled' ORDER BY payroll_month DESC LIMIT 1) AS monthly_payroll_amount,
           (SELECT status FROM hr_payroll_runs WHERE status <> 'cancelled' ORDER BY payroll_month DESC LIMIT 1) AS payroll_status,
           (SELECT payroll_month FROM hr_payroll_runs WHERE status <> 'cancelled' ORDER BY payroll_month DESC LIMIT 1) AS payroll_month,
           (SELECT COUNT(*)::int FROM (
              SELECT fp.id
              FROM faculty_profiles fp
              JOIN timetable_schedule_entries tse ON tse.faculty_id = fp.id
              WHERE fp.is_deleted = FALSE AND fp.is_active = TRUE
                AND UPPER(COALESCE(tse.status,'ACTIVE')) IN ('SCHEDULED','ACTIVE','PUBLISHED')
              GROUP BY fp.id, fp.max_weekly_periods
              HAVING COUNT(tse.id) > COALESCE(fp.max_weekly_periods, 24)
            ) wl) AS workload_alerts`
      ),
      query(
        `SELECT COALESCE(d.name, 'Unassigned') AS department_name, COUNT(e.id)::int AS count
         FROM hr_employee_profiles e
         LEFT JOIN departments d ON d.id = e.department_id
         WHERE ${scopeWhereE}
         GROUP BY COALESCE(d.name, 'Unassigned') ORDER BY count DESC`,
        params
      ),
      query(
        `SELECT COALESCE(b.name, 'Central Campus') AS branch_name, COUNT(e.id)::int AS count
         FROM hr_employee_profiles e
         LEFT JOIN branches b ON b.id = e.branch_id
         WHERE ${scopeWhereE}
         GROUP BY COALESCE(b.name, 'Central Campus') ORDER BY count DESC`,
        params
      ),
      query(`SELECT show_employee_birthdays, contract_expiry_alert_days FROM hr_settings WHERE id = 1 LIMIT 1`),
    ]);

    const hrCfg = settingsRes.rows[0] || {};
    let upcomingBirthdays = [];
    if (hrCfg.show_employee_birthdays) {
      const bdayRes = await query(
        `SELECT e.employee_code, e.full_name, COALESCE(d.name, '—') AS department_name,
                TO_CHAR(e.date_of_birth, 'Mon DD') AS birthday_label
         FROM hr_employee_profiles e
         LEFT JOIN departments d ON d.id = e.department_id
         WHERE e.is_archived = FALSE AND e.employment_status IN ('Active','Probation','On Leave')
           AND e.date_of_birth IS NOT NULL
           AND (
             CASE WHEN TO_CHAR(CURRENT_DATE, 'MM-DD') <= TO_CHAR(CURRENT_DATE + INTERVAL '30 days', 'MM-DD')
               THEN TO_CHAR(e.date_of_birth, 'MM-DD') BETWEEN TO_CHAR(CURRENT_DATE, 'MM-DD') AND TO_CHAR(CURRENT_DATE + INTERVAL '30 days', 'MM-DD')
               ELSE TO_CHAR(e.date_of_birth, 'MM-DD') >= TO_CHAR(CURRENT_DATE, 'MM-DD')
                 OR TO_CHAR(e.date_of_birth, 'MM-DD') <= TO_CHAR(CURRENT_DATE + INTERVAL '30 days', 'MM-DD')
             END
           )
         ORDER BY TO_CHAR(e.date_of_birth, 'MM-DD') ASC LIMIT 12`
      );
      upcomingBirthdays = bdayRes.rows;
    }

    const mergedKpis = {
      ...(kpiRes.rows[0] || {}),
      ...(extraKpiRes.rows[0] || {}),
      upcoming_birthdays_count: upcomingBirthdays.length,
    };

    return {
      kpis: mergedKpis,
      by_department: deptBreakRes.rows,
      by_branch: branchBreakRes.rows,
      upcoming_birthdays: upcomingBirthdays,
      show_employee_birthdays: Boolean(hrCfg.show_employee_birthdays),
    };
  },

  async saveCategory(payload, actor) {
    return withTransaction(async (client) => {
      const res = await client.query(
        `INSERT INTO hr_employee_categories (code, name, description, is_teaching, is_active, created_by)
         VALUES ($1,$2,$3,$4,$5,$6)
         ON CONFLICT (code) DO UPDATE SET name = EXCLUDED.name, description = EXCLUDED.description, is_teaching = EXCLUDED.is_teaching, is_active = EXCLUDED.is_active
         RETURNING *`,
        [payload.code.toUpperCase(), payload.name, payload.description || null, payload.is_teaching, payload.is_active, actor?.id || null]
      );
      await logHrAuditTx(client, actor, 'SAVE_EMPLOYEE_CATEGORY', 'hr_employee_category', res.rows[0].id, null, payload);
      return res.rows[0];
    });
  },

  async saveDesignation(payload, actor) {
    return withTransaction(async (client) => {
      const res = await client.query(
        `INSERT INTO hr_designations (code, name, category_id, department_id, grade_level, employment_eligibility, is_active)
         VALUES ($1,$2,$3,$4,$5,$6,$7)
         ON CONFLICT (code) DO UPDATE SET name = EXCLUDED.name, grade_level = EXCLUDED.grade_level, employment_eligibility = EXCLUDED.employment_eligibility, is_active = EXCLUDED.is_active
         RETURNING *`,
        [payload.code.toUpperCase(), payload.name, payload.category_id || null, payload.department_id || null, payload.grade_level, payload.employment_eligibility, payload.is_active]
      );
      await logHrAuditTx(client, actor, 'SAVE_DESIGNATION', 'hr_designation', res.rows[0].id, null, payload);
      return res.rows[0];
    });
  },

  async saveDepartment(payload, actor) {
    return withTransaction(async (client) => {
      const res = await client.query(
        `INSERT INTO departments (code, name, description, branch_id, contact_phone, contact_email, head_faculty_id, head_employee_id, is_active, updated_by)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
         ON CONFLICT (code) DO UPDATE SET
           name = EXCLUDED.name, description = EXCLUDED.description, branch_id = COALESCE(EXCLUDED.branch_id, departments.branch_id),
           contact_phone = COALESCE(EXCLUDED.contact_phone, departments.contact_phone),
           contact_email = COALESCE(EXCLUDED.contact_email, departments.contact_email),
           head_faculty_id = COALESCE(EXCLUDED.head_faculty_id, departments.head_faculty_id),
           head_employee_id = COALESCE(EXCLUDED.head_employee_id, departments.head_employee_id),
           updated_by = EXCLUDED.updated_by, updated_at = CURRENT_TIMESTAMP
         RETURNING *`,
        [payload.code.toUpperCase(), payload.name, payload.description || null, payload.branch_id || null, payload.contact_phone || null, payload.contact_email || null, payload.head_faculty_id || null, payload.head_employee_id || null, payload.is_active, actor?.id || null]
      );
      await logHrAuditTx(client, actor, 'SAVE_DEPARTMENT', 'department', res.rows[0].id, null, payload);
      return res.rows[0];
    });
  },

  async listEmployees(filters = {}, actor) {
    const params = [];
    const conds = ['e.is_archived = FALSE'];

    if (actor?.role === ROLES.DEPARTMENT_HEAD) {
      const hodDept = (await query(`SELECT department_id FROM hr_employee_profiles WHERE user_id = $1 LIMIT 1`, [actor.id])).rows[0]?.department_id;
      if (!hodDept) return [];
      params.push(hodDept);
      conds.push(`e.department_id = $${params.length}`);
    }
    if (filters.departmentId) {
      params.push(Number(filters.departmentId));
      conds.push(`e.department_id = $${params.length}`);
    }
    if (filters.branchId) {
      params.push(Number(filters.branchId));
      conds.push(`e.branch_id = $${params.length}`);
    }
    if (filters.designationId) {
      params.push(filters.designationId);
      conds.push(`e.designation_id = $${params.length}`);
    }
    if (filters.scope) {
      params.push(filters.scope);
      conds.push(`LOWER(e.employee_scope) = LOWER($${params.length})`);
    }
    if (filters.employmentType) {
      params.push(filters.employmentType);
      conds.push(`LOWER(e.employment_type) = LOWER($${params.length})`);
    }
    if (filters.status) {
      params.push(filters.status);
      conds.push(`LOWER(e.employment_status) = LOWER($${params.length})`);
    }
    if (filters.q) {
      params.push(`%${filters.q.trim()}%`);
      conds.push(`(e.full_name ILIKE $${params.length} OR e.employee_code ILIKE $${params.length} OR COALESCE(e.official_email,'') ILIKE $${params.length})`);
    }

    // Strict directory privacy: zero salary, bank, or private identity doc URLs exposed!
    const res = await query(
      `SELECT e.id, e.employee_code, e.full_name, e.photo_url, e.employee_scope, e.designation_title,
              e.department_id, e.branch_id, e.joining_date, e.employment_type, e.employment_status,
              e.contact_phone, e.official_email, e.faculty_id, e.user_id,
              c.name AS category_name, d.name AS department_name, b.name AS branch_name
       FROM hr_employee_profiles e
       LEFT JOIN hr_employee_categories c ON c.id = e.category_id
       LEFT JOIN departments d ON d.id = e.department_id
       LEFT JOIN branches b ON b.id = e.branch_id
       WHERE ${conds.join(' AND ')}
       ORDER BY e.created_at DESC
       LIMIT 300`,
      params
    );
    return res.rows;
  },

  async createEmployee(payload, actor) {
    return withTransaction(async (client) => {
      const empCode = (payload.employee_code || `EMP-${String(Date.now()).slice(-6)}`).toUpperCase();
      const dupCheck = await client.query(
        `SELECT id, employee_code FROM hr_employee_profiles
         WHERE UPPER(employee_code) = $1 OR (LOWER(TRIM(official_email)) = LOWER(TRIM($2)))
         LIMIT 1`,
        [empCode, payload.official_email]
      );
      if (dupCheck.rows.length) {
        throw new ApiError(409, `Duplicate employee prevented: matches existing employee ${dupCheck.rows[0].employee_code}.`);
      }

      let facultyId = payload.faculty_id || null;
      let userId = payload.user_id || null;
      if (!facultyId) {
        const facMatch = await client.query(
          `SELECT id, user_id FROM faculty_profiles WHERE is_deleted = FALSE AND (LOWER(TRIM(official_email)) = LOWER(TRIM($1)) OR UPPER(employee_code) = $2) LIMIT 1`,
          [payload.official_email, empCode]
        );
        if (facMatch.rows.length) {
          facultyId = facMatch.rows[0].id;
          userId = userId || facMatch.rows[0].user_id;
        }
      }

      const dupFacLink = facultyId
        ? await client.query(`SELECT id FROM hr_employee_profiles WHERE faculty_id = $1 LIMIT 1`, [facultyId])
        : { rows: [] };
      if (dupFacLink.rows.length) {
        throw new ApiError(409, 'This faculty member already has a linked canonical HR employee record.');
      }

      const ins = await client.query(
        `INSERT INTO hr_employee_profiles (
           employee_code, user_id, faculty_id, employee_scope, category_id, designation_id, designation_title,
           department_id, branch_id, reporting_manager_id, full_name, photo_url, date_of_birth, gender, blood_group,
           contact_phone, official_email, personal_email, residential_address, emergency_contact,
           joining_date, employment_type, employment_status, work_location, contract_type, created_by
         ) VALUES (
           $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13::date,$14,$15,$16,$17,$18,$19,$20,
           COALESCE($21::date, CURRENT_DATE),$22,$23,$24,$25,$26
         ) RETURNING *`,
        [
          empCode, userId, facultyId, payload.employee_scope, payload.category_id || null, payload.designation_id || null,
          payload.designation_title || 'Staff', payload.department_id || null, payload.branch_id || null,
          payload.reporting_manager_id || null, payload.full_name, payload.photo_url || null,
          payload.date_of_birth || null, payload.gender || null, payload.blood_group || null,
          payload.contact_phone, payload.official_email, payload.personal_email || null,
          payload.residential_address || null, payload.emergency_contact || null, payload.joining_date || null,
          payload.employment_type, payload.employment_status, payload.work_location || null, payload.contract_type, actor?.id || null,
        ]
      );
      const emp = ins.rows[0];

      if (payload.department_id) {
        await client.query(
          `INSERT INTO hr_department_assignments (employee_id, department_id, is_primary, assignment_reason, assigned_by)
           VALUES ($1,$2,TRUE,'Initial registration',$3)`,
          [emp.id, payload.department_id, actor?.id || null]
        );
      }
      if (payload.branch_id) {
        await client.query(
          `INSERT INTO hr_branch_assignments (employee_id, branch_id, is_primary, assignment_reason, assigned_by)
           VALUES ($1,$2,TRUE,'Initial registration',$3)`,
          [emp.id, payload.branch_id, actor?.id || null]
        );
      }
      if (payload.highest_qualification && payload.institution) {
        await client.query(
          `INSERT INTO hr_qualifications (employee_id, qualification_level, degree_title, institution, specialization, completion_year)
           VALUES ($1,'Highest Degree',$2,$3,$4,$5)`,
          [emp.id, payload.highest_qualification, payload.institution, payload.specialization || null, payload.completion_year || null]
        );
      }
      await client.query(
        `INSERT INTO hr_employee_status_history (employee_id, previous_status, new_status, reason, changed_by)
         VALUES ($1, NULL, $2, 'Initial HR registration', $3)`,
        [emp.id, emp.employment_status, actor?.id || null]
      );
      await logHrAuditTx(client, actor, 'CREATE_HR_EMPLOYEE', 'hr_employee_profile', emp.id, emp.id, { empCode, scope: payload.employee_scope });
      return emp;
    });
  },

  async getEmployeeFullProfile(empId, actor) {
    const emp = (
      await query(
        `SELECT e.*, c.name AS category_name, d.name AS department_name, b.name AS branch_name, u.is_active AS login_active, r.name AS system_role
         FROM hr_employee_profiles e
         LEFT JOIN hr_employee_categories c ON c.id = e.category_id
         LEFT JOIN departments d ON d.id = e.department_id
         LEFT JOIN branches b ON b.id = e.branch_id
         LEFT JOIN users u ON u.id = e.user_id
         LEFT JOIN roles r ON r.id = u.role_id
         WHERE e.id = $1`,
        [empId]
      )
    ).rows[0];
    if (!emp) throw new ApiError(404, 'Employee profile not found.');

    const role = String(actor?.role || '').toLowerCase();
    const isExecHr = [ROLES.CHAIRMAN, ROLES.SUPER_ADMIN, ROLES.PRINCIPAL, ROLES.HR_ADMIN].includes(role);
    const isSelf = emp.user_id && emp.user_id === actor?.id;
    const isAccountant = role === ROLES.ACCOUNTANT;
    const isHod = role === ROLES.DEPARTMENT_HEAD;

    if (!isExecHr && !isSelf && !isAccountant) {
      if (isHod) {
        const myDept = (await query(`SELECT department_id FROM hr_employee_profiles WHERE user_id = $1 LIMIT 1`, [actor.id])).rows[0]?.department_id;
        if (!myDept || myDept !== emp.department_id) throw new ApiError(403, 'Department Head access restricted to own department staff.');
      } else {
        throw new ApiError(403, 'Unauthorized to inspect employee profile.');
      }
    }

    const canSeeSalary = isExecHr || isAccountant || isSelf;
    const canSeeConfidential = isExecHr;

    const [deptHist, brHist, quals, exp, docs, statusHist, contracts, trfs, proms, sals, payslips, perf, train, disc, exits, att, lvs, workloadSlots] = await Promise.all([
      query(`SELECT da.*, d.name AS department_name FROM hr_department_assignments da JOIN departments d ON d.id = da.department_id WHERE da.employee_id = $1 ORDER BY da.effective_date DESC`, [empId]),
      query(`SELECT ba.*, b.name AS branch_name FROM hr_branch_assignments ba JOIN branches b ON b.id = ba.branch_id WHERE ba.employee_id = $1 ORDER BY ba.effective_date DESC`, [empId]),
      query(`SELECT * FROM hr_qualifications WHERE employee_id = $1 ORDER BY created_at DESC`, [empId]),
      query(`SELECT * FROM hr_experience_records WHERE employee_id = $1 ORDER BY created_at DESC`, [empId]),
      isExecHr || isSelf ? query(`SELECT * FROM hr_employee_documents WHERE employee_id = $1 ORDER BY created_at DESC`, [empId]) : Promise.resolve({ rows: [] }),
      query(`SELECT * FROM hr_employee_status_history WHERE employee_id = $1 ORDER BY created_at DESC`, [empId]),
      isExecHr || isSelf ? query(`SELECT * FROM hr_employment_contracts WHERE employee_id = $1 ORDER BY version_number DESC`, [empId]) : Promise.resolve({ rows: [] }),
      query(`SELECT * FROM hr_transfer_requests WHERE employee_id = $1 ORDER BY created_at DESC`, [empId]),
      query(`SELECT * FROM hr_promotion_records WHERE employee_id = $1 ORDER BY created_at DESC`, [empId]),
      canSeeSalary ? query(`SELECT * FROM hr_salary_structure_versions WHERE employee_id = $1 ORDER BY version_number DESC`, [empId]) : Promise.resolve({ rows: [] }),
      canSeeSalary
        ? query(
            `SELECT pi.*, pr.payroll_month, pr.title AS payroll_title, pr.paid_at
             FROM hr_payroll_items pi
             JOIN hr_payroll_runs pr ON pr.id = pi.payroll_run_id
             WHERE pi.employee_id = $1
             ORDER BY pr.payroll_month DESC LIMIT 36`,
            [empId]
          )
        : Promise.resolve({ rows: [] }),
      query(`SELECT id, employee_id, review_period, overall_rating, rating_label, evaluator_comments, ${canSeeConfidential ? 'confidential_mgmt_notes,' : ''} hod_recommendation, final_status, created_at FROM hr_performance_reviews WHERE employee_id = $1 ORDER BY created_at DESC`, [empId]),
      query(`SELECT tp.*, p.title, p.training_date, p.provider FROM hr_training_participants tp JOIN hr_training_programs p ON p.id = tp.program_id WHERE tp.employee_id = $1 ORDER BY p.training_date DESC`, [empId]),
      canSeeConfidential ? query(`SELECT * FROM hr_disciplinary_cases WHERE employee_id = $1 ORDER BY created_at DESC`, [empId]) : Promise.resolve({ rows: [] }),
      query(`SELECT * FROM hr_exit_clearance_items WHERE employee_id = $1 ORDER BY created_at DESC`, [empId]),
      emp.faculty_id ? query(`SELECT * FROM faculty_attendance WHERE faculty_id = $1 ORDER BY attendance_date DESC LIMIT 30`, [emp.faculty_id]) : Promise.resolve({ rows: [] }),
      emp.faculty_id || emp.user_id ? query(`SELECT * FROM faculty_leave_requests WHERE faculty_id = $1 OR staff_user_id = $2 ORDER BY created_at DESC LIMIT 20`, [emp.faculty_id || null, emp.user_id || null]) : Promise.resolve({ rows: [] }),
      emp.faculty_id
        ? query(
            `SELECT tse.id, tse.day_of_week, tse.start_time, tse.end_time, tse.class_type,
                    sub.code AS subject_code, sub.name AS subject_name,
                    s.code AS section_code, c.room_number, tp.period_name, tp.period_number
             FROM timetable_schedule_entries tse
             LEFT JOIN subjects sub ON sub.id = tse.subject_id
             LEFT JOIN sections s ON s.id = tse.section_id
             LEFT JOIN classrooms c ON c.id = tse.classroom_id
             LEFT JOIN timetable_periods tp ON tp.id = tse.period_id
             WHERE tse.faculty_id = $1 AND UPPER(COALESCE(tse.status,'ACTIVE')) IN ('SCHEDULED','ACTIVE','PUBLISHED')
             ORDER BY tse.day_of_week ASC, tp.period_number ASC LIMIT 60`,
            [emp.faculty_id]
          )
        : Promise.resolve({ rows: [] }),
    ]);

    return {
      profile: emp,
      department_assignments: deptHist.rows,
      branch_assignments: brHist.rows,
      qualifications: quals.rows,
      experience: exp.rows,
      documents: docs.rows,
      status_history: statusHist.rows,
      contracts: contracts.rows,
      transfers: trfs.rows,
      promotions: proms.rows,
      salary_versions: sals.rows,
      payslips: payslips.rows,
      performance_reviews: perf.rows,
      training: train.rows,
      disciplinary_cases: disc.rows,
      exit_clearance: exits.rows,
      attendance: att.rows,
      leaves: lvs.rows,
      workload_slots: workloadSlots.rows,
    };
  },

  async assignDepartmentOrBranch(type, payload, actor) {
    return withTransaction(async (client) => {
      if (type === 'department') {
        if (payload.is_primary) {
          await client.query(
            `UPDATE hr_department_assignments SET is_active = FALSE, end_date = COALESCE($2::date, CURRENT_DATE) WHERE employee_id = $1 AND is_primary = TRUE AND is_active = TRUE`,
            [payload.employee_id, payload.effective_date || null]
          );
          await client.query(`UPDATE hr_employee_profiles SET department_id = $2, updated_at = CURRENT_TIMESTAMP WHERE id = $1`, [payload.employee_id, payload.department_id]);
        }
        const ins = await client.query(
          `INSERT INTO hr_department_assignments (employee_id, department_id, is_primary, effective_date, reporting_manager_id, assignment_reason, assigned_by)
           VALUES ($1,$2,$3,COALESCE($4::date, CURRENT_DATE),$5,$6,$7) RETURNING *`,
          [payload.employee_id, payload.department_id, payload.is_primary, payload.effective_date || null, payload.reporting_manager_id || null, payload.assignment_reason, actor?.id || null]
        );
        await logHrAuditTx(client, actor, 'ASSIGN_DEPARTMENT', 'hr_department_assignment', ins.rows[0].id, payload.employee_id, payload);
        return ins.rows[0];
      }

      if (payload.is_primary) {
        await client.query(
          `UPDATE hr_branch_assignments SET is_active = FALSE, end_date = COALESCE($2::date, CURRENT_DATE) WHERE employee_id = $1 AND is_primary = TRUE AND is_active = TRUE`,
          [payload.employee_id, payload.effective_date || null]
        );
        await client.query(`UPDATE hr_employee_profiles SET branch_id = $2, updated_at = CURRENT_TIMESTAMP WHERE id = $1`, [payload.employee_id, payload.branch_id]);
      }
      const ins = await client.query(
        `INSERT INTO hr_branch_assignments (employee_id, branch_id, is_primary, effective_date, reporting_manager_id, assignment_reason, assigned_by)
         VALUES ($1,$2,$3,COALESCE($4::date, CURRENT_DATE),$5,$6,$7) RETURNING *`,
        [payload.employee_id, payload.branch_id, payload.is_primary, payload.effective_date || null, payload.reporting_manager_id || null, payload.assignment_reason, actor?.id || null]
      );
      await logHrAuditTx(client, actor, 'ASSIGN_BRANCH', 'hr_branch_assignment', ins.rows[0].id, payload.employee_id, payload);
      return ins.rows[0];
    });
  },

  async addQualExpOrDoc(payload, actor) {
    return withTransaction(async (client) => {
      const p = payload.payload || {};
      if (payload.kind === 'qualification') {
        const res = await client.query(
          `INSERT INTO hr_qualifications (employee_id, qualification_level, degree_title, institution, specialization, completion_year)
           VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`,
          [payload.employee_id, p.qualification_level || 'Degree', p.degree_title || 'Degree', p.institution || 'University', p.specialization || null, p.completion_year || null]
        );
        return res.rows[0];
      }
      if (payload.kind === 'experience') {
        const res = await client.query(
          `INSERT INTO hr_experience_records (employee_id, employer_name, role_title, experience_type, years_duration)
           VALUES ($1,$2,$3,$4,$5) RETURNING *`,
          [payload.employee_id, p.employer_name || 'Institution', p.role_title || 'Staff', p.experience_type || 'teaching', p.years_duration || 1]
        );
        return res.rows[0];
      }
      const res = await client.query(
        `INSERT INTO hr_employee_documents (employee_id, document_category, document_title, storage_path, issue_date, expiry_date, verification_status, uploaded_by)
         VALUES ($1,$2,$3,$4,$5::date,$6::date,'submitted',$7) RETURNING *`,
        [payload.employee_id, p.document_category || 'Identity Documents', p.document_title || 'Uploaded Document', p.storage_path || `/private/hr/${payload.employee_id}/${Date.now()}.pdf`, p.issue_date || null, p.expiry_date || null, actor?.id || null]
      );
      return res.rows[0];
    });
  },

  async verifyDocument(docId, payload, actor) {
    return withTransaction(async (client) => {
      const doc = (await client.query(`UPDATE hr_employee_documents SET verification_status = $2 WHERE id = $1 RETURNING *`, [docId, payload.decision])).rows[0];
      if (!doc) throw new ApiError(404, 'Employee document not found.');
      await client.query(
        `INSERT INTO hr_document_verifications (document_id, reviewer_id, decision, reason, notes) VALUES ($1,$2,$3,$4,$5)`,
        [docId, actor?.id || null, payload.decision, payload.reason || null, payload.notes || null]
      );
      await logHrAuditTx(client, actor, 'VERIFY_EMPLOYEE_DOC', 'hr_employee_document', docId, doc.employee_id, payload);
      return doc;
    });
  },

  async changeStatus(empId, payload, actor) {
    return withTransaction(async (client) => {
      const cur = (await client.query(`SELECT * FROM hr_employee_profiles WHERE id = $1 FOR UPDATE`, [empId])).rows[0];
      if (!cur) throw new ApiError(404, 'Employee not found.');
      const upd = await client.query(
        `UPDATE hr_employee_profiles SET employment_status = $2, updated_by = $3, updated_at = CURRENT_TIMESTAMP WHERE id = $1 RETURNING *`,
        [empId, payload.new_status, actor?.id || null]
      );
      await client.query(
        `INSERT INTO hr_employee_status_history (employee_id, previous_status, new_status, effective_date, reason, supporting_doc_id, changed_by)
         VALUES ($1,$2,$3,COALESCE($4::date, CURRENT_DATE),$5,$6,$7)`,
        [empId, cur.employment_status, payload.new_status, payload.effective_date || null, payload.reason, payload.supporting_doc_id || null, actor?.id || null]
      );
      await logHrAuditTx(client, actor, 'CHANGE_EMPLOYEE_STATUS', 'hr_employee_profile', empId, empId, { from: cur.employment_status, to: payload.new_status });
      return upd.rows[0];
    });
  },

  async manageEmployeeAccount(empId, payload, actor) {
    return withTransaction(async (client) => {
      const emp = (await client.query(`SELECT * FROM hr_employee_profiles WHERE id = $1 FOR UPDATE`, [empId])).rows[0];
      if (!emp) throw new ApiError(404, 'Employee not found.');

      const settings = (await client.query(`SELECT require_onboarding_before_login FROM hr_settings WHERE id = 1`)).rows[0];
      if (payload.action === 'link_or_create' && settings?.require_onboarding_before_login) {
        const ob = (await client.query(`SELECT documents_verified, department_assigned, appointment_accepted FROM hr_onboarding_records WHERE employee_id = $1`, [empId])).rows[0];
        if (ob && (!ob.documents_verified || !ob.department_assigned || !ob.appointment_accepted)) {
          throw new ApiError(409, 'Login account activation blocked until required onboarding checks (appointment, verified documents, department assignment) are completed.');
        }
      }

      if (payload.action === 'link_or_create') {
        if (emp.user_id) {
          await client.query(`UPDATE users SET is_active = TRUE WHERE id = $1`, [emp.user_id]);
          return { linked: true, user_id: emp.user_id };
        }
        const existingUser = emp.official_email
          ? (await client.query(`SELECT id FROM users WHERE LOWER(email) = LOWER($1) LIMIT 1`, [emp.official_email])).rows[0]
          : null;
        if (existingUser) {
          await client.query(`UPDATE hr_employee_profiles SET user_id = $2 WHERE id = $1`, [empId, existingUser.id]);
          return { linked: true, user_id: existingUser.id };
        }
        const roleName = (payload.role_name || (emp.employee_scope === 'teaching' ? 'faculty' : 'admin_staff')).toLowerCase();
        const roleRow = (await client.query(`SELECT id FROM roles WHERE LOWER(name) = $1 LIMIT 1`, [roleName])).rows[0];
        if (!roleRow) throw new ApiError(400, `Unknown system role "${roleName}".`);
        const pwHash = await bcrypt.hash(payload.password || 'Campus@2026', 8);
        const usr = (await client.query(`INSERT INTO users (email, password_hash, role_id, is_active) VALUES ($1,$2,$3,TRUE) RETURNING id, email, is_active`, [emp.official_email, pwHash, roleRow.id])).rows[0];
        await client.query(`UPDATE hr_employee_profiles SET user_id = $2 WHERE id = $1`, [empId, usr.id]);
        await client.query(`UPDATE hr_onboarding_records SET login_access_activated = TRUE WHERE employee_id = $1`, [empId]);
        await logHrAuditTx(client, actor, 'ACTIVATE_EMPLOYEE_LOGIN', 'user', usr.id, empId, { role: roleName });
        return usr;
      }

      if (!emp.user_id) throw new ApiError(409, 'No linked login account exists for this employee.');
      if (payload.action === 'suspend') {
        await client.query(`UPDATE users SET is_active = FALSE WHERE id = $1`, [emp.user_id]);
      } else if (payload.action === 'activate') {
        await client.query(`UPDATE users SET is_active = TRUE WHERE id = $1`, [emp.user_id]);
      } else if (payload.action === 'reset_password') {
        const pwHash = await bcrypt.hash(payload.password || 'CampusReset@2026', 8);
        await client.query(`UPDATE users SET password_hash = $2 WHERE id = $1`, [emp.user_id, pwHash]);
      } else if (payload.action === 'assign_role' && payload.role_name) {
        const roleRow = (await client.query(`SELECT id FROM roles WHERE LOWER(name) = LOWER($1) LIMIT 1`, [payload.role_name])).rows[0];
        if (!roleRow) throw new ApiError(400, 'Role not found.');
        await client.query(`UPDATE users SET role_id = $2 WHERE id = $1`, [emp.user_id, roleRow.id]);
      }
      await logHrAuditTx(client, actor, `ACCOUNT_${payload.action.toUpperCase()}`, 'user', emp.user_id, empId, { role_name: payload.role_name });
      return { updated: true, user_id: emp.user_id, action: payload.action };
    });
  },

  // ------------------ RECRUITMENT & ONBOARDING ------------------
  async listRecruitmentOverview() {
    const [reqs, vacs, apps, ints, sels] = await Promise.all([
      query(`SELECT r.*, d.name AS department_name FROM hr_recruitment_requests r LEFT JOIN departments d ON d.id = r.department_id ORDER BY r.created_at DESC LIMIT 100`),
      query(`SELECT v.*, d.name AS department_name FROM hr_job_vacancies v LEFT JOIN departments d ON d.id = v.department_id ORDER BY v.created_at DESC LIMIT 100`),
      query(`SELECT a.*, v.title AS vacancy_title FROM hr_job_applications a JOIN hr_job_vacancies v ON v.id = a.vacancy_id ORDER BY a.created_at DESC LIMIT 150`),
      query(`SELECT i.*, a.candidate_name, a.tracking_number FROM hr_interviews i JOIN hr_job_applications a ON a.id = i.application_id ORDER BY i.interview_date DESC LIMIT 100`),
      query(`SELECT s.*, a.candidate_name, a.email FROM hr_selection_approvals s JOIN hr_job_applications a ON a.id = s.application_id ORDER BY s.created_at DESC LIMIT 100`),
    ]);
    return { requests: reqs.rows, vacancies: vacs.rows, applications: apps.rows, interviews: ints.rows, selections: sels.rows };
  },

  async submitRecruitmentRequest(payload, actor) {
    const reqNo = `HR-REQ-${Date.now().toString(36).toUpperCase()}`;
    const res = await query(
      `INSERT INTO hr_recruitment_requests (request_number, department_id, branch_id, category_id, designation_id, position_title, positions_requested, justification, requested_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *`,
      [reqNo, payload.department_id || null, payload.branch_id || null, payload.category_id || null, payload.designation_id || null, payload.position_title, payload.positions_requested, payload.justification, actor?.id || null]
    );
    return res.rows[0];
  },

  async decideRecruitmentRequest(id, payload, actor) {
    const res = await query(
      `UPDATE hr_recruitment_requests SET status = $2::varchar, remarks = COALESCE($3, remarks), approved_by = CASE WHEN $2::text IN ('approved','rejected') THEN $4::uuid ELSE approved_by END, reviewed_by = $4, updated_at = CURRENT_TIMESTAMP WHERE id = $1 RETURNING *`,
      [id, payload.status, payload.remarks || null, actor?.id || null]
    );
    if (!res.rows.length) throw new ApiError(404, 'Recruitment request not found.');
    return res.rows[0];
  },

  async saveVacancy(payload, actor) {
    const code = `VAC-${Date.now().toString(36).toUpperCase()}`;
    if (payload.id) {
      const upd = await query(
        `UPDATE hr_job_vacancies SET status = $2, application_deadline = COALESCE($3::date, application_deadline), is_public = $4, updated_at = CURRENT_TIMESTAMP WHERE id = $1 RETURNING *`,
        [payload.id, payload.status, payload.application_deadline || null, payload.is_public]
      );
      return upd.rows[0];
    }
    const ins = await query(
      `INSERT INTO hr_job_vacancies (
         vacancy_code, recruitment_request_id, title, department_id, designation_id, category_id, positions_count,
         employment_type, required_qualification, required_experience, skills_text, salary_range_visible,
         salary_range_text, job_description, application_deadline, is_public, status, created_by
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15::date,$16,$17,$18) RETURNING *`,
      [code, payload.recruitment_request_id || null, payload.title, payload.department_id || null, payload.designation_id || null, payload.category_id || null, payload.positions_count, payload.employment_type, payload.required_qualification || null, payload.required_experience || null, payload.skills_text || null, payload.salary_range_visible, payload.salary_range_text || null, payload.job_description || null, payload.application_deadline || null, payload.is_public, payload.status, actor?.id || null]
    );
    return ins.rows[0];
  },

  async submitJobApplication(payload, actor) {
    const dup = await query(`SELECT id FROM hr_job_applications WHERE vacancy_id = $1 AND LOWER(TRIM(email)) = LOWER(TRIM($2)) LIMIT 1`, [payload.vacancy_id, payload.email]);
    if (dup.rows.length) throw new ApiError(409, 'Candidate has already submitted an application for this vacancy.');
    const trk = `APP-${Date.now().toString(36).toUpperCase()}-${Math.floor(10 + Math.random() * 89)}`;
    const ins = await query(
      `INSERT INTO hr_job_applications (tracking_number, vacancy_id, candidate_name, contact_phone, email, qualification, experience_years, resume_path, submitted_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *`,
      [trk, payload.vacancy_id, payload.candidate_name, payload.contact_phone, payload.email, payload.qualification, payload.experience_years, payload.resume_path || null, actor?.id || null]
    );
    return ins.rows[0];
  },

  async screenApplication(appId, payload, actor) {
    const res = await query(
      `UPDATE hr_job_applications SET status = $2, screening_notes = COALESCE($3, screening_notes), rejection_reason = COALESCE($4, rejection_reason), reviewed_by = $5, updated_at = CURRENT_TIMESTAMP WHERE id = $1 RETURNING *`,
      [appId, payload.status, payload.screening_notes || null, payload.rejection_reason || null, actor?.id || null]
    );
    if (!res.rows.length) throw new ApiError(404, 'Application not found.');
    return res.rows[0];
  },

  async scheduleInterview(payload, actor) {
    return withTransaction(async (client) => {
      const ins = await client.query(
        `INSERT INTO hr_interviews (application_id, round_number, interview_date, interview_time, interview_mode, panel_members, location_or_link, scheduled_by)
         VALUES ($1,$2,$3::date,$4,$5,$6,$7,$8) RETURNING *`,
        [payload.application_id, payload.round_number, payload.interview_date, payload.interview_time, payload.interview_mode, payload.panel_members, payload.location_or_link || null, actor?.id || null]
      );
      await client.query(`UPDATE hr_job_applications SET status = 'interview_scheduled', updated_at = CURRENT_TIMESTAMP WHERE id = $1`, [payload.application_id]);
      return ins.rows[0];
    });
  },

  async submitInterviewFeedback(intId, payload, actor) {
    const res = await query(
      `INSERT INTO hr_interview_feedback (interview_id, interviewer_user_id, evaluation_criteria_json, rating, recommendation, internal_notes)
       VALUES ($1,$2,$3::jsonb,$4,$5,$6) RETURNING *`,
      [intId, actor.id, JSON.stringify(payload.evaluation_criteria_json || {}), payload.rating, payload.recommendation, payload.internal_notes]
    );
    return res.rows[0];
  },

  async createSelectionApproval(payload) {
    const res = await query(
      `INSERT INTO hr_selection_approvals (application_id, designation_id, designation_title, department_id, branch_id, employment_type, proposed_salary_amount, joining_date, reporting_manager_id, appointment_terms, status)
       VALUES ($1,$2,$3,$4,$5,$6,$7,COALESCE($8::date, CURRENT_DATE),$9,$10,'pending') RETURNING *`,
      [payload.application_id, payload.designation_id || null, payload.designation_title, payload.department_id || null, payload.branch_id || null, payload.employment_type, payload.proposed_salary_amount, payload.joining_date || null, payload.reporting_manager_id || null, payload.appointment_terms || null]
    );
    await query(`UPDATE hr_job_applications SET status = 'selected' WHERE id = $1`, [payload.application_id]);
    return res.rows[0];
  },

  async decideSelectionApproval(selId, status, actor) {
    return withTransaction(async (client) => {
      const sel = (await client.query(`SELECT s.*, a.candidate_name, a.contact_phone, a.email FROM hr_selection_approvals s JOIN hr_job_applications a ON a.id = s.application_id WHERE s.id = $1 FOR UPDATE`, [selId])).rows[0];
      if (!sel) throw new ApiError(404, 'Selection approval record not found.');
      const upd = (await client.query(`UPDATE hr_selection_approvals SET status = $2::varchar, approved_by = $3, updated_at = CURRENT_TIMESTAMP WHERE id = $1 RETURNING *`, [selId, status, actor?.id || null])).rows[0];

      if (status === 'approved' && !sel.created_employee_id) {
        const dup = await client.query(
          `(SELECT id FROM hr_employee_profiles WHERE LOWER(TRIM(official_email)) = LOWER(TRIM($1)) LIMIT 1)
           UNION
           (SELECT id FROM faculty_profiles WHERE LOWER(TRIM(official_email)) = LOWER(TRIM($1)) AND is_deleted = FALSE LIMIT 1)`,
          [sel.email]
        );
        if (dup.rows.length) {
          throw new ApiError(409, 'Candidate matches an existing employee or faculty record. Link instead of duplicating.');
        }

        const empCode = `EMP-${Date.now().toString(36).toUpperCase().slice(-6)}`;
        const emp = (await client.query(
          `INSERT INTO hr_employee_profiles (
             employee_code, employee_scope, designation_id, designation_title, department_id, branch_id,
             full_name, contact_phone, official_email, joining_date, employment_type, employment_status, created_by
           ) VALUES ($1,'non_teaching',$2,$3,$4,$5,$6,$7,$8,$9,$10,'Onboarding',$11) RETURNING *`,
          [empCode, sel.designation_id || null, sel.designation_title, sel.department_id || null, sel.branch_id || null, sel.candidate_name, sel.contact_phone, sel.email, sel.joining_date, sel.employment_type, actor?.id || null]
        )).rows[0];

        await client.query(
          `INSERT INTO hr_onboarding_records (employee_id, selection_approval_id, department_assigned, employee_id_generated)
           VALUES ($1,$2,$3,TRUE)`,
          [emp.id, sel.id, Boolean(sel.department_id)]
        );
        await client.query(`UPDATE hr_selection_approvals SET created_employee_id = $2 WHERE id = $1`, [sel.id, emp.id]);
        await client.query(`UPDATE hr_job_applications SET status = 'onboarded' WHERE id = $1`, [sel.application_id]);
        return { selection: upd, onboarded_employee: emp };
      }
      return { selection: upd };
    });
  },
};
