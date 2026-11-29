/**
 * College Fee Management & Payment Controller
 * Module 05: REST API Request Handlers
 */

import { FeeService } from '../services/fee.service.js';
import { ApiResponse } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const feeController = {
  // 1. Fee Heads
  getFeeHeads: asyncHandler(async (req, res) => {
    const heads = await FeeService.getFeeHeads();
    return ApiResponse.success(res, heads, 'Fee heads retrieved successfully');
  }),

  createFeeHead: asyncHandler(async (req, res) => {
    const head = await FeeService.createFeeHead(req.body);
    return ApiResponse.created(res, head, 'Fee head created successfully');
  }),

  // 2. Fee Structures
  getFeeStructures: asyncHandler(async (req, res) => {
    const structures = await FeeService.getFeeStructures(req.query);
    return ApiResponse.success(res, structures, 'Fee structures retrieved successfully');
  }),

  getFeeStructureById: asyncHandler(async (req, res) => {
    const { id } = req.params;
    const structure = await FeeService.getFeeStructureById(id);
    return ApiResponse.success(res, structure, 'Fee structure details retrieved');
  }),

  createFeeStructure: asyncHandler(async (req, res) => {
    const structure = await FeeService.createFeeStructure(req.body);
    return ApiResponse.created(res, structure, 'Fee structure created successfully');
  }),

  // 3. Student Fee Accounts & Ledgers
  getStudentFeeAccount: asyncHandler(async (req, res) => {
    const { studentId } = req.params;
    const account = await FeeService.getStudentFeeAccount(studentId);
    return ApiResponse.success(res, account, 'Student fee account retrieved');
  }),

  assignFeeStructure: asyncHandler(async (req, res) => {
    const { studentId } = req.params;
    const { feeStructureId, ...options } = req.body;
    const creatorId = req.user?.userId || 'admin-001';
    const account = await FeeService.assignFeeStructureToStudent(studentId, feeStructureId, options, creatorId);
    return ApiResponse.created(res, account, 'Fee structure assigned to student account');
  }),

  getStudentLedger: asyncHandler(async (req, res) => {
    const { studentId } = req.params;
    const ledger = await FeeService.getStudentLedger(studentId);
    return ApiResponse.success(res, ledger, 'Student fee ledger retrieved');
  }),

  // 4. Scholarships & Concessions
  getScholarships: asyncHandler(async (req, res) => {
    const scholarships = await FeeService.getScholarships();
    return ApiResponse.success(res, scholarships, 'Scholarships retrieved successfully');
  }),

  applyConcession: asyncHandler(async (req, res) => {
    const { studentId } = req.params;
    const requesterId = req.user?.userId || 'accountant-001';
    const concession = await FeeService.applyStudentConcession(studentId, req.body, requesterId);
    return ApiResponse.created(res, concession, 'Concession request submitted for administrative approval');
  }),

  approveConcession: asyncHandler(async (req, res) => {
    const { id } = req.params;
    const approverId = req.user?.userId || 'principal-001';
    const concession = await FeeService.approveStudentConcession(id, approverId, req.body.comments);
    return ApiResponse.success(res, concession, 'Fee concession approved and credited to student account');
  }),

  rejectConcession: asyncHandler(async (req, res) => {
    const { id } = req.params;
    const rejectorId = req.user?.userId || 'principal-001';
    const concession = await FeeService.rejectStudentConcession(id, rejectorId, req.body.rejectionReason);
    return ApiResponse.success(res, concession, 'Fee concession request rejected');
  }),

  // 5. Razorpay Online Payments
  createRazorpayOrder: asyncHandler(async (req, res) => {
    const userId = req.user?.userId || 'student-portal-user';
    const orderData = await FeeService.createRazorpayOrder(req.body, userId);
    return ApiResponse.created(res, orderData, 'Razorpay payment order generated');
  }),

  verifyPayment: asyncHandler(async (req, res) => {
    const result = await FeeService.verifyAndRecordPayment(req.body);
    return ApiResponse.success(res, result, 'Payment cryptographically verified and recorded');
  }),

  processWebhook: asyncHandler(async (req, res) => {
    const signature = req.headers['x-razorpay-signature'];
    const rawBody = req.rawBody || JSON.stringify(req.body);
    const event = req.body?.event;
    const event_id = req.body?.payload?.payment?.entity?.id || req.headers['x-razorpay-event-id'] || `evt_${Date.now()}`;
    const result = await FeeService.processWebhookEvent({
      event,
      event_id,
      payload: req.body?.payload,
      signature,
      rawBody,
    });
    return ApiResponse.success(res, result, 'Webhook event processed idempotently');
  }),

  // 6. Offline Cashier Payments & Verification
  recordOfflinePayment: asyncHandler(async (req, res) => {
    const cashierId = req.user?.userId || 'cashier-001';
    const submission = await FeeService.recordOfflinePayment(req.body, cashierId);
    return ApiResponse.created(res, submission, 'Offline payment recorded for verification');
  }),

  getPendingOfflinePayments: asyncHandler(async (req, res) => {
    const pending = await FeeService.getPendingOfflinePayments();
    return ApiResponse.success(res, pending, 'Pending offline payments retrieved');
  }),

  verifyOfflinePayment: asyncHandler(async (req, res) => {
    const { id } = req.params;
    const verifierId = req.user?.userId || 'accountant-001';
    const result = await FeeService.verifyOfflinePayment(id, verifierId, req.body.comments);
    return ApiResponse.success(res, result, 'Offline payment verified and receipt generated');
  }),

  rejectOfflinePayment: asyncHandler(async (req, res) => {
    const { id } = req.params;
    const rejectorId = req.user?.userId || 'accountant-001';
    const result = await FeeService.rejectOfflinePayment(id, rejectorId, req.body.reason);
    return ApiResponse.success(res, result, 'Offline payment submission rejected');
  }),

  // 7. Receipts
  getReceiptById: asyncHandler(async (req, res) => {
    const { id } = req.params;
    const receipt = await FeeService.getReceiptById(id);
    return ApiResponse.success(res, receipt, 'Receipt details retrieved');
  }),

  getStudentReceipts: asyncHandler(async (req, res) => {
    const { studentId } = req.params;
    const receipts = await FeeService.getStudentReceipts(studentId);
    return ApiResponse.success(res, receipts, 'Student receipts retrieved');
  }),

  // 8. Refunds
  requestRefund: asyncHandler(async (req, res) => {
    const requesterId = req.user?.userId || 'accountant-001';
    const refund = await FeeService.requestRefund(req.body, requesterId);
    return ApiResponse.created(res, refund, 'Refund request logged for authorization');
  }),

  approveRefund: asyncHandler(async (req, res) => {
    const { id } = req.params;
    const approverId = req.user?.userId || 'principal-001';
    const refund = await FeeService.approveRefund(id, approverId, req.body.approvedAmount);
    return ApiResponse.success(res, refund, 'Refund approved and disbursed');
  }),

  // 9. Dashboard & Cross-Module Clearance
  getFinancialDashboard: asyncHandler(async (req, res) => {
    const dashboard = await FeeService.getExecutiveFinancialDashboard();
    return ApiResponse.success(res, dashboard, 'Executive financial dashboard metrics retrieved');
  }),

  getFeeClearanceStatus: asyncHandler(async (req, res) => {
    const { studentId } = req.params;
    const clearance = await FeeService.getStudentFeeClearanceStatus(studentId, req.query);
    return ApiResponse.success(res, clearance, 'Student examination fee clearance status evaluated');
  }),
};
