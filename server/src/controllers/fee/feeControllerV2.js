import { query } from '../../database/index.js';
import { ApiResponse } from '../../utils/apiResponse.js';
import { FeeMasterService } from '../../services/fee/feeMaster.service.js';
import { PaymentLedgerService } from '../../services/fee/paymentLedger.service.js';
import { AccountantTreasuryService } from '../../services/fee/accountantTreasury.service.js';

const getActor = (req) => ({
  id: req.user?.userId || req.user?.id || null,
  email: req.user?.email || null,
  role: req.user?.role || 'student',
});

export const FeeV2Controller = {
  async getReferenceOptions(req, res, next) {
    try {
      return ApiResponse.success(res, await FeeMasterService.getReferenceOptions(), 'Fee metadata loaded');
    } catch (err) {
      next(err);
    }
  },

  async getOverview(req, res, next) {
    try {
      return ApiResponse.success(res, await FeeMasterService.getOverviewDashboard(req.query), 'Financial overview loaded');
    } catch (err) {
      next(err);
    }
  },

  async listCategories(req, res, next) {
    try {
      return ApiResponse.success(res, await FeeMasterService.listCategories(), 'Fee categories loaded');
    } catch (err) {
      next(err);
    }
  },

  async createCategory(req, res, next) {
    try {
      return ApiResponse.created(res, await FeeMasterService.upsertCategory(null, req.body, getActor(req)), 'Fee category created');
    } catch (err) {
      next(err);
    }
  },

  async updateCategory(req, res, next) {
    try {
      return ApiResponse.success(res, await FeeMasterService.upsertCategory(Number(req.params.id), req.body, getActor(req)), 'Fee category updated');
    } catch (err) {
      next(err);
    }
  },

  async listStructures(req, res, next) {
    try {
      return ApiResponse.success(res, await FeeMasterService.listStructures(req.query), 'Fee structures loaded');
    } catch (err) {
      next(err);
    }
  },

  async createStructure(req, res, next) {
    try {
      return ApiResponse.created(res, await FeeMasterService.createOrUpdateStructure(null, req.body, getActor(req)), 'Fee structure created');
    } catch (err) {
      next(err);
    }
  },

  async updateStructure(req, res, next) {
    try {
      return ApiResponse.success(res, await FeeMasterService.createOrUpdateStructure(Number(req.params.id), req.body, getActor(req)), 'Fee structure updated (existing agreements preserved)');
    } catch (err) {
      next(err);
    }
  },

  async copyStructure(req, res, next) {
    try {
      return ApiResponse.created(res, await FeeMasterService.copyStructureToYear(Number(req.params.id), req.body, getActor(req)), 'Fee structure copied cleanly');
    } catch (err) {
      next(err);
    }
  },

  async listAgreements(req, res, next) {
    try {
      return ApiResponse.success(res, await FeeMasterService.listAgreements(req.query), 'Student fee agreements loaded');
    } catch (err) {
      next(err);
    }
  },

  async getAgreementDetail(req, res, next) {
    try {
      return ApiResponse.success(res, await FeeMasterService.getAgreementDetail(req.params.id), 'Agreement details loaded');
    } catch (err) {
      next(err);
    }
  },

  async createAgreement(req, res, next) {
    try {
      return ApiResponse.created(res, await FeeMasterService.createStudentAgreement(req.body, getActor(req)), 'Student fee agreement saved cleanly');
    } catch (err) {
      next(err);
    }
  },

  async updateAgreement(req, res, next) {
    try {
      return ApiResponse.success(res, await FeeMasterService.updateAgreementWithVersion(req.params.id, req.body, getActor(req)), 'Agreement revised & version history archived');
    } catch (err) {
      next(err);
    }
  },

  async transitionAgreement(req, res, next) {
    try {
      return ApiResponse.success(res, await FeeMasterService.transitionWorkflow(req.params.id, req.body, getActor(req)), 'Agreement status updated');
    } catch (err) {
      next(err);
    }
  },

  async configureInstallments(req, res, next) {
    try {
      return ApiResponse.created(res, await FeeMasterService.configureInstallments(req.body, getActor(req)), 'Installment schedule saved');
    } catch (err) {
      next(err);
    }
  },

  async getPortalView(req, res, next) {
    try {
      return ApiResponse.success(res, await PaymentLedgerService.getStudentFinancialPortal(getActor(req), req.query.studentId || null), 'Financial portal loaded');
    } catch (err) {
      next(err);
    }
  },

  async createPaymentOrder(req, res, next) {
    try {
      return ApiResponse.created(res, await PaymentLedgerService.createPaymentOrder(req.body, getActor(req)), 'Online payment order initialized');
    } catch (err) {
      next(err);
    }
  },

  async verifyOnlinePayment(req, res, next) {
    try {
      return ApiResponse.success(res, await PaymentLedgerService.verifyGatewayPayment(req.body, getActor(req)), 'Payment verified and official receipt issued');
    } catch (err) {
      next(err);
    }
  },

  async processWebhook(req, res, next) {
    try {
      const sig = req.headers['x-razorpay-signature'] || req.headers['x-payment-signature'] || '';
      return ApiResponse.success(res, await PaymentLedgerService.processWebhook(req.body, sig), 'Webhook handled');
    } catch (err) {
      next(err);
    }
  },

  async listCashRegisters(req, res, next) {
    try {
      return ApiResponse.success(res, await AccountantTreasuryService.listCashRegisters(getActor(req)), 'Cash registers loaded');
    } catch (err) {
      next(err);
    }
  },

  async openCashRegister(req, res, next) {
    try {
      return ApiResponse.created(res, await AccountantTreasuryService.openCashRegister(req.body, getActor(req)), 'Cash register opened');
    } catch (err) {
      next(err);
    }
  },

  async closeCashRegister(req, res, next) {
    try {
      return ApiResponse.success(res, await AccountantTreasuryService.closeCashRegister(req.params.id, req.body, getActor(req)), 'Cash register closed');
    } catch (err) {
      next(err);
    }
  },

  async reviewDiscrepancy(req, res, next) {
    try {
      return ApiResponse.success(res, await AccountantTreasuryService.reviewRegisterDiscrepancy(req.params.id, req.body || {}, getActor(req)), 'Cash discrepancy reviewed');
    } catch (err) {
      next(err);
    }
  },

  async recordCashCollection(req, res, next) {
    try {
      return ApiResponse.created(res, await AccountantTreasuryService.recordCashCollection(req.body, getActor(req)), 'Physical cash collection recorded & receipt issued');
    } catch (err) {
      next(err);
    }
  },

  async listCashCollections(req, res, next) {
    try {
      const rows = (
        await query(
          `SELECT cc.*, pr.receipt_number, sp.admission_number, TRIM(CONCAT(sp.first_name,' ',sp.last_name)) AS student_name, u.email AS accountant_email
           FROM cash_collections cc
           JOIN student_profiles sp ON sp.id = cc.student_id
           LEFT JOIN payment_receipts pr ON pr.id = cc.receipt_id
           LEFT JOIN users u ON u.id = cc.received_by
           ORDER BY cc.collection_time DESC LIMIT 150`
        )
      ).rows;
      return ApiResponse.success(res, rows, 'Cash collections loaded');
    } catch (err) {
      next(err);
    }
  },

  async createCashHandover(req, res, next) {
    try {
      return ApiResponse.created(res, await AccountantTreasuryService.createCashHandover(req.body, getActor(req)), 'Cash handover recorded');
    } catch (err) {
      next(err);
    }
  },

  async confirmCashHandover(req, res, next) {
    try {
      return ApiResponse.success(res, await AccountantTreasuryService.confirmCashHandover(req.params.id, req.body || {}, getActor(req)), 'Cash handover confirmed');
    } catch (err) {
      next(err);
    }
  },

  async recordBankDeposit(req, res, next) {
    try {
      return ApiResponse.created(res, await AccountantTreasuryService.recordBankDeposit(req.body, getActor(req)), 'Bank deposit recorded cleanly');
    } catch (err) {
      next(err);
    }
  },

  async verifyBankDeposit(req, res, next) {
    try {
      return ApiResponse.success(res, await AccountantTreasuryService.verifyBankDeposit(req.params.id, req.body || {}, getActor(req)), 'Bank deposit verification updated');
    } catch (err) {
      next(err);
    }
  },

  async listConcessions(req, res, next) {
    try {
      const rows = (
        await query(
          `SELECT sc.*, sp.admission_number, TRIM(CONCAT(sp.first_name,' ',sp.last_name)) AS student_name
           FROM student_concessions sc JOIN student_profiles sp ON sp.id = sc.student_id
           ORDER BY sc.created_at DESC LIMIT 150`
        )
      ).rows;
      return ApiResponse.success(res, rows, 'Concessions & scholarships loaded');
    } catch (err) {
      next(err);
    }
  },

  async applyConcession(req, res, next) {
    try {
      return ApiResponse.created(res, await PaymentLedgerService.applyConcession(req.body, getActor(req)), 'Concession submitted for approval');
    } catch (err) {
      next(err);
    }
  },

  async reviewConcession(req, res, next) {
    try {
      return ApiResponse.success(res, await PaymentLedgerService.reviewConcession(req.params.id, req.body || {}, getActor(req)), 'Concession reviewed');
    } catch (err) {
      next(err);
    }
  },

  async listRefunds(req, res, next) {
    try {
      const rows = (
        await query(
          `SELECT rr.*, sp.admission_number, TRIM(CONCAT(sp.first_name,' ',sp.last_name)) AS student_name,
                  p.payment_number, p.amount AS original_payment_amount
           FROM refund_requests rr
           JOIN student_profiles sp ON sp.id = rr.student_id
           LEFT JOIN payments p ON p.id = rr.payment_id
           ORDER BY rr.created_at DESC LIMIT 150`
        )
      ).rows;
      return ApiResponse.success(res, rows, 'Refund requests loaded');
    } catch (err) {
      next(err);
    }
  },

  async requestRefund(req, res, next) {
    try {
      return ApiResponse.created(res, await PaymentLedgerService.requestRefund(req.body, getActor(req)), 'Refund request submitted');
    } catch (err) {
      next(err);
    }
  },

  async approveRefund(req, res, next) {
    try {
      return ApiResponse.success(res, await PaymentLedgerService.approveRefund(req.params.id, req.body || {}, getActor(req)), 'Refund approval updated');
    } catch (err) {
      next(err);
    }
  },

  async processRefund(req, res, next) {
    try {
      return ApiResponse.success(res, await PaymentLedgerService.processRefund(req.params.id, req.body, getActor(req)), 'Refund processed & ledger updated');
    } catch (err) {
      next(err);
    }
  },

  async listLateFees(req, res, next) {
    try {
      const [records, policies] = await Promise.all([
        query(
          `SELECT lfr.*, sfa.student_id, sp.admission_number, TRIM(CONCAT(sp.first_name,' ',sp.last_name)) AS student_name
           FROM late_fee_records lfr
           JOIN student_fee_accounts sfa ON sfa.id = lfr.student_fee_account_id
           JOIN student_profiles sp ON sp.id = sfa.student_id
           ORDER BY lfr.created_at DESC LIMIT 150`
        ),
        query('SELECT * FROM fee_late_policies WHERE is_active = TRUE ORDER BY id DESC'),
      ]);
      return ApiResponse.success(res, { records: records.rows, policies: policies.rows }, 'Late fees loaded');
    } catch (err) {
      next(err);
    }
  },

  async applyLateFee(req, res, next) {
    try {
      return ApiResponse.created(res, await PaymentLedgerService.applyLateFee(req.body, getActor(req)), 'Late fee applied');
    } catch (err) {
      next(err);
    }
  },

  async waiveLateFee(req, res, next) {
    try {
      return ApiResponse.success(res, await PaymentLedgerService.waiveLateFee(req.params.id, req.body || {}, getActor(req)), 'Late fee waived');
    } catch (err) {
      next(err);
    }
  },

  async sendReminders(req, res, next) {
    try {
      return ApiResponse.created(res, await PaymentLedgerService.sendPaymentReminders(req.body, getActor(req)), 'Payment reminders dispatched');
    } catch (err) {
      next(err);
    }
  },

  async listOutstanding(req, res, next) {
    try {
      const rows = (
        await query(
          `SELECT sfa.*, sp.admission_number, TRIM(CONCAT(sp.first_name,' ',sp.last_name)) AS student_name, sp.primary_phone,
                  b.code AS branch_code, s.code AS section_code, ay.name AS academic_year_name,
                  fa.agreement_number, fa.final_agreed_amount,
                  (SELECT MIN(fi.due_date) FROM fee_installments fi WHERE fi.student_fee_account_id = sfa.id AND fi.balance_amount > 0) AS next_due_date
           FROM student_fee_accounts sfa
           JOIN student_profiles sp ON sp.id = sfa.student_id
           JOIN academic_years ay ON ay.id = sfa.academic_year_id
           LEFT JOIN student_enrollments se ON se.student_id = sfa.student_id AND se.academic_year_id = sfa.academic_year_id
           LEFT JOIN branches b ON b.id = se.branch_id
           LEFT JOIN sections s ON s.id = se.section_id
           LEFT JOIN fee_agreements fa ON fa.id = sfa.fee_agreement_id
           WHERE ($1::int IS NULL OR sfa.academic_year_id = $1)
             AND ($2::int IS NULL OR se.branch_id = $2)
           ORDER BY sfa.balance_due DESC LIMIT 250`,
          [req.query.academicYearId ? Number(req.query.academicYearId) : null, req.query.branchId ? Number(req.query.branchId) : null]
        )
      ).rows;
      return ApiResponse.success(res, rows, 'Outstanding fees loaded');
    } catch (err) {
      next(err);
    }
  },

  async listReceipts(req, res, next) {
    try {
      const rows = (
        await query(
          `SELECT pr.*, sp.admission_number, TRIM(CONCAT(sp.first_name,' ',sp.last_name)) AS student_name, u.email AS received_by_email
           FROM payment_receipts pr
           JOIN student_profiles sp ON sp.id = pr.student_id
           LEFT JOIN users u ON u.id = pr.received_by
           ORDER BY pr.receipt_date DESC LIMIT 200`
        )
      ).rows;
      return ApiResponse.success(res, rows, 'Receipts loaded');
    } catch (err) {
      next(err);
    }
  },

  async verifyReceipt(req, res, next) {
    try {
      const row = (await query('SELECT * FROM payment_receipts WHERE receipt_number = $1 LIMIT 1', [req.params.receiptNumber])).rows[0];
      return ApiResponse.success(res, { valid: Boolean(row && !row.is_cancelled), receipt: row || null }, 'Receipt verification status');
    } catch (err) {
      next(err);
    }
  },

  async getReconciliation(req, res, next) {
    try {
      return ApiResponse.success(res, await AccountantTreasuryService.getReconciliationSummary(), 'Financial reconciliation summary loaded');
    } catch (err) {
      next(err);
    }
  },

  async getReports(req, res, next) {
    try {
      return ApiResponse.success(res, await AccountantTreasuryService.generateReport(req.query.type, req.query), 'Report generated');
    } catch (err) {
      next(err);
    }
  },

  async updateSettings(req, res, next) {
    try {
      const p = req.body;
      const upd = (
        await query(
          `UPDATE fee_settings
           SET concession_chairman_approval_threshold = COALESCE($1, concession_chairman_approval_threshold),
               allow_principal_direct_agreement_approval = COALESCE($2, allow_principal_direct_agreement_approval),
               allow_student_online_payment = COALESCE($3, allow_student_online_payment),
               allow_advance_payment = COALESCE($4, allow_advance_payment),
               allow_multi_installment_allocation = COALESCE($5, allow_multi_installment_allocation),
               auto_flag_discrepancy = COALESCE($6, auto_flag_discrepancy),
               reminder_cooldown_hours = COALESCE($7, reminder_cooldown_hours),
               active_gateway_provider = COALESCE($8, active_gateway_provider),
               updated_by = $9, updated_at = CURRENT_TIMESTAMP
           WHERE id = 1 RETURNING *`,
          [
            p.concessionChairmanApprovalThreshold ?? null,
            p.allowPrincipalDirectAgreementApproval ?? null,
            p.allowStudentOnlinePayment ?? null,
            p.allowAdvancePayment ?? null,
            p.allowMultiInstallmentAllocation ?? null,
            p.autoFlagDiscrepancy ?? null,
            p.reminderCooldownHours ?? null,
            p.activeGatewayProvider ?? null,
            getActor(req).id,
          ]
        )
      ).rows[0];
      return ApiResponse.success(res, upd, 'Fee governance settings updated');
    } catch (err) {
      next(err);
    }
  },

  async listAuditHistory(req, res, next) {
    try {
      const rows = (
        await query(
          `SELECT fal.*, u.email AS actor_email
           FROM fee_audit_logs fal LEFT JOIN users u ON u.id = fal.changed_by
           ORDER BY fal.created_at DESC LIMIT 200`
        )
      ).rows;
      return ApiResponse.success(res, rows, 'Fee audit history loaded');
    } catch (err) {
      next(err);
    }
  },
};
