import { query, withTransaction } from '../../database/index.js';
import { ApiError } from '../../utils/apiError.js';
import { ROLES } from '../../config/roles.js';
import { dispatchHrNotificationTx, logHrAuditTx } from './hrEmployeesRecruit.service.js';

export const HRPayrollLifecycleService = {
  // ------------------ ONBOARDING & CONTRACTS ------------------
  async listOnboardingAndContracts() {
    const [obRes, cRes] = await Promise.all([
      query(`SELECT o.*, e.employee_code, e.full_name, e.employment_status FROM hr_onboarding_records o JOIN hr_employee_profiles e ON e.id = o.employee_id ORDER BY o.created_at DESC`),
      query(`SELECT c.*, e.employee_code, e.full_name FROM hr_employment_contracts c JOIN hr_employee_profiles e ON e.id = c.employee_id ORDER BY c.created_at DESC LIMIT 150`),
    ]);
    return { onboarding: obRes.rows, contracts: cRes.rows };
  },

  async updateOnboarding(empId, payload, actor) {
    const res = await query(
      `INSERT INTO hr_onboarding_records (employee_id, appointment_accepted, documents_submitted, documents_verified, terms_accepted, department_assigned, asset_assignment_completed, orientation_completed, probation_end_date, updated_by)
       VALUES ($1, COALESCE($2,FALSE), COALESCE($3,FALSE), COALESCE($4,FALSE), COALESCE($5,FALSE), COALESCE($6,FALSE), COALESCE($7,FALSE), COALESCE($8,FALSE), $9::date, $10)
       ON CONFLICT (employee_id) DO UPDATE SET
         appointment_accepted = COALESCE($2, hr_onboarding_records.appointment_accepted),
         documents_submitted = COALESCE($3, hr_onboarding_records.documents_submitted),
         documents_verified = COALESCE($4, hr_onboarding_records.documents_verified),
         terms_accepted = COALESCE($5, hr_onboarding_records.terms_accepted),
         department_assigned = COALESCE($6, hr_onboarding_records.department_assigned),
         asset_assignment_completed = COALESCE($7, hr_onboarding_records.asset_assignment_completed),
         orientation_completed = COALESCE($8, hr_onboarding_records.orientation_completed),
         probation_end_date = COALESCE($9::date, hr_onboarding_records.probation_end_date),
         status = CASE WHEN COALESCE($4, hr_onboarding_records.documents_verified) AND COALESCE($8, hr_onboarding_records.orientation_completed) THEN 'completed' ELSE 'in_progress' END,
         updated_by = $10, updated_at = CURRENT_TIMESTAMP
       RETURNING *`,
      [empId, payload.appointment_accepted ?? null, payload.documents_submitted ?? null, payload.documents_verified ?? null, payload.terms_accepted ?? null, payload.department_assigned ?? null, payload.asset_assignment_completed ?? null, payload.orientation_completed ?? null, payload.probation_end_date || null, actor?.id || null]
    );
    return res.rows[0];
  },

  async saveContract(payload, actor) {
    return withTransaction(async (client) => {
      const prevMax = (await client.query(`SELECT COALESCE(MAX(version_number), 0)::int AS v FROM hr_employment_contracts WHERE employee_id = $1`, [payload.employee_id])).rows[0].v;
      if (payload.is_renewal) {
        await client.query(`UPDATE hr_employment_contracts SET status = 'renewed' WHERE employee_id = $1 AND status = 'active'`, [payload.employee_id]);
      }
      const cNo = `CTR-${Date.now().toString(36).toUpperCase()}-V${prevMax + 1}`;
      const ins = await client.query(
        `INSERT INTO hr_employment_contracts (contract_number, employee_id, contract_type, version_number, start_date, end_date, probation_months, renewal_eligible, salary_reference, status, created_by)
         VALUES ($1,$2,$3,$4,$5::date,$6::date,$7,$8,$9,'active',$10) RETURNING *`,
        [cNo, payload.employee_id, payload.contract_type, prevMax + 1, payload.start_date, payload.end_date || null, payload.probation_months, payload.renewal_eligible, payload.salary_reference || null, actor?.id || null]
      );
      await logHrAuditTx(client, actor, 'SAVE_EMPLOYMENT_CONTRACT', 'hr_employment_contract', ins.rows[0].id, payload.employee_id, { version: prevMax + 1 });
      return ins.rows[0];
    });
  },

  // ------------------ TRANSFERS & PROMOTIONS ------------------
  async listTransfersAndPromotions() {
    const [tr, pr] = await Promise.all([
      query(`SELECT t.*, e.employee_code, e.full_name FROM hr_transfer_requests t JOIN hr_employee_profiles e ON e.id = t.employee_id ORDER BY t.created_at DESC LIMIT 120`),
      query(`SELECT p.*, e.employee_code, e.full_name FROM hr_promotion_records p JOIN hr_employee_profiles e ON e.id = p.employee_id ORDER BY p.created_at DESC LIMIT 120`),
    ]);
    return { transfers: tr.rows, promotions: pr.rows };
  },

  async createTransfer(payload, actor) {
    const emp = (await query(`SELECT department_id, branch_id FROM hr_employee_profiles WHERE id = $1`, [payload.employee_id])).rows[0];
    if (!emp) throw new ApiError(404, 'Employee not found.');
    const tNo = `TRF-${Date.now().toString(36).toUpperCase()}`;
    const res = await query(
      `INSERT INTO hr_transfer_requests (transfer_number, employee_id, from_department_id, to_department_id, from_branch_id, to_branch_id, to_work_location, to_reporting_manager_id, effective_date, reason, created_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,COALESCE($9::date, CURRENT_DATE),$10,$11) RETURNING *`,
      [tNo, payload.employee_id, emp.department_id, payload.to_department_id || null, emp.branch_id, payload.to_branch_id || null, payload.to_work_location || null, payload.to_reporting_manager_id || null, payload.effective_date || null, payload.reason, actor?.id || null]
    );
    return res.rows[0];
  },

  async decideTransfer(id, status, actor) {
    return withTransaction(async (client) => {
      const tr = (await client.query(`SELECT * FROM hr_transfer_requests WHERE id = $1 FOR UPDATE`, [id])).rows[0];
      if (!tr) throw new ApiError(404, 'Transfer request not found.');
      const upd = (await client.query(`UPDATE hr_transfer_requests SET status = $2::varchar, approved_by = $3 WHERE id = $1 RETURNING *`, [id, status, actor?.id || null])).rows[0];
      if (status === 'approved') {
        if (tr.to_department_id) {
          await client.query(`UPDATE hr_department_assignments SET is_active = FALSE, end_date = $2 WHERE employee_id = $1 AND is_primary = TRUE AND is_active = TRUE`, [tr.employee_id, tr.effective_date]);
          await client.query(`INSERT INTO hr_department_assignments (employee_id, department_id, is_primary, effective_date, assignment_reason, assigned_by) VALUES ($1,$2,TRUE,$3,$4,$5)`, [tr.employee_id, tr.to_department_id, tr.effective_date, `Transfer: ${tr.reason}`, actor?.id || null]);
        }
        if (tr.to_branch_id) {
          await client.query(`UPDATE hr_branch_assignments SET is_active = FALSE, end_date = $2 WHERE employee_id = $1 AND is_primary = TRUE AND is_active = TRUE`, [tr.employee_id, tr.effective_date]);
          await client.query(`INSERT INTO hr_branch_assignments (employee_id, branch_id, is_primary, effective_date, assignment_reason, assigned_by) VALUES ($1,$2,TRUE,$3,$4,$5)`, [tr.employee_id, tr.to_branch_id, tr.effective_date, `Transfer: ${tr.reason}`, actor?.id || null]);
        }
        await client.query(
          `UPDATE hr_employee_profiles SET department_id = COALESCE($2, department_id), branch_id = COALESCE($3, branch_id), work_location = COALESCE($4, work_location), updated_at = CURRENT_TIMESTAMP WHERE id = $1`,
          [tr.employee_id, tr.to_department_id || null, tr.to_branch_id || null, tr.to_work_location || null]
        );
        await logHrAuditTx(client, actor, 'APPROVE_TRANSFER', 'hr_transfer_request', id, tr.employee_id, tr);
      }
      return upd;
    });
  },

  async createPromotion(payload) {
    const emp = (await query(`SELECT designation_id, designation_title FROM hr_employee_profiles WHERE id = $1`, [payload.employee_id])).rows[0];
    if (!emp) throw new ApiError(404, 'Employee not found.');
    const pNo = `PRM-${Date.now().toString(36).toUpperCase()}`;
    const res = await query(
      `INSERT INTO hr_promotion_records (promotion_number, employee_id, from_designation_id, to_designation_id, from_designation_title, to_designation_title, to_grade, effective_date, reason, trigger_salary_revision)
       VALUES ($1,$2,$3,$4,$5,$6,$7,COALESCE($8::date, CURRENT_DATE),$9,$10) RETURNING *`,
      [pNo, payload.employee_id, emp.designation_id || null, payload.to_designation_id || null, emp.designation_title, payload.to_designation_title, payload.to_grade || null, payload.effective_date || null, payload.reason, payload.trigger_salary_revision]
    );
    return res.rows[0];
  },

  async decidePromotion(id, status, actor) {
    return withTransaction(async (client) => {
      const pr = (await client.query(`SELECT * FROM hr_promotion_records WHERE id = $1 FOR UPDATE`, [id])).rows[0];
      if (!pr) throw new ApiError(404, 'Promotion record not found.');
      const upd = (await client.query(`UPDATE hr_promotion_records SET status = $2::varchar, approved_by = $3 WHERE id = $1 RETURNING *`, [id, status, actor?.id || null])).rows[0];
      if (status === 'approved') {
        // Update designation only — never silently alter salary without separate approved salary revision!
        await client.query(
          `UPDATE hr_employee_profiles SET designation_id = COALESCE($2, designation_id), designation_title = $3, updated_at = CURRENT_TIMESTAMP WHERE id = $1`,
          [pr.employee_id, pr.to_designation_id || null, pr.to_designation_title]
        );
        await logHrAuditTx(client, actor, 'APPROVE_PROMOTION', 'hr_promotion_record', id, pr.employee_id, { new_designation: pr.to_designation_title });
      }
      return upd;
    });
  },

  // ------------------ SALARY VERSIONS, REVISIONS & PAYROLL INTEGRATION ------------------
  async listSalaryAndPayroll(actor) {
    const isRestricted = ![ROLES.CHAIRMAN, ROLES.SUPER_ADMIN, ROLES.PRINCIPAL, ROLES.HR_ADMIN, ROLES.ACCOUNTANT].includes(actor?.role);
    const [salRes, revRes, runRes] = await Promise.all([
      isRestricted
        ? query(`SELECT s.*, e.employee_code, e.full_name FROM hr_salary_structure_versions s JOIN hr_employee_profiles e ON e.id = s.employee_id WHERE e.user_id = $1 ORDER BY s.created_at DESC`, [actor.id])
        : query(`SELECT s.*, e.employee_code, e.full_name FROM hr_salary_structure_versions s JOIN hr_employee_profiles e ON e.id = s.employee_id ORDER BY s.created_at DESC LIMIT 200`),
      isRestricted
        ? Promise.resolve({ rows: [] })
        : query(`SELECT r.*, e.employee_code, e.full_name FROM hr_salary_revision_requests r JOIN hr_employee_profiles e ON e.id = r.employee_id ORDER BY r.created_at DESC LIMIT 120`),
      isRestricted
        ? query(`SELECT pi.*, pr.payroll_month, e.employee_code, e.full_name, e.designation_title, d.name AS department_name FROM hr_payroll_items pi JOIN hr_payroll_runs pr ON pr.id = pi.payroll_run_id JOIN hr_employee_profiles e ON e.id = pi.employee_id LEFT JOIN departments d ON d.id = e.department_id WHERE e.user_id = $1 ORDER BY pr.payroll_month DESC`, [actor.id])
        : query(`SELECT r.*, er.request_number AS expense_request_number,
                        COALESCE((
                          SELECT json_agg(json_build_object(
                            'id', pi.id, 'employee_id', pi.employee_id, 'employee_code', e.employee_code,
                            'full_name', e.full_name, 'designation_title', e.designation_title,
                            'department_name', COALESCE(d.name, '—'), 'payroll_month', r.payroll_month,
                            'payslip_number', pi.payslip_number, 'gross_amount', pi.gross_amount,
                            'deductions_amount', pi.deductions_amount, 'net_payable', pi.net_payable,
                            'payment_status', pi.payment_status, 'working_days', pi.working_days,
                            'present_days', pi.present_days, 'paid_leave_days', pi.paid_leave_days,
                            'unpaid_leave_days', pi.unpaid_leave_days
                          ) ORDER BY e.full_name ASC)
                          FROM hr_payroll_items pi
                          JOIN hr_employee_profiles e ON e.id = pi.employee_id
                          LEFT JOIN departments d ON d.id = e.department_id
                          WHERE pi.payroll_run_id = r.id
                        ), '[]'::json) AS items
                 FROM hr_payroll_runs r
                 LEFT JOIN expense_requests er ON er.id = r.expense_request_id
                 ORDER BY r.payroll_month DESC LIMIT 40`),
    ]);
    return { salary_versions: salRes.rows, revisions: revRes.rows, payroll_runs: runRes.rows };
  },

  async createSalaryVersion(payload, actor) {
    return withTransaction(async (client) => {
      const nextVer = (await client.query(`SELECT COALESCE(MAX(version_number), 0)::int + 1 AS v FROM hr_salary_structure_versions WHERE employee_id = $1`, [payload.employee_id])).rows[0].v;
      const gross = Number(payload.basic_pay) + Number(payload.hra || 0) + Number(payload.da || 0) + Number(payload.ta || 0) + Number(payload.special_allowance || 0);
      const ded = Number(payload.pf_deduction || 0) + Number(payload.professional_tax || 0) + Number(payload.other_deductions || 0);
      const net = Math.max(0, Number((gross - ded).toFixed(2)));
      const autoApprove = [ROLES.CHAIRMAN, ROLES.SUPER_ADMIN].includes(actor?.role);

      if (autoApprove) {
        await client.query(`UPDATE hr_salary_structure_versions SET is_active = FALSE WHERE employee_id = $1 AND is_active = TRUE`, [payload.employee_id]);
      }

      const ins = await client.query(
        `INSERT INTO hr_salary_structure_versions (
           employee_id, version_number, effective_from, salary_grade, basic_pay, hra, da, ta, special_allowance,
           pf_deduction, professional_tax, other_deductions, gross_salary, net_salary, approval_status, is_active, approved_by, created_by
         ) VALUES ($1,$2,COALESCE($3::date, CURRENT_DATE),$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18) RETURNING *`,
        [
          payload.employee_id, nextVer, payload.effective_from || null, payload.salary_grade,
          payload.basic_pay, payload.hra, payload.da, payload.ta, payload.special_allowance,
          payload.pf_deduction, payload.professional_tax, payload.other_deductions,
          gross, net, autoApprove ? 'approved' : 'pending', autoApprove, autoApprove ? actor.id : null, actor?.id || null,
        ]
      );
      await logHrAuditTx(client, actor, 'CREATE_SALARY_STRUCTURE_VERSION', 'hr_salary_structure_version', ins.rows[0].id, payload.employee_id, { version: nextVer, net });
      return ins.rows[0];
    });
  },

  async requestSalaryRevision(payload, actor) {
    const prev = (await query(`SELECT id FROM hr_salary_structure_versions WHERE employee_id = $1 AND is_active = TRUE LIMIT 1`, [payload.employee_id])).rows[0]?.id || null;
    const res = await query(
      `INSERT INTO hr_salary_revision_requests (employee_id, previous_version_id, revision_type, proposed_basic, proposed_hra, proposed_da, proposed_ta, proposed_special, proposed_pf, proposed_pt, effective_date, reason, requested_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,COALESCE($11::date, CURRENT_DATE),$12,$13) RETURNING *`,
      [payload.employee_id, prev, payload.revision_type, payload.proposed_basic, payload.proposed_hra, payload.proposed_da, payload.proposed_ta, payload.proposed_special, payload.proposed_pf, payload.proposed_pt, payload.effective_date || null, payload.reason, actor?.id || null]
    );
    return res.rows[0];
  },

  async decideSalaryRevision(revId, status, actor) {
    return withTransaction(async (client) => {
      const rev = (await client.query(`SELECT * FROM hr_salary_revision_requests WHERE id = $1 FOR UPDATE`, [revId])).rows[0];
      if (!rev) throw new ApiError(404, 'Salary revision request not found.');
      const settings = (await client.query(`SELECT block_self_approval, chairman_approval_salary_threshold FROM hr_settings WHERE id = 1`)).rows[0] || { block_self_approval: true, chairman_approval_salary_threshold: 50000 };

      if (settings.block_self_approval && rev.requested_by === actor?.id && status === 'approved') {
        throw new ApiError(403, 'Requesters cannot approve their own salary revision request.');
      }

      const proposedGross = Number(rev.proposed_basic) + Number(rev.proposed_hra) + Number(rev.proposed_da) + Number(rev.proposed_ta) + Number(rev.proposed_special);
      if (status === 'approved' && proposedGross >= Number(settings.chairman_approval_salary_threshold) && ![ROLES.CHAIRMAN, ROLES.SUPER_ADMIN].includes(actor?.role)) {
        throw new ApiError(403, `Salary revisions >= ₹${settings.chairman_approval_salary_threshold} require Chairman approval.`);
      }

      if (status !== 'approved') {
        const rej = await client.query(`UPDATE hr_salary_revision_requests SET status = 'rejected', approved_by = $2 WHERE id = $1 RETURNING *`, [revId, actor?.id || null]);
        return rej.rows[0];
      }

      const nextVer = (await client.query(`SELECT COALESCE(MAX(version_number), 0)::int + 1 AS v FROM hr_salary_structure_versions WHERE employee_id = $1`, [rev.employee_id])).rows[0].v;
      const ded = Number(rev.proposed_pf) + Number(rev.proposed_pt);
      const net = Math.max(0, Number((proposedGross - ded).toFixed(2)));

      await client.query(`UPDATE hr_salary_structure_versions SET is_active = FALSE WHERE employee_id = $1 AND is_active = TRUE`, [rev.employee_id]);
      const newVer = (await client.query(
        `INSERT INTO hr_salary_structure_versions (
           employee_id, version_number, effective_from, basic_pay, hra, da, ta, special_allowance,
           pf_deduction, professional_tax, gross_salary, net_salary, approval_status, is_active, approved_by, created_by
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,'approved',TRUE,$13,$14) RETURNING *`,
        [rev.employee_id, nextVer, rev.effective_date, rev.proposed_basic, rev.proposed_hra, rev.proposed_da, rev.proposed_ta, rev.proposed_special, rev.proposed_pf, rev.proposed_pt, proposedGross, net, actor?.id || null, rev.requested_by || null]
      )).rows[0];

      const updRev = (await client.query(`UPDATE hr_salary_revision_requests SET status = 'approved', approved_version_id = $2, approved_by = $3 WHERE id = $1 RETURNING *`, [revId, newVer.id, actor?.id || null])).rows[0];
      await logHrAuditTx(client, actor, 'APPROVE_SALARY_REVISION', 'hr_salary_revision_request', revId, rev.employee_id, { version: nextVer, net });
      return { revision: updRev, new_version: newVer };
    });
  },

  async preparePayrollRun(payload, actor) {
    return withTransaction(async (client) => {
      const dupRun = await client.query(`SELECT id FROM hr_payroll_runs WHERE payroll_month = $1 AND status <> 'cancelled' LIMIT 1`, [payload.payroll_month]);
      if (dupRun.rows.length) {
        throw new ApiError(409, `Duplicate payroll prevented: a payroll batch for ${payload.payroll_month} already exists.`);
      }

      const empCond = payload.employee_ids?.length ? `AND e.id = ANY($1::uuid[])` : '';
      const empParams = payload.employee_ids?.length ? [payload.employee_ids] : [];
      const eligible = await client.query(
        `SELECT e.id, e.employee_code, e.full_name, e.user_id, e.faculty_id,
                s.id AS salary_version_id, s.gross_salary, (s.pf_deduction + s.professional_tax + s.other_deductions) AS deductions, s.net_salary
         FROM hr_employee_profiles e
         JOIN hr_salary_structure_versions s ON s.employee_id = e.id AND s.is_active = TRUE AND s.approval_status = 'approved'
         WHERE e.is_archived = FALSE AND e.employment_status IN ('Active','Probation','On Leave') ${empCond}`,
        empParams
      );
      if (!eligible.rows.length) {
        throw new ApiError(409, 'No eligible active employees with approved active salary structures found.');
      }

      const run = (await client.query(
        `INSERT INTO hr_payroll_runs (payroll_month, academic_year_id, title, status, total_employees, prepared_by)
         VALUES ($1,$2,$3,'draft',$4,$5) RETURNING *`,
        [payload.payroll_month, payload.academic_year_id || null, payload.title || `Staff Payroll ${payload.payroll_month}`, eligible.rows.length, actor?.id || null]
      )).rows[0];

      let totGross = 0;
      let totDed = 0;
      let totNet = 0;
      for (const emp of eligible.rows) {
        const gross = Number(emp.gross_salary);
        const ded = Number(emp.deductions);
        const net = Number(emp.net_salary);
        totGross += gross;
        totDed += ded;
        totNet += net;
        const slipNo = `SLIP-${payload.payroll_month.replace('-', '')}-${emp.employee_code}`;
        await client.query(
          `INSERT INTO hr_payroll_items (payroll_run_id, employee_id, salary_version_id, gross_amount, deductions_amount, net_payable, payslip_number, payment_status)
           VALUES ($1,$2,$3,$4,$5,$6,$7,'pending')`,
          [run.id, emp.id, emp.salary_version_id, gross, ded, net, slipNo]
        );
      }

      const updRun = (await client.query(
        `UPDATE hr_payroll_runs SET total_gross = $2, total_deductions = $3, total_net = $4 WHERE id = $1 RETURNING *`,
        [run.id, totGross, totDed, totNet]
      )).rows[0];
      await logHrAuditTx(client, actor, 'PREPARE_PAYROLL_RUN', 'hr_payroll_run', run.id, null, { month: payload.payroll_month, count: eligible.rows.length });
      return updRun;
    });
  },

  async processPayrollRun(runId, payload, actor) {
    return withTransaction(async (client) => {
      const run = (await client.query(`SELECT * FROM hr_payroll_runs WHERE id = $1 FOR UPDATE`, [runId])).rows[0];
      if (!run) throw new ApiError(404, 'Payroll run not found.');

      if (payload.action === 'review') {
        return (await client.query(`UPDATE hr_payroll_runs SET status = 'reviewed', updated_at = CURRENT_TIMESTAMP WHERE id = $1 RETURNING *`, [runId])).rows[0];
      }
      if (payload.action === 'approve') {
        if (![ROLES.CHAIRMAN, ROLES.SUPER_ADMIN].includes(actor?.role)) {
          throw new ApiError(403, 'Final payroll batch approval requires Chairman authorization.');
        }
        await client.query(`UPDATE hr_payroll_items SET payment_status = 'approved' WHERE payroll_run_id = $1`, [runId]);
        return (await client.query(`UPDATE hr_payroll_runs SET status = 'approved', approved_by = $2, updated_at = CURRENT_TIMESTAMP WHERE id = $1 RETURNING *`, [runId, actor.id])).rows[0];
      }

      if (run.status === 'paid') throw new ApiError(409, 'Payroll batch has already been paid.');
      if (run.status !== 'approved') throw new ApiError(409, 'Payroll batch must be Chairman-approved before disbursement.');

      // Verified financial integration via canonical SALARY expense category & expense_requests + college_expenses
      const salCatId = (await client.query(`SELECT id FROM expense_categories WHERE code = 'SALARY' LIMIT 1`)).rows[0]?.id || null;
      const expReq = (await client.query(
        `INSERT INTO expense_requests (request_number, title, description, expense_type, category_id, requested_by, estimated_amount, approved_amount, paid_amount, approved_by, approved_at, approval_status, payment_status)
         VALUES ($1,$2,$3,'one_time',$4,$5,$6,$6,$6,$7,CURRENT_TIMESTAMP,'approved','paid') RETURNING id`,
        [`EXP-PAY-${run.payroll_month}`, run.title, `Verified Institutional Payroll for ${run.payroll_month}`, salCatId, actor.id, run.total_net, run.approved_by || actor.id]
      )).rows[0];

      const items = (await client.query(`SELECT pi.*, e.full_name, e.employee_code, e.faculty_id, e.user_id FROM hr_payroll_items pi JOIN hr_employee_profiles e ON e.id = pi.employee_id WHERE pi.payroll_run_id = $1`, [runId])).rows;
      for (const it of items) {
        const ce = (await client.query(
          `INSERT INTO college_expenses (expense_title, category, amount, payment_mode, voucher_number, spent_by, approved_by, faculty_id, pay_month, salary_status)
           VALUES ($1,'Staff Salary',$2,$3,$4,$5,$6,$7,$8,'PAID') RETURNING id`,
          [`Salary ${run.payroll_month} — ${it.full_name} (${it.employee_code})`, it.net_payable, payload.payment_mode, it.payslip_number, actor.id, run.approved_by || actor.id, it.faculty_id || null, run.payroll_month]
        )).rows[0];
        await client.query(`UPDATE hr_payroll_items SET payment_status = 'paid', college_expense_id = $2 WHERE id = $1`, [it.id, ce.id]);
        await dispatchHrNotificationTx(client, it.user_id, `Payslip Ready: ${run.payroll_month}`, `Salary ₹${it.net_payable} disbursed (${it.payslip_number}).`);
      }

      const updRun = (await client.query(
        `UPDATE hr_payroll_runs SET status = 'paid', expense_request_id = $2, paid_by = $3, paid_at = CURRENT_TIMESTAMP WHERE id = $1 RETURNING *`,
        [runId, expReq.id, actor.id]
      )).rows[0];
      await logHrAuditTx(client, actor, 'PAY_PAYROLL_RUN', 'hr_payroll_run', runId, null, { total_net: run.total_net, expense_request_id: expReq.id });
      return updRun;
    });
  },

  // ------------------ PERFORMANCE, TRAINING, GRIEVANCES, DISCIPLINE, BENEFITS, EXIT ------------------
  async listOpsAndCompliance(actor) {
    const isExecHr = [ROLES.CHAIRMAN, ROLES.SUPER_ADMIN, ROLES.PRINCIPAL, ROLES.HR_ADMIN].includes(actor?.role);
    const [perf, trn, grv, dsc, ben, resg, ret, term, clr] = await Promise.all([
      query(`SELECT pr.id, pr.employee_id, pr.review_period, pr.overall_rating, pr.rating_label, pr.final_status, ${isExecHr ? 'pr.confidential_mgmt_notes,' : ''} e.full_name, e.employee_code FROM hr_performance_reviews pr JOIN hr_employee_profiles e ON e.id = pr.employee_id ${isExecHr ? '' : 'WHERE e.user_id = $1'} ORDER BY pr.created_at DESC LIMIT 100`, isExecHr ? [] : [actor.id]),
      query(`SELECT * FROM hr_training_programs ORDER BY training_date DESC LIMIT 80`),
      isExecHr
        ? query(`SELECT g.*, e.full_name, e.employee_code FROM hr_grievances g JOIN hr_employee_profiles e ON e.id = g.employee_id ORDER BY g.created_at DESC LIMIT 100`)
        : query(`SELECT g.*, e.full_name FROM hr_grievances g JOIN hr_employee_profiles e ON e.id = g.employee_id WHERE e.user_id = $1 ORDER BY g.created_at DESC`, [actor.id]),
      isExecHr
        ? query(`SELECT d.*, e.full_name, e.employee_code FROM hr_disciplinary_cases d JOIN hr_employee_profiles e ON e.id = d.employee_id ORDER BY d.created_at DESC LIMIT 100`)
        : Promise.resolve({ rows: [] }),
      isExecHr
        ? query(`SELECT b.*, e.full_name, e.employee_code FROM hr_benefit_enrollments b JOIN hr_employee_profiles e ON e.id = b.employee_id ORDER BY b.created_at DESC LIMIT 100`)
        : Promise.resolve({ rows: [] }),
      isExecHr ? query(`SELECT r.*, e.full_name, e.employee_code FROM hr_resignation_requests r JOIN hr_employee_profiles e ON e.id = r.employee_id ORDER BY r.created_at DESC LIMIT 80`) : Promise.resolve({ rows: [] }),
      isExecHr ? query(`SELECT r.*, e.full_name, e.employee_code FROM hr_retirement_records r JOIN hr_employee_profiles e ON e.id = r.employee_id ORDER BY r.planned_retirement_date ASC LIMIT 80`) : Promise.resolve({ rows: [] }),
      isExecHr ? query(`SELECT t.*, e.full_name, e.employee_code FROM hr_termination_records t JOIN hr_employee_profiles e ON e.id = t.employee_id ORDER BY t.created_at DESC LIMIT 80`) : Promise.resolve({ rows: [] }),
      isExecHr ? query(`SELECT c.*, e.full_name, e.employee_code FROM hr_exit_clearance_items c JOIN hr_employee_profiles e ON e.id = c.employee_id ORDER BY c.created_at DESC LIMIT 150`) : Promise.resolve({ rows: [] }),
    ]);
    return { performance: perf.rows, training: trn.rows, grievances: grv.rows, discipline: dsc.rows, benefits: ben.rows, resignations: resg.rows, retirements: ret.rows, terminations: term.rows, clearances: clr.rows };
  },

  async savePerformanceReview(payload, actor) {
    const res = await query(
      `INSERT INTO hr_performance_reviews (employee_id, academic_year_id, review_period, evaluator_user_id, category_scores_json, overall_rating, rating_label, evaluator_comments, confidential_mgmt_notes, hod_recommendation, final_status)
       VALUES ($1,$2,$3,$4,$5::jsonb,$6,$7,$8,$9,$10,'approved') RETURNING *`,
      [payload.employee_id, payload.academic_year_id || null, payload.review_period, actor?.id || null, JSON.stringify(payload.category_scores_json || {}), payload.overall_rating ?? null, payload.rating_label || 'Meets Expectations', payload.evaluator_comments || null, payload.confidential_mgmt_notes || null, payload.hod_recommendation || null]
    );
    return res.rows[0];
  },

  async createTrainingProgram(payload, actor) {
    return withTransaction(async (client) => {
      const code = payload.program_code || `TRN-${Date.now().toString(36).toUpperCase()}`;
      const ins = (await client.query(
        `INSERT INTO hr_training_programs (program_code, title, category, provider, training_date, duration_hours, created_by)
         VALUES ($1,$2,$3,$4,COALESCE($5::date, CURRENT_DATE),$6,$7) RETURNING *`,
        [code.toUpperCase(), payload.title, payload.category, payload.provider, payload.training_date || null, payload.duration_hours, actor?.id || null]
      )).rows[0];
      for (const empId of payload.participant_employee_ids || []) {
        await client.query(`INSERT INTO hr_training_participants (program_id, employee_id) VALUES ($1,$2) ON CONFLICT DO NOTHING`, [ins.id, empId]);
      }
      return ins;
    });
  },

  async submitGrievance(payload, actor) {
    return withTransaction(async (client) => {
      const emp = (await client.query(`SELECT id FROM hr_employee_profiles WHERE user_id = $1 LIMIT 1`, [actor.id])).rows[0];
      if (!emp) throw new ApiError(404, 'Employee profile required to lodge HR grievance.');
      const gNo = `GRV-${Date.now().toString(36).toUpperCase()}-${Math.floor(10 + Math.random() * 89)}`;
      const cmp = (await client.query(
        `INSERT INTO complaints (complaint_ticket, submitted_by, category, subject, description, is_confidential, status)
         VALUES ($1,$2,'HR Confidential',$3,$4,TRUE,'open') RETURNING id`,
        [gNo, actor.id, `[HR Grievance: ${payload.category}] ${payload.subject}`, payload.description]
      )).rows[0];
      const ins = (await client.query(
        `INSERT INTO hr_grievances (grievance_number, employee_id, category, subject, description, is_confidential, complaint_id)
         VALUES ($1,$2,$3,$4,$5,TRUE,$6) RETURNING *`,
        [gNo, emp.id, payload.category, payload.subject, payload.description, cmp.id]
      )).rows[0];
      return ins;
    });
  },

  async createDisciplineCase(payload, actor) {
    const cNo = `HRD-${Date.now().toString(36).toUpperCase()}`;
    const res = await query(
      `INSERT INTO hr_disciplinary_cases (case_number, employee_id, case_type, incident_date, description, evidence_notes, review_authority_id)
       VALUES ($1,$2,$3,COALESCE($4::date, CURRENT_DATE),$5,$6,$7) RETURNING *`,
      [cNo, payload.employee_id, payload.case_type, payload.incident_date || null, payload.description, payload.evidence_notes || null, actor?.id || null]
    );
    return res.rows[0];
  },

  async enrollBenefit(payload, actor) {
    const res = await query(
      `INSERT INTO hr_benefit_enrollments (employee_id, benefit_category, plan_name, employer_contribution, employee_contribution, approved_by)
       VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`,
      [payload.employee_id, payload.benefit_category, payload.plan_name, payload.employer_contribution, payload.employee_contribution, actor?.id || null]
    );
    return res.rows[0];
  },

  async submitExitRequest(payload, actor) {
    return withTransaction(async (client) => {
      let empId = payload.employee_id;
      if (!empId) {
        empId = (await client.query(`SELECT id FROM hr_employee_profiles WHERE user_id = $1 LIMIT 1`, [actor.id])).rows[0]?.id;
      }
      if (!empId) throw new ApiError(404, 'Employee record not found.');

      let refId = null;
      if (payload.exit_type === 'resignation') {
        const rNo = `RES-${Date.now().toString(36).toUpperCase()}`;
        refId = (await client.query(
          `INSERT INTO hr_resignation_requests (resignation_number, employee_id, proposed_last_working_date, notice_period_days, reason, status)
           VALUES ($1,$2,$3::date,$4,$5,'submitted') RETURNING id`,
          [rNo, empId, payload.effective_date, payload.notice_period_days || 30, payload.reason]
        )).rows[0].id;
      } else if (payload.exit_type === 'retirement') {
        const retNo = `RET-${Date.now().toString(36).toUpperCase()}`;
        refId = (await client.query(
          `INSERT INTO hr_retirement_records (retirement_number, employee_id, planned_retirement_date, status)
           VALUES ($1,$2,$3::date,'upcoming') RETURNING id`,
          [retNo, empId, payload.effective_date]
        )).rows[0].id;
      } else {
        if (![ROLES.CHAIRMAN, ROLES.SUPER_ADMIN, ROLES.PRINCIPAL, ROLES.HR_ADMIN].includes(actor?.role)) {
          throw new ApiError(403, 'Termination initiation restricted to authorized HR & management.');
        }
        const tNo = `TRM-${Date.now().toString(36).toUpperCase()}`;
        refId = (await client.query(
          `INSERT INTO hr_termination_records (termination_number, employee_id, reason, effective_date, created_by)
           VALUES ($1,$2,$3,$4::date,$5) RETURNING id`,
          [tNo, empId, payload.reason, payload.effective_date, actor?.id || null]
        )).rows[0].id;
      }
      return { exit_type: payload.exit_type, exit_reference_id: refId, employee_id: empId };
    });
  },

  async decideExitRequest(refId, payload, actor) {
    return withTransaction(async (client) => {
      let empId = null;
      let nextStatus = null;
      if (payload.exit_type === 'resignation') {
        const upd = (await client.query(`UPDATE hr_resignation_requests SET status = $2::varchar, approved_by = $3, updated_at = CURRENT_TIMESTAMP WHERE id = $1 RETURNING *`, [refId, payload.decision, actor?.id || null])).rows[0];
        if (!upd) throw new ApiError(404, 'Resignation request not found.');
        empId = upd.employee_id;
        if (payload.decision === 'approved') nextStatus = 'Resigned';
      } else if (payload.exit_type === 'retirement') {
        const upd = (await client.query(`UPDATE hr_retirement_records SET status = $2::varchar, confirmed_by = $3 WHERE id = $1 RETURNING *`, [refId, payload.decision, actor?.id || null])).rows[0];
        if (!upd) throw new ApiError(404, 'Retirement record not found.');
        empId = upd.employee_id;
        if (payload.decision === 'confirmed' || payload.decision === 'completed') nextStatus = 'Retired';
      } else {
        if (![ROLES.CHAIRMAN, ROLES.SUPER_ADMIN, ROLES.PRINCIPAL].includes(actor?.role)) {
          throw new ApiError(403, 'Termination approval restricted to Principal or Chairman.');
        }
        const upd = (await client.query(`UPDATE hr_termination_records SET status = $2::varchar, approved_by = $3 WHERE id = $1 RETURNING *`, [refId, payload.decision, actor?.id || null])).rows[0];
        if (!upd) throw new ApiError(404, 'Termination record not found.');
        empId = upd.employee_id;
        if (payload.decision === 'approved' || payload.decision === 'executed') nextStatus = 'Terminated';
      }

      if (nextStatus && empId) {
        const areas = ['department', 'library', 'hostel', 'transport', 'it_equipment', 'id_card_keys', 'finance_advances', 'final_settlement'];
        for (const area of areas) {
          await client.query(
            `INSERT INTO hr_exit_clearance_items (employee_id, exit_type, exit_reference_id, clearance_area, status)
             VALUES ($1,$2,$3,$4,'pending') ON CONFLICT DO NOTHING`,
            [empId, payload.exit_type, refId, area]
          );
        }
        await client.query(`UPDATE hr_employee_profiles SET employment_status = $2, updated_at = CURRENT_TIMESTAMP WHERE id = $1`, [empId, nextStatus]);
      }
      return { exit_type: payload.exit_type, exit_reference_id: refId, decision: payload.decision };
    });
  },

  async updateClearanceItem(clrId, payload, actor) {
    return withTransaction(async (client) => {
      const clr = (await client.query(`SELECT c.*, e.user_id FROM hr_exit_clearance_items c JOIN hr_employee_profiles e ON e.id = c.employee_id WHERE c.id = $1 FOR UPDATE`, [clrId])).rows[0];
      if (!clr) throw new ApiError(404, 'Clearance checklist item not found.');

      if (payload.status === 'cleared' && clr.clearance_area === 'it_equipment' && clr.user_id) {
        const held = (await client.query(`SELECT COUNT(*)::int AS cnt FROM inventory_asset_assignments WHERE assigned_to_user_id = $1 AND status = 'active'`, [clr.user_id])).rows[0].cnt;
        if (held > 0) {
          throw new ApiError(409, `Cannot clear IT Equipment exit check: employee still holds ${held} active Inventory asset assignment(s). Return assets first.`);
        }
      }

      const upd = (await client.query(
        `UPDATE hr_exit_clearance_items SET status = $2::varchar, verified_by = $3, verified_at = CURRENT_TIMESTAMP, remarks = COALESCE($4, remarks) WHERE id = $1 RETURNING *`,
        [clrId, payload.status, actor?.id || null, payload.remarks || null]
      )).rows[0];

      if (payload.status === 'cleared' && clr.clearance_area === 'final_settlement' && clr.user_id) {
        const pendingItems = (await client.query(`SELECT COUNT(*)::int AS cnt FROM hr_exit_clearance_items WHERE exit_reference_id = $1 AND status <> 'cleared'`, [clr.exit_reference_id])).rows[0].cnt;
        if (pendingItems === 0) {
          await client.query(`UPDATE users SET is_active = FALSE WHERE id = $1`, [clr.user_id]);
        }
      }
      return upd;
    });
  },

  async getMyHrOverview(actor) {
    const emp = (await query(`SELECT e.*, d.name AS department_name, b.name AS branch_name FROM hr_employee_profiles e LEFT JOIN departments d ON d.id = e.department_id LEFT JOIN branches b ON b.id = e.branch_id WHERE e.user_id = $1 LIMIT 1`, [actor.id])).rows[0];
    if (!emp) return { linked: false, employee: null };
    return this.getEmployeeFullProfile(emp.id, actor);
  },

  async getWorkloadSummary() {
    const res = await query(`
      SELECT e.id AS employee_id, e.employee_code, e.full_name, e.designation_title, d.name AS department_name,
             fp.max_weekly_periods,
             COUNT(DISTINCT tse.id)::int AS timetable_slots_count
      FROM hr_employee_profiles e
      LEFT JOIN faculty_profiles fp ON fp.id = e.faculty_id
      LEFT JOIN departments d ON d.id = e.department_id
      LEFT JOIN timetable_schedule_entries tse
        ON tse.faculty_id = fp.id AND UPPER(COALESCE(tse.status,'ACTIVE')) IN ('SCHEDULED','ACTIVE','PUBLISHED')
      WHERE e.is_archived = FALSE
      GROUP BY e.id, e.employee_code, e.full_name, e.designation_title, d.name, fp.max_weekly_periods
      ORDER BY timetable_slots_count DESC, e.full_name ASC
      LIMIT 150
    `);
    return res.rows;
  },

  async updateSettings(payload, actor) {
    const res = await query(
      `UPDATE hr_settings
       SET chairman_approval_salary_threshold = COALESCE($1, chairman_approval_salary_threshold),
           contract_expiry_alert_days = COALESCE($2, contract_expiry_alert_days),
           require_onboarding_before_login = COALESCE($3, require_onboarding_before_login),
           block_self_approval = COALESCE($4, block_self_approval),
           default_retirement_age = COALESCE($5, default_retirement_age),
           show_employee_birthdays = COALESCE($6, show_employee_birthdays),
           probation_months_default = COALESCE($7, probation_months_default),
           updated_by = $8, updated_at = CURRENT_TIMESTAMP
       WHERE id = 1 RETURNING *`,
      [
        payload.chairman_approval_salary_threshold ?? null,
        payload.contract_expiry_alert_days ?? null,
        payload.require_onboarding_before_login ?? null,
        payload.block_self_approval ?? null,
        payload.default_retirement_age ?? null,
        payload.show_employee_birthdays ?? null,
        payload.probation_months_default ?? null,
        actor?.id || null,
      ]
    );
    return res.rows[0];
  },

  async listActivityLogs() {
    const res = await query(`SELECT l.*, u.email AS actor_email FROM hr_activity_logs l LEFT JOIN users u ON u.id = l.actor_id ORDER BY l.created_at DESC LIMIT 150`);
    return res.rows;
  },
};
