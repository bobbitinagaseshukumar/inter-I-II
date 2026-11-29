/**
 * Payment & Transaction Processing REST API Routes
 * Module 05: Razorpay Online & Cashier Offline Verification Pipeline
 */

import { Router } from 'express';
import { feeController } from '../controllers/feeController.js';

const router = Router();

// Razorpay Online Payments
router.post('/razorpay/create-order', feeController.createRazorpayOrder);
router.post('/razorpay/verify', feeController.verifyPayment);
router.post('/razorpay/webhook', feeController.processWebhook);
router.post('/verify', feeController.verifyPayment);

// Offline Payments & Cashier Verification
router.post('/offline', feeController.recordOfflinePayment);
router.get('/offline/pending', feeController.getPendingOfflinePayments);
router.post('/offline/:id/verify', feeController.verifyOfflinePayment);
router.post('/offline/:id/reject', feeController.rejectOfflinePayment);

// Payment Receipts
router.get('/:id', feeController.getReceiptById);

export default router;
