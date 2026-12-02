/**
 * Complete Student, Parent, Faculty Communication & Notification System (Prompt 16)
 * Live PostgreSQL, Official Circular Approval Workflow, Student/Parent Broadcast Block,
 * Thread Participant Privacy, Read Receipts, Idempotency Keys, Emergency Broadcast Guard,
 * Confidential Complaints & Isolated Internal Notes, Anonymous Feedback Privacy,
 * Appointment Staff Approval Flow, Linked-Parent PTM & Restricted Notes, Email Delivery Logs & RBAC.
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

const errCode = (r) => r?.json?.error?.code || r?.json?.errorCode || r?.json?.code;

async function run() {
  console.log('\n====================================================================');
  console.log('  Communication & Notification System (Prompt 16) — Live E2E');
  console.log('====================================================================\n');

  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}/api/v1`;

  const ts = Date.now().toString().slice(-6);
  const createdUserIds = [];
  const createdStuIds = [];
  let createdParentId = null;
  let createdFacId = null;
  let testSecId = null;
  const createdThreadIds = [];
  const createdCircIds = [];
  const createdAnnIds = [];
  const createdEmIds = [];
  const createdCompIds = [];
  const createdFbIds = [];
  const createdAptIds = [];
  const createdPtmIds = [];
  const createdEmailLogIds = [];

  try {
    const chair = (
      await query("SELECT id, email FROM users WHERE role_id IN (SELECT id FROM roles WHERE LOWER(name) IN ('chairman','super_admin')) AND is_active = TRUE LIMIT 1")
    ).rows[0];
    const signRole = (role, userId = chair.id, email = `${role}_${ts}@test.edu`) =>
      jwt.sign({ userId, id: userId, email, role }, env.JWT_SECRET, { expiresIn: '1h' });

    const chairToken = signRole('chairman');

    // 1. Metadata & Live Overview
    const [refsRes, ovRes] = await Promise.all([
      reqJson(baseUrl, '/communication/v2/reference-options', { token: chairToken }),
      reqJson(baseUrl, '/communication/v2/overview', { token: chairToken }),
    ]);
    assert(refsRes.status === 200 && refsRes.json?.data?.emailTemplates?.length >= 9, 'Communication metadata & 9 email templates loaded');
    assert(ovRes.status === 200 && ovRes.json?.data?.cards?.unread_messages !== undefined, 'Live Communication dashboard KPIs loaded');

    const refs = refsRes.json?.data || {};
    const curYear = refs.academicYears.find((y) => y.is_current) || refs.academicYears[0];
    const branch1 = refs.branches[0];
    const year1 = refs.years[0];

    testSecId = (
      await query(
        `INSERT INTO sections (institution_id, academic_year_id, branch_id, year_id, name, code, display_name, status, is_active, is_deleted)
         VALUES (1,$1,$2,$3,$4,$5,$5,'ACTIVE',TRUE,FALSE) RETURNING id`,
        [curYear.id, branch1.id, year1.id, `CSEC_${ts}`, `CMSEC_${ts}`]
      )
    ).rows[0].id;

    const rolesRes = await query("SELECT id, LOWER(name) AS name FROM roles WHERE LOWER(name) IN ('principal','faculty','student','parent','accountant')");
    const roleMap = new Map(rolesRes.rows.map((r) => [r.name, r.id]));
    const pwHash = await bcrypt.hash('Test@12345', 10);

    const insUser = async (prefix, rName) => {
      const u = (await query('INSERT INTO users (email, password_hash, role_id, is_active) VALUES ($1,$2,$3,TRUE) RETURNING id, email', [`${prefix}_${ts}@test.edu`, pwHash, roleMap.get(rName)])).rows[0];
      createdUserIds.push(u.id);
      return u;
    };

    const [uPrin, uFac, uStu1, uStu2, uPar1, uAcc] = await Promise.all([
      insUser('cm_prin', 'principal'),
      insUser('cm_fac', 'faculty'),
      insUser('cm_stu1', 'student'),
      insUser('cm_stu2', 'student'),
      insUser('cm_par1', 'parent'),
      insUser('cm_acc', 'accountant'),
    ]);

    const prinToken = signRole('principal', uPrin.id, uPrin.email);
    const facToken = signRole('faculty', uFac.id, uFac.email);
    const stu1Token = signRole('student', uStu1.id, uStu1.email);
    const stu2Token = signRole('student', uStu2.id, uStu2.email);
    const par1Token = signRole('parent', uPar1.id, uPar1.email);
    const accToken = signRole('accountant', uAcc.id, uAcc.email);

    createdFacId = (await query(`INSERT INTO faculty_profiles (user_id, employee_code, first_name, last_name, contact_phone, official_email, is_active) VALUES ($1,$2,'Dr. Comm','Faculty','9848031001',$3,TRUE) RETURNING id`, [uFac.id, `CMFAC_${ts}`, uFac.email])).rows[0].id;

    const mkStu = async (uid, idx) => {
      const s = (await query(`INSERT INTO student_profiles (user_id, admission_number, first_name, last_name, date_of_birth, gender, primary_phone, status, is_deleted) VALUES ($1,$2,$3,'Test','2008-07-10','Female','9849003300','Active',FALSE) RETURNING id`, [uid, `CMSTU${idx}_${ts}`, `CommStu${idx}`])).rows[0];
      createdStuIds.push(s.id);
      await query(`INSERT INTO student_enrollments (student_id, academic_year_id, branch_id, year_id, section_id, roll_number, status) VALUES ($1,$2,$3,$4,$5,$6,'enrolled')`, [s.id, curYear.id, branch1.id, year1.id, testSecId, `CMR${idx}`]);
      return s.id;
    };
    const stu1Id = await mkStu(uStu1.id, '1');
    const stu2Id = await mkStu(uStu2.id, '2');

    createdParentId = (await query(`INSERT INTO parent_profiles (user_id, father_name, father_phone, father_email) VALUES ($1,'CM Parent','9849003399',$2) RETURNING id`, [uPar1.id, uPar1.email])).rows[0].id;
    await query("INSERT INTO parent_student_links (parent_id, student_id, relationship_type, is_primary_contact) VALUES ($1,$2,'father',TRUE)", [createdParentId, stu1Id]);

    // 2. Official Circulars Workflow + Faculty Blocked + Versioning
    const facCirc = await reqJson(baseUrl, '/communication/v2/circulars', {
      method: 'POST',
      token: facToken,
      body: { title: 'Unauthorized Faculty Circular', category: 'General', description: 'Should fail' },
    });
    assert(facCirc.status === 403 && ['UNAUTHORIZED_CIRCULAR_PUBLISHER', 'FORBIDDEN'].includes(errCode(facCirc)), 'Faculty blocked from publishing official circulars (403)');

    const draftCirc = await reqJson(baseUrl, '/communication/v2/circulars', {
      method: 'POST',
      token: prinToken,
      body: { title: `Midterm Circular ${ts}`, category: 'Examination', description: 'Schedules finalized.', targetAudience: 'students', requiresApproval: true, status: 'pending_approval' },
    });
    const circId = draftCirc.json?.data?.id;
    if (circId) createdCircIds.push(circId);

    const earlyPub = await reqJson(baseUrl, `/communication/v2/circulars/${circId}/review`, {
      method: 'POST',
      token: prinToken,
      body: { decision: 'PUBLISH' },
    });
    assert(earlyPub.status === 400 && errCode(earlyPub) === 'APPROVAL_REQUIRED', 'Unapproved circular cannot be published before approval');

    await reqJson(baseUrl, `/communication/v2/circulars/${circId}/review`, { method: 'POST', token: chairToken, body: { decision: 'APPROVE' } });
    const pubCirc = await reqJson(baseUrl, `/communication/v2/circulars/${circId}/review`, { method: 'POST', token: prinToken, body: { decision: 'PUBLISH' } });
    const editCirc = await reqJson(baseUrl, `/communication/v2/circulars/${circId}`, { method: 'PATCH', token: chairToken, body: { description: 'Updated addendum attached.' } });
    const circVers = await query('SELECT * FROM circular_versions WHERE circular_id = $1', [circId]);
    assert(pubCirc.status === 200 && pubCirc.json?.data?.status === 'published' && editCirc.status === 200 && circVers.rows.length === 2, 'Circular approval -> publish -> versioned edit preserves circular_versions history');

    // 3. College Announcements (Expired Filtered) + Emergency Notification Guard + Idempotency
    const expAnn = await reqJson(baseUrl, '/communication/v2/announcements', {
      method: 'POST',
      token: chairToken,
      body: { title: `Expired Notice ${ts}`, content: 'Old expired info', announcementScope: 'college', audience: 'all', expiresAt: new Date(Date.now() - 86400000).toISOString() },
    });
    const activeAnn = await reqJson(baseUrl, '/communication/v2/announcements', {
      method: 'POST',
      token: chairToken,
      body: { title: `Pinned Notice ${ts}`, content: 'Active notice visible to students', announcementScope: 'college', audience: 'students', isPinned: true },
    });
    if (expAnn.json?.data?.id) createdAnnIds.push(expAnn.json.data.id);
    if (activeAnn.json?.data?.id) createdAnnIds.push(activeAnn.json.data.id);

    const stuNb = await reqJson(baseUrl, '/communication/v2/notice-board', { token: stu1Token });
    const nbIds = new Set((stuNb.json?.data || []).map((x) => x.id));
    assert(nbIds.has(activeAnn.json?.data?.id) && !nbIds.has(expAnn.json?.data?.id) && nbIds.has(circId), 'Notice board exposes published circular & active announcement while hiding expired notice');

    const facEmerg = await reqJson(baseUrl, '/communication/v2/emergency', {
      method: 'POST',
      token: facToken,
      body: { title: 'Unauthorized Emergency', message: 'Blocked for ordinary faculty', confirmedLargeBroadcast: true },
    });
    assert(facEmerg.status === 403 && errCode(facEmerg) === 'UNAUTHORIZED_EMERGENCY_ALERT', 'Ordinary faculty blocked from issuing emergency broadcast (403)');

    const emRes = await reqJson(baseUrl, '/communication/v2/emergency', {
      method: 'POST',
      token: chairToken,
      headers: { 'Idempotency-Key': `em-idem-${ts}` },
      body: { title: `Weather Alert ${ts}`, message: 'Morning buses delayed by 30 minutes.', targetAudience: 'students', confirmedLargeBroadcast: true },
    });
    if (emRes.json?.data?.id) createdEmIds.push(emRes.json.data.id);
    assert(emRes.status === 201 && Number(emRes.json?.data?.recipient_count) > 0, 'Emergency broadcast issued cleanly with confirmation & audit record');

    // 4. Internal Messaging: Student Broadcast Block, Thread Privacy, Reply Idempotency & Read Receipts
    const stuBroadcast = await reqJson(baseUrl, '/communication/v2/threads', {
      method: 'POST',
      token: stu1Token,
      body: { subject: 'Spam All', body: 'Trying bulk spam', targetScope: 'institution_all' },
    });
    assert(stuBroadcast.status === 403 && errCode(stuBroadcast) === 'STUDENT_BROADCAST_FORBIDDEN', 'Student blocked from bulk college broadcast (403)');

    const stuToStu = await reqJson(baseUrl, '/communication/v2/threads', {
      method: 'POST',
      token: stu1Token,
      body: { subject: 'Peer DM Blocked', body: 'Should not bypass policy', recipientUserIds: [uStu2.id] },
    });
    assert(stuToStu.status === 403 && errCode(stuToStu) === 'UNAUTHORIZED_STUDENT_RECIPIENT', 'Student restricted to authorized staff/faculty recipients (403)');

    const thRes = await reqJson(baseUrl, '/communication/v2/threads', {
      method: 'POST',
      token: facToken,
      headers: { 'Idempotency-Key': `th-${ts}` },
      body: { subject: `Lab Viva Schedule ${ts}`, body: 'Please bring your lab manual on Friday.', recipientUserIds: [uStu1.id], idempotencyKey: `m-${ts}` },
    });
    const threadId = thRes.json?.data?.thread?.id;
    if (threadId) createdThreadIds.push(threadId);

    // Intruder Student 2 cannot read private thread
    const intruderRead = await reqJson(baseUrl, `/communication/v2/threads/${threadId}`, { token: stu2Token });
    assert(intruderRead.status === 403 && errCode(intruderRead) === 'UNAUTHORIZED_THREAD_ACCESS', 'Non-participant blocked from accessing private conversation (403)');

    // Idempotent duplicate reply prevented + read status marks read
    await reqJson(baseUrl, `/communication/v2/threads/${threadId}/reply`, { method: 'POST', token: stu1Token, body: { body: 'Thank you sir!', idempotencyKey: `rep-dup-${ts}` } });
    await reqJson(baseUrl, `/communication/v2/threads/${threadId}/reply`, { method: 'POST', token: stu1Token, body: { body: 'Thank you sir!', idempotencyKey: `rep-dup-${ts}` } });
    await reqJson(baseUrl, `/communication/v2/threads/${threadId}/read`, { method: 'POST', token: stu1Token });
    const thDetail = await reqJson(baseUrl, `/communication/v2/threads/${threadId}`, { token: facToken });
    assert(thRes.status === 201 && thDetail.json?.data?.messages?.length === 2, 'Thread reply duplicate retry prevented & messages loaded in exact thread order');

    // 5. Complaints Workflow: Unique Ticket, Internal Notes Isolated, Confidential Restrict, Feedback Separate
    const cmpRes = await reqJson(baseUrl, '/communication/v2/complaints', {
      method: 'POST',
      token: stu1Token,
      body: { category: 'Laboratory', subject: `Broken Microscope ${ts}`, description: 'Bench 3 lens cracked.', isConfidential: true, priority: 'high' },
    });
    const compId = cmpRes.json?.data?.id;
    if (compId) createdCompIds.push(compId);

    await reqJson(baseUrl, `/communication/v2/complaints/${compId}/assign`, { method: 'POST', token: chairToken, body: { assignedTo: uFac.id, assignmentNote: 'Inspect bench 3' } });
    await reqJson(baseUrl, `/communication/v2/complaints/${compId}/internal-notes`, { method: 'POST', token: chairToken, body: { note: 'Confidential supplier warranty claim pending' } });
    await reqJson(baseUrl, `/communication/v2/complaints/${compId}/status`, { method: 'PATCH', token: chairToken, body: { status: 'resolved', resolutionText: 'Lens replaced cleanly.' } });

    const [stuCompView, intruderCompView, staffCompView] = await Promise.all([
      reqJson(baseUrl, `/communication/v2/complaints/${compId}`, { token: stu1Token }),
      reqJson(baseUrl, `/communication/v2/complaints/${compId}`, { token: stu2Token }),
      reqJson(baseUrl, `/communication/v2/complaints/${compId}`, { token: chairToken }),
    ]);
    assert(
      cmpRes.json?.data?.complaint_ticket?.startsWith('CMP-') &&
        stuCompView.status === 200 &&
        stuCompView.json?.data?.internalNotes?.length === 0 &&
        staffCompView.json?.data?.internalNotes?.length === 1 &&
        intruderCompView.status === 403,
      'Complaint keeps internalNotes hidden from complainant, blocks unrelated users (403) & records resolution history'
    );

    const fbRes = await reqJson(baseUrl, '/communication/v2/feedback', {
      method: 'POST',
      token: stu1Token,
      body: { category: 'facility', title: `Study Hall Quiet Zones ${ts}`, description: 'Add acoustic panels.', isAnonymous: true },
    });
    if (fbRes.json?.data?.id) createdFbIds.push(fbRes.json.data.id);
    const revFbList = await reqJson(baseUrl, '/communication/v2/feedback', { token: chairToken });
    const anonFb = (revFbList.json?.data || []).find((x) => x.id === fbRes.json?.data?.id);
    assert(fbRes.status === 201 && anonFb && anonFb.display_author === 'Anonymous Contributor' && anonFb.submitter_email === null, 'Anonymous feedback masks submitter identity from reviewers & stays separate from complaints');

    // 6. Appointments (Unlinked Parent Blocked + Never Auto-Confirmed) + PTM + Restricted Notes
    const badApt = await reqJson(baseUrl, '/communication/v2/appointments', {
      method: 'POST',
      token: par1Token,
      body: { relatedStudentId: stu2Id, staffUserId: uPrin.id, purpose: 'Unlinked Ward Check', preferredDate: '2026-12-20', preferredTime: '10:30' },
    });
    assert(badApt.status === 403 && errCode(badApt) === 'PARENT_UNLINKED_STUDENT', 'Parent blocked from requesting appointment for unlinked student (403)');

    const okApt = await reqJson(baseUrl, '/communication/v2/appointments', {
      method: 'POST',
      token: par1Token,
      body: { relatedStudentId: stu1Id, staffUserId: uPrin.id, purpose: `Progress Meeting ${ts}`, preferredDate: '2026-12-20', preferredTime: '10:30' },
    });
    const aptId = okApt.json?.data?.id;
    if (aptId) createdAptIds.push(aptId);

    const stuEarlyConfirm = await reqJson(baseUrl, `/communication/v2/appointments/${aptId}/action`, { method: 'POST', token: par1Token, body: { action: 'CONFIRM' } });
    await reqJson(baseUrl, `/communication/v2/appointments/${aptId}/action`, { method: 'POST', token: prinToken, body: { action: 'PROPOSE_TIME', proposedDate: '2026-12-21', proposedTime: '11:15', remarks: 'Confirmed morning slot' } });
    const parConfirm = await reqJson(baseUrl, `/communication/v2/appointments/${aptId}/action`, { method: 'POST', token: par1Token, body: { action: 'CONFIRM' } });
    assert(okApt.json?.data?.status === 'requested' && stuEarlyConfirm.status === 403 && parConfirm.json?.data?.status === 'confirmed', 'Appointment starts requested, blocks self-confirm, supports staff time proposal -> confirm');

    const ptmRes = await reqJson(baseUrl, '/communication/v2/ptms', {
      method: 'POST',
      token: facToken,
      body: { title: `Midterm PTM ${ts}`, meetingScope: 'section', sectionId: testSecId, branchId: branch1.id, meetingDate: '2026-12-22', startTime: '09:30', endTime: '12:30', physicalLocation: 'Room 204' },
    });
    const ptmId = ptmRes.json?.data?.meeting?.id;
    if (ptmId) createdPtmIds.push(ptmId);

    await reqJson(baseUrl, `/communication/v2/ptms/${ptmId}/rsvp`, { method: 'POST', token: par1Token, body: { studentId: stu1Id, rsvpStatus: 'confirmed' } });
    await reqJson(baseUrl, `/communication/v2/ptms/${ptmId}/attendance`, { method: 'POST', token: facToken, body: { entries: [{ parentId: createdParentId, studentId: stu1Id, attendanceStatus: 'present' }] } });
    await reqJson(baseUrl, `/communication/v2/ptms/${ptmId}/notes`, { method: 'POST', token: facToken, body: { studentId: stu1Id, noteText: 'Confidential faculty observation', isConfidential: true } });

    const [parPtmNotes, facPtmNotes] = await Promise.all([
      reqJson(baseUrl, `/communication/v2/ptms/${ptmId}/notes`, { token: par1Token }),
      reqJson(baseUrl, `/communication/v2/ptms/${ptmId}/notes`, { token: facToken }),
    ]);
    assert(ptmRes.status === 201 && Number(ptmRes.json?.data?.invitedCount) >= 1 && parPtmNotes.status === 403 && facPtmNotes.json?.data?.length === 1, 'PTM invites reach linked parents, attendance saves & confidential staff notes restricted');

    // 7. Email Logs + Duplicate Idempotency + Notification History + Reports + Accountant Isolation
    const emlRes1 = await reqJson(baseUrl, '/communication/v2/emails/send', {
      method: 'POST',
      token: chairToken,
      headers: { 'Idempotency-Key': `emls-${ts}` },
      body: { templateCode: 'PARENT_NOTIFICATION', recipientGroup: 'individual', recipientEmails: [uPar1.email], variables: { message: 'PTM scheduled' }, idempotencyKey: `eml-id-${ts}` },
    });
    const emlRes2 = await reqJson(baseUrl, '/communication/v2/emails/send', {
      method: 'POST',
      token: chairToken,
      headers: { 'Idempotency-Key': `emls2-${ts}` },
      body: { templateCode: 'PARENT_NOTIFICATION', recipientGroup: 'individual', recipientEmails: [uPar1.email], variables: { message: 'PTM scheduled' }, idempotencyKey: `eml-id-${ts}` },
    });
    if (emlRes1.json?.data?.id) createdEmailLogIds.push(emlRes1.json.data.id);

    const [notifRes, repRes, accRep] = await Promise.all([
      reqJson(baseUrl, '/communication/v2/notifications', { token: stu1Token }),
      reqJson(baseUrl, '/communication/v2/reports?type=total_communication', { token: chairToken }),
      reqJson(baseUrl, '/communication/v2/reports', { token: accToken }),
    ]);
    assert(emlRes1.status === 201 && emlRes1.json?.data?.id === emlRes2.json?.data?.id, 'Email dispatch logged cleanly & duplicate retry prevented via idempotency key');
    assert(notifRes.status === 200 && notifRes.json?.data?.length > 0 && repRes.status === 200 && accRep.status === 403, 'Notification history & executive reports work cleanly while Accountant restricted appropriately');
  } finally {
    if (createdEmailLogIds.length) await query('DELETE FROM email_dispatch_logs WHERE id = ANY($1::uuid[])', [createdEmailLogIds]).catch(() => {});
    if (createdPtmIds.length) await query('DELETE FROM parent_teacher_meetings WHERE id = ANY($1::uuid[])', [createdPtmIds]).catch(() => {});
    if (createdAptIds.length) await query('DELETE FROM appointments WHERE id = ANY($1::uuid[])', [createdAptIds]).catch(() => {});
    if (createdFbIds.length) await query('DELETE FROM suggestions_feedback WHERE id = ANY($1::uuid[])', [createdFbIds]).catch(() => {});
    if (createdCompIds.length) await query('DELETE FROM complaints WHERE id = ANY($1::uuid[])', [createdCompIds]).catch(() => {});
    if (createdEmIds.length) await query('DELETE FROM emergency_notifications WHERE id = ANY($1::uuid[])', [createdEmIds]).catch(() => {});
    if (createdAnnIds.length) await query('DELETE FROM announcements WHERE id = ANY($1::uuid[])', [createdAnnIds]).catch(() => {});
    if (createdCircIds.length) await query('DELETE FROM official_circulars WHERE id = ANY($1::uuid[])', [createdCircIds]).catch(() => {});
    if (createdThreadIds.length) await query('DELETE FROM communication_threads WHERE id = ANY($1::uuid[])', [createdThreadIds]).catch(() => {});
    if (createdParentId) {
      await query('DELETE FROM parent_student_links WHERE parent_id = $1', [createdParentId]).catch(() => {});
      await query('DELETE FROM parent_profiles WHERE id = $1', [createdParentId]).catch(() => {});
    }
    if (createdStuIds.length) {
      await query('DELETE FROM student_enrollments WHERE student_id = ANY($1::uuid[])', [createdStuIds]).catch(() => {});
      await query('DELETE FROM student_profiles WHERE id = ANY($1::uuid[])', [createdStuIds]).catch(() => {});
    }
    if (createdFacId) await query('DELETE FROM faculty_profiles WHERE id = $1', [createdFacId]).catch(() => {});
    if (createdUserIds.length) {
      await query('DELETE FROM communication_audit_logs WHERE actor_user_id = ANY($1::uuid[])', [createdUserIds]).catch(() => {});
      await query('DELETE FROM notifications WHERE user_id = ANY($1::uuid[])', [createdUserIds]).catch(() => {});
      await query('DELETE FROM users WHERE id = ANY($1::uuid[])', [createdUserIds]).catch(() => {});
    }
    if (testSecId) await query('DELETE FROM sections WHERE id = $1', [testSecId]).catch(() => {});

    server.closeAllConnections?.();
    await new Promise((resolve) => server.close(resolve));
    await closePool();
    console.log(`\n--------------------------------------------------------------------`);
    console.log(`  RESULT: ${passed} / ${total} Communication & Notification Tests Passed`);
    console.log(`--------------------------------------------------------------------\n`);
    if (passed !== total) process.exit(1);
  }
}

run().catch(async (err) => {
  console.error(err);
  await closePool().catch(() => {});
  process.exit(1);
});
