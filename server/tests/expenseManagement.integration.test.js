/**
 * Complete Expense Management & College Accounting System (Prompt 12)
 * Live PostgreSQL, Multi-Stage Approval Routing, Budget Hard-Blocking,
 * Vendor Masked Bank & Duplicate Invoice Guards, Canonical Cash Register Deduction,
 * Expense Vouchers, Recurring Drafts, Reconciliation & RBAC E2E Suite
 */
import http from 'http';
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
  console.log('  Expense Management & Accounting (Prompt 12) — Live E2E Suite');
  console.log('====================================================================\n');

  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}/api/v1`;

  const ts = Date.now().toString().slice(-6);
  const createdUserIds = [];
  let testCatId = null;
  let testVendorId = null;
  let testBudgetId = null;
  let testRecurringId = null;
  const createdReqIds = [];
  const createdRegIds = [];

  try {
    const chair = (
      await query(
        "SELECT id, email FROM users WHERE role_id IN (SELECT id FROM roles WHERE LOWER(name) IN ('chairman','super_admin')) AND is_active = TRUE LIMIT 1"
      )
    ).rows[0];

    const signRole = (role, userId = chair.id, email = `${role}_${ts}@test.edu`) =>
      jwt.sign({ userId, id: userId, email, role }, env.JWT_SECRET, { expiresIn: '1h' });

    const chairToken = signRole('chairman');

    // 1. Metadata & Overview
    const refsRes = await reqJson(baseUrl, '/expenses/v2/reference-options', { token: chairToken });
    assert(refsRes.status === 200 && refsRes.json?.data?.categories?.length > 0, 'Expense reference metadata loaded', `status=${refsRes.status}`);
    const refs = refsRes.json?.data || {};
    const branch1 = refs.branches[0];
    const dept1 = refs.departments[0];

    const ovRes = await reqJson(baseUrl, '/expenses/v2/overview', { token: chairToken });
    assert(ovRes.status === 200 && ovRes.json?.data?.cards?.total_verified_income !== undefined, 'Combined Chairman financial & expense overview loaded');

    // 2. Seed Accountant, Principal, Faculty, Student
    const rolesRes = await query("SELECT id, LOWER(name) AS name FROM roles WHERE LOWER(name) IN ('accountant','principal','faculty','student')");
    const roleMap = new Map(rolesRes.rows.map((r) => [r.name, r.id]));
    const pwHash = await bcrypt.hash('Test@12345', 10);

    const insUser = async (prefix, roleName) => {
      const u = (
        await query('INSERT INTO users (email, password_hash, role_id, is_active) VALUES ($1,$2,$3,TRUE) RETURNING id, email', [`${prefix}_${ts}@test.edu`, pwHash, roleMap.get(roleName)])
      ).rows[0];
      createdUserIds.push(u.id);
      return u;
    };

    const [uAcc, uPrin, uFac, uStu] = await Promise.all([
      insUser('exp_acc', 'accountant'),
      insUser('exp_prin', 'principal'),
      insUser('exp_fac', 'faculty'),
      insUser('exp_stu', 'student'),
    ]);

    const accToken = signRole('accountant', uAcc.id, uAcc.email);
    const prinToken = signRole('principal', uPrin.id, uPrin.email);
    const facToken = signRole('faculty', uFac.id, uFac.email);
    const stuToken = signRole('student', uStu.id, uStu.email);

    // 3. Expense Categories & Vendor Management (Masked Bank + Duplicate Protection)
    const catRes = await reqJson(baseUrl, '/expenses/v2/categories', {
      method: 'POST',
      token: chairToken,
      body: { name: `Smart Lab Consumables ${ts}`, code: `SLAB_${ts}`, budgetGroup: 'Academic', allowRecurring: true },
    });
    assert(catRes.status === 201 && catRes.json?.data?.id, 'Expense category created', `status=${catRes.status}`);
    testCatId = catRes.json?.data?.id;

    const catDup = await reqJson(baseUrl, '/expenses/v2/categories', {
      method: 'POST',
      token: chairToken,
      body: { name: `Smart Lab Consumables ${ts}`, code: `SLAB_${ts}` },
    });
    assert(catDup.status === 409, 'Duplicate expense category rejected (409)', `status=${catDup.status}`);

    const venRes = await reqJson(baseUrl, '/expenses/v2/vendors', {
      method: 'POST',
      token: accToken,
      body: {
        vendorName: `Apex Scientific Instruments ${ts}`,
        vendorType: 'Supplier',
        phone: `9988${ts}`,
        bankName: 'HDFC Bank',
        bankAccountNumber: '50100998877665',
        ifscCode: 'HDFC0001234',
      },
    });
    assert(
      venRes.status === 201 && venRes.json?.data?.bank_account_masked === 'XXXX-7665',
      'Vendor registered with masked bank account number (XXXX-7665)',
      JSON.stringify(venRes.json?.data)
    );
    testVendorId = venRes.json?.data?.id;

    const venDup = await reqJson(baseUrl, '/expenses/v2/vendors', {
      method: 'POST',
      token: accToken,
      body: { vendorName: `Apex Scientific Instruments ${ts}`, phone: `9988${ts}` },
    });
    assert(venDup.status === 409, 'Duplicate vendor blocked cleanly (409)', `status=${venDup.status}`);

    // 4. Budget Management & Exceeding Budget Block
    const budRes = await reqJson(baseUrl, '/expenses/v2/budgets', {
      method: 'POST',
      token: chairToken,
      body: {
        budgetName: `Lab Budget ${ts}`,
        branchId: branch1.id,
        departmentId: dept1?.id || null,
        categoryId: testCatId,
        allocatedAmount: 50000,
        blockOnExceed: true,
      },
    });
    assert(budRes.status === 201 && Number(budRes.json?.data?.allocated_amount) === 50000, 'Branch/Category budget created (₹50,000)', `status=${budRes.status}`);
    testBudgetId = budRes.json?.data?.id;

    const overBudReq = await reqJson(baseUrl, '/expenses/v2/requests', {
      method: 'POST',
      token: prinToken,
      body: {
        title: `Oversized Purchase ${ts}`,
        categoryId: testCatId,
        branchId: branch1.id,
        departmentId: dept1?.id || null,
        estimatedAmount: 75000,
      },
    });
    assert(overBudReq.status === 409, 'Request exceeding hard-capped budget blocked cleanly (409)', `status=${overBudReq.status}`);

    // 5. Multi-Stage Expense Workflow (Faculty -> Principal -> Approved, & Principal Purchase -> Chairman -> Approved)
    const facReimb = await reqJson(baseUrl, '/expenses/v2/requests', {
      method: 'POST',
      token: facToken,
      body: {
        title: `Exam Paper Printing Reimbursement ${ts}`,
        expenseType: 'reimbursement',
        categoryId: testCatId,
        branchId: branch1.id,
        departmentId: dept1?.id || null,
        estimatedAmount: 5000,
        description: 'Urgent quiz handouts printed locally',
      },
    });
    assert(facReimb.status === 201 && facReimb.json?.data?.request?.approval_status === 'pending_principal', 'Faculty request <= limit routes to Principal queue', `status=${facReimb.status}`);
    const facReqId = facReimb.json?.data?.request?.id;
    createdReqIds.push(facReqId);

    const selfAppBlocked = await reqJson(baseUrl, `/expenses/v2/requests/${facReqId}/decision`, {
      method: 'POST',
      token: facToken,
      body: { decision: 'APPROVE' },
    });
    assert(selfAppBlocked.status === 403, 'Faculty cannot self-approve own expense/reimbursement (403)', `status=${selfAppBlocked.status}`);

    const prinApproveFac = await reqJson(baseUrl, `/expenses/v2/requests/${facReqId}/decision`, {
      method: 'POST',
      token: prinToken,
      body: { decision: 'APPROVE', remarks: 'Verified with receipts' },
    });
    assert(prinApproveFac.status === 200 && prinApproveFac.json?.data?.approval_status === 'approved', 'Principal approves faculty reimbursement cleanly');

    // Principal submits ₹15,000 Purchase -> routes to Chairman!
    const prinPurch = await reqJson(baseUrl, '/expenses/v2/requests', {
      method: 'POST',
      token: prinToken,
      body: {
        title: `Oscilloscope Procurement ${ts}`,
        expenseType: 'purchase',
        priority: 'high',
        categoryId: testCatId,
        vendorId: testVendorId,
        branchId: branch1.id,
        departmentId: dept1?.id || null,
        estimatedAmount: 15000,
        items: [{ itemName: 'Digital Oscilloscope', quantity: 2, estimatedUnitPrice: 7500 }],
      },
    });
    assert(prinPurch.status === 201 && prinPurch.json?.data?.request?.approval_status === 'pending_chairman', 'Purchase above Principal limit routes to Chairman');
    const purchReqId = prinPurch.json?.data?.request?.id;
    createdReqIds.push(purchReqId);

    // Rejected request stays excluded from Payable Queue & blocked from Payment
    const rejReq = await reqJson(baseUrl, '/expenses/v2/requests', {
      method: 'POST',
      token: prinToken,
      body: { title: `Rejected Expense ${ts}`, categoryId: testCatId, branchId: branch1.id, estimatedAmount: 2000 },
    });
    const rejReqId = rejReq.json?.data?.request?.id;
    createdReqIds.push(rejReqId);
    await reqJson(baseUrl, `/expenses/v2/requests/${rejReqId}/decision`, { method: 'POST', token: chairToken, body: { decision: 'REJECT', remarks: 'Unnecessary spending' } });

    const payRejected = await reqJson(baseUrl, '/expenses/v2/payments', {
      method: 'POST',
      token: accToken,
      headers: { 'Idempotency-Key': `pay-rej-${ts}` },
      body: { expenseRequestId: rejReqId, payeeName: 'Bad Payee', amount: 2000, paymentMethod: 'bank_transfer', transactionReference: 'UTR123' },
    });
    assert(payRejected.status === 409, 'Payment against rejected expense request blocked cleanly (409)', `status=${payRejected.status}`);

    // 6. Duplicate Vendor Invoice Detection
    const inv1 = await reqJson(baseUrl, '/expenses/v2/invoices', {
      method: 'POST',
      token: accToken,
      body: { invoiceNumber: `INV-${ts}`, vendorId: testVendorId, expenseRequestId: purchReqId, categoryId: testCatId, invoiceAmount: 15000 },
    });
    assert(inv1.status === 201 && inv1.json?.data?.id, 'Vendor invoice uploaded', `status=${inv1.status}`);

    const invDup = await reqJson(baseUrl, '/expenses/v2/invoices', {
      method: 'POST',
      token: accToken,
      body: { invoiceNumber: `inv-${ts}`, vendorId: testVendorId, invoiceAmount: 15000 },
    });
    assert(invDup.status === 409, 'Duplicate vendor invoice number rejected cleanly (409)', `status=${invDup.status}`);

    // 7. Chairman Approves Purchase -> Accountant Partial Bank Payment + Cash Payment Tied to Canonical Cash Register!
    const chairApp = await reqJson(baseUrl, `/expenses/v2/requests/${purchReqId}/decision`, {
      method: 'POST',
      token: chairToken,
      body: { decision: 'APPROVE', approvedAmount: 15000, remarks: 'Approved for lab modernization' },
    });
    assert(chairApp.status === 200 && chairApp.json?.data?.approval_status === 'approved', 'Chairman approves procurement request');

    const payableRes = await reqJson(baseUrl, '/expenses/v2/payable-requests', { token: accToken });
    const payableIds = (payableRes.json?.data || []).map((r) => r.id);
    assert(payableIds.includes(purchReqId) && !payableIds.includes(rejReqId), 'Accountant payable queue exposes approved requests and hides rejected requests');

    const overPay = await reqJson(baseUrl, '/expenses/v2/payments', {
      method: 'POST',
      token: accToken,
      headers: { 'Idempotency-Key': `exp-over-${ts}` },
      body: { expenseRequestId: purchReqId, vendorInvoiceId: inv1.json?.data?.id, payeeName: `Apex Scientific Instruments ${ts}`, amount: 18000, paymentMethod: 'bank_transfer', transactionReference: `NEFT-O-${ts}` },
    });
    assert(overPay.status === 400, 'Disbursement exceeding approved amount rejected cleanly (400)', `status=${overPay.status}`);

    // Partial bank payment (₹10,000) -> status partially_paid + unique voucher
    const bankPay = await reqJson(baseUrl, '/expenses/v2/payments', {
      method: 'POST',
      token: accToken,
      headers: { 'Idempotency-Key': `exp-bank-${ts}` },
      body: { expenseRequestId: purchReqId, vendorInvoiceId: inv1.json?.data?.id, payeeName: `Apex Scientific Instruments ${ts}`, amount: 10000, paymentMethod: 'bank_transfer', transactionReference: `NEFT-${ts}` },
    });
    assert(
      bankPay.status === 201 && bankPay.json?.data?.updatedPaymentStatus === 'partially_paid' && bankPay.json?.data?.voucher?.voucher_number?.startsWith('VCH-'),
      'Partial bank payment succeeds (₹10,000), preserves unpaid balance, and issues unique voucher',
      JSON.stringify(bankPay.json?.data)
    );
    const bankPayId = bankPay.json?.data?.payment?.id;

    // Remaining ₹5,000 via Cash -> blocked without open register, blocked if insufficient cash, succeeds once cash available!
    const cashNoReg = await reqJson(baseUrl, '/expenses/v2/payments', {
      method: 'POST',
      token: accToken,
      headers: { 'Idempotency-Key': `exp-cnr-${ts}` },
      body: { expenseRequestId: purchReqId, payeeName: `Apex Scientific Instruments ${ts}`, amount: 5000, paymentMethod: 'cash' },
    });
    assert(cashNoReg.status === 409, 'Cash expense blocked when no active cash register session is open (409)', `status=${cashNoReg.status}`);

    const openLow = await reqJson(baseUrl, '/fees/v2/cash-registers/open', {
      method: 'POST',
      token: accToken,
      body: { registerName: `Exp Low Cash ${ts}`, openingBalance: 2000 },
    });
    const lowRegId = openLow.json?.data?.id;
    createdRegIds.push(lowRegId);

    const cashInsufficient = await reqJson(baseUrl, '/expenses/v2/payments', {
      method: 'POST',
      token: accToken,
      headers: { 'Idempotency-Key': `exp-clow-${ts}` },
      body: { expenseRequestId: purchReqId, payeeName: `Apex Scientific Instruments ${ts}`, amount: 5000, paymentMethod: 'cash' },
    });
    assert(cashInsufficient.status === 409, 'Cash expense exceeding cash register balance blocked (409)', `status=${cashInsufficient.status}`);

    await reqJson(baseUrl, `/fees/v2/cash-registers/${lowRegId}/close`, { method: 'POST', token: accToken, body: { actualCountedCash: 2000 } });
    const openHigh = await reqJson(baseUrl, '/fees/v2/cash-registers/open', {
      method: 'POST',
      token: accToken,
      body: { registerName: `Exp Cash ${ts}`, openingBalance: 8000 },
    });
    const highRegId = openHigh.json?.data?.id;
    createdRegIds.push(highRegId);

    const cashPayOk = await reqJson(baseUrl, '/expenses/v2/payments', {
      method: 'POST',
      token: accToken,
      headers: { 'Idempotency-Key': `exp-cok-${ts}` },
      body: { expenseRequestId: purchReqId, payeeName: `Apex Scientific Instruments ${ts}`, amount: 5000, paymentMethod: 'cash' },
    });
    assert(
      cashPayOk.status === 201 && cashPayOk.json?.data?.updatedPaymentStatus === 'paid',
      'Final cash payment (₹5,000) settles request & reduces canonical cash register balance cleanly'
    );
    const regCheck = (await query('SELECT cash_expenses_paid, expected_closing_cash FROM cash_registers WHERE id = $1', [highRegId])).rows[0];
    assert(Number(regCheck.cash_expenses_paid) === 5000 && Number(regCheck.expected_closing_cash) === 3000, 'Canonical cash_registers shows cash_expenses_paid=5000 and expected_closing_cash=3000');

    // 8. Budget Utilization Accuracy (Allocated 50,000 - Paid 15,000 - Approved Unpaid 5,000 = Available 30,000)
    const budListRes = await reqJson(baseUrl, '/expenses/v2/budgets', { token: chairToken });
    const bRow = (budListRes.json?.data || []).find((b) => b.id === testBudgetId);
    assert(
      bRow && Number(bRow.paid_expenses) === 15000 && Number(bRow.approved_commitments) === 5000 && Number(bRow.available_budget) === 30000,
      'Budget utilization accurately computes Paid (15,000) + Approved Unpaid Commitments (5,000) => Available (30,000)',
      JSON.stringify(bRow)
    );

    // 9. Recurring Expense Template + Draft (No Auto-Payment) + Duplicate Period Protection
    const recTpl = await reqJson(baseUrl, '/expenses/v2/recurring', {
      method: 'POST',
      token: chairToken,
      body: { templateName: `Monthly AMC ${ts}`, categoryId: testCatId, vendorId: testVendorId, branchId: branch1.id, expectedAmount: 4000, frequency: 'monthly' },
    });
    testRecurringId = recTpl.json?.data?.id;
    const recDraft = await reqJson(baseUrl, `/expenses/v2/recurring/${testRecurringId}/generate`, { method: 'POST', token: chairToken });
    if (recDraft.json?.data?.id) createdReqIds.push(recDraft.json.data.id);
    const recDraftDup = await reqJson(baseUrl, `/expenses/v2/recurring/${testRecurringId}/generate`, { method: 'POST', token: chairToken });
    assert(recDraft.status === 201 && recDraft.json?.data?.approval_status === 'draft' && recDraftDup.status === 409, 'Recurring template creates draft only (no auto-pay) & blocks duplicate period (409)');

    // 10. Reconciliation + Salary Integration + Unified Ledger + Reports + Strict RBAC
    const recMark = await reqJson(baseUrl, '/expenses/v2/reconciliation', {
      method: 'POST',
      token: accToken,
      body: { expensePaymentId: bankPayId, reconciliationStatus: 'reconciled', expectedAmount: 10000, actualAmount: 10000, remarks: 'Matched with SBI bank statement' },
    });
    const [salRes, ledRes, repRes, unauth, stuBlocked, accBudgetBlock] = await Promise.all([
      reqJson(baseUrl, '/expenses/v2/salaries', { token: accToken }),
      reqJson(baseUrl, '/expenses/v2/ledger', { token: chairToken }),
      reqJson(baseUrl, '/expenses/v2/reports?type=category_wise', { token: accToken }),
      reqJson(baseUrl, '/expenses/v2/overview'),
      reqJson(baseUrl, '/expenses/v2/requests', { token: stuToken }),
      reqJson(baseUrl, '/expenses/v2/budgets', { method: 'POST', token: accToken, body: { budgetName: 'Blocked', allocatedAmount: 1000 } }),
    ]);

    assert(recMark.status === 201 && salRes.status === 200 && ledRes.status === 200 && Array.isArray(repRes.json?.data), 'Reconciliation, Salary integration, Unified Ledger & Reports verified');
    assert(unauth.status === 401 && stuBlocked.status === 403 && accBudgetBlock.status === 403, 'Strict RBAC enforces 401 unauth & 403 cross-role blocks');
  } finally {
    try {
      if (createdReqIds.length) {
        await query('DELETE FROM financial_transactions WHERE reference_id::text IN (SELECT id::text FROM expense_payments WHERE expense_request_id = ANY($1::uuid[]))', [createdReqIds]);
        await query('DELETE FROM college_expenses WHERE expense_request_id = ANY($1::uuid[])', [createdReqIds]);
        await query('DELETE FROM expense_voucher_records WHERE expense_request_id = ANY($1::uuid[])', [createdReqIds]);
        await query('DELETE FROM expense_reconciliation_records WHERE expense_payment_id IN (SELECT id FROM expense_payments WHERE expense_request_id = ANY($1::uuid[]))', [createdReqIds]);
        await query('DELETE FROM expense_payments WHERE expense_request_id = ANY($1::uuid[])', [createdReqIds]);
        await query('DELETE FROM vendor_invoices WHERE expense_request_id = ANY($1::uuid[])', [createdReqIds]);
        await query('DELETE FROM expense_approval_history WHERE expense_request_id = ANY($1::uuid[])', [createdReqIds]);
        await query('DELETE FROM expense_request_items WHERE expense_request_id = ANY($1::uuid[])', [createdReqIds]);
        await query('DELETE FROM expense_requests WHERE id = ANY($1::uuid[])', [createdReqIds]);
      }
      if (testRecurringId) await query('DELETE FROM recurring_expense_templates WHERE id = $1', [testRecurringId]);
      if (testBudgetId) await query('DELETE FROM expense_budgets WHERE id = $1', [testBudgetId]);
      if (testVendorId) await query('DELETE FROM expense_vendors WHERE id = $1', [testVendorId]);
      if (testCatId) await query('DELETE FROM expense_categories WHERE id = $1', [testCatId]);
      if (createdRegIds.length) await query('DELETE FROM cash_registers WHERE id = ANY($1::uuid[])', [createdRegIds]);
      if (createdUserIds.length) {
        await query('DELETE FROM accountant_activity_logs WHERE accountant_id = ANY($1::uuid[])', [createdUserIds]);
        await query('DELETE FROM expense_activity_logs WHERE actor_id = ANY($1::uuid[])', [createdUserIds]);
        await query('DELETE FROM notifications WHERE user_id = ANY($1::uuid[])', [createdUserIds]);
        await query('DELETE FROM users WHERE id = ANY($1::uuid[])', [createdUserIds]);
      }
    } catch (cleanErr) {
      console.error('Cleanup warning:', cleanErr.message);
    }
    server.closeAllConnections?.();
    server.close();
    await closePool();
  }

  console.log(`\nRESULT: ${passed} / ${total} Expense Management Tests Passed\n`);
  if (passed !== total) process.exit(1);
}

run().catch((err) => {
  console.error('FATAL TEST ERROR:', err);
  process.exit(1);
});
