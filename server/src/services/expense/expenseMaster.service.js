import crypto from 'crypto';
import { query, withTransaction } from '../../database/index.js';
import { ApiError } from '../../utils/apiError.js';
import { cache } from '../../utils/cache.js';

export const toPaise = (v) => Math.round(Number(v || 0) * 100);
export const fromPaise = (p) => Number((Number(p || 0) / 100).toFixed(2));
const genNo = (prefix) => `${prefix}-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;

const CACHE_PREFIX = 'exp:v2:';
export function invalidateExpenseCaches() {
  cache.invalidatePrefix(CACHE_PREFIX);
}

const maskAccount = (raw) => {
  if (!raw) return null;
  const s = String(raw).trim();
  return s.length > 4 ? `XXXX-${s.slice(-4)}` : 'XXXX';
};

export const ExpenseMasterService = {
  async getReferenceOptions() {
    const [ayRes, brRes, deptRes, catRes, venRes, setRes] = await Promise.all([
      query('SELECT id, name, code, is_current FROM academic_years WHERE COALESCE(is_archived, FALSE) = FALSE ORDER BY is_current DESC, start_date DESC'),
      query('SELECT id, code, name FROM branches WHERE is_deleted = FALSE AND is_active = TRUE ORDER BY display_order ASC, id ASC'),
      query('SELECT id, code, name FROM departments WHERE COALESCE(is_active, TRUE) = TRUE ORDER BY name ASC'),
      query('SELECT * FROM expense_categories ORDER BY name ASC'),
      query('SELECT id, vendor_code, vendor_name, vendor_type, contact_person, phone, email, tax_gst_number, bank_name, bank_account_masked, payment_terms, is_active FROM expense_vendors ORDER BY vendor_name ASC'),
      query('SELECT * FROM expense_settings WHERE id = 1 LIMIT 1'),
    ]);

    return {
      academicYears: ayRes.rows,
      branches: brRes.rows,
      departments: deptRes.rows,
      categories: catRes.rows,
      vendors: venRes.rows,
      settings: setRes.rows[0] || {},
    };
  },

  async getOverviewDashboard(filters = {}) {
    const bId = filters.branchId ? Number(filters.branchId) : null;
    const dId = filters.departmentId ? Number(filters.departmentId) : null;
    const cId = filters.categoryId ? Number(filters.categoryId) : null;
    const df = filters.dateFrom || null;
    const dt = filters.dateTo || null;

    const [
      payKpi,
      reqKpi,
      salaryKpi,
      feePositionKpi,
      budgetRows,
      monthlyChart,
      catChart,
      deptChart,
      branchChart,
      vendorChart,
      recentPayments,
    ] = await Promise.all([
      query(
        `SELECT
           COALESCE(SUM(ep.amount) FILTER (WHERE ep.status <> 'reversed'), 0)::numeric(14,2) AS total_paid_expenses,
           COALESCE(SUM(ep.amount) FILTER (WHERE ep.status <> 'reversed' AND ep.payment_date = CURRENT_DATE), 0)::numeric(14,2) AS today_expenses,
           COALESCE(SUM(ep.amount) FILTER (WHERE ep.status <> 'reversed' AND DATE_TRUNC('month', ep.payment_date) = DATE_TRUNC('month', CURRENT_DATE)), 0)::numeric(14,2) AS month_expenses,
           COALESCE(SUM(ep.amount) FILTER (WHERE ep.status <> 'reversed' AND DATE_TRUNC('year', ep.payment_date) = DATE_TRUNC('year', CURRENT_DATE)), 0)::numeric(14,2) AS year_expenses,
           COALESCE(SUM(ep.amount) FILTER (WHERE ep.status <> 'reversed' AND ep.payment_method = 'cash'), 0)::numeric(14,2) AS cash_expenses,
           COALESCE(SUM(ep.amount) FILTER (WHERE ep.status <> 'reversed' AND ep.payment_method <> 'cash'), 0)::numeric(14,2) AS bank_expenses,
           COALESCE(SUM(ep.amount) FILTER (WHERE ep.status <> 'reversed' AND ep.vendor_id IS NOT NULL), 0)::numeric(14,2) AS vendor_payments,
           COALESCE(SUM(ep.amount) FILTER (WHERE ep.status <> 'reversed' AND er.expense_type = 'reimbursement'), 0)::numeric(14,2) AS reimbursement_payments,
           COUNT(ep.id) FILTER (WHERE ep.status = 'paid' AND ep.reconciled_at IS NULL)::int AS pending_reconciliation_count
         FROM expense_payments ep
         JOIN expense_requests er ON er.id = ep.expense_request_id
         WHERE ($1::int IS NULL OR er.branch_id = $1)
           AND ($2::int IS NULL OR er.department_id = $2)
           AND ($3::int IS NULL OR er.category_id = $3)
           AND ($4::date IS NULL OR ep.payment_date >= $4::date)
           AND ($5::date IS NULL OR ep.payment_date <= $5::date)`,
        [bId, dId, cId, df, dt]
      ),
      query(
        `SELECT
           COALESCE(SUM(estimated_amount) FILTER (WHERE approval_status IN ('pending_principal','pending_chairman')), 0)::numeric(14,2) AS pending_approval_amount,
           COUNT(*) FILTER (WHERE approval_status IN ('pending_principal','pending_chairman'))::int AS pending_approval_count,
           COALESCE(SUM(GREATEST(0, COALESCE(approved_amount, estimated_amount) - paid_amount)) FILTER (WHERE approval_status = 'approved' AND payment_status IN ('unpaid','partially_paid')), 0)::numeric(14,2) AS approved_unpaid_amount,
           COUNT(*) FILTER (WHERE approval_status = 'rejected')::int AS rejected_count
         FROM expense_requests
         WHERE ($1::int IS NULL OR branch_id = $1)
           AND ($2::int IS NULL OR department_id = $2)
           AND ($3::int IS NULL OR category_id = $3)`,
        [bId, dId, cId]
      ),
      query(
        `SELECT COALESCE(SUM(amount) FILTER (WHERE faculty_id IS NOT NULL AND UPPER(COALESCE(salary_status,'PAID')) = 'PAID'), 0)::numeric(14,2) AS salary_expenses
         FROM college_expenses`
      ),
      query(
        `SELECT
           (SELECT COALESCE(SUM(amount), 0)::numeric(14,2) FROM payments WHERE verification_status = 'verified' AND status IN ('success','completed')) AS total_verified_income,
           (SELECT COALESCE(SUM(balance_due), 0)::numeric(14,2) FROM student_fee_accounts) AS outstanding_student_fees,
           (SELECT COALESCE(SUM(opening_balance + cash_collected - cash_refunded - cash_handed_over - cash_deposited - cash_expenses_paid), 0)::numeric(14,2) FROM cash_registers WHERE status = 'open') AS current_cash_balance`
      ),
      this.listBudgetsWithUtilization(),
      query(
        `SELECT TO_CHAR(DATE_TRUNC('month', payment_date), 'Mon YYYY') AS label,
                COALESCE(SUM(amount), 0)::numeric(14,2) AS amount
         FROM expense_payments WHERE status <> 'reversed' AND payment_date >= CURRENT_DATE - INTERVAL '12 months'
         GROUP BY DATE_TRUNC('month', payment_date) ORDER BY DATE_TRUNC('month', payment_date) ASC`
      ),
      query(
        `SELECT COALESCE(ec.name, 'Uncategorized') AS category_name, COALESCE(SUM(ep.amount), 0)::numeric(14,2) AS amount
         FROM expense_payments ep
         JOIN expense_requests er ON er.id = ep.expense_request_id
         LEFT JOIN expense_categories ec ON ec.id = er.category_id
         WHERE ep.status <> 'reversed' GROUP BY 1 ORDER BY amount DESC`
      ),
      query(
        `SELECT COALESCE(d.name, 'General College') AS department_name, COALESCE(SUM(ep.amount), 0)::numeric(14,2) AS amount
         FROM expense_payments ep
         JOIN expense_requests er ON er.id = ep.expense_request_id
         LEFT JOIN departments d ON d.id = er.department_id
         WHERE ep.status <> 'reversed' GROUP BY 1 ORDER BY amount DESC`
      ),
      query(
        `SELECT COALESCE(b.code, 'CENTRAL') AS branch_code, COALESCE(SUM(ep.amount), 0)::numeric(14,2) AS amount
         FROM expense_payments ep
         JOIN expense_requests er ON er.id = ep.expense_request_id
         LEFT JOIN branches b ON b.id = er.branch_id
         WHERE ep.status <> 'reversed' GROUP BY 1 ORDER BY amount DESC`
      ),
      query(
        `SELECT COALESCE(v.vendor_name, 'Direct Payee') AS vendor_name, COALESCE(SUM(ep.amount), 0)::numeric(14,2) AS amount
         FROM expense_payments ep
         LEFT JOIN expense_vendors v ON v.id = ep.vendor_id
         WHERE ep.status <> 'reversed' GROUP BY 1 ORDER BY amount DESC LIMIT 10`
      ),
      query(
        `SELECT ep.*, er.request_number, er.title AS request_title, evr.voucher_number
         FROM expense_payments ep
         JOIN expense_requests er ON er.id = ep.expense_request_id
         LEFT JOIN expense_voucher_records evr ON evr.expense_payment_id = ep.id
         ORDER BY ep.created_at DESC LIMIT 15`
      ),
    ]);

    const totalBudgetAllocated = budgetRows.reduce((s, b) => s + Number(b.allocated_amount || 0), 0);
    const totalBudgetRemaining = budgetRows.reduce((s, b) => s + Math.max(0, Number(b.available_budget || 0)), 0);
    const budgetsExceededCount = budgetRows.filter((b) => Number(b.available_budget || 0) < 0).length;

    const income = Number(feePositionKpi.rows[0].total_verified_income || 0);
    const totalPaidOps = Number(payKpi.rows[0].total_paid_expenses || 0);
    const salaryPaid = Number(salaryKpi.rows[0].salary_expenses || 0);

    return {
      cards: {
        ...payKpi.rows[0],
        ...reqKpi.rows[0],
        ...salaryKpi.rows[0],
        ...feePositionKpi.rows[0],
        total_budget_allocated: fromPaise(toPaise(totalBudgetAllocated)),
        remaining_budget: fromPaise(toPaise(totalBudgetRemaining)),
        budgets_exceeded_count: budgetsExceededCount,
        combined_paid_outflows: fromPaise(toPaise(totalPaidOps) + toPaise(salaryPaid)),
        net_cash_position_estimate: fromPaise(toPaise(income) - toPaise(totalPaidOps) - toPaise(salaryPaid)),
      },
      charts: {
        monthlyTrends: monthlyChart.rows,
        categoryBreakdown: catChart.rows,
        departmentBreakdown: deptChart.rows,
        branchBreakdown: branchChart.rows,
        vendorSpending: vendorChart.rows,
        budgetUtilization: budgetRows,
      },
      recentPayments: recentPayments.rows,
    };
  },

  // ------------------ 1. Categories & Vendors ------------------
  async upsertCategory(id, payload, actor) {
    const cleanCode = payload.code.trim().toUpperCase().replace(/\s+/g, '_');
    const dup = await query('SELECT id FROM expense_categories WHERE UPPER(code) = $1 AND ($2::int IS NULL OR id <> $2)', [cleanCode, id || null]);
    if (dup.rows.length) throw ApiError.conflict(`Expense category "${cleanCode}" already exists`, 'DUPLICATE_EXPENSE_CATEGORY');

    const row = id
      ? (
          await query(
            `UPDATE expense_categories SET name = $2, code = $3, description = $4, budget_group = $5, requires_chairman_approval = $6, allow_recurring = $7, is_salary_category = $8, is_active = $9, updated_at = CURRENT_TIMESTAMP WHERE id = $1 RETURNING *`,
            [id, payload.name, cleanCode, payload.description || null, payload.budgetGroup, payload.requiresChairmanApproval, payload.allowRecurring, payload.isSalaryCategory, payload.isActive]
          )
        ).rows[0]
      : (
          await query(
            `INSERT INTO expense_categories (name, code, description, budget_group, requires_chairman_approval, allow_recurring, is_salary_category, is_active, created_by)
             VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *`,
            [payload.name, cleanCode, payload.description || null, payload.budgetGroup, payload.requiresChairmanApproval, payload.allowRecurring, payload.isSalaryCategory, payload.isActive, actor?.id || null]
          )
        ).rows[0];
    invalidateExpenseCaches();
    return row;
  },

  async upsertVendor(id, payload, actor) {
    const dup = await query(
      `SELECT id, vendor_name FROM expense_vendors
       WHERE (LOWER(TRIM(vendor_name)) = LOWER(TRIM($1)) OR ($2::text IS NOT NULL AND phone = $2))
         AND ($3::uuid IS NULL OR id <> $3)`,
      [payload.vendorName, payload.phone || null, id || null]
    );
    if (dup.rows.length) throw ApiError.conflict(`Vendor "${payload.vendorName}" or matching phone already exists`, 'DUPLICATE_VENDOR');

    const maskedBank = maskAccount(payload.bankAccountNumber);
    const code = `VEN-${Date.now().toString().slice(-6)}`;
    const row = id
      ? (
          await query(
            `UPDATE expense_vendors SET vendor_name = $2, vendor_type = $3, business_name = $4, contact_person = $5, phone = $6, email = $7, address = $8, tax_gst_number = $9, bank_name = $10, bank_account_masked = COALESCE($11, bank_account_masked), ifsc_code = $12, payment_terms = $13, supporting_doc_url = $14, is_active = $15, updated_at = CURRENT_TIMESTAMP WHERE id = $1 RETURNING *`,
            [id, payload.vendorName, payload.vendorType, payload.businessName || null, payload.contactPerson || null, payload.phone || null, payload.email || null, payload.address || null, payload.taxGstNumber || null, payload.bankName || null, maskedBank, payload.ifscCode || null, payload.paymentTerms || 'Net 15 Days', payload.supportingDocUrl || null, payload.isActive]
          )
        ).rows[0]
      : (
          await query(
            `INSERT INTO expense_vendors (vendor_code, vendor_name, vendor_type, business_name, contact_person, phone, email, address, tax_gst_number, bank_name, bank_account_masked, ifsc_code, payment_terms, supporting_doc_url, is_active, created_by)
             VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16) RETURNING *`,
            [code, payload.vendorName, payload.vendorType, payload.businessName || null, payload.contactPerson || null, payload.phone || null, payload.email || null, payload.address || null, payload.taxGstNumber || null, payload.bankName || null, maskedBank, payload.ifscCode || null, payload.paymentTerms || 'Net 15 Days', payload.supportingDocUrl || null, payload.isActive, actor?.id || null]
          )
        ).rows[0];
    return row;
  },

  // ------------------ 2. Budgets & Real Utilization Policy ------------------
  async listBudgetsWithUtilization() {
    return (
      await query(
        `SELECT eb.*, ay.name AS academic_year_name, b.code AS branch_code, b.name AS branch_name,
                d.name AS department_name, ec.name AS category_name,
                COALESCE((
                  SELECT SUM(er.paid_amount)
                  FROM expense_requests er
                  WHERE ($1::boolean = TRUE)
                    AND (eb.branch_id IS NULL OR er.branch_id = eb.branch_id)
                    AND (eb.department_id IS NULL OR er.department_id = eb.department_id)
                    AND (eb.category_id IS NULL OR er.category_id = eb.category_id)
                    AND (eb.academic_year_id IS NULL OR er.academic_year_id = eb.academic_year_id)
                ), 0)::numeric(14,2) AS paid_expenses,
                COALESCE((
                  SELECT SUM(GREATEST(0, COALESCE(er.approved_amount, er.estimated_amount) - er.paid_amount))
                  FROM expense_requests er
                  WHERE er.approval_status = 'approved' AND er.payment_status IN ('unpaid','partially_paid')
                    AND (eb.branch_id IS NULL OR er.branch_id = eb.branch_id)
                    AND (eb.department_id IS NULL OR er.department_id = eb.department_id)
                    AND (eb.category_id IS NULL OR er.category_id = eb.category_id)
                    AND (eb.academic_year_id IS NULL OR er.academic_year_id = eb.academic_year_id)
                ), 0)::numeric(14,2) AS approved_commitments
         FROM expense_budgets eb
         LEFT JOIN academic_years ay ON ay.id = eb.academic_year_id
         LEFT JOIN branches b ON b.id = eb.branch_id
         LEFT JOIN departments d ON d.id = eb.department_id
         LEFT JOIN expense_categories ec ON ec.id = eb.category_id
         WHERE eb.status = 'active' ORDER BY eb.created_at DESC`,
        [true]
      )
    ).rows.map((row) => {
      const committed = Number(row.paid_expenses || 0) + Number(row.approved_commitments || 0);
      const allocated = Number(row.allocated_amount || 0);
      const available = fromPaise(toPaise(allocated) - toPaise(committed));
      const pct = allocated > 0 ? Number(((committed * 100) / allocated).toFixed(1)) : 0;
      const alertLevel = pct >= 100 ? 'EXCEEDED' : pct >= Number(row.alert_threshold_pct_2 || 90) ? 'CRITICAL_90' : pct >= Number(row.alert_threshold_pct_1 || 70) ? 'WARNING_70' : 'OK';
      return { ...row, committed_total: fromPaise(toPaise(committed)), available_budget: available, utilization_pct: pct, alert_level: alertLevel };
    });
  },

  async createBudget(payload, actor) {
    const row = (
      await query(
        `INSERT INTO expense_budgets (
           budget_name, academic_year_id, financial_year, branch_id, department_id, category_id,
           allocated_amount, effective_date, end_date, alert_threshold_pct_1, alert_threshold_pct_2,
           block_on_exceed, status, approved_by, created_by
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,COALESCE($8::date, CURRENT_DATE),$9::date,$10,$11,$12,'active',$13,$13) RETURNING *`,
        [
          payload.budgetName, payload.academicYearId || null, payload.financialYear, payload.branchId || null,
          payload.departmentId || null, payload.categoryId || null, payload.allocatedAmount,
          payload.effectiveDate || null, payload.endDate || null, payload.alertThresholdPct1, payload.alertThresholdPct2,
          Boolean(payload.blockOnExceed), actor?.id || null,
        ]
      )
    ).rows[0];
    invalidateExpenseCaches();
    return row;
  },

  // ------------------ 3. Expense Requests & Configurable Approval Routing ------------------
  async listRequests(filters = {}, actor = null) {
    const role = String(actor?.role || '').toLowerCase();
    const isFacultyOnly = role === 'faculty';
    return (
      await query(
        `SELECT er.*, ec.name AS category_name, ec.code AS category_code, v.vendor_name,
                b.code AS branch_code, d.name AS department_name, u.email AS requester_email,
                GREATEST(0, COALESCE(er.approved_amount, er.estimated_amount) - er.paid_amount)::numeric(14,2) AS remaining_payable
         FROM expense_requests er
         LEFT JOIN expense_categories ec ON ec.id = er.category_id
         LEFT JOIN expense_vendors v ON v.id = er.vendor_id
         LEFT JOIN branches b ON b.id = er.branch_id
         LEFT JOIN departments d ON d.id = er.department_id
         LEFT JOIN users u ON u.id = er.requested_by
         WHERE ($1::text IS NULL OR er.approval_status = $1)
           AND ($2::text IS NULL OR er.expense_type = $2)
           AND ($3::int IS NULL OR er.branch_id = $3)
           AND ($4::int IS NULL OR er.department_id = $4)
           AND ($5::boolean = FALSE OR er.requested_by = $6)
         ORDER BY er.created_at DESC LIMIT 200`,
        [filters.approvalStatus || null, filters.expenseType || null, filters.branchId ? Number(filters.branchId) : null, filters.departmentId ? Number(filters.departmentId) : null, isFacultyOnly, actor?.id || null]
      )
    ).rows;
  },

  async createExpenseRequest(payload, actor) {
    return withTransaction(async (client) => {
      const cat = (await client.query('SELECT * FROM expense_categories WHERE id = $1', [payload.categoryId])).rows[0];
      if (!cat) throw ApiError.notFound('Expense category not found');

      const settings = (await client.query('SELECT * FROM expense_settings WHERE id = 1 LIMIT 1')).rows[0] || {
        principal_approval_limit: 10000,
        emergency_spending_limit: 25000,
        block_expense_over_budget: false,
      };

      const isEmergency = Boolean(payload.isEmergency || payload.expenseType === 'emergency' || payload.priority === 'emergency');
      if (isEmergency && (!payload.emergencyReason || payload.emergencyReason.trim().length < 4)) {
        if (!payload.description) throw ApiError.badRequest('Emergency expenses require an explicit emergency justification reason');
      }

      // Evaluate Matching Budgets (Warn or Block if configured!)
      const budgets = await this.listBudgetsWithUtilization();
      const matchingBudget = budgets.find(
        (b) =>
          (b.branch_id === null || Number(b.branch_id) === Number(payload.branchId)) &&
          (b.department_id === null || Number(b.department_id) === Number(payload.departmentId)) &&
          (b.category_id === null || Number(b.category_id) === Number(payload.categoryId))
      );

      let budgetAlert = null;
      if (matchingBudget) {
        const afterTotal = Number(matchingBudget.committed_total) + Number(payload.estimatedAmount);
        const pctAfter = (afterTotal * 100) / Number(matchingBudget.allocated_amount);
        if (afterTotal > Number(matchingBudget.allocated_amount)) {
          if (matchingBudget.block_on_exceed || settings.block_expense_over_budget) {
            throw ApiError.conflict(`Expense ₹${payload.estimatedAmount} exceeds remaining budget ₹${matchingBudget.available_budget} for "${matchingBudget.budget_name}"`, 'BUDGET_EXCEEDED_BLOCKED');
          }
          budgetAlert = `OVER_BUDGET (${pctAfter.toFixed(1)}% of ${matchingBudget.budget_name})`;
        } else if (pctAfter >= Number(matchingBudget.alert_threshold_pct_2 || 90)) {
          budgetAlert = `BUDGET_CRITICAL_${pctAfter.toFixed(0)}%`;
        } else if (pctAfter >= Number(matchingBudget.alert_threshold_pct_1 || 70)) {
          budgetAlert = `BUDGET_WARNING_${pctAfter.toFixed(0)}%`;
        }
      }

      const role = String(actor?.role || '').toLowerCase();
      let initialStatus = 'pending_chairman';
      if (payload.saveAsDraft) initialStatus = 'draft';
      else if (role === 'faculty' && !isEmergency && Number(payload.estimatedAmount) <= Number(settings.principal_approval_limit)) {
        initialStatus = 'pending_principal';
      }

      let facId = null;
      if (role === 'faculty') {
        facId = (await client.query('SELECT id FROM faculty_profiles WHERE user_id = $1 LIMIT 1', [actor.id])).rows[0]?.id || null;
      }

      const reqNo = genNo('EXP');
      const reqRow = (
        await client.query(
          `INSERT INTO expense_requests (
             request_number, title, description, expense_type, priority, category_id, vendor_id,
             academic_year_id, branch_id, department_id, requested_by, faculty_id,
             expense_date, required_date, estimated_amount, payment_preference, supporting_doc_url,
             remarks, approval_status, payment_status, is_emergency, emergency_reason, post_payment_review_required
           ) VALUES (
             $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,
             COALESCE($13::date, CURRENT_DATE), $14::date, $15, $16, $17, $18, $19, 'unpaid', $20, $21, $20
           ) RETURNING *`,
          [
            reqNo, payload.title, payload.description || null, isEmergency ? 'emergency' : payload.expenseType, payload.priority,
            payload.categoryId, payload.vendorId || null, payload.academicYearId || null, payload.branchId || null,
            payload.departmentId || null, actor.id, facId, payload.expenseDate || null, payload.requiredDate || null,
            payload.estimatedAmount, payload.paymentPreference, payload.supportingDocUrl || null,
            payload.remarks || null, initialStatus, isEmergency, payload.emergencyReason || payload.description || null,
          ]
        )
      ).rows[0];

      for (const it of payload.items || []) {
        const lineTot = fromPaise(toPaise(Number(it.quantity) * Number(it.estimatedUnitPrice)) + toPaise(it.taxAmount || 0));
        await client.query(
          `INSERT INTO expense_request_items (expense_request_id, item_name, description, quantity, unit, estimated_unit_price, tax_amount, total_amount)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
          [reqRow.id, it.itemName, it.description || null, it.quantity, it.unit, it.estimatedUnitPrice, it.taxAmount || 0, lineTot]
        );
      }

      await client.query(
        `INSERT INTO expense_approval_history (expense_request_id, approver_id, decision, previous_status, new_status, remarks)
         VALUES ($1,$2,'SUBMITTED',NULL,$3,$4)`,
        [reqRow.id, actor.id, initialStatus, budgetAlert || payload.remarks || 'Submitted']
      );

      // Notify Chairman / Approvers
      const approvers = (
        await client.query(
          initialStatus === 'pending_principal'
            ? "SELECT id FROM users WHERE role_id IN (SELECT id FROM roles WHERE LOWER(name) IN ('principal','chairman','super_admin')) AND is_active = TRUE"
            : "SELECT id FROM users WHERE role_id IN (SELECT id FROM roles WHERE LOWER(name) IN ('chairman','super_admin')) AND is_active = TRUE"
        )
      ).rows;
      for (const ap of approvers) {
        await client.query(
          `INSERT INTO notifications (user_id, title, message, notification_type, action_url)
           VALUES ($1,$2,$3,'EXPENSE_APPROVAL_PENDING','/dashboard/chairman/expenses/approvals')`,
          [ap.id, `${isEmergency ? 'EMERGENCY ' : ''}Expense Approval Needed: ${reqNo}`, `${payload.title} (₹${Number(payload.estimatedAmount).toLocaleString('en-IN')}) awaiting approval.`]
        );
      }

      invalidateExpenseCaches();
      return { request: reqRow, budgetAlert };
    });
  },

  async transitionApproval(requestId, { decision, approvedAmount = null, remarks = '' }, actor) {
    const role = String(actor?.role || '').toLowerCase();
    return withTransaction(async (client) => {
      const rq = (await client.query('SELECT * FROM expense_requests WHERE id = $1 FOR UPDATE', [requestId])).rows[0];
      if (!rq) throw ApiError.notFound('Expense request not found');

      const settings = (await client.query('SELECT * FROM expense_settings WHERE id = 1 LIMIT 1')).rows[0] || { allow_accountant_self_approval: false, principal_approval_limit: 10000 };

      // Self-approval guard for non-Chairman roles
      if (rq.requested_by === actor.id && !['chairman', 'super_admin'].includes(role) && !settings.allow_accountant_self_approval) {
        throw ApiError.forbidden('Users may not approve their own submitted expense request', 'SELF_APPROVAL_FORBIDDEN');
      }

      const prevStatus = rq.approval_status;
      let nextStatus = prevStatus;

      if (decision === 'APPROVE') {
        if (role === 'principal' && Number(approvedAmount || rq.estimated_amount) > Number(settings.principal_approval_limit)) {
          // Principal recommends & escalates above Principal limit cleanly!
          nextStatus = 'pending_chairman';
        } else {
          nextStatus = 'approved';
        }
      } else if (decision === 'REJECT') {
        nextStatus = 'rejected';
      } else if (decision === 'RETURN' || decision === 'REQUEST_DOCS') {
        nextStatus = 'returned';
      } else if (decision === 'POST_REVIEW') {
        if (!['chairman', 'super_admin'].includes(role)) throw ApiError.forbidden('Only Chairman may sign off post-payment emergency review');
        const updPost = (
          await client.query('UPDATE expense_requests SET post_payment_reviewed_by = $2, post_payment_reviewed_at = CURRENT_TIMESTAMP WHERE id = $1 RETURNING *', [rq.id, actor.id])
        ).rows[0];
        await client.query("INSERT INTO expense_approval_history (expense_request_id, approver_id, decision, previous_status, new_status, remarks) VALUES ($1,$2,'POST_REVIEWED',$3,$3,$4)", [rq.id, actor.id, prevStatus, remarks || 'Emergency post-review signed off']);
        return updPost;
      }

      const finalApprovedAmt = nextStatus === 'approved' ? Number(approvedAmount || rq.estimated_amount) : rq.approved_amount;
      const upd = (
        await client.query(
          `UPDATE expense_requests
           SET approval_status = $2::varchar,
               approved_amount = $3,
               approved_by = CASE WHEN $2::varchar = 'approved' THEN $4::uuid ELSE approved_by END,
               approved_at = CASE WHEN $2::varchar = 'approved' THEN CURRENT_TIMESTAMP ELSE approved_at END,
               updated_at = CURRENT_TIMESTAMP
           WHERE id = $1 RETURNING *`,
          [rq.id, nextStatus, finalApprovedAmt, actor.id]
        )
      ).rows[0];

      await client.query(
        `INSERT INTO expense_approval_history (expense_request_id, approver_id, decision, previous_status, new_status, remarks)
         VALUES ($1,$2,$3,$4,$5,$6)`,
        [rq.id, actor.id, decision, prevStatus, nextStatus, remarks || null]
      );

      await client.query(
        `INSERT INTO notifications (user_id, title, message, notification_type, action_url)
         VALUES ($1,$2,$3,'EXPENSE_STATUS_UPDATED','/dashboard/principal/expenses')`,
        [rq.requested_by, `Expense ${rq.request_number}: ${nextStatus.toUpperCase()}`, `Your request "${rq.title}" was updated (${decision}).`]
      );

      invalidateExpenseCaches();
      return upd;
    });
  },

  // ------------------ 4. Vendor Invoices (Duplicate Detection) ------------------
  async uploadVendorInvoice(payload, actor) {
    const dup = await query(
      'SELECT id, invoice_number FROM vendor_invoices WHERE vendor_id = $1 AND LOWER(TRIM(invoice_number)) = LOWER(TRIM($2))',
      [payload.vendorId, payload.invoiceNumber]
    );
    if (dup.rows.length) {
      throw ApiError.conflict(`Duplicate invoice number "${payload.invoiceNumber}" already exists for this vendor`, 'DUPLICATE_VENDOR_INVOICE');
    }

    const row = (
      await query(
        `INSERT INTO vendor_invoices (invoice_number, vendor_id, expense_request_id, category_id, invoice_date, due_date, invoice_amount, tax_amount, document_url, file_metadata_id, uploaded_by, notes)
         VALUES ($1,$2,$3,$4,COALESCE($5::date, CURRENT_DATE),$6::date,$7,$8,$9,$10,$11,$12) RETURNING *`,
        [
          payload.invoiceNumber.trim(), payload.vendorId, payload.expenseRequestId || null, payload.categoryId || null,
          payload.invoiceDate || null, payload.dueDate || null, payload.invoiceAmount, payload.taxAmount || 0,
          payload.documentUrl || null, payload.fileMetadataId || null, actor.id, payload.notes || null,
        ]
      )
    ).rows[0];
    return row;
  },

  // ------------------ 5. Recurring Templates -> Draft Expense Request (Never Auto-Pay!) ------------------
  async createRecurringTemplate(payload, actor) {
    return (
      await query(
        `INSERT INTO recurring_expense_templates (
           template_name, category_id, vendor_id, branch_id, department_id,
           expected_amount, frequency, start_date, end_date, next_due_date, requires_approval, is_active, created_by
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,COALESCE($8::date, CURRENT_DATE),$9::date,COALESCE($10::date, CURRENT_DATE),$11,$12,$13) RETURNING *`,
        [
          payload.templateName, payload.categoryId, payload.vendorId || null, payload.branchId || null,
          payload.departmentId || null, payload.expectedAmount, payload.frequency,
          payload.startDate || null, payload.endDate || null, payload.nextDueDate || null,
          payload.requiresApproval, payload.isActive, actor.id,
        ]
      )
    ).rows[0];
  },

  async generateRecurringDraft(templateId, actor) {
    return withTransaction(async (client) => {
      const tpl = (await client.query('SELECT * FROM recurring_expense_templates WHERE id = $1 FOR UPDATE', [templateId])).rows[0];
      if (!tpl) throw ApiError.notFound('Recurring expense template not found');
      const periodKey = new Date().toISOString().slice(0, 7); // YYYY-MM
      if (tpl.last_generated_period === periodKey) {
        throw ApiError.conflict(`Recurring expense for period ${periodKey} has already been drafted`, 'DUPLICATE_RECURRING_PERIOD');
      }

      const reqRow = (
        await client.query(
          `INSERT INTO expense_requests (
             request_number, title, description, expense_type, priority, category_id, vendor_id,
             branch_id, department_id, requested_by, estimated_amount, approval_status, payment_status, recurring_template_id
           ) VALUES ($1,$2,$3,'recurring','normal',$4,$5,$6,$7,$8,$9,'draft','unpaid',$10) RETURNING *`,
          [genNo('RECEXP'), `${tpl.template_name} (${periodKey})`, 'Generated draft from recurring schedule — requires review & approval before payment', tpl.category_id, tpl.vendor_id, tpl.branch_id, tpl.department_id, actor.id, tpl.expected_amount, tpl.id]
        )
      ).rows[0];

      await client.query('UPDATE recurring_expense_templates SET last_generated_period = $2 WHERE id = $1', [tpl.id, periodKey]);
      return reqRow;
    });
  },
};
