/**
 * Comprehensive Automated Verification Suite for:
 * Module 15: Advanced College Fee Collection, Student-Wise Ledger,
 *            Section-Wise Fees, Accountant Controls, Cash & Online
 *            Payments, UTR Verification, Receipts & Chairman Financial Control
 */

import http from 'http';
import jwt from '../server/node_modules/jsonwebtoken/index.js';
import dotenv from '../server/node_modules/dotenv/lib/main.js';

dotenv.config({ path: 'server/.env' });

const JWT_SECRET = process.env.JWT_SECRET || 'production_ready_dev_secret_jwt_key_2026_for_intermediate_college';
const PORT = 5000;

function request(options, postData = null) {
  return new Promise((resolve, reject) => {
    const req = http.request({ ...options, hostname: '127.0.0.1', port: PORT }, (res) => {
      let data = '';
      res.on('data', (chunk) => { data += chunk; });
      res.on('end', () => {
        try {
          const parsed = JSON.parse(data);
          resolve({ status: res.statusCode, data: parsed });
        } catch {
          resolve({ status: res.statusCode, raw: data });
        }
      });
    });

    req.on('error', reject);

    if (postData) {
      req.write(typeof postData === 'string' ? postData : JSON.stringify(postData));
    }
    req.end();
  });
}

let passed = 0;
let failed = 0;

function assert(condition, message) {
  if (condition) {
    console.log(`  ✓ PASS: ${message}`);
    passed++;
  } else {
    console.error(`  ✗ FAIL: ${message}`);
    failed++;
  }
}

