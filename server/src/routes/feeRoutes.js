/**
 * Fee Management REST API Routes
 * Module 05: Structures, Accounts, Concessions, Receipts, Refunds & Clearance
 */

import { Router } from 'express';
import { feeController } from '../controllers/feeController.js';
import { authenticateToken, authorizeRole } from '../middleware/auth.js';
import { enforceIdempotency } from '../middleware/idempotency.js';
import { ROLES } from '../config/roles.js';

const router = Router();

const requireFinanceAdmin = [
  authenticateToken,
  authorizeRole(ROLES.ACCOUNTANT, ROLES.PRINCIPAL, ROLES.CHAIRMAN, ROLES.SUPER_ADMIN),
];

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
