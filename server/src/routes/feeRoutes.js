/**
 * Fee Management REST API Routes
 * Module 05: Structures, Accounts, Concessions, Receipts, Refunds & Clearance
 */

import { Router } from 'express';
import { z } from 'zod';
import { feeController } from '../controllers/feeController.js';
import { FeeV2Controller } from '../controllers/fee/feeControllerV2.js';
import { authenticateToken, authorizeRole } from '../middleware/auth.js';
import { enforceIdempotency } from '../middleware/idempotency.js';
import { validateRequest } from '../middleware/validate.js';
const validateBody = (schema) => validateRequest(z.object({ body: schema }));
import {
  feeCategorySchema,
  feeStructureSchema,
  copyFeeStructureSchema,
  agreementCreateSchema,
  agreementUpdateSchema,
  agreementWorkflowSchema,
  installmentsConfigureSchema,
  paymentOrderCreateSchema,
  paymentVerifySchema,
  cashCollectionSchema,
  openRegisterSchema,
  closeRegisterSchema,
  cashHandoverSchema,
  bankDepositSchema,
  concessionCreateSchema,
  refundRequestSchema,
  refundProcessSchema,
  lateFeeApplySchema,
  reminderSendSchema,
  feeSettingsUpdateSchema,
} from '../validators/fee.schemas.js';
import { ROLES } from '../config/roles.js';

const router = Router();

const requireFinanceAdmin = [
  authenticateToken,
  authorizeRole(ROLES.ACCOUNTANT, ROLES.PRINCIPAL, ROLES.CHAIRMAN, ROLES.SUPER_ADMIN),
];
const requireAcademicFinanceLead = [
  authenticateToken,
  authorizeRole(ROLES.PRINCIPAL, ROLES.CHAIRMAN, ROLES.SUPER_ADMIN),
];
const requireChairmanOnly = [
  authenticateToken,
  authorizeRole(ROLES.CHAIRMAN, ROLES.SUPER_ADMIN),
];
const requireAccountantOrChairman = [
  authenticateToken,
  authorizeRole(ROLES.ACCOUNTANT, ROLES.CHAIRMAN, ROLES.SUPER_ADMIN),
];

// =====================================================================
// ENTERPRISE FEE MANAGEMENT & TREASURY V2 API (PROMPT 11 — 29 MODULES)
// =====================================================================
router.get('/v2/reference-options', authenticateToken, FeeV2Controller.getReferenceOptions);
router.get('/v2/overview', ...requireFinanceAdmin, FeeV2Controller.getOverview);

// Categories & Fee Structures
router.get('/v2/categories', authenticateToken, FeeV2Controller.listCategories);
router.post('/v2/categories', ...requireAcademicFinanceLead, validateBody(feeCategorySchema), FeeV2Controller.createCategory);
router.put('/v2/categories/:id', ...requireAcademicFinanceLead, validateBody(feeCategorySchema), FeeV2Controller.updateCategory);

router.get('/v2/structures', authenticateToken, FeeV2Controller.listStructures);
router.post('/v2/structures', ...requireAcademicFinanceLead, validateBody(feeStructureSchema), FeeV2Controller.createStructure);
router.put('/v2/structures/:id', ...requireAcademicFinanceLead, validateBody(feeStructureSchema), FeeV2Controller.updateStructure);
router.post('/v2/structures/:id/copy', ...requireAcademicFinanceLead, validateBody(copyFeeStructureSchema), FeeV2Controller.copyStructure);

// Student-Wise Agreements, Approval & History
router.get('/v2/agreements', ...requireFinanceAdmin, FeeV2Controller.listAgreements);
router.get('/v2/agreements/:id', ...requireFinanceAdmin, FeeV2Controller.getAgreementDetail);
router.post('/v2/agreements', ...requireAcademicFinanceLead, validateBody(agreementCreateSchema), FeeV2Controller.createAgreement);
router.put('/v2/agreements/:id', ...requireAcademicFinanceLead, validateBody(agreementUpdateSchema), FeeV2Controller.updateAgreement);
router.post('/v2/agreements/:id/workflow', authenticateToken, authorizeRole(ROLES.CHAIRMAN, ROLES.SUPER_ADMIN, ROLES.PRINCIPAL, ROLES.PARENT), validateBody(agreementWorkflowSchema), FeeV2Controller.transitionAgreement);

// Installments
router.post('/v2/installments/configure', ...requireAcademicFinanceLead, validateBody(installmentsConfigureSchema), FeeV2Controller.configureInstallments);

// Scoped Student & Parent Payment Portal + Gateway Verification & Webhooks
router.get('/v2/portal/my-fees', authenticateToken, FeeV2Controller.getPortalView);
router.post('/v2/online-payments/order', authenticateToken, enforceIdempotency(), validateBody(paymentOrderCreateSchema), FeeV2Controller.createPaymentOrder);
router.post('/v2/online-payments/verify', authenticateToken, enforceIdempotency(), validateBody(paymentVerifySchema), FeeV2Controller.verifyOnlinePayment);
router.post('/v2/online-payments/webhook', FeeV2Controller.processWebhook);

// Accountant Cash Register, Physical Cash Collections, Handovers & Deposits
router.get('/v2/cash-registers', ...requireFinanceAdmin, FeeV2Controller.listCashRegisters);
router.post('/v2/cash-registers/open', ...requireAccountantOrChairman, validateBody(openRegisterSchema), FeeV2Controller.openCashRegister);
router.post('/v2/cash-registers/:id/close', ...requireAccountantOrChairman, validateBody(closeRegisterSchema), FeeV2Controller.closeCashRegister);
router.post('/v2/cash-registers/:id/review-discrepancy', ...requireChairmanOnly, FeeV2Controller.reviewDiscrepancy);