async function runTests() {
  console.log('\n===============================================================');
  console.log('   RUNNING MODULE 15 ADVANCED FEE ACCOUNTING TEST SUITE');
  console.log('===============================================================\n');

  try {
    // 1. GENERATE AUTH TOKENS
    console.log('--- 1. Generating Role Tokens (Chairman, Principal, Accountant, Parent) ---');
    const chairmanToken = jwt.sign(
      { userId: 'f8d1e2a3-0000-4000-a000-000000000000', id: 'f8d1e2a3-0000-4000-a000-000000000000', role: 'chairman', email: 'chairman@intercollege.edu' },
      JWT_SECRET,
      { expiresIn: '1h' }
    );
    const principalToken = jwt.sign(
      { userId: 'f8d1e2a3-0000-4000-a000-000000000001', id: 'f8d1e2a3-0000-4000-a000-000000000001', role: 'principal', email: 'principal@intercollege.edu' },
      JWT_SECRET,
      { expiresIn: '1h' }
    );
    const accountantToken = jwt.sign(
      { userId: 'f8d1e2a3-0000-4000-a000-000000000007', id: 'f8d1e2a3-0000-4000-a000-000000000007', role: 'accountant', email: 'accountant@intercollege.edu' },
      JWT_SECRET,
      { expiresIn: '1h' }
    );
    const parentToken = jwt.sign(
      { userId: 'be8971f5-c9f1-4af5-a6cb-aa3d94142575', id: 'be8971f5-c9f1-4af5-a6cb-aa3d94142575', role: 'parent', email: 'suresh.varma@parent.edu' },
      JWT_SECRET,
      { expiresIn: '1h' }
    );

    assert(Boolean(chairmanToken && accountantToken), 'Auth tokens generated successfully');

    // 2. ACCOUNTANT DASHBOARD
    console.log('\n--- 2. Testing Accountant Dashboard & Live Metrics ---');
    const accDashRes = await request({
      path: '/api/v1/accountant/dashboard',
      method: 'GET',
      headers: { Authorization: `Bearer ${accountantToken}` },
    });

    assert(accDashRes.status === 200, 'Accountant dashboard returns HTTP 200');
    assert(accDashRes.data?.success === true, 'Dashboard envelope success is true');
    assert(accDashRes.data?.data?.todayCollection !== undefined, "Today's collection metric present");
    assert(accDashRes.data?.data?.totalOutstanding !== undefined, 'Total outstanding metric present');
    assert(accDashRes.data?.data?.pendingCashReconciliation !== undefined, 'Cash-in-hand reconciliation metric present');

    // 3. SEARCH STUDENTS FOR FEE
    console.log('\n--- 3. Testing Student Search for Fee Ledgers ---');
    const searchRes = await request({
      path: '/api/v1/accountant/students?limit=10',
      method: 'GET',
      headers: { Authorization: `Bearer ${accountantToken}` },
    });

    assert(searchRes.status === 200, 'Student search returns HTTP 200');
    assert(Array.isArray(searchRes.data?.data?.students), 'Students list array returned');
    const testStudent = searchRes.data?.data?.students?.[0];
    assert(Boolean(testStudent?.id), `Found active student for testing (${testStudent?.admission_number || 'STU-001'})`);

    const studentId = testStudent?.id;

    // 4. PRINCIPAL ADMISSION FEE NEGOTIATION
    console.log('\n--- 4. Testing Principal Admission Fee Negotiation & Versioning ---');
    const agreementRes = await request({
      path: '/api/v1/fees/admission-agreement',
      method: 'POST',
      headers: {
        Authorization: `Bearer ${principalToken}`,
        'Content-Type': 'application/json',
      },
    }, {
      studentId,
      originalFeeAmount: 50000,
      concessionAmount: 8000,
      concessionReason: 'Merit Academic Excellence Waiver',
      finalAgreedAmount: 42000,
      installments: [
        { name: 'Admission Term 1', amount: 20000, due_date: '2026-06-30' },
        { name: 'Term 2', amount: 12000, due_date: '2026-10-31' },
        { name: 'Term 3', amount: 10000, due_date: '2027-01-31' },
      ],
      specialTerms: 'Agreed with parents during admissions interview',
      parentEmail: 'parent.test@intercollege.edu',
    });

    assert(agreementRes.status === 201, 'Fee agreement creation returns HTTP 201');
    assert(Number(agreementRes.data?.data?.final_agreed_amount) === 42000, 'Final agreed fee is ₹42,000');
    assert(agreementRes.data?.data?.version === 1 || agreementRes.data?.data?.version >= 1, 'Agreement version recorded');

    // Test agreement retrieval
    const getAgRes = await request({
      path: `/api/v1/fees/student/${studentId}/agreement`,
      method: 'GET',
      headers: { Authorization: `Bearer ${principalToken}` },
    });
    assert(getAgRes.status === 200, 'Student agreement retrieved successfully');

    // 5. SECTION-WISE DYNAMIC FEE ASSIGNMENT PREVIEW & CREATION
    console.log('\n--- 5. Testing Dynamic Fee Creation & Section-Wise Assignment ---');
    const previewRes = await request({
      path: '/api/v1/fees/section-preview',
      method: 'POST',
      headers: {
        Authorization: `Bearer ${principalToken}`,
        'Content-Type': 'application/json',
      },
    }, {
      feeHeadId: 1, // Tuition
      branchId: 1,
      yearId: 1,
      sectionId: 1,
      amountPerStudent: 500,
    });

    assert(previewRes.status === 200, 'Section fee assignment preview returns HTTP 200');
    assert(previewRes.data?.data?.eligibleStudentsCount !== undefined, 'Cohort eligible students count calculated');

    const assignRes = await request({
      path: '/api/v1/fees/section-assignments',
      method: 'POST',
      headers: {
        Authorization: `Bearer ${principalToken}`,
        'Content-Type': 'application/json',
      },
    }, {
      feeHeadId: 2, // Admission fee or specific head
      branchId: 1,
      yearId: 1,
      sectionId: 1,
      amountPerStudent: 1000,
      dueDate: '2026-09-30',
      remarks: 'Automated test section assignment',
    });

    assert(assignRes.status === 201, 'Section fee assignment returns HTTP 201');
    assert(assignRes.data?.data?.createdChargesCount !== undefined, 'Student charge records created');

    // 6. STUDENT-WISE PERMANENT FEE LEDGER
    console.log('\n--- 6. Testing Student-Wise Permanent Signed Fee Ledger ---');
    const ledgerRes = await request({
      path: `/api/v1/fees/student/${studentId}/ledger`,
      method: 'GET',
      headers: { Authorization: `Bearer ${accountantToken}` },
    });

    assert(ledgerRes.status === 200, 'Student fee ledger returns HTTP 200');
    assert(ledgerRes.data?.data?.account !== null, 'Student fee account retrieved');
    assert(Array.isArray(ledgerRes.data?.data?.charges), 'Itemized fee charges present');
    assert(Array.isArray(ledgerRes.data?.data?.ledgerEntries), 'Chronological ledger entries present');

    const initialBalance = Number(ledgerRes.data?.data?.account?.balance_due || 0);

    // 7. PARENT OFFLINE UTR SUBMISSION & MANDATORY PROOFS
    console.log('\n--- 7. Testing Parent Offline UTR Payment Submission ---');
    const testUtr = `UTR-${Date.now().toString(36).toUpperCase()}`;

    // Should fail without UTR
    const invalidUtrRes = await request({
      path: '/api/v1/payments/offline/submit',
      method: 'POST',
      headers: {
        Authorization: `Bearer ${parentToken}`,
        'Content-Type': 'application/json',
      },
    }, {
      studentId,
      amount: 5000,
      paymentMethod: 'upi',
      referenceNumber: '', // missing
      proofImageUrl: 'https://storage.intercollege.edu/proof.jpg',
    });
    assert(invalidUtrRes.status === 400, 'Submitting without UTR is rejected (HTTP 400)');

    // Valid submission
    const validUtrRes = await request({
      path: '/api/v1/payments/offline/submit',
      method: 'POST',
      headers: {
        Authorization: `Bearer ${parentToken}`,
        'Content-Type': 'application/json',
      },
    }, {
      studentId,
      amount: 5000,
      paymentMethod: 'upi',
      referenceNumber: testUtr,
      proofImageUrl: 'https://storage.intercollege.edu/proof-sample.jpg',
      notes: 'Parent GPay transfer for Term 1',
    });

    assert(validUtrRes.status === 201, 'Valid UTR submission returns HTTP 201');
    assert(validUtrRes.data?.data?.status === 'pending_verification', 'Submission status is pending_verification');

    const submissionId = validUtrRes.data?.data?.id;

    // Verify student balance remains unchanged while pending
    const checkPendingLedger = await request({
      path: `/api/v1/fees/student/${studentId}/ledger`,
      method: 'GET',
      headers: { Authorization: `Bearer ${accountantToken}` },
    });
    assert(
      Number(checkPendingLedger.data?.data?.account?.balance_due) === initialBalance,
      'Student outstanding balance remains strictly UNCHANGED while UTR is pending'
    );

    // 8. ACCOUNTANT UTR VERIFICATION WORKFLOW
    console.log('\n--- 8. Testing Accountant UTR Verification & Ledger Credit ---');
    const verifyUtrRes = await request({
      path: `/api/v1/payments/offline/${submissionId}/verify`,
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accountantToken}`,
        'Content-Type': 'application/json',
      },
    }, {
      notes: 'Verified against college bank statement',
    });

    assert(verifyUtrRes.status === 200, 'Accountant UTR verification returns HTTP 200');
    assert(verifyUtrRes.data?.data?.receipt?.receipt_number !== undefined, 'Official receipt generated on verification');

    const verifiedReceiptNo = verifyUtrRes.data?.data?.receipt?.receipt_number;

    // Verify student balance decreased
    const checkVerifiedLedger = await request({
      path: `/api/v1/fees/student/${studentId}/ledger`,
      method: 'GET',
      headers: { Authorization: `Bearer ${accountantToken}` },
    });
    const newBalance = Number(checkVerifiedLedger.data?.data?.account?.balance_due);
    assert(newBalance === initialBalance - 5000, `Student balance accurately decreased by ₹5,000 (New balance: ₹${newBalance})`);

    // 9. REJECTION WORKFLOW TEST
    console.log('\n--- 9. Testing UTR Rejection Workflow ---');
    const rejUtr = `UTR-REJ-${Date.now().toString(36).toUpperCase()}`;
    const rejSubRes = await request({
      path: '/api/v1/payments/offline/submit',
      method: 'POST',
      headers: {
        Authorization: `Bearer ${parentToken}`,
        'Content-Type': 'application/json',
      },
    }, {
      studentId,
      amount: 3000,
      paymentMethod: 'upi',
      referenceNumber: rejUtr,
      proofImageUrl: 'https://storage.intercollege.edu/fake-proof.jpg',
    });

    const rejSubId = rejSubRes.data?.data?.id;
    const rejectActionRes = await request({
      path: `/api/v1/payments/offline/${rejSubId}/reject`,
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accountantToken}`,
        'Content-Type': 'application/json',
      },
    }, {
      rejectionReason: 'UTR not reflected in bank account statement after 48 hours',
    });

    assert(rejectActionRes.status === 200, 'Rejection action returns HTTP 200');
    assert(rejectActionRes.data?.data?.status === 'rejected', 'Submission marked as rejected');

    // 10. ACCOUNTANT CASH COLLECTION & CASH REGISTER
    console.log('\n--- 10. Testing Accountant Physical Cash Collection Counter ---');
    const cashRes = await request({
      path: '/api/v1/accountant/cash-collection',
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accountantToken}`,
        'Content-Type': 'application/json',
      },
    }, {
      studentId,
      amount: 2000,
      payerName: 'Parent Suresh Kumar',
      remarks: 'Counter physical cash payment',
    });

    assert(cashRes.status === 201, 'Cash payment collection returns HTTP 201');
    assert(cashRes.data?.data?.payment?.payment_method === 'cash', 'Payment method is recorded as cash');
    assert(Boolean(cashRes.data?.data?.receipt?.receipt_number), 'Cash receipt generated');

    // 11. CASH REGISTER & BANK REMITTANCE
    console.log('\n--- 11. Testing Cash Register & Bank Deposit Recording ---');
    const regRes = await request({
      path: '/api/v1/accountant/cash-register',
      method: 'GET',
      headers: { Authorization: `Bearer ${accountantToken}` },
    });

    assert(regRes.status === 200, 'Cash register session returns HTTP 200');
    assert(Number(regRes.data?.data?.closing_balance) >= 2000, 'Cash in hand reflects received cash');

    const regId = regRes.data?.data?.id;

    // Record bank deposit
    const depRes = await request({
      path: '/api/v1/accountant/cash-deposits',
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accountantToken}`,
        'Content-Type': 'application/json',
      },
    }, {
      cashRegisterId: regId,
      bankName: 'State Bank of India',
      bankAccountNumber: '38920194821',
      depositSlipNumber: 'SLIP-SBI-001',
      amount: 1000,
      notes: 'Accountant evening cash remittance',
    });

    assert(depRes.status === 201, 'Cash deposit recording returns HTTP 201');
    assert(depRes.data?.data?.reconciliation_status === 'completed', 'Remittance marked completed');

    // 12. RECEIPT VERIFICATION & DETAILS
    console.log('\n--- 12. Testing Receipt Retrieval & Details ---');
    const recRes = await request({
      path: `/api/v1/receipts/${verifiedReceiptNo}`,
      method: 'GET',
    });

    assert(recRes.status === 200, 'Receipt retrieved by unique receipt number');
    assert(Number(recRes.data?.data?.amount_paid) === 5000, 'Receipt amount matches verified transaction');

    // 13. CHAIRMAN FINANCIAL SUPERVISION OVERVIEW
    console.log('\n--- 13. Testing Chairman Financial Control Center ---');
    const chairRes = await request({
      path: '/api/v1/chairman/finance/dashboard',
      method: 'GET',
      headers: { Authorization: `Bearer ${chairmanToken}` },
    });

    assert(chairRes.status === 200, 'Chairman financial dashboard returns HTTP 200');
    assert(chairRes.data?.data?.totalFeesAssigned !== undefined, 'Total fees assigned aggregate present');
    assert(chairRes.data?.data?.totalFeesCollected !== undefined, 'Total fees collected aggregate present');
    assert(chairRes.data?.data?.cashInHandBalance !== undefined, 'Liquid cash in hand aggregate present');
    assert(Array.isArray(chairRes.data?.data?.branchBreakdown), 'Branch collection breakdown list present');

    // 14. CONFIGURABLE CUSTOM FINANCIAL FIELDS
    console.log('\n--- 14. Testing Accountant Custom Financial Fields ---');
    const fieldsRes = await request({
      path: '/api/v1/accountant/custom-fields',
      method: 'GET',
      headers: { Authorization: `Bearer ${accountantToken}` },
    });

    assert(fieldsRes.status === 200, 'Custom field definitions retrieved');
    assert(Array.isArray(fieldsRes.data?.data), 'Custom fields array returned');

    // Add new field
    const addFieldRes = await request({
      path: '/api/v1/accountant/custom-fields',
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accountantToken}`,
        'Content-Type': 'application/json',
      },
    }, {
      fieldKey: `audit_counter_ref_${Date.now()}`,
      fieldLabel: 'Audit Counter Reference',
      fieldType: 'text',
      isRequired: false,
    });

    assert(addFieldRes.status === 201, 'Custom financial field created successfully');

    console.log('\n===============================================================');
    console.log(`   TEST RESULTS: ${passed} PASSED | ${failed} FAILED`);
    console.log('===============================================================\n');

    if (failed > 0) {
      process.exit(1);
    } else {
      process.exit(0);
    }
  } catch (err) {
    console.error('Test execution failed with error:', err);
    process.exit(1);
  }
}

runTests();
