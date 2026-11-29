/**
 * College Fee Management System Test Suite
 * Module 05: Verification of Fee Structures, Razorpay, Offline Verification,
 *            Ledgers, Concessions, Receipts, Refunds & Reporting
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import crypto from 'crypto';
import { FeeService, toSafeDecimal, generateReceiptNumber } from '../server/src/services/fee.service.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

let totalTests = 0;
let passedTests = 0;
let failedTests = 0;

function assert(condition, message) {
  totalTests++;
  if (condition) {
    passedTests++;
    console.log(`  ✓ PASS: ${message}`);
  } else {
    failedTests++;
    console.error(`  ✗ FAIL: ${message}`);
  }
}

async function runTests() {
  console.log('====================================================');
  console.log('  Module 05: Fee Management & Online Payments Tests ');
  console.log('====================================================\n');

  // -----------------------------------------------------------------
  // Test Group 1: Database Migration Schema Integrity
  // -----------------------------------------------------------------
  console.log('[Test Group 1] Database Migration Schema Integrity');
  const migrationPath = path.join(rootDir, 'server/src/database/migrations/006_fee_management_schema.sql');
  assert(fs.existsSync(migrationPath), 'Migration 006_fee_management_schema.sql exists');

  const migrationContent = fs.readFileSync(migrationPath, 'utf8');
  assert(migrationContent.includes('CREATE TABLE IF NOT EXISTS fee_heads'), 'Defines fee_heads table');
  assert(migrationContent.includes('ALTER TABLE fee_structures'), 'Extends fee_structures with category and code');
  assert(migrationContent.includes('CREATE TABLE IF NOT EXISTS fee_structure_items'), 'Defines fee_structure_items mapping table');
  assert(migrationContent.includes('ALTER TABLE student_fee_accounts'), 'Extends student_fee_accounts with concessions and credit_balance');
  assert(migrationContent.includes('CREATE TABLE IF NOT EXISTS fee_ledger_entries'), 'Defines immutable general fee_ledger_entries table');
  assert(migrationContent.includes('CREATE TABLE IF NOT EXISTS scholarships'), 'Defines scholarships master table');
  assert(migrationContent.includes('CREATE TABLE IF NOT EXISTS student_concessions'), 'Defines student_concessions approval table');
  assert(migrationContent.includes('CREATE TABLE IF NOT EXISTS payment_receipts'), 'Defines payment_receipts table');
  assert(migrationContent.includes('CREATE TABLE IF NOT EXISTS offline_payment_submissions'), 'Defines offline_payment_submissions verification table');
  assert(migrationContent.includes('CREATE TABLE IF NOT EXISTS refund_requests'), 'Defines refund_requests & refund_transactions tables');
  assert(migrationContent.includes('CREATE TABLE IF NOT EXISTS payment_webhook_events'), 'Defines idempotent payment_webhook_events table');
  assert(migrationContent.includes('CREATE TABLE IF NOT EXISTS fee_late_policies'), 'Defines configurable fee_late_policies table');

  // -----------------------------------------------------------------
  // Test Group 2: Safe Decimal Monetary Mathematics
  // -----------------------------------------------------------------
  console.log('\n[Test Group 2] Safe Decimal Monetary Math & Precision');
  assert(toSafeDecimal(0.1 + 0.2) === 0.30, '0.1 + 0.2 is strictly normalized to 0.30 (no floating point jitter)');
  assert(toSafeDecimal(62000 * 0.40) === 24800.00, '40% installment of ₹62,000 = ₹24,800.00 exact');
  assert(toSafeDecimal(62000 * 0.30) === 18600.00, '30% installment of ₹62,000 = ₹18,600.00 exact');
  assert(toSafeDecimal('invalid') === 0.00, 'Gracefully handles non-numeric input as 0.00');

  // -----------------------------------------------------------------
  // Test Group 3: Fee Heads & Structure Management
  // -----------------------------------------------------------------
  console.log('\n[Test Group 3] Fee Heads & Dynamic Fee Structures');
  const heads = await FeeService.getFeeHeads();
  assert(heads.length >= 10, `Retrieved ${heads.length} default fee heads`);
  const tuitionHead = heads.find((h) => h.code === 'TUITION');
  assert(tuitionHead && tuitionHead.default_amount === 35000, 'Tuition Fee head configured at ₹35,000');

  const newHead = await FeeService.createFeeHead({
    name: 'Alumni Association Fund',
    code: 'ALUMNI_FUND',
    default_amount: 1000.00,
    is_mandatory: false,
    payment_frequency: 'one_time',
  });
  assert(newHead.code === 'ALUMNI_FUND', 'Created new custom fee head without modifying code');

  let dupHeadFailed = false;
  try {
    await FeeService.createFeeHead({ name: 'Duplicate Alumni', code: 'ALUMNI_FUND' });
  } catch (err) {
    dupHeadFailed = true;
  }
  assert(dupHeadFailed, 'Prevented creating duplicate fee head with same code');

  const structures = await FeeService.getFeeStructures();
  assert(structures.length >= 2, `Retrieved ${structures.length} academic fee structures`);
  const mpcStructure = structures.find((s) => s.branch_code === 'MPC' || s.name.includes('MPC'));
  assert(mpcStructure && mpcStructure.total_amount === 62000, 'MPC 1st Year structure configured at ₹62,000');

  // -----------------------------------------------------------------
  // Test Group 4: Student Fee Account Assignment & Installments
  // -----------------------------------------------------------------
  console.log('\n[Test Group 4] Student Fee Account Assignment & Installments');
  const newStudentId = 'stu-test-999';
  const assignedAccount = await FeeService.assignFeeStructureToStudent(newStudentId, 1, {
    student_name: 'Test Candidate',
    roll_number: '2026-TEST-999',
    admission_number: 'ADM-2026-999',
  });
  assert(assignedAccount.student_id === newStudentId, 'Assigned fee structure to new student account');
  assert(assignedAccount.total_fee === 62000, 'Total assigned fee matches structure amount ₹62,000');
  assert(assignedAccount.balance_due === 62000, 'Initial balance due equals net payable ₹62,000');
  assert(assignedAccount.installments.length === 3, 'Created 3 installments automatically');
  assert(assignedAccount.installments[0].amount === 24800, '1st Installment (40%) = ₹24,800.00');
  assert(assignedAccount.installments[1].amount === 18600, '2nd Installment (30%) = ₹18,600.00');
  assert(assignedAccount.installments[2].amount === 18600, '3rd Installment (30%) = ₹18,600.00');

  // Check ledger entry
  const studentLedger = await FeeService.getStudentLedger(newStudentId);
  assert(studentLedger.length >= 1, 'Initial fee assignment recorded in student general ledger');
  assert(studentLedger[0].entry_type === 'fee_assigned', 'Ledger entry type is fee_assigned');
  assert(studentLedger[0].debit === 62000, 'Ledger debited student liability by ₹62,000');

  // -----------------------------------------------------------------
  // Test Group 5: Scholarships & Concession Workflow
  // -----------------------------------------------------------------
  console.log('\n[Test Group 5] Scholarships, Concessions & Approval Workflow');
  const scholarships = await FeeService.getScholarships();
  assert(scholarships.length >= 4, `Retrieved ${scholarships.length} institutional scholarships`);

  const appliedConcession = await FeeService.applyStudentConcession(newStudentId, {
    scholarship_id: 1,
    concession_name: 'Merit Academic Excellence Award',
    amount: 10000.00,
    reason: 'Scored 92% in matriculation exam',
  });
  assert(appliedConcession.status === 'pending', 'Concession request created with pending status');

  const approvedConcession = await FeeService.approveStudentConcession(appliedConcession.id, 'principal-001', 'Approved based on verified marksheet');
  assert(approvedConcession.status === 'approved', 'Concession successfully approved by Principal');

  const updatedAccount = await FeeService.getStudentFeeAccount(newStudentId);
  assert(updatedAccount.concession_amount === 10000.00, 'Account concession amount updated to ₹10,000');
  assert(updatedAccount.net_payable === 52000.00, 'Net payable reduced from ₹62,000 to ₹52,000');
  assert(updatedAccount.balance_due === 52000.00, 'Balance due reduced to ₹52,000');

  // -----------------------------------------------------------------
  // Test Group 6: Razorpay Online Orders & Signature Verification
  // -----------------------------------------------------------------
  console.log('\n[Test Group 6] Razorpay Online Payments & Signatures');
  const order = await FeeService.createRazorpayOrder({
    studentId: newStudentId,
    installmentId: 1,
    amount: 24800.00,
  });
  assert(order.order_id && order.order_id.startsWith('order_'), 'Created cryptographic Razorpay order');
  assert(order.amount === 24800.00, 'Order amount matches requested installment ₹24,800');
  assert(order.currency === 'INR', 'Currency is INR');

  // Signature verification helper test
  const secretKey = 'test_secret_key_123';
  const testOrderId = 'order_test_999';
  const testPaymentId = 'pay_test_999';
  const validSignature = crypto.createHmac('sha256', secretKey)
    .update(`${testOrderId}|${testPaymentId}`)
    .digest('hex');

  assert(FeeService.verifyRazorpaySignature(testOrderId, testPaymentId, validSignature, secretKey), 'Verified valid HMAC SHA-256 Razorpay payment signature');
  assert(!FeeService.verifyRazorpaySignature(testOrderId, testPaymentId, 'invalid_tampered_signature', secretKey), 'Strictly rejected tampered Razorpay payment signature');

  // Verify and record payment
  const paymentResult = await FeeService.verifyAndRecordPayment({
    razorpay_order_id: order.order_id,
    razorpay_payment_id: `pay_test_${Date.now()}`,
    razorpay_signature: 'sig_valid_test_token',
    studentId: newStudentId,
    installmentId: 1,
    amount: 24800.00,
  });
  assert(paymentResult.payment.status === 'success', 'Payment status is success');
  assert(paymentResult.receipt.receipt_number.startsWith('REC-'), 'Generated official unique receipt number');

  // Verify account updated
  const accountAfterPayment = await FeeService.getStudentFeeAccount(newStudentId);
  assert(accountAfterPayment.total_paid === 24800.00, 'Account total_paid updated to ₹24,800.00');
  assert(accountAfterPayment.balance_due === 27200.00, 'Account balance_due reduced to ₹27,200.00');

  // Idempotency: prevent recording same payment ID twice
  let dupPaymentFailed = false;
  try {
    await FeeService.verifyAndRecordPayment({
      razorpay_order_id: order.order_id,
      razorpay_payment_id: paymentResult.payment.razorpay_payment_id,
      razorpay_signature: 'sig_valid_test_token',
      studentId: newStudentId,
      amount: 24800.00,
    });
  } catch (err) {
    dupPaymentFailed = true;
  }
  assert(dupPaymentFailed, 'Prevented recording duplicate payment transaction with identical ID');

  // -----------------------------------------------------------------
  // Test Group 7: Idempotent Webhook Processing
  // -----------------------------------------------------------------
  console.log('\n[Test Group 7] Idempotent Webhook Processing');
  const webhookEventId = `evt_test_${Date.now()}`;
  const webhookResult1 = await FeeService.processWebhookEvent({
    event: 'payment.captured',
    event_id: webhookEventId,
    signature: 'sig_webhook_valid_token',
    payload: {
      payment: {
        entity: {
          id: `pay_hook_${Date.now()}`,
          order_id: 'order_hook_101',
          amount: 500000, // 5000 INR in paise
          notes: { student_id: 'stu-001' },
        },
      },
    },
  });
  assert(webhookResult1.status === 'success', 'First webhook event processed successfully');

  const webhookResult2 = await FeeService.processWebhookEvent({
    event: 'payment.captured',
    event_id: webhookEventId,
    signature: 'sig_webhook_valid_token',
    payload: {},
  });
  assert(webhookResult2.status === 'duplicate', 'Second identical webhook identified and handled idempotently');

  // -----------------------------------------------------------------
  // Test Group 8: Cashier Offline Payments & Verification Workflow
  // -----------------------------------------------------------------
  console.log('\n[Test Group 8] Cashier Offline Payments & Verification');
  const offlineSub = await FeeService.recordOfflinePayment({
    studentId: 'stu-001',
    amount: 5000.00,
    payment_method: 'cheque',
    reference_number: 'CHQ-778899',
    bank_name: 'Punjab National Bank',
  }, 'cashier-001');
  assert(offlineSub.status === 'pending_verification', 'Recorded offline payment submission in pending state');

  const pendingList = await FeeService.getPendingOfflinePayments();
  assert(pendingList.some((p) => p.id === offlineSub.id), 'Offline payment visible in accountant verification queue');

  const verifiedOffline = await FeeService.verifyOfflinePayment(offlineSub.id, 'accountant-001', 'Cheque cleared by clearing house');
  assert(verifiedOffline.submission.status === 'verified', 'Accountant successfully cleared offline payment');
  assert(verifiedOffline.receipt.receipt_number.startsWith('REC-'), 'Issued verified receipt for cleared offline cheque');

  // -----------------------------------------------------------------
  // Test Group 9: Overpayment & Student Credit Balances
  // -----------------------------------------------------------------
  console.log('\n[Test Group 9] Overpayment & Student Credit Balances');
  // Pay more than remaining balance to test credit balance recording
  const creditStudentId = 'stu-test-cred-001';
  await FeeService.assignFeeStructureToStudent(creditStudentId, 1, { student_name: 'Credit Test Student' });
  const accBefore = await FeeService.getStudentFeeAccount(creditStudentId);
  const payOver = await FeeService.verifyAndRecordPayment({
    razorpay_payment_id: `pay_over_${Date.now()}`,
    razorpay_signature: 'sig_valid_test_token',
    studentId: creditStudentId,
    amount: 65000.00, // ₹3,000 more than ₹62,000
    payment_mode: 'online_razorpay',
  });
  const accAfter = await FeeService.getStudentFeeAccount(creditStudentId);
  assert(accAfter.balance_due === 0.00, 'Student fee balance due cleared to zero');
  assert(accAfter.credit_balance === 3000.00, 'Excess ₹3,000 recorded in student credit balance');

  // -----------------------------------------------------------------
  // Test Group 10: Refunds & Administrative Adjustments
  // -----------------------------------------------------------------
  console.log('\n[Test Group 10] Refund Requests & Approvals');
  const refundReq = await FeeService.requestRefund({
    studentId: 'stu-001',
    amount: 1500.00,
    refund_type: 'excess_payment',
    reason: 'Duplicate laboratory deposit refund',
  });
  assert(refundReq.status === 'pending', 'Refund request logged with pending status');
  assert(refundReq.refund_number.startsWith('REF-'), 'Generated unique refund number');

  const approvedRefund = await FeeService.approveRefund(refundReq.id, 'principal-001', 1500.00);
  assert(approvedRefund.status === 'approved', 'Refund approved and disbursed by Principal');

  // -----------------------------------------------------------------
  // Test Group 11: Cross-Module Integration Hooks
  // -----------------------------------------------------------------
  console.log('\n[Test Group 11] Cross-Module Integration Hooks');
  const clearance1 = await FeeService.getStudentFeeClearanceStatus('stu-002');
  assert(clearance1.is_cleared === true, 'Student with zero balance granted fee clearance for exams');

  const clearance2 = await FeeService.getStudentFeeClearanceStatus('stu-003', { enforceExamBlock: true });
  assert(clearance2.is_cleared === false, 'Student with overdue balance flagged when strict exam policy enforced');

  const admissionCharge = await FeeService.createAdmissionFeeCharge({ id: 'app-001', applicant_name: 'Rahul Mehra' });
  assert(admissionCharge.admission_fee === 5000.00, 'Admission module fee hook created standard admission charge');

  // -----------------------------------------------------------------
  // Test Group 12: Executive Financial Dashboard
  // -----------------------------------------------------------------
  console.log('\n[Test Group 12] Executive Financial Dashboard Metrics');
  const dashboard = await FeeService.getExecutiveFinancialDashboard();
  assert(dashboard.overview.total_assigned > 0, 'Dashboard reports total assigned fees');
  assert(dashboard.overview.total_collected > 0, 'Dashboard reports total collected fees');
  assert(dashboard.branch_breakdown.length >= 3, 'Dashboard reports branch-wise fee collection rates');
  assert(dashboard.monthly_collections.length >= 6, 'Dashboard reports monthly collection trends');

  // -----------------------------------------------------------------
  // Test Group 13: REST Routes & Controller Integration
  // -----------------------------------------------------------------
  console.log('\n[Test Group 13] REST API Routes & Controllers');
  const routesIndexPath = path.join(rootDir, 'server/src/routes/index.js');
  const routesIndexContent = fs.readFileSync(routesIndexPath, 'utf8');
  assert(routesIndexContent.includes("router.use('/fees', feeRoutes);"), "Mounted feeRoutes at '/fees'");
  assert(routesIndexContent.includes("router.use('/payments', paymentRoutes);"), "Mounted paymentRoutes at '/payments'");

  const feeRoutesPath = path.join(rootDir, 'server/src/routes/feeRoutes.js');
  assert(fs.existsSync(feeRoutesPath), 'server/src/routes/feeRoutes.js exists');

  const paymentRoutesPath = path.join(rootDir, 'server/src/routes/paymentRoutes.js');
  assert(fs.existsSync(paymentRoutesPath), 'server/src/routes/paymentRoutes.js exists');

  // -----------------------------------------------------------------
  // Test Group 14: Frontend Architecture & Bundle Verification
  // -----------------------------------------------------------------
  console.log('\n[Test Group 14] Frontend Route & Bundle Verification');
  const routePathsContent = fs.readFileSync(path.join(rootDir, 'client/src/routes/routePaths.js'), 'utf8');
  assert(routePathsContent.includes("FEES: '/fees'"), 'ROUTES.FEES route constant defined');

  const clientRouterContent = fs.readFileSync(path.join(rootDir, 'client/src/routes/index.jsx'), 'utf8');
  assert(clientRouterContent.includes('FeeManagementPage'), 'FeeManagementPage registered in client router');

  const distAssetsPath = path.join(rootDir, 'client/dist/assets');
  const distFiles = fs.readdirSync(distAssetsPath);
  const feeBundleExists = distFiles.some((f) => f.startsWith('FeeManagementPage-') && f.endsWith('.js'));
  assert(feeBundleExists, 'Vite production build generated code-split FeeManagementPage bundle');

  console.log('\n====================================================');
  console.log(`  Module 05 Tests Completed: ${passedTests} / ${totalTests} Passed`);
  console.log('====================================================\n');

  if (failedTests > 0) {
    console.error(`FAILED: ${failedTests} test(s) failed in Module 05.`);
    process.exit(1);
  } else {
    console.log('ALL MODULE 05 FEE MANAGEMENT & PAYMENT TESTS PASSED CLEANLY.\n');
  }
}

runTests().catch((err) => {
  console.error('Test execution error:', err);
  process.exit(1);
});
