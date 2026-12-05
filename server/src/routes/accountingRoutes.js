/**
 * Advanced Fee Accounting & Financial Control Routes
 * Mounts:
 *   /api/v1/fees/...
 *   /api/v1/accountant/...
 *   /api/v1/finance/...
 */

import { Router } from 'express';
import { advancedAccountingController } from '../controllers/advancedAccountingController.js';
import { authenticateToken, authorizeRole } from '../middleware/auth.js';
import { ROLES } from '../config/roles.js';

const router = Router();

// ==========================================
// 1. ACCOUNTANT OPERATIONS
// ==========================================
router.get(
  '/accountant/dashboard',
  authenticateToken,
  authorizeRole(ROLES.ACCOUNTANT, ROLES.PRINCIPAL, ROLES.CHAIRMAN, ROLES.SUPER_ADMIN),
  advancedAccountingController.getAccountantDashboard
);

router.get(
  '/accountant/students',
  authenticateToken,
  authorizeRole(ROLES.ACCOUNTANT, ROLES.PRINCIPAL, ROLES.CHAIRMAN, ROLES.SUPER_ADMIN),
  advancedAccountingController.searchStudentsForFee
);

router.post(
  '/accountant/cash-collection',
  authenticateToken,
  authorizeRole(ROLES.ACCOUNTANT, ROLES.PRINCIPAL, ROLES.CHAIRMAN, ROLES.SUPER_ADMIN),
  advancedAccountingController.collectCashPayment
);

router.get(
  '/accountant/cash-register',
  authenticateToken,
  authorizeRole(ROLES.ACCOUNTANT, ROLES.PRINCIPAL, ROLES.CHAIRMAN, ROLES.SUPER_ADMIN),
  advancedAccountingController.getCashRegister
);

router.post(
  '/accountant/cash-deposits',
  authenticateToken,
  authorizeRole(ROLES.ACCOUNTANT, ROLES.PRINCIPAL, ROLES.CHAIRMAN, ROLES.SUPER_ADMIN),
  advancedAccountingController.recordCashDeposit
);

router.get(
  '/accountant/custom-fields',
  authenticateToken,
  authorizeRole(ROLES.ACCOUNTANT, ROLES.PRINCIPAL, ROLES.CHAIRMAN, ROLES.SUPER_ADMIN),
  advancedAccountingController.getCustomFields
);

router.post(
  '/accountant/custom-fields',
  authenticateToken,
  authorizeRole(ROLES.ACCOUNTANT, ROLES.PRINCIPAL, ROLES.CHAIRMAN, ROLES.SUPER_ADMIN),
  advancedAccountingController.createCustomField
);

// ==========================================
// 2. PRINCIPAL-CONTROLLED AGREEMENTS & DYNAMIC SECTION FEES
// ==========================================
router.post(
  '/fees/admission-agreement',
  authenticateToken,
  authorizeRole(ROLES.PRINCIPAL, ROLES.CHAIRMAN, ROLES.SUPER_ADMIN),
  advancedAccountingController.createAdmissionAgreement
);

router.get(
  '/fees/student/:studentId/agreement',
  authenticateToken,
  advancedAccountingController.getStudentAgreement
);

router.post(
  '/fees/section-preview',
  authenticateToken,
  authorizeRole(ROLES.PRINCIPAL, ROLES.CHAIRMAN, ROLES.SUPER_ADMIN),
  advancedAccountingController.previewSectionFeeAssignment
);

router.post(
  '/fees/section-assignments',
  authenticateToken,
  authorizeRole(ROLES.PRINCIPAL, ROLES.CHAIRMAN, ROLES.SUPER_ADMIN),
  advancedAccountingController.createSectionFeeAssignment
);

// ==========================================
// 3. STUDENT-WISE PERMANENT LEDGER & SELF-SERVICE
// ==========================================
router.get(
  '/fees/my-students',
  authenticateToken,
  advancedAccountingController.getMyStudentsForFee
);

router.get(
  '/fees/payment-gateway/config',
  authenticateToken,
  advancedAccountingController.getPaymentGatewayConfig
);

router.get(
  '/fees/student/:studentId/ledger',
  authenticateToken,
  advancedAccountingController.getStudentFeeLedger
);

router.get(
  '/accountant/transactions',
  authenticateToken,
  authorizeRole(ROLES.ACCOUNTANT, ROLES.PRINCIPAL, ROLES.CHAIRMAN, ROLES.SUPER_ADMIN),
  advancedAccountingController.getAllTransactions
);

router.get(
  '/accountant/reports',
  authenticateToken,
  authorizeRole(ROLES.ACCOUNTANT, ROLES.PRINCIPAL, ROLES.CHAIRMAN, ROLES.SUPER_ADMIN),
  advancedAccountingController.getFinancialReports
);

// ==========================================
// 4. OFFLINE UTR PAYMENTS & PROOFS
// ==========================================
router.post(
  '/payments/offline/submit',
  authenticateToken,
  advancedAccountingController.submitOfflinePayment
);

router.get(
  '/payments/offline/submissions',
  authenticateToken,
  authorizeRole(ROLES.ACCOUNTANT, ROLES.PRINCIPAL, ROLES.CHAIRMAN, ROLES.SUPER_ADMIN),
  advancedAccountingController.getOfflineSubmissions
);

router.post(
  '/payments/offline/:id/verify',
  authenticateToken,
  authorizeRole(ROLES.ACCOUNTANT, ROLES.PRINCIPAL, ROLES.CHAIRMAN, ROLES.SUPER_ADMIN),
  advancedAccountingController.verifyOfflinePayment
);

router.post(
  '/payments/offline/:id/reject',
  authenticateToken,
  authorizeRole(ROLES.ACCOUNTANT, ROLES.PRINCIPAL, ROLES.CHAIRMAN, ROLES.SUPER_ADMIN),
  advancedAccountingController.rejectOfflinePayment
);

// ==========================================
// 5. OFFICIAL PAYMENT RECEIPTS
// ==========================================
router.get(
  '/receipts/:id',
  authenticateToken,
  authorizeRole(ROLES.STUDENT, ROLES.PARENT, ROLES.ACCOUNTANT, ROLES.PRINCIPAL, ROLES.CHAIRMAN, ROLES.SUPER_ADMIN),
  advancedAccountingController.getReceiptDetails
);

// ==========================================
// 6. FINANCIAL GOVERNANCE (CHAIRMAN & PRINCIPAL)
// ==========================================
router.get(
  '/chairman/finance/dashboard',
  authenticateToken,
  authorizeRole(ROLES.CHAIRMAN, ROLES.SUPER_ADMIN),
  advancedAccountingController.getChairmanOverview
);

router.get(
  '/principal/finance/dashboard',
  authenticateToken,
  authorizeRole(ROLES.PRINCIPAL, ROLES.CHAIRMAN, ROLES.SUPER_ADMIN),
  advancedAccountingController.getPrincipalOverview
);

export default router;
