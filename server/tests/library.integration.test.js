/**
 * Complete College Library Management System (Prompt 18) — Live PostgreSQL E2E Suite
 * Tests concurrency locking, duplicate barcode/accession guard, borrowing limits,
 * reference-only rules, renewal history, FIFO reservation queue, overdue scan & fines,
 * damage incidents, waiver RBAC, accountant reconciliation, digital doc isolation,
 * isolated reading room attendance & seat locks, and parent visibility gating.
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

async function reqJson(baseUrl, path, { method = 'GET', token = '', body = undefined } = {}) {
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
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

async function createTempUser(roleName, prefix, ts) {
  const rRes = await query(`SELECT id FROM roles WHERE name = $1 LIMIT 1`, [roleName]);
  const roleId = rRes.rows[0]?.id;
  if (!roleId) throw new Error(`Missing role ${roleName}`);
  const email = `${prefix}_${ts}_${Math.floor(Math.random() * 999)}@libtest.edu`;
  const hash = await bcrypt.hash('TestPass@123', 6);
  const uRes = await query(
    `INSERT INTO users (email, password_hash, role_id, is_active)
     VALUES ($1, $2, $3, TRUE)
     RETURNING id, email`,
    [email, hash, roleId]
  );
  const userId = uRes.rows[0].id;
  const token = jwt.sign({ userId, id: userId, role: roleName, email }, env.JWT_SECRET, { expiresIn: '1h' });
  return { userId, token, email };
}

async function run() {
  console.log('\n====================================================================');
  console.log('  College Library Management System (Prompt 18) — Live E2E');
  console.log('====================================================================\n');

  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}/api/v1`;

  const ts = Date.now().toString().slice(-6);
  const createdUserIds = [];
  const createdBookIds = [];
  const createdCopyIds = [];
  const createdMemberIds = [];
  const createdLoanIds = [];
  const createdDigitalIds = [];
  const createdVisitIds = [];
  let createdCatCode = `CAT_LIB_${ts}`;
  let createdStudentProfileId = null;
  let createdFacultyProfileId = null;

  try {
    const chairman = await createTempUser('chairman', 'chr_lib', ts);
    const librarian = await createTempUser('librarian', 'lib_chief', ts);
    const asstLib = await createTempUser('assistant_librarian', 'lib_asst', ts);
    const accountant = await createTempUser('accountant', 'acc_lib', ts);
    const stu1 = await createTempUser('student', 'stu1_lib', ts);
    const stu2 = await createTempUser('student', 'stu2_lib', ts);
    const fac1 = await createTempUser('faculty', 'fac1_lib', ts);
    const par1 = await createTempUser('parent', 'par1_lib', ts);

    createdUserIds.push(
      chairman.userId, librarian.userId, asstLib.userId, accountant.userId,
      stu1.userId, stu2.userId, fac1.userId, par1.userId
    );

    // Create student profile & faculty profile cleanly
    const spRes = await query(
      `INSERT INTO student_profiles (user_id, admission_number, first_name, last_name, date_of_birth, gender, primary_phone, status, is_deleted)
       VALUES ($1, $2, 'Lib', 'StudentOne', '2009-05-15', 'Male', '9849009911', 'Active', FALSE) RETURNING id`,
      [stu1.userId, `ADM-LIB-${ts}`]
    );
    createdStudentProfileId = spRes.rows[0].id;

    const fpRes = await query(
      `INSERT INTO faculty_profiles (user_id, employee_code, first_name, last_name, contact_phone, official_email, is_active)
       VALUES ($1, $2, 'Lib', 'FacultyOne', '9848049911', $3, TRUE) RETURNING id`,
      [fac1.userId, `FAC-LIB-${ts}`, fac1.email]
    );
    createdFacultyProfileId = fpRes.rows[0].id;

    // 1. Reference options & Executive overview
    const refRes = await reqJson(baseUrl, '/library/v2/reference-options', { token: chairman.token });
    assert(refRes.status === 200 && Array.isArray(refRes.json?.data?.seats) && refRes.json.data.seats.length > 0, 'Reference options return libraries, categories & reading room seats');

    const ovRes = await reqJson(baseUrl, '/library/v2/overview', { token: chairman.token });
    assert(ovRes.status === 200 && ovRes.json?.data?.kpis !== undefined, 'Executive library overview returns live database KPIs');

    // 2. Category + Book Catalog + Copies + Duplicate Barcode Check
    const catRes = await reqJson(baseUrl, '/library/v2/categories', {
      method: 'POST',
      token: librarian.token,
      body: { code: createdCatCode, name: `Lib Test Cat ${ts}`, category_type: 'academic' },
    });
    assert(catRes.status === 201, 'Chief Librarian can create library category');
    const categoryId = catRes.json?.data?.id;

    const bookRes = await reqJson(baseUrl, '/library/v2/books', {
      method: 'POST',
      token: librarian.token,
      body: {
        title: `Organic Chemistry E2E ${ts}`,
        primary_author: 'Dr. L. K. Sharma',
        category_id: categoryId,
        initial_copies_count: 1,
        purchase_price: 550,
      },
    });
    assert(bookRes.status === 201 && Number(bookRes.json?.data?.total_copies) === 1, 'Book catalog title created with initial physical copy');
    const bookId = bookRes.json?.data?.id;
    createdBookIds.push(bookId);

    const accNo2 = `ACC-LIB-${ts}-02`;
    const bar2 = `BC-LIB-${ts}-02`;
    const copy2Res = await reqJson(baseUrl, '/library/v2/copies', {
      method: 'POST',
      token: asstLib.token,
      body: { book_id: bookId, accession_number: accNo2, barcode: bar2 },
    });
    assert(copy2Res.status === 201, 'Assistant Librarian can register additional physical copy');
    const copy2Id = copy2Res.json?.data?.id;
    createdCopyIds.push(copy2Id);

    const dupCopyRes = await reqJson(baseUrl, '/library/v2/copies', {
      method: 'POST',
      token: asstLib.token,
      body: { book_id: bookId, accession_number: accNo2, barcode: `BC-DIFF-${ts}` },
    });
    assert(dupCopyRes.status === 409, 'Duplicate accession number is rejected with 409 Conflict');

    // Find both copy IDs
    const allCopies = await reqJson(baseUrl, `/library/v2/copies?bookId=${bookId}`, { token: librarian.token });
    const copy1Id = allCopies.json?.data?.find((c) => c.id !== copy2Id)?.id;
    if (copy1Id) createdCopyIds.push(copy1Id);

    // 3. Reference-only Book Isolation
    const refBookRes = await reqJson(baseUrl, '/library/v2/books', {
      method: 'POST',
      token: librarian.token,
      body: {
        title: `Rare Reference Handbook ${ts}`,
        primary_author: 'Prof. Archivist',
        is_reference_only: true,
        initial_copies_count: 1,
      },
    });
    const refBookId = refBookRes.json?.data?.id;
    createdBookIds.push(refBookId);
    const refCopies = await reqJson(baseUrl, `/library/v2/copies?bookId=${refBookId}`, { token: librarian.token });
    const refCopyId = refCopies.json?.data?.[0]?.id;
    if (refCopyId) createdCopyIds.push(refCopyId);

    // 4. Memberships
    const mStu1 = await reqJson(baseUrl, '/library/v2/memberships', {
      method: 'POST',
      token: librarian.token,
      body: { user_id: stu1.userId, max_books_allowed: 1 },
    });
    const mStu2 = await reqJson(baseUrl, '/library/v2/memberships', {
      method: 'POST',
      token: librarian.token,
      body: { user_id: stu2.userId, max_books_allowed: 2 },
    });
    const mFac1 = await reqJson(baseUrl, '/library/v2/memberships', {
      method: 'POST',
      token: librarian.token,
      body: { user_id: fac1.userId, member_category: 'faculty', max_books_allowed: 5 },
    });
    assert(mStu1.status === 201 && mStu2.status === 201 && mFac1.status === 201, 'Student and Faculty memberships provisioned');
    const memStu1Id = mStu1.json.data.id;
    const memStu2Id = mStu2.json.data.id;
    const memFac1Id = mFac1.json.data.id;
    createdMemberIds.push(memStu1Id, memStu2Id, memFac1Id);

    // 5. Accountant RBAC Check on Circulation Desk
    const accIssue = await reqJson(baseUrl, '/library/v2/circulation/issue', {
      method: 'POST',
      token: accountant.token,
      body: { copy_id: copy1Id, membership_id: memStu1Id },
    });
    assert(accIssue.status === 403, 'Accountant is blocked from issuing physical books (403)');

    // 6. Concurrent Same-Copy Issue Lock Test
    const [raceA, raceB] = await Promise.all([
      reqJson(baseUrl, '/library/v2/circulation/issue', {
        method: 'POST',
        token: librarian.token,
        body: { copy_id: copy1Id, membership_id: memStu1Id },
      }),
      reqJson(baseUrl, '/library/v2/circulation/issue', {
        method: 'POST',
        token: asstLib.token,
        body: { copy_id: copy1Id, membership_id: memStu2Id },
      }),
    ]);
    const okRace = [raceA, raceB].filter((r) => r.status === 201);
    const conflictRace = [raceA, raceB].filter((r) => r.status === 409);
    assert(okRace.length === 1 && conflictRace.length === 1, 'Concurrent issue on identical copy allows strictly 1 success (201) and blocks 1 (409)');
    const activeLoan1 = okRace[0]?.json?.data;
    if (activeLoan1?.id) createdLoanIds.push(activeLoan1.id);

    // Determine who got copy1 so we test limit or reference-only properly
    const stu1GotIt = activeLoan1?.membership_id === memStu1Id;
    if (!stu1GotIt) {
      await reqJson(baseUrl, '/library/v2/circulation/issue', {
        method: 'POST',
        token: librarian.token,
        body: { copy_id: copy2Id, membership_id: memStu1Id },
      }).then((r) => { if (r.json?.data?.id) createdLoanIds.push(r.json.data.id); });
    }

    // Check reference-only copy: Student blocked (403), Faculty allowed (201)
    const refStuTry = await reqJson(baseUrl, '/library/v2/circulation/issue', {
      method: 'POST',
      token: librarian.token,
      body: { copy_id: refCopyId, membership_id: memStu2Id },
    });
    assert(refStuTry.status === 403, 'Student cannot borrow reference-only volume (403)');

    const refFacTry = await reqJson(baseUrl, '/library/v2/circulation/issue', {
      method: 'POST',
      token: librarian.token,
      body: { copy_id: refCopyId, membership_id: memFac1Id },
    });
    assert(refFacTry.status === 201, 'Faculty allowed to borrow reference volume under institutional policy (201)');
    if (refFacTry.json?.data?.id) createdLoanIds.push(refFacTry.json.data.id);

    // 7. FIFO Reservation Queue + Blocked Renewal + Fair Allocation on Return
    const waitlistUser = stu1GotIt ? stu2 : stu1;
    const waitlistMemId = stu1GotIt ? memStu2Id : memStu1Id;
    const resQueue = await reqJson(baseUrl, '/library/v2/reservations', {
      method: 'POST',
      token: waitlistUser.token,
      body: { book_id: bookId, membership_id: waitlistMemId },
    });
    assert(resQueue.status === 201 && Number(resQueue.json?.data?.queue_position) >= 1, 'Reservation placed in FIFO waitlist queue');

    // Holder tries self-renewal -> blocked because another member is waiting
    const holderUser = stu1GotIt ? stu1 : stu2;
    const blockedRenew = await reqJson(baseUrl, '/library/v2/circulation/renew', {
      method: 'POST',
      token: holderUser.token,
      body: { loan_id: activeLoan1.id, reason: 'Try renew while waitlisted' },
    });
    assert(blockedRenew.status === 409, 'Self-renewal is blocked cleanly (409) when active reservation waitlist exists');

    // Return activeLoan1 -> copy1 automatically allocated to waitlist reservation
    const ret1 = await reqJson(baseUrl, '/library/v2/circulation/return', {
      method: 'POST',
      token: librarian.token,
      body: { loan_id: activeLoan1.id, return_condition: 'Good Condition' },
    });
    assert(ret1.status === 200 && ret1.json?.data?.assigned_reservation?.status === 'available_for_collection', 'Returning copy automatically fulfills top queued reservation');

    // Cancel waitlist reservation so cleanup & copy availability remain clear
    const cancelR = await reqJson(baseUrl, `/library/v2/reservations/${resQueue.json.data.id}/cancel`, {
      method: 'POST',
      token: waitlistUser.token,
      body: { reason: 'E2E done' },
    });
    assert(cancelR.status === 200 && cancelR.json?.data?.status === 'cancelled', 'Reservation cancelled and copy released');

    // 8. Renewal preserving original_due_date (using refFacTry loan)
    const origDueBefore = String(refFacTry.json.data.due_date).slice(0, 10);
    const renewOk = await reqJson(baseUrl, '/library/v2/circulation/renew', {
      method: 'POST',
      token: fac1.token,
      body: { loan_id: refFacTry.json.data.id, reason: 'Research extension', renewal_days: 7 },
    });
    assert(
      renewOk.status === 200
      && renewOk.json?.data?.renewal_count === 1
      && String(renewOk.json?.data?.original_due_date).slice(0, 10) === origDueBefore,
      'Loan renewal increments renewal_count while preserving original_due_date'
    );

    // 9. Overdue Simulation, Overdue Scan, Fine Waiver RBAC & Accountant Reconciliation
    await query(`UPDATE library_loans SET due_date = CURRENT_TIMESTAMP - INTERVAL '5 days' WHERE id = $1`, [refFacTry.json.data.id]);
    const scanRes = await reqJson(baseUrl, '/library/v2/circulation/overdue-scan', { method: 'POST', token: librarian.token });
    assert(scanRes.status === 200 && Number(scanRes.json?.data?.marked_overdue) >= 1, 'Overdue scan detects overdue loan');

    // Return copy2 or copy1 with Major Damage to guarantee a chargeable fine + incident
    const issueDmg = await reqJson(baseUrl, '/library/v2/circulation/issue', {
      method: 'POST',
      token: librarian.token,
      body: { copy_id: copy1Id, membership_id: memStu2Id },
    });
    if (issueDmg.json?.data?.id) createdLoanIds.push(issueDmg.json.data.id);

    const retDmg = await reqJson(baseUrl, '/library/v2/circulation/return', {
      method: 'POST',
      token: asstLib.token,
      body: {
        loan_id: issueDmg.json.data.id,
        return_condition: 'Major Damage',
        assessed_damage_cost: 120,
        damage_notes: 'Torn spine E2E check',
      },
    });
    assert(retDmg.status === 200 && (retDmg.json?.data?.fines || []).length >= 1, 'Damaged return logs incident and generates assessed fine');
    const fineId = retDmg.json.data.fines[0].id;

    // Request fine waiver & verify Assistant Librarian blocked from approving, Chairman approves partial
    const wReq = await reqJson(baseUrl, '/library/v2/fines/waivers', {
      method: 'POST',
      token: asstLib.token,
      body: { fine_id: fineId, waive_amount: 20, reason: 'Good student concession' },
    });
    assert(wReq.status === 201, 'Assistant Librarian can submit fine waiver request');
    const waiverId = wReq.json.data.id;

    const wAsstApprove = await reqJson(baseUrl, `/library/v2/fines/waivers/${waiverId}`, {
      method: 'PATCH',
      token: asstLib.token,
      body: { decision: 'approved' },
    });
    assert(wAsstApprove.status === 403, 'Assistant Librarian cannot approve fine waiver (403)');

    const wChairApprove = await reqJson(baseUrl, `/library/v2/fines/waivers/${waiverId}`, {
      method: 'PATCH',
      token: chairman.token,
      body: { decision: 'approved', review_notes: 'Approved concession' },
    });
    assert(wChairApprove.status === 200 && wChairApprove.json?.data?.status === 'approved', 'Chairman approves partial fine waiver');

    // Overpayment guard (balance is 100)
    const overPay = await reqJson(baseUrl, '/library/v2/fines/payments', {
      method: 'POST',
      token: accountant.token,
      body: { fine_id: fineId, amount_paid: 500, payment_method: 'cash' },
    });
    assert(overPay.status === 400, 'Overpaying fine above balance is rejected (400)');

    // Accountant collects exact balance 100
    const accPay = await reqJson(baseUrl, '/library/v2/fines/payments', {
      method: 'POST',
      token: accountant.token,
      body: { fine_id: fineId, amount_paid: 100, payment_method: 'upi_counter', transaction_reference: `UPI-${ts}` },
    });
    assert(
      accPay.status === 201
      && accPay.json?.data?.fine?.status === 'paid'
      && accPay.json?.data?.fine?.accountant_reconciled === true,
      'Accountant collects fine balance, issues receipt & reconciles cleanly'
    );

    // 10. Digital Resource Access Isolation
    const digRes = await reqJson(baseUrl, '/library/v2/digital-resources', {
      method: 'POST',
      token: librarian.token,
      body: {
        title: `Faculty Research Vault ${ts}`,
        resource_type: 'pdf',
        access_type: 'faculty_only',
        file_url: 'https://library.example.edu/faculty-key.pdf',
      },
    });
    assert(digRes.status === 201, 'Digital faculty-only resource published cleanly');
    const digId = digRes.json.data.id;
    createdDigitalIds.push(digId);

    const stuDigTry = await reqJson(baseUrl, `/library/v2/digital-resources/${digId}/access`, {
      method: 'POST',
      token: stu1.token,
      body: { access_type: 'view' },
    });
    assert(stuDigTry.status === 403, 'Student blocked from accessing faculty-only digital document (403)');

    const facDigOk = await reqJson(baseUrl, `/library/v2/digital-resources/${digId}/access`, {
      method: 'POST',
      token: fac1.token,
      body: { access_type: 'view' },
    });
    assert(facDigOk.status === 200 && Number(facDigOk.json?.data?.view_count) >= 1, 'Faculty access succeeds & increments view count');

    // 11. Isolated Library Visit & Reading Room Seat Lock
    const availSeat = refRes.json.data.seats.find((s) => s.status === 'available');
    const checkIn1 = await reqJson(baseUrl, '/library/v2/visits/check-in', {
      method: 'POST',
      token: librarian.token,
      body: { membership_id: memStu1Id, seat_id: availSeat.id, purpose: 'Reading & Self-Study' },
    });
    assert(checkIn1.status === 201, 'Library visit check-in locks reading room seat');
    const visitId = checkIn1.json.data.id;
    createdVisitIds.push(visitId);

    const checkInConflict = await reqJson(baseUrl, '/library/v2/visits/check-in', {
      method: 'POST',
      token: librarian.token,
      body: { membership_id: memStu2Id, seat_id: availSeat.id, purpose: 'Reading & Self-Study' },
    });
    assert(checkInConflict.status === 409, 'Concurrent check-in onto already occupied reading room seat blocked (409)');

    const checkOut1 = await reqJson(baseUrl, `/library/v2/visits/${visitId}/check-out`, {
      method: 'POST',
      token: librarian.token,
    });
    assert(checkOut1.status === 200 && checkOut1.json?.data?.status === 'checked_out', 'Library check-out frees reading room seat');

    // 12. Parent Visibility Setting Gate
    const parAllow = await reqJson(baseUrl, '/library/v2/my-overview', { token: par1.token });
    assert(parAllow.status === 200 && parAllow.json?.data?.role === 'parent', 'Parent library overview loads when enabled by policy');

    await reqJson(baseUrl, '/library/v2/settings', {
      method: 'PUT',
      token: chairman.token,
      body: { parent_view_enabled: false },
    });
    const parBlocked = await reqJson(baseUrl, '/library/v2/my-overview', { token: par1.token });
    assert(parBlocked.status === 403, 'Parent library access returns 403 when disabled by library policy');

    // Restore policy cleanly
    await reqJson(baseUrl, '/library/v2/settings', {
      method: 'PUT',
      token: chairman.token,
      body: { parent_view_enabled: true },
    });

    console.log(`\n====================================================================`);
    console.log(`  RESULT: ${passed} / ${total} Library Management Tests Passed`);
    console.log(`====================================================================\n`);
    if (passed !== total) process.exitCode = 1;
  } finally {
    // Clean up all test rows safely in FK order
    try {
      if (createdVisitIds.length) {
        await query(`DELETE FROM library_visits WHERE id = ANY($1::uuid[])`, [createdVisitIds]);
      }
      if (createdDigitalIds.length) {
        await query(`DELETE FROM library_digital_resources WHERE id = ANY($1::uuid[])`, [createdDigitalIds]);
      }
      if (createdMemberIds.length) {
        await query(`DELETE FROM library_fine_payments WHERE membership_id = ANY($1::uuid[])`, [createdMemberIds]);
        await query(`DELETE FROM library_fine_waiver_requests WHERE membership_id = ANY($1::uuid[])`, [createdMemberIds]);
        await query(`DELETE FROM library_fines WHERE membership_id = ANY($1::uuid[])`, [createdMemberIds]);
        await query(`DELETE FROM library_resource_incidents WHERE membership_id = ANY($1::uuid[])`, [createdMemberIds]);
        await query(`DELETE FROM library_reservations WHERE membership_id = ANY($1::uuid[])`, [createdMemberIds]);
        await query(`DELETE FROM library_loans WHERE membership_id = ANY($1::uuid[])`, [createdMemberIds]);
      }
      if (createdCopyIds.length) {
        await query(`DELETE FROM library_inventory_history WHERE copy_id = ANY($1::uuid[])`, [createdCopyIds]);
        await query(`DELETE FROM library_book_copies WHERE id = ANY($1::uuid[])`, [createdCopyIds]);
      }
      if (createdMemberIds.length) {
        await query(`DELETE FROM library_memberships WHERE id = ANY($1::uuid[])`, [createdMemberIds]);
      }
      if (createdBookIds.length) {
        await query(`DELETE FROM library_books WHERE id = ANY($1::uuid[])`, [createdBookIds]);
      }
      await query(`DELETE FROM library_categories WHERE code = $1`, [createdCatCode]);
      if (createdStudentProfileId) await query(`DELETE FROM student_profiles WHERE id = $1`, [createdStudentProfileId]);
      if (createdFacultyProfileId) await query(`DELETE FROM faculty_profiles WHERE id = $1`, [createdFacultyProfileId]);
      if (createdUserIds.length) {
        await query(`DELETE FROM notifications WHERE user_id = ANY($1::uuid[])`, [createdUserIds]);
        await query(`DELETE FROM library_audit_logs WHERE actor_id = ANY($1::uuid[])`, [createdUserIds]);
        await query(`DELETE FROM users WHERE id = ANY($1::uuid[])`, [createdUserIds]);
      }
      await query(`DELETE FROM users WHERE email LIKE '%@libtest.edu'`);
    } catch (cleanErr) {
      console.error('Teardown warning:', cleanErr.message);
    }
    server.close();
    await closePool();
  }
}

run();
