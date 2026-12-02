import { query } from '../../database/index.js';
import { ApiResponse } from '../../utils/apiResponse.js';
import { ExpenseMasterService } from '../../services/expense/expenseMaster.service.js';
import { ExpensePaymentLedgerService } from '../../services/expense/expensePaymentLedger.service.js';

const getActor = (req) => ({
  id: req.user?.userId || req.user?.id || null,
  email: req.user?.email || null,
  role: req.user?.role || 'faculty',
});

export const ExpenseV2Controller = {
  async getReferenceOptions(req, res, next) {
    try {
      return ApiResponse.success(res, await ExpenseMasterService.getReferenceOptions(), 'Expense metadata loaded');
    } catch (err) {
      next(err);
    }
  },

  async getOverview(req, res, next) {
    try {
      return ApiResponse.success(res, await ExpenseMasterService.getOverviewDashboard(req.query), 'Expense & accounting overview loaded');
    } catch (err) {
      next(err);
    }
  },

  async listCategories(req, res, next) {
    try {
      return ApiResponse.success(res, (await query('SELECT * FROM expense_categories ORDER BY name ASC')).rows, 'Categories loaded');
    } catch (err) {
      next(err);
    }
  },

  async createCategory(req, res, next) {
    try {
      return ApiResponse.created(res, await ExpenseMasterService.upsertCategory(null, req.body, getActor(req)), 'Category created');
    } catch (err) {
      next(err);
    }
  },

  async updateCategory(req, res, next) {
    try {
      return ApiResponse.success(res, await ExpenseMasterService.upsertCategory(Number(req.params.id), req.body, getActor(req)), 'Category updated');
    } catch (err) {
      next(err);
    }
  },

  async listVendors(req, res, next) {
    try {
      return ApiResponse.success(
        res,
        (await query('SELECT id, vendor_code, vendor_name, vendor_type, business_name, contact_person, phone, email, address, tax_gst_number, bank_name, bank_account_masked, ifsc_code, payment_terms, is_active FROM expense_vendors ORDER BY vendor_name ASC')).rows,
        'Vendors loaded'
      );
    } catch (err) {
      next(err);
    }
  },

  async createVendor(req, res, next) {
    try {
      return ApiResponse.created(res, await ExpenseMasterService.upsertVendor(null, req.body, getActor(req)), 'Vendor added');
    } catch (err) {
      next(err);
    }
  },

  async updateVendor(req, res, next) {
    try {
      return ApiResponse.success(res, await ExpenseMasterService.upsertVendor(req.params.id, req.body, getActor(req)), 'Vendor updated');
    } catch (err) {
      next(err);
    }
  },

  async listRequests(req, res, next) {
    try {
      return ApiResponse.success(res, await ExpenseMasterService.listRequests(req.query, getActor(req)), 'Expense requests loaded');
    } catch (err) {
      next(err);
    }
  },

  async createRequest(req, res, next) {
    try {
      return ApiResponse.created(res, await ExpenseMasterService.createExpenseRequest(req.body, getActor(req)), 'Expense request saved cleanly');
    } catch (err) {
      next(err);
    }
  },

  async decideApproval(req, res, next) {
    try {
      return ApiResponse.success(res, await ExpenseMasterService.transitionApproval(req.params.id, req.body, getActor(req)), 'Expense approval updated');
    } catch (err) {
      next(err);
    }
  },

  async listInvoices(req, res, next) {
    try {
      const rows = (
        await query(
          `SELECT vi.*, ev.vendor_name, er.request_number
           FROM vendor_invoices vi
           JOIN expense_vendors ev ON ev.id = vi.vendor_id
           LEFT JOIN expense_requests er ON er.id = vi.expense_request_id
           ORDER BY vi.created_at DESC LIMIT 150`
        )
      ).rows;
      return ApiResponse.success(res, rows, 'Vendor invoices loaded');
    } catch (err) {
      next(err);
    }
  },

  async uploadInvoice(req, res, next) {
    try {
      return ApiResponse.created(res, await ExpenseMasterService.uploadVendorInvoice(req.body, getActor(req)), 'Vendor invoice uploaded');
    } catch (err) {
      next(err);
    }
  },

  async listPayableRequests(req, res, next) {
    try {
      return ApiResponse.success(res, await ExpensePaymentLedgerService.listPayableRequests(), 'Payable expense queue loaded');
    } catch (err) {
      next(err);
    }
  },

  async listPayments(req, res, next) {
    try {
      const rows = (
        await query(
          `SELECT ep.*, er.request_number, er.title AS request_title, ev.vendor_name, evr.voucher_number
           FROM expense_payments ep
           JOIN expense_requests er ON er.id = ep.expense_request_id
           LEFT JOIN expense_vendors ev ON ev.id = ep.vendor_id
           LEFT JOIN expense_voucher_records evr ON evr.expense_payment_id = ep.id
           ORDER BY ep.created_at DESC LIMIT 200`
        )
      ).rows;
      return ApiResponse.success(res, rows, 'Expense payments loaded');
    } catch (err) {
      next(err);
    }
  },

  async processPayment(req, res, next) {
    try {
      return ApiResponse.created(res, await ExpensePaymentLedgerService.processExpensePayment(req.body, getActor(req)), 'Expense payment disbursed & voucher generated');
    } catch (err) {
      next(err);
    }
  },

  async reversePayment(req, res, next) {
    try {
      return ApiResponse.success(res, await ExpensePaymentLedgerService.reverseExpensePayment(req.params.id, req.body || {}, getActor(req)), 'Expense payment reversed cleanly');
    } catch (err) {
      next(err);
    }
  },

  async listVouchers(req, res, next) {
    try {
      return ApiResponse.success(res, (await query('SELECT * FROM expense_voucher_records ORDER BY issued_at DESC LIMIT 150')).rows, 'Vouchers loaded');
    } catch (err) {
      next(err);
    }
  },

  async listRecurring(req, res, next) {
    try {
      return ApiResponse.success(res, (await query('SELECT rt.*, ec.name AS category_name, ev.vendor_name FROM recurring_expense_templates rt LEFT JOIN expense_categories ec ON ec.id = rt.category_id LEFT JOIN expense_vendors ev ON ev.id = rt.vendor_id ORDER BY rt.next_due_date ASC')).rows, 'Recurring templates loaded');
    } catch (err) {
      next(err);
    }
  },

  async createRecurring(req, res, next) {
    try {
      return ApiResponse.created(res, await ExpenseMasterService.createRecurringTemplate(req.body, getActor(req)), 'Recurring expense template created');
    } catch (err) {
      next(err);
    }
  },

  async generateRecurringDraft(req, res, next) {
    try {
      return ApiResponse.created(res, await ExpenseMasterService.generateRecurringDraft(req.params.id, getActor(req)), 'Draft expense request generated from recurring schedule');
    } catch (err) {
      next(err);
    }
  },

  async listBudgets(req, res, next) {
    try {
      return ApiResponse.success(res, await ExpenseMasterService.listBudgetsWithUtilization(), 'Budget utilization loaded');
    } catch (err) {
      next(err);
    }
  },

  async createBudget(req, res, next) {
    try {
      return ApiResponse.created(res, await ExpenseMasterService.createBudget(req.body, getActor(req)), 'Budget created');
    } catch (err) {
      next(err);
    }
  },

  async getSalaryIntegration(req, res, next) {
    try {
      return ApiResponse.success(res, await ExpensePaymentLedgerService.listSalaryIntegration(), 'Salary integration loaded');
    } catch (err) {
      next(err);
    }
  },

  async listLedger(req, res, next) {
    try {
      return ApiResponse.success(res, (await query("SELECT * FROM financial_transactions ORDER BY created_at DESC LIMIT 200")).rows, 'Unified financial ledger loaded');
    } catch (err) {
      next(err);
    }
  },

  async markReconciliation(req, res, next) {
    try {
      return ApiResponse.created(res, await ExpensePaymentLedgerService.markReconciliation(req.body, getActor(req)), 'Expense reconciliation recorded');
    } catch (err) {
      next(err);
    }
  },

  async getReports(req, res, next) {
    try {
      return ApiResponse.success(res, await ExpensePaymentLedgerService.generateReport(req.query.type, req.query), 'Expense report generated');
    } catch (err) {
      next(err);
    }
  },

  async updateSettings(req, res, next) {
    try {
      const p = req.body;
      const upd = (
        await query(
          `UPDATE expense_settings
           SET principal_approval_limit = COALESCE($1, principal_approval_limit),
               emergency_spending_limit = COALESCE($2, emergency_spending_limit),
               allow_accountant_self_approval = COALESCE($3, allow_accountant_self_approval),
               block_expense_over_budget = COALESCE($4, block_expense_over_budget),
               require_invoice_above_amount = COALESCE($5, require_invoice_above_amount),
               budget_alert_pct_1 = COALESCE($6, budget_alert_pct_1),
               budget_alert_pct_2 = COALESCE($7, budget_alert_pct_2),
               updated_by = $8, updated_at = CURRENT_TIMESTAMP
           WHERE id = 1 RETURNING *`,
          [
            p.principalApprovalLimit ?? null,
            p.emergencySpendingLimit ?? null,
            p.allowAccountantSelfApproval ?? null,
            p.blockExpenseOverBudget ?? null,
            p.requireInvoiceAboveAmount ?? null,
            p.budgetAlertPct1 ?? null,
            p.budgetAlertPct2 ?? null,
            getActor(req).id,
          ]
        )
      ).rows[0];
      return ApiResponse.success(res, upd, 'Expense governance settings updated');
    } catch (err) {
      next(err);
    }
  },

  async listActivity(req, res, next) {
    try {
      return ApiResponse.success(
        res,
        (await query('SELECT eal.*, u.email AS actor_email FROM expense_activity_logs eal LEFT JOIN users u ON u.id = eal.actor_id ORDER BY eal.created_at DESC LIMIT 200')).rows,
        'Expense audit history loaded'
      );
    } catch (err) {
      next(err);
    }
  },
};