router.get('/v2/cash-collections', ...requireFinanceAdmin, FeeV2Controller.listCashCollections);
router.post('/v2/cash-collections', ...requireAccountantOrChairman, enforceIdempotency(), validateBody(cashCollectionSchema), FeeV2Controller.recordCashCollection);

router.post('/v2/cash-handovers', ...requireAccountantOrChairman, validateBody(cashHandoverSchema), FeeV2Controller.createCashHandover);
router.post('/v2/cash-handovers/:id/confirm', ...requireChairmanOnly, FeeV2Controller.confirmCashHandover);

router.post('/v2/bank-deposits', ...requireAccountantOrChairman, validateBody(bankDepositSchema), FeeV2Controller.recordBankDeposit);
router.post('/v2/bank-deposits/:id/verify', ...requireChairmanOnly, FeeV2Controller.verifyBankDeposit);

// Concessions, Refunds, Late Fees & Reminders
router.get('/v2/concessions', ...requireFinanceAdmin, FeeV2Controller.listConcessions);
router.post('/v2/concessions', ...requireAcademicFinanceLead, validateBody(concessionCreateSchema), FeeV2Controller.applyConcession);
router.post('/v2/concessions/:id/review', ...requireChairmanOnly, FeeV2Controller.reviewConcession);

router.get('/v2/refunds', ...requireFinanceAdmin, FeeV2Controller.listRefunds);
router.post('/v2/refunds', ...requireFinanceAdmin, validateBody(refundRequestSchema), FeeV2Controller.requestRefund);
router.post('/v2/refunds/:id/approve', ...requireChairmanOnly, FeeV2Controller.approveRefund);
router.post('/v2/refunds/:id/process', ...requireAccountantOrChairman, validateBody(refundProcessSchema), FeeV2Controller.processRefund);

router.get('/v2/late-fees', ...requireFinanceAdmin, FeeV2Controller.listLateFees);
router.post('/v2/late-fees/apply', ...requireAcademicFinanceLead, validateBody(lateFeeApplySchema), FeeV2Controller.applyLateFee);
router.post('/v2/late-fees/:id/waive', ...requireAcademicFinanceLead, FeeV2Controller.waiveLateFee);

router.post('/v2/reminders/send', ...requireFinanceAdmin, validateBody(reminderSendSchema), FeeV2Controller.sendReminders);

// Outstanding, Receipts, Reconciliation, Reports, Settings & Audit
router.get('/v2/outstanding', ...requireFinanceAdmin, FeeV2Controller.listOutstanding);
router.get('/v2/receipts', ...requireFinanceAdmin, FeeV2Controller.listReceipts);
router.get('/v2/receipts/verify/:receiptNumber', authenticateToken, FeeV2Controller.verifyReceipt);
router.get('/v2/reconciliation', ...requireFinanceAdmin, FeeV2Controller.getReconciliation);
router.get('/v2/reports', ...requireFinanceAdmin, FeeV2Controller.getReports);
router.put('/v2/settings', ...requireChairmanOnly, validateBody(feeSettingsUpdateSchema), FeeV2Controller.updateSettings);
router.get('/v2/audit-history', ...requireChairmanOnly, FeeV2Controller.listAuditHistory);

// =====================================================================
// LEGACY FEE ROUTES (Preserved for existing portals & tests)
// =====================================================================

// Fee Heads
router.get('/heads', authenticateToken, feeController.getFeeHeads);
router.post('/heads', ...requireFinanceAdmin, feeController.createFeeHead);

// Fee Structures
router.get('/structures', authenticateToken, feeController.getFeeStructures);
router.post('/structures', ...requireFinanceAdmin, feeController.createFeeStructure);
router.get('/structures/:id', authenticateToken, feeController.getFeeStructureById);

// Student Fee Accounts & Ledgers
router.get('/students/:studentId', authenticateToken, feeController.getStudentFeeAccount);
router.post('/students/:studentId/assign', ...requireFinanceAdmin, enforceIdempotency(), feeController.assignFeeStructure);
router.get('/students/:studentId/ledger', authenticateToken, feeController.getStudentLedger);
router.get('/students/:studentId/clearance', authenticateToken, feeController.getFeeClearanceStatus);

// Scholarships & Concessions
router.get('/scholarships', authenticateToken, feeController.getScholarships);
router.post('/students/:studentId/concessions', ...requireFinanceAdmin, feeController.applyConcession);
router.post('/concessions', ...requireFinanceAdmin, feeController.applyConcession);
router.post('/concessions/:id/approve', ...requireFinanceAdmin, feeController.approveConcession);
router.post('/concessions/:id/reject', ...requireFinanceAdmin, feeController.rejectConcession);

// Receipts & Verification
router.get('/receipts/:id', authenticateToken, feeController.getReceiptById);
router.get('/students/:studentId/receipts', authenticateToken, feeController.getStudentReceipts);

// Refunds
router.post('/refunds', authenticateToken, feeController.requestRefund);
router.get('/refunds', ...requireFinanceAdmin, feeController.getFinancialDashboard);
router.post('/refunds/:id/approve', ...requireFinanceAdmin, feeController.approveRefund);

// Financial Dashboard & Reporting
router.get('/dashboard', ...requireFinanceAdmin, feeController.getFinancialDashboard);
router.get('/reports/collection', ...requireFinanceAdmin, feeController.getFinancialDashboard);

export default router;
