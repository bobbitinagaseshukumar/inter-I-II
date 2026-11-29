/**
 * Fee Management REST API Routes
 * Module 05: Structures, Accounts, Concessions, Receipts, Refunds & Clearance
 */

import { Router } from 'express';
import { feeController } from '../controllers/feeController.js';

const router = Router();

// Fee Heads
router.get('/heads', feeController.getFeeHeads);
router.post('/heads', feeController.createFeeHead);

// Fee Structures
router.get('/structures', feeController.getFeeStructures);
router.post('/structures', feeController.createFeeStructure);
router.get('/structures/:id', feeController.getFeeStructureById);

// Student Fee Accounts & Ledgers
router.get('/students/:studentId', feeController.getStudentFeeAccount);
router.post('/students/:studentId/assign', feeController.assignFeeStructure);
router.get('/students/:studentId/ledger', feeController.getStudentLedger);
router.get('/students/:studentId/clearance', feeController.getFeeClearanceStatus);

// Scholarships & Concessions
router.get('/scholarships', feeController.getScholarships);
router.post('/students/:studentId/concessions', feeController.applyConcession);
router.post('/concessions', feeController.applyConcession);
router.post('/concessions/:id/approve', feeController.approveConcession);
router.post('/concessions/:id/reject', feeController.rejectConcession);

// Receipts & Verification
router.get('/receipts/:id', feeController.getReceiptById);
router.get('/students/:studentId/receipts', feeController.getStudentReceipts);

// Refunds
router.post('/refunds', feeController.requestRefund);
router.get('/refunds', feeController.getFinancialDashboard);
router.post('/refunds/:id/approve', feeController.approveRefund);

// Financial Dashboard & Reporting
router.get('/dashboard', feeController.getFinancialDashboard);
router.get('/reports/collection', feeController.getFinancialDashboard);

export default router;
