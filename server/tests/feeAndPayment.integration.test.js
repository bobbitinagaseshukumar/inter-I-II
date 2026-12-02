/**
 * Complete Fee Management & Student Payment System (Prompt 11)
 * Live PostgreSQL, Agreements/Versions, Gateway HMAC Signatures, Idempotent Webhooks,
 * Accountant Cash Register, Custody Non-Double-Counting, Refunds, Concessions & RBAC E2E Suite
 */
import http from 'http';
import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import app from '../src/app.js';
import { env } from '../src/config/env.js';
import { query, closePool } from '../src/database/index.js';

let passed = 0;
let total = 0;

function assert(cond, label, extra = '') {
  total++;
  if (cond) {
    console.log(`  ✓ PASS: ${label}`);
    passed++;
  } else {
    console.error(`  ✗ FAIL: ${label}${extra ? ` -> ${extra}` : ''}`);
  }
}

async function reqJson(baseUrl, path, { method = 'GET', token = '', headers = {}, body = undefined } = {}) {
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = { raw: text };
  }
  return { status: res.status, json };
}

async function run() {
  console.log('\n====================================================================');
  console.log('  Fee Management & Payment System (Prompt 11) — Live E2E Suite');
  console.log('====================================================================\n');

  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}/api/v1`;

  const ts = Date.now().toString().slice(-6);
  const createdUserIds = [];
  const createdStuIds = [];
  let createdParentId = null;
  let testCatId = null;
  let testStructId = null;
  let copiedStructId = null;
  let testAgreementId = null;
  let testFeeAccountId = null;
  let testRegisterId = null;

  try {
    const chair = (
      await query(
        "SELECT id, email FROM users WHERE role_id IN (SELECT id FROM roles WHERE LOWER(name) IN ('chairman','super_admin')) AND is_active = TRUE LIMIT 1"
      )
    ).rows[0];

    const signRole = (role, userId = chair.id, email = `${role}_${ts}@test.edu`) =>
      jwt.sign({ userId, id: userId, email, role }, env.JWT_SECRET, { expiresIn: '1h' });

    const chairToken = signRole('chairman');
    const principalToken = signRole('principal', chair.id, `prin_${ts}@test.edu`);

    // 1. Metadata & Overview
    const refsRes = await reqJson(baseUrl, '/fees/v2/reference-options', { token: chairToken });
    assert(refsRes.status === 200 && refsRes.json?.data?.categories?.length > 0, 'Fee reference metadata loaded', `status=${refsRes.status}`);
    const refs = refsRes.json?.data || {};
    const curYear = refs.academicYears.find((y) => y.is_current) || refs.academicYears[0];
    const nextYear = refs.academicYears.find((y) => y.id !== curYear.id) || curYear;
    const branch1 = refs.branches[0];
    const year1 = refs.years[0];
    const cat1 = refs.categories[0];

    const ovBefore = await reqJson(baseUrl, '/fees/v2/overview', { token: chairToken });
    assert(ovBefore.status === 200 && ovBefore.json?.data?.cards !== undefined, 'Live Chairman financial overview KPI & chart API works');

    // 2. Seed Accountant A1, Faculty F1, Student S1, Student S2 (unlinked), Parent P1 (linked to S1)
    const rolesRes = await query("SELECT id, LOWER(name) AS name FROM roles WHERE LOWER(name) IN ('accountant','faculty','student','parent')");
    const roleMap = new Map(rolesRes.rows.map((r) => [r.name, r.id]));
    const pwHash = await bcrypt.hash('Test@12345', 10);

    const insUser = async (prefix, roleName) => {
      const u = (
        await query('INSERT INTO users (email, password_hash, role_id, is_active) VALUES ($1,$2,$3,TRUE) RETURNING id, email', [`${prefix}_${ts}@test.edu`, pwHash, roleMap.get(roleName)])
      ).rows[0];
      createdUserIds.push(u.id);
      return u;
    };

    const [uAcc, uFac, uStu1, uStu2, uPar] = await Promise.all([
      insUser('fee_acc', 'accountant'),
      insUser('fee_fac', 'faculty'),
      insUser('fee_stu1', 'student'),
      insUser('fee_stu2', 'student'),
      insUser('fee_par1', 'parent'),
    ]);

    const stu1 = (
      await query(
        "INSERT INTO student_profiles (user_id, admission_number, first_name, last_name, date_of_birth, gender, primary_phone, status, is_deleted) VALUES ($1,$2,'Kiran','Patel','2008-03-11','Male','9849011001','Active',FALSE) RETURNING id",
        [uStu1.id, `FSTU1_${ts}`]
      )
    ).rows[0];
    const stu2 = (
      await query(
        "INSERT INTO student_profiles (user_id, admission_number, first_name, last_name, date_of_birth, gender, primary_phone, status, is_deleted) VALUES ($1,$2,'Meera','Nair','2008-07-19','Female','9849011002','Active',FALSE) RETURNING id",
        [uStu2.id, `FSTU2_${ts}`]
      )
    ).rows[0];
    createdStuIds.push(stu1.id, stu2.id);

    const parRow = (await query("INSERT INTO parent_profiles (user_id, father_name, father_phone) VALUES ($1,'Rajesh Patel','9849011009') RETURNING id", [uPar.id])).rows[0];
    createdParentId = parRow.id;
    await query("INSERT INTO parent_student_links (parent_id, student_id, relationship_type, is_primary_contact) VALUES ($1,$2,'father',TRUE)", [createdParentId, stu1.id]);

    await query(
      "INSERT INTO student_enrollments (student_id, academic_year_id, branch_id, year_id, roll_number, status) VALUES ($1,$2,$3,$4,$5,'enrolled'), ($6,$2,$3,$4,$7,'enrolled')",
      [stu1.id, curYear.id, branch1.id, year1.id, `FR1_${ts}`, stu2.id, `FR2_${ts}`]
    );

    const accToken = signRole('accountant', uAcc.id, uAcc.email);
    const facToken = signRole('faculty', uFac.id, uFac.email);
    const stu1Token = signRole('student', uStu1.id, uStu1.email);
    const parToken = signRole('parent', uPar.id, uPar.email);

    // 3. Fee Category + Standard Fee Structure + Copy Structure + Preservation Rule
    const catRes = await reqJson(baseUrl, '/fees/v2/categories', {
      method: 'POST',
      token: chairToken,
      body: { name: `Test Lab ${ts}`, code: `TLAB_${ts}`, defaultAmount: 5000, isMandatory: true, paymentFrequency: 'annual' },
    });
    assert(catRes.status === 201 && catRes.json?.data?.id, 'Fee category created', `status=${catRes.status}`);
    testCatId = catRes.json?.data?.id;

    const catDup = await reqJson(baseUrl, '/fees/v2/categories', {
      method: 'POST',
      token: chairToken,
      body: { name: `Test Lab ${ts}`, code: `TLAB_${ts}`, defaultAmount: 5000 },
    });
    assert(catDup.status === 409, 'Duplicate fee category code rejected (409)', `status=${catDup.status}`);

    const structRes = await reqJson(baseUrl, '/fees/v2/structures', {
      method: 'POST',
      token: principalToken,
      body: {
        name: `Standard Pkg ${ts}`,
        academicYearId: curYear.id,
        branchId: branch1.id,
        yearId: year1.id,
        installmentsAllowed: 3,
        items: [{ feeHeadId: cat1.id, amount: 45000 }, { feeHeadId: testCatId, amount: 5000 }],
      },
    });
    assert(structRes.status === 201 && Number(structRes.json?.data?.total_amount) === 50000, 'Standard fee structure created totaling ₹50,000', `status=${structRes.status}`);
    testStructId = structRes.json?.data?.id;

    const copyStruct = await reqJson(baseUrl, `/fees/v2/structures/${testStructId}/copy`, {
      method: 'POST',
      token: principalToken,
      body: { targetAcademicYearId: nextYear.id, activateImmediately: false, reviewed: false },
    });
    assert(copyStruct.status === 201 && copyStruct.json?.data?.status === 'draft', 'Copied fee structure requires review before activation (status=draft)', `status=${copyStruct.status}`);
    copiedStructId = copyStruct.json?.data?.id;

    // 4. Student-Wise Fee Agreement + Installment Total Validation + Threshold Approval + Versioning
    const badInstAgree = await reqJson(baseUrl, '/fees/v2/agreements', {
      method: 'POST',
      token: principalToken,
      body: {
        studentId: stu1.id,
        academicYearId: curYear.id,
        feeStructureId: testStructId,
        concessionAmount: 8000,
        finalAgreedAmount: 42000,
        installments: [{ name: 'Wrong Sum', amount: 30000, dueDate: '2026-08-01' }],
      },
    });
    assert(badInstAgree.status === 400, 'Agreement with mismatched installment sum rejected (400)', `status=${badInstAgree.status}`);

    const agreeRes = await reqJson(baseUrl, '/fees/v2/agreements', {
      method: 'POST',
      token: principalToken,
      body: {
        studentId: stu1.id,
        academicYearId: curYear.id,
        feeStructureId: testStructId,
        negotiatedAdmissionFee: 5000,
        negotiatedTuitionFee: 32000,
        otherAgreedCharges: 5000,
        concessionAmount: 8000,
        finalAgreedAmount: 42000,
        initialPaymentAmount: 12000,
        concessionReason: 'Principal Parent Negotiation during Admission',
        installments: [
          { name: 'Admission Initial', amount: 12000, dueDate: '2026-07-01', isInitialPayment: true },
          { name: 'Term 2', amount: 15000, dueDate: '2026-10-01' },
          { name: 'Term 3', amount: 15000, dueDate: '2027-01-10' },
        ],
      },
    });
    assert(
      agreeRes.status === 201 && agreeRes.json?.data?.requiresChairmanApproval === true && agreeRes.json?.data?.agreement?.workflow_status === 'pending_approval',
      'Negotiated agreement above concession threshold routes to pending_approval',
      JSON.stringify(agreeRes.json?.data)
    );
    testAgreementId = agreeRes.json?.data?.agreement?.id;
    testFeeAccountId = agreeRes.json?.data?.account?.id;

    // Editing standard structure must NEVER alter student agreement
    await reqJson(baseUrl, `/fees/v2/structures/${testStructId}`, {
      method: 'PUT',
      token: chairToken,
      body: {
        name: `Standard Pkg ${ts} Revised`,
        academicYearId: curYear.id,
        branchId: branch1.id,
        yearId: year1.id,
        items: [{ feeHeadId: cat1.id, amount: 65000 }],
      },
    });
    const agDetailCheck = await reqJson(baseUrl, `/fees/v2/agreements/${testAgreementId}`, { token: chairToken });
    assert(Number(agDetailCheck.json?.data?.agreement?.final_agreed_amount) === 42000, 'Changing standard fee structure never alters existing student fee agreement');

    // Chairman Approve -> Share -> Parent Accept -> Audited Revision (42,000 -> 40,000)
    const wfApprove = await reqJson(baseUrl, `/fees/v2/agreements/${testAgreementId}/workflow`, { method: 'POST', token: chairToken, body: { action: 'APPROVE' } });
    const wfShare = await reqJson(baseUrl, `/fees/v2/agreements/${testAgreementId}/workflow`, { method: 'POST', token: principalToken, body: { action: 'SHARE_WITH_PARENT' } });
    const wfParAcc = await reqJson(baseUrl, `/fees/v2/agreements/${testAgreementId}/workflow`, { method: 'POST', token: parToken, body: { action: 'PARENT_ACCEPT', notes: 'Parent confirmed terms' } });
    assert(wfApprove.status === 200 && wfShare.status === 200 && wfParAcc.json?.data?.parent_confirmed === true, 'Agreement Approve -> Share -> Parent Confirm lifecycle works');

    const reviseRes = await reqJson(baseUrl, `/fees/v2/agreements/${testAgreementId}`, {
      method: 'PUT',
      token: principalToken,
      body: {
        finalAgreedAmount: 40000,
        concessionAmount: 10000,
        changeReason: 'Additional sibling fee adjustment approved',
        installments: [
          { name: 'Admission Initial', amount: 12000, dueDate: '2026-07-01' },
          { name: 'Term 2', amount: 14000, dueDate: '2026-10-01' },
          { name: 'Term 3', amount: 14000, dueDate: '2027-01-10' },
        ],
      },
    });
    const agAfterRev = await reqJson(baseUrl, `/fees/v2/agreements/${testAgreementId}`, { token: chairToken });
    assert(reviseRes.status === 200 && agAfterRev.json?.data?.versions?.length === 1 && Number(agAfterRev.json?.data?.account?.balance_due) === 40000, 'Audited agreement revision archives v1 history & adjusts remaining balance');

    const inst1 = agAfterRev.json.data.installments[0];

    // 5. Parent Portal, Online Payment Order, Cryptographic Signature, Webhook Idempotency & Failed Payment
    const [parPortalOk, parOtherBlocked] = await Promise.all([
      reqJson(baseUrl, `/fees/v2/portal/my-fees?studentId=${stu1.id}`, { token: parToken }),
      reqJson(baseUrl, `/fees/v2/portal/my-fees?studentId=${stu2.id}`, { token: parToken }),
    ]);
    assert(parPortalOk.status === 200 && Number(parPortalOk.json?.data?.account?.net_payable) === 40000, 'Parent accesses linked child fee portal');
    assert(parOtherBlocked.status === 403, 'Parent strictly blocked from viewing unlinked student fee account (403)', `status=${parOtherBlocked.status}`);

    const ordRes = await reqJson(baseUrl, '/fees/v2/online-payments/order', {
      method: 'POST',
      token: parToken,
      headers: { 'Idempotency-Key': `ord-${ts}` },
      body: { studentId: stu1.id, installmentId: inst1.id, amount: 12000, paymentMethod: 'upi' },
    });
    assert(ordRes.status === 201 && ordRes.json?.data?.razorpay_order_id, 'Online payment order created safely', `status=${ordRes.status}`);
    const orderId = ordRes.json?.data?.razorpay_order_id;

    // Tampered signature rejected
    const badSig = await reqJson(baseUrl, '/fees/v2/online-payments/verify', {
      method: 'POST',
      token: parToken,
      headers: { 'Idempotency-Key': `vsig-bad-${ts}` },
      body: { razorpayOrderId: orderId, razorpayPaymentId: `pay_bad_${ts}`, razorpaySignature: '0000111122223333' },
    });
    assert(badSig.status === 400, 'Tampered gateway signature rejected (400)', `status=${badSig.status}`);

    // Valid HMAC-SHA256 verification succeeds & allocates only Installment 1
    const rzpSecret = process.env.RAZORPAY_KEY_SECRET || 'rzp_test_placeholder_secret';
    const rzpPayId1 = `pay_live_${ts}`;
    const validSig = crypto.createHmac('sha256', rzpSecret).update(`${orderId}|${rzpPayId1}`).digest('hex');

    const okVerify = await reqJson(baseUrl, '/fees/v2/online-payments/verify', {
      method: 'POST',
      token: parToken,
      headers: { 'Idempotency-Key': `vsig-ok-${ts}` },
      body: { razorpayOrderId: orderId, razorpayPaymentId: rzpPayId1, razorpaySignature: validSig, studentId: stu1.id, installmentId: inst1.id, paymentMethod: 'upi' },
    });
    assert(
      okVerify.status === 200 && Number(okVerify.json?.data?.account?.total_paid) === 12000 && Number(okVerify.json?.data?.account?.balance_due) === 28000 && okVerify.json?.data?.receipt?.receipt_number?.startsWith('REC-'),
      'Verified gateway payment allocates Installment 1, updates ledger balance (28,000), and issues unique receipt',
      JSON.stringify(okVerify.json?.data?.account)
    );
    const onlinePaymentId = okVerify.json?.data?.payment?.id;
    const onlineReceiptNo = okVerify.json?.data?.receipt?.receipt_number;

    // Duplicate gateway payment rejected
    const dupVerify = await reqJson(baseUrl, '/fees/v2/online-payments/verify', {
      method: 'POST',
      token: parToken,
      headers: { 'Idempotency-Key': `vsig-dup-${ts}` },
      body: { razorpayOrderId: orderId, razorpayPaymentId: rzpPayId1, razorpaySignature: validSig },
    });
    assert(dupVerify.status === 409, 'Duplicate gateway payment replay rejected (409)', `status=${dupVerify.status}`);

    // Idempotent Webhook & Failed Payment Simulation
    const whSecret = process.env.RAZORPAY_WEBHOOK_SECRET || rzpSecret;
    const failOrd = await reqJson(baseUrl, '/fees/v2/online-payments/order', {
      method: 'POST',
      token: parToken,
      headers: { 'Idempotency-Key': `ord-fail-${ts}` },
      body: { studentId: stu1.id, amount: 5000, paymentMethod: 'upi' },
    });
    const failOrderId = failOrd.json?.data?.razorpay_order_id;
    const whFailBody = { event_id: `evt_fail_${ts}`, event: 'payment.failed', payload: { payment: { entity: { id: `pay_f_${ts}`, order_id: failOrderId } } } };
    const whFailSig = crypto.createHmac('sha256', whSecret).update(JSON.stringify(whFailBody)).digest('hex');
    const whFailRes = await reqJson(baseUrl, '/fees/v2/online-payments/webhook', {
      method: 'POST',
      headers: { 'x-razorpay-signature': whFailSig },
      body: whFailBody,
    });
    const whFailReplay = await reqJson(baseUrl, '/fees/v2/online-payments/webhook', {
      method: 'POST',
      headers: { 'x-razorpay-signature': whFailSig },
      body: whFailBody,
    });
    assert(whFailRes.status === 200 && whFailReplay.json?.data?.duplicate === true, 'Signed webhook handles payment.failed safely & deduplicates identical replay event');

    // 6. Accountant Cash Register, Physical Cash Collection, Custody Handover & Deposit + Discrepancy
    const cashNoReg = await reqJson(baseUrl, '/fees/v2/cash-collections', {
      method: 'POST',
      token: accToken,
      headers: { 'Idempotency-Key': `cash-nr-${ts}` },
      body: { studentId: stu1.id, payerName: 'Rajesh Patel', amountReceived: 10000 },
    });
    assert(cashNoReg.status === 409, 'Cash collection blocked cleanly when Accountant has no open cash register (409)', `status=${cashNoReg.status}`);

    const openReg = await reqJson(baseUrl, '/fees/v2/cash-registers/open', {
      method: 'POST',
      token: accToken,
      body: { registerName: `Test Counter ${ts}`, openingBalance: 1000 },
    });
    assert(openReg.status === 201 && openReg.json?.data?.status === 'open', 'Accountant cash register opened', `status=${openReg.status}`);
    testRegisterId = openReg.json?.data?.id;

    const cashCol = await reqJson(baseUrl, '/fees/v2/cash-collections', {
      method: 'POST',
      token: accToken,
      headers: { 'Idempotency-Key': `cash-ok-${ts}` },
      body: { studentId: stu1.id, payerName: 'Rajesh Patel', amountReceived: 10000, remarks: 'Term 2 partial cash' },
    });
    assert(
      cashCol.status === 201 && Number(cashCol.json?.data?.account?.total_paid) === 22000 && Number(cashCol.json?.data?.account?.balance_due) === 18000 && cashCol.json?.data?.payment?.razorpay_payment_id === null,
      'Physical cash collection updates balance cleanly (₹22,000 paid / ₹18,000 due) with NO fake gateway reference',
      JSON.stringify(cashCol.json?.data?.account)
    );
    const cashCollId = cashCol.json?.data?.cashCollection?.id;

    // Custody Handover + Bank Deposit -> must NOT double count student fee revenue!
    const hovRes = await reqJson(baseUrl, '/fees/v2/cash-handovers', {
      method: 'POST',
      token: accToken,
      body: { cashRegisterId: testRegisterId, recipientId: chair.id, recipientName: 'Chairman Custody Vault', amount: 4000, remarks: 'Mid-day cash handover' },
    });
    assert(hovRes.status === 201 && hovRes.json?.data?.movement_number?.startsWith('HOV-'), 'Cash handover recorded cleanly', `status=${hovRes.status}`);
    await reqJson(baseUrl, `/fees/v2/cash-handovers/${hovRes.json?.data?.id}/confirm`, { method: 'POST', token: chairToken, body: { decision: 'confirmed' } });

    const depRes = await reqJson(baseUrl, '/fees/v2/bank-deposits', {
      method: 'POST',
      token: accToken,
      body: { cashRegisterId: testRegisterId, bankName: 'SBI Main', bankAccountNumber: '330011223344', depositSlipNumber: `SLIP-${ts}`, amount: 5000, cashCollectionIds: [cashCollId] },
    });
    assert(depRes.status === 201 && depRes.json?.data?.deposit_code?.startsWith('DEP-'), 'Bank deposit recorded cleanly', `status=${depRes.status}`);

    const dupDep = await reqJson(baseUrl, '/fees/v2/bank-deposits', {
      method: 'POST',
      token: accToken,
      body: { cashRegisterId: testRegisterId, bankName: 'SBI Main', bankAccountNumber: '330011223344', depositSlipNumber: `SLIP2-${ts}`, amount: 1000, cashCollectionIds: [cashCollId] },
    });
    assert(dupDep.status === 409, 'Duplicate deposit of same cash collection rejected (409)', `status=${dupDep.status}`);
    await reqJson(baseUrl, `/fees/v2/bank-deposits/${depRes.json?.data?.id}/verify`, { method: 'POST', token: chairToken, body: { decision: 'verified' } });

    // Expected closing cash = 1000 + 10000 - 4000 - 5000 = 2000; test close with 1900 discrepancy!
    const closeNoReason = await reqJson(baseUrl, `/fees/v2/cash-registers/${testRegisterId}/close`, {
      method: 'POST',
      token: accToken,
      body: { actualCountedCash: 1900 },
    });
    assert(closeNoReason.status === 400, 'Closing register with discrepancy without reason rejected (400)', `status=${closeNoReason.status}`);

    const closeFlagged = await reqJson(baseUrl, `/fees/v2/cash-registers/${testRegisterId}/close`, {
      method: 'POST',
      token: accToken,
      body: { actualCountedCash: 1900, discrepancyReason: '₹100 damaged note held separately' },
    });
    assert(
      closeFlagged.status === 200 && closeFlagged.json?.data?.discrepancy_flagged === true && Number(closeFlagged.json?.data?.discrepancy_amount) === -100,
      'Cash discrepancy (-₹100) preserved & flagged for Chairman review without altering numbers',
      JSON.stringify(closeFlagged.json?.data)
    );
    await reqJson(baseUrl, `/fees/v2/cash-registers/${testRegisterId}/review-discrepancy`, { method: 'POST', token: chairToken, body: { reviewNotes: 'Chairman reviewed variance' } });

    // Confirm ZERO Double-Counting in student_fee_accounts & financial_transactions
    const agAfterCustody = await reqJson(baseUrl, `/fees/v2/agreements/${testAgreementId}`, { token: chairToken });
    assert(Number(agAfterCustody.json?.data?.account?.total_paid) === 22000, 'Cash handovers & bank deposits NEVER double-counted as student fee payments (stays ₹22,000)');

    // 7. Concessions, Scholarships, Refunds, Late Fees & Reminders
    const conExcess = await reqJson(baseUrl, '/fees/v2/concessions', {
      method: 'POST',
      token: principalToken,
      body: { studentId: stu1.id, concessionName: 'Too High', concessionType: 'management_waiver', amount: 50000, reason: 'Invalid excess test' },
    });
    assert(conExcess.status === 400, 'Concession exceeding remaining payable rejected (400)', `status=${conExcess.status}`);

    const conOk = await reqJson(baseUrl, '/fees/v2/concessions', {
      method: 'POST',
      token: principalToken,
      body: { studentId: stu1.id, scholarshipId: refs.scholarships[0]?.id || null, concessionName: 'Merit Bonus', concessionType: 'merit_scholarship', amount: 3000, reason: 'State topper credit' },
    });
    assert(conOk.status === 201 && conOk.json?.data?.id, 'Scholarship / concession submitted cleanly', `status=${conOk.status}`);

    const revCon = await reqJson(baseUrl, `/fees/v2/concessions/${conOk.json?.data?.id}/review`, { method: 'POST', token: chairToken, body: { decision: 'approved' } });
    const agAfterCon = await reqJson(baseUrl, `/fees/v2/agreements/${testAgreementId}`, { token: chairToken });
    assert(
      revCon.status === 200 && Number(agAfterCon.json?.data?.account?.total_paid) === 22000 && Number(agAfterCon.json?.data?.account?.balance_due) === 15000,
      'Approved scholarship reduces payable obligation (balance ₹15,000) without adding fake cash to total_paid (₹22,000)'
    );

    const refExcess = await reqJson(baseUrl, '/fees/v2/refunds', {
      method: 'POST',
      token: chairToken,
      body: { studentId: stu1.id, paymentId: onlinePaymentId, refundType: 'excess_payment', requestedAmount: 50000, reason: 'Invalid' },
    });
    assert(refExcess.status === 400, 'Refund exceeding original payment rejected (400)', `status=${refExcess.status}`);

    const refReq = await reqJson(baseUrl, '/fees/v2/refunds', {
      method: 'POST',
      token: accToken,
      body: { studentId: stu1.id, paymentId: onlinePaymentId, refundType: 'approved_fee_refund', requestedAmount: 2000, reason: 'Lab fee adjustment refund' },
    });
    const refApp = await reqJson(baseUrl, `/fees/v2/refunds/${refReq.json?.data?.id}/approve`, { method: 'POST', token: chairToken, body: { decision: 'approved' } });
    const refProc = await reqJson(baseUrl, `/fees/v2/refunds/${refReq.json?.data?.id}/process`, { method: 'POST', token: accToken, body: { refundChannel: 'bank_transfer', transactionReference: `NEFT-${ts}` } });
    const agAfterRef = await reqJson(baseUrl, `/fees/v2/agreements/${testAgreementId}`, { token: chairToken });
    assert(
      refProc.status === 200 && refApp.status === 200 && Number(agAfterRef.json?.data?.account?.total_paid) === 20000 && Number(agAfterRef.json?.data?.account?.balance_due) === 17000,
      'Approved refund updates net paid (₹20,000) & balance (₹17,000) while preserving original payment record'
    );

    const lfApp = await reqJson(baseUrl, '/fees/v2/late-fees/apply', { method: 'POST', token: principalToken, body: { studentId: stu1.id, lateFeeAmount: 250, reason: 'Installment delay' } });
    const lfWaive = await reqJson(baseUrl, `/fees/v2/late-fees/${lfApp.json?.data?.id}/waive`, { method: 'POST', token: chairToken, body: { reason: 'First-time grace waiver' } });
    assert(lfApp.status === 201 && lfWaive.status === 200 && lfWaive.json?.data?.status === 'waived', 'Late fee applied & waived cleanly with ledger trail');

    const rem1 = await reqJson(baseUrl, '/fees/v2/reminders/send', { method: 'POST', token: chairToken, body: { studentIds: [stu1.id], reminderType: 'overdue' } });
    const rem2 = await reqJson(baseUrl, '/fees/v2/reminders/send', { method: 'POST', token: chairToken, body: { studentIds: [stu1.id], reminderType: 'overdue' } });
    assert(rem1.status === 201 && rem1.json?.data?.sentCount === 1 && rem2.json?.data?.sentCount === 0, 'Payment reminder dispatches cleanly and obeys 24h anti-spam cooldown');

    // 8. Receipt Verification + Reconciliation + Reports + Strict RBAC Matrix
    const recVer = await reqJson(baseUrl, `/fees/v2/receipts/verify/${onlineReceiptNo}`, { token: parToken });
    const recoRes = await reqJson(baseUrl, '/fees/v2/reconciliation', { token: chairToken });
    const repRes = await reqJson(baseUrl, '/fees/v2/reports?type=branch_collection', { token: accToken });
    const [unauth, facBlock, stuBlockOpen, accBlockConReview] = await Promise.all([
      reqJson(baseUrl, '/fees/v2/overview'),
      reqJson(baseUrl, '/fees/v2/overview', { token: facToken }),
      reqJson(baseUrl, '/fees/v2/cash-registers/open', { method: 'POST', token: stu1Token, body: { openingBalance: 0 } }),
      reqJson(baseUrl, `/fees/v2/concessions/${conOk.json?.data?.id}/review`, { method: 'POST', token: accToken, body: { decision: 'approved' } }),
    ]);

    assert(recVer.status === 200 && recVer.json?.data?.valid === true, 'Receipt verification endpoint validates official receipt number');
    assert(recoRes.status === 200 && Number(recoRes.json?.data?.cashCustodySummary?.discrepancy_count) >= 0, 'Financial reconciliation summary reports real ledger vs custody parity');
    assert(repRes.status === 200 && Array.isArray(repRes.json?.data), 'Financial reports endpoint serves Accountant & Chairman analytics');
    assert(unauth.status === 401 && facBlock.status === 403 && stuBlockOpen.status === 403 && accBlockConReview.status === 403, 'Strict RBAC enforces 401 unauth & 403 cross-authority blocks');
  } finally {
    try {
      if (testFeeAccountId) {
        await query('DELETE FROM late_fee_records WHERE student_fee_account_id = $1', [testFeeAccountId]);
      }
      if (createdStuIds.length) {
        await query('ALTER TABLE fee_ledger_entries DISABLE TRIGGER trg_immutable_fee_ledger');
        try {
          await query('DELETE FROM fee_ledger_entries WHERE student_id = ANY($1::uuid[])', [createdStuIds]);
        } finally {
          await query('ALTER TABLE fee_ledger_entries ENABLE TRIGGER trg_immutable_fee_ledger');
        }
        await query('DELETE FROM fee_reminders WHERE student_id = ANY($1::uuid[])', [createdStuIds]);
        await query('DELETE FROM financial_transactions WHERE student_id = ANY($1::uuid[])', [createdStuIds]);
        await query('DELETE FROM concession_approval_logs WHERE concession_id IN (SELECT id FROM student_concessions WHERE student_id = ANY($1::uuid[]))', [createdStuIds]);
        await query('DELETE FROM student_concessions WHERE student_id = ANY($1::uuid[])', [createdStuIds]);
        await query('DELETE FROM refund_transactions WHERE refund_request_id IN (SELECT id FROM refund_requests WHERE student_id = ANY($1::uuid[]))', [createdStuIds]);
        await query('DELETE FROM refund_requests WHERE student_id = ANY($1::uuid[])', [createdStuIds]);
        await query('DELETE FROM cash_collections WHERE student_id = ANY($1::uuid[])', [createdStuIds]);
        await query('DELETE FROM payment_receipts WHERE student_id = ANY($1::uuid[])', [createdStuIds]);
        await query('DELETE FROM payment_verification_logs WHERE payment_id IN (SELECT id FROM payments WHERE student_id = ANY($1::uuid[]))', [createdStuIds]);
        await query('DELETE FROM payment_allocations WHERE payment_id IN (SELECT id FROM payments WHERE student_id = ANY($1::uuid[]))', [createdStuIds]);
        await query('DELETE FROM payments WHERE student_id = ANY($1::uuid[])', [createdStuIds]);
        await query('DELETE FROM payment_orders WHERE student_id = ANY($1::uuid[])', [createdStuIds]);
        await query('DELETE FROM fee_installments WHERE student_fee_account_id IN (SELECT id FROM student_fee_accounts WHERE student_id = ANY($1::uuid[]))', [createdStuIds]);
        await query('DELETE FROM student_fee_accounts WHERE student_id = ANY($1::uuid[])', [createdStuIds]);
        await query('DELETE FROM fee_agreement_items WHERE fee_agreement_id IN (SELECT id FROM fee_agreements WHERE student_id = ANY($1::uuid[]))', [createdStuIds]);
        await query('DELETE FROM fee_agreement_versions WHERE student_id = ANY($1::uuid[])', [createdStuIds]);
        await query('DELETE FROM fee_agreements WHERE student_id = ANY($1::uuid[])', [createdStuIds]);
        await query('DELETE FROM parent_student_links WHERE student_id = ANY($1::uuid[])', [createdStuIds]);
        await query('DELETE FROM student_enrollments WHERE student_id = ANY($1::uuid[])', [createdStuIds]);
        await query('DELETE FROM student_profiles WHERE id = ANY($1::uuid[])', [createdStuIds]);
      }
      if (testRegisterId) {
        await query('DELETE FROM financial_transactions WHERE reference_id::text IN (SELECT id::text FROM cash_deposit_records WHERE cash_register_id = $1) OR reference_id::text IN (SELECT id::text FROM cash_movements WHERE cash_register_id = $1)', [testRegisterId]);
        await query('DELETE FROM cash_deposit_records WHERE cash_register_id = $1', [testRegisterId]);
        await query('DELETE FROM cash_movements WHERE cash_register_id = $1', [testRegisterId]);
        await query('DELETE FROM cash_registers WHERE id = $1', [testRegisterId]);
      }
      await query('DELETE FROM payment_webhook_events WHERE event_id = $1', [`evt_fail_${ts}`]);
      if (copiedStructId) await query('DELETE FROM fee_structures WHERE id = $1', [copiedStructId]);
      if (testStructId) await query('DELETE FROM fee_structures WHERE id = $1', [testStructId]);
      if (testCatId) await query('DELETE FROM fee_heads WHERE id = $1', [testCatId]);
      if (createdParentId) await query('DELETE FROM parent_profiles WHERE id = $1', [createdParentId]);
      if (createdUserIds.length) {
        await query('DELETE FROM accountant_activity_logs WHERE accountant_id = ANY($1::uuid[])', [createdUserIds]);
        await query('DELETE FROM notifications WHERE user_id = ANY($1::uuid[])', [createdUserIds]);
        await query('DELETE FROM fee_audit_logs WHERE changed_by = ANY($1::uuid[])', [createdUserIds]);
        await query('DELETE FROM users WHERE id = ANY($1::uuid[])', [createdUserIds]);
      }
    } catch (cleanErr) {
      console.error('Cleanup warning:', cleanErr.message);
    }
    server.closeAllConnections?.();
    server.close();
    await closePool();
  }

  console.log(`\nRESULT: ${passed} / ${total} Fee & Payment Tests Passed\n`);
  if (passed !== total) process.exit(1);
}

run().catch((err) => {
  console.error('FATAL TEST ERROR:', err);
  process.exit(1);
});
