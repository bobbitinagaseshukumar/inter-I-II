/**
 * Payment & Transaction Processing REST API Routes
 * Module 05: Razorpay Online & Cashier Offline Verification Pipeline
 */

import { Router } from 'express';
import { feeController } from '../controllers/feeController.js';
import { authenticateToken, authorizeRole } from '../middleware/auth.js';
import { enforceIdempotency } from '../middleware/idempotency.js';
import { validateRequest } from '../middleware/validate.js';
import { offlinePaymentSchema } from '../validators/erp.schemas.js';
import { ROLES } from '../config/roles.js';

const router = Router();

const requireTreasuryReviewer = [
  authenticateToken,
  authorizeRole(ROLES.ACCOUNTANT, ROLES.PRINCIPAL, ROLES.CHAIRMAN, ROLES.SUPER_ADMIN),
];

// Razorpay Online Payments (idempotency-guarded)
router.post('/razorpay/create-order', authenticateToken, enforceIdempotency(), feeController.createRazorpayOrder);
router.post('/razorpay/verify', authenticateToken, enforceIdempotency(), feeController.verifyPayment);
router.post('/razorpay/webhook', feeController.processWebhook);
router.post('/verify', authenticateToken, enforceIdempotency(), feeController.verifyPayment);

// Offline Payments & Cashier Verification (RBAC + idempotency-guarded)
router.post('/offline', authenticateToken, enforceIdempotency(), validateRequest(offlinePaymentSchema), feeController.recordOfflinePayment);
router.get('/offline/pending', ...requireTreasuryReviewer, feeController.getPendingOfflinePayments);
router.post('/offline/:id/verify', ...requireTreasuryReviewer, enforceIdempotency(), feeController.verifyOfflinePayment);
router.post('/offline/:id/reject', ...requireTreasuryReviewer, feeController.rejectOfflinePayment);

// Payment Receipts
router.get('/:id', authenticateToken, feeController.getReceiptById);

export default router;
