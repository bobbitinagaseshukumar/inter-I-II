/**
 * Complete College Events, Activities, Sports, Cultural, Calendar, Clubs,
 * Attendance, Certificates, Budget/Expense Integration & RBAC (Prompt 17) — Live E2E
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
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}), ...headers },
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
  console.log('  College Events, Sports, Clubs & Budget System (Prompt 17) — Live E2E');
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
  const createdEvtIds = [];
  const createdClubIds = [];
  const createdExpenseIds = [];
  let testCatCode = `EVCAT_${ts}`;
  let testVenueCode = `EVVEN_${ts}`;

  try {
    const chair = (await query("SELECT id, email FROM users WHERE role_id IN (SELECT id FROM roles WHERE LOWER(name) IN ('chairman','super_admin')) AND is_active = TRUE LIMIT 1")).rows[0];
    const signRole = (role, userId = chair.id, email = `${role}_${ts}@test.edu`) =>
      jwt.sign({ userId, id: userId, email, role }, env.JWT_SECRET, { expiresIn: '1h' });
    const chairToken = signRole('chairman');

    // 1. Metadata & Live Dashboard
    const [refsRes, ovRes] = await Promise.all([
      reqJson(baseUrl, '/events/v2/reference-options', { token: chairToken }),
      reqJson(baseUrl, '/events/v2/overview', { token: chairToken }),
    ]);
    assert(refsRes.status === 200 && refsRes.json?.data?.categories?.length >= 17 && ovRes.status === 200, 'Events metadata & dashboard KPIs loaded');

    const refs = refsRes.json?.data || {};
    const curYear = refs.academicYears.find((y) => y.is_current) || refs.academicYears[0];
    const branch1 = refs.branches[0];
    const year1 = (await query('SELECT id FROM years ORDER BY id ASC LIMIT 1')).rows[0];

    testSecId = (
      await query(
        `INSERT INTO sections (institution_id, academic_year_id, branch_id, year_id, name, code, display_name, status, is_active, is_deleted)
         VALUES (1,$1,$2,$3,$4,$5,$5,'ACTIVE',TRUE,FALSE) RETURNING id`,
        [curYear.id, branch1.id, year1.id, `ESEC_${ts}`, `EVSEC_${ts}`]
      )
    ).rows[0].id;

    const rolesRes = await query("SELECT id, LOWER(name) AS name FROM roles WHERE LOWER(name) IN ('faculty','student','parent','accountant')");
    const roleMap = new Map(rolesRes.rows.map((r) => [r.name, r.id]));
    const pwHash = await bcrypt.hash('Test@12345', 10);
    const insUser = async (prefix, rName) => {
      const u = (await query('INSERT INTO users (email, password_hash, role_id, is_active) VALUES ($1,$2,$3,TRUE) RETURNING id, email', [`${prefix}_${ts}@test.edu`, pwHash, roleMap.get(rName)])).rows[0];
      createdUserIds.push(u.id);
      return u;
    };

    const [uFac, uStu1, uStu2, uPar1, uAcc] = await Promise.all([
      insUser('ev_fac', 'faculty'),
      insUser('ev_stu1', 'student'),
      insUser('ev_stu2', 'student'),
      insUser('ev_par1', 'parent'),
      insUser('ev_acc', 'accountant'),
    ]);
    const facToken = signRole('faculty', uFac.id, uFac.email);
    const stu1Token = signRole('student', uStu1.id, uStu1.email);
    const stu2Token = signRole('student', uStu2.id, uStu2.email);
    const par1Token = signRole('parent', uPar1.id, uPar1.email);
    const accToken = signRole('accountant', uAcc.id, uAcc.email);

    createdFacId = (await query(`INSERT INTO faculty_profiles (user_id, employee_code, first_name, last_name, contact_phone, official_email, is_active) VALUES ($1,$2,'Prof. Event','Coord','9848041001',$3,TRUE) RETURNING id`, [uFac.id, `EVFAC_${ts}`, uFac.email])).rows[0].id;

    const mkStu = async (uid, idx) => {
      const s = (await query(`INSERT INTO student_profiles (user_id, admission_number, first_name, last_name, date_of_birth, gender, primary_phone, status, is_deleted) VALUES ($1,$2,$3,'Test','2008-08-12','Male','9849004400','Active',FALSE) RETURNING id`, [uid, `EVSTU${idx}_${ts}`, `EventStu${idx}`])).rows[0];
      createdStuIds.push(s.id);
      await query(`INSERT INTO student_enrollments (student_id, academic_year_id, branch_id, year_id, section_id, roll_number, status) VALUES ($1,$2,$3,$4,$5,$6,'enrolled')`, [s.id, curYear.id, branch1.id, year1.id, testSecId, `EVR${idx}`]);
      return s.id;
    };
    const stu1Id = await mkStu(uStu1.id, '1');
    const stu2Id = await mkStu(uStu2.id, '2');

    createdParentId = (await query(`INSERT INTO parent_profiles (user_id, father_name, father_phone, father_email) VALUES ($1,'EV Parent','9849004499',$2) RETURNING id`, [uPar1.id, uPar1.email])).rows[0].id;
    await query("INSERT INTO parent_student_links (parent_id, student_id, relationship_type, is_primary_contact) VALUES ($1,$2,'father',TRUE)", [createdParentId, stu1Id]);

    // 2. Configurable Category, Venue, Approval Workflow & Venue Conflict Detection
    const catRes = await reqJson(baseUrl, '/events/v2/categories', { method: 'POST', token: chairToken, body: { code: testCatCode, name: `Innovation ${ts}` } });
    const venRes = await reqJson(baseUrl, '/events/v2/venues', { method: 'POST', token: chairToken, body: { code: testVenueCode, name: `Test Hall ${ts}`, venueType: 'seminar_hall', capacity: 80 } });
    const venueId = venRes.json?.data?.id;
    assert(catRes.status === 201 && venueId, 'Custom event category & venue created cleanly');

    const startDt = '2026-12-26T10:00:00Z';
    const endDt = '2026-12-26T13:00:00Z';

    const evDraft = await reqJson(baseUrl, '/events/v2/events', {
      method: 'POST',
      token: facToken,
      body: {
        eventTitle: `Tech Fest ${ts}`,
        description: 'Annual college hackathon & coding olympiad.',
        categoryId: catRes.json?.data?.id,
        eventSubtype: 'competition',
        venueId,
        startDatetime: startDt,
        endDatetime: endDt,
        registrationType: 'both',
        maxParticipants: 1,
        maxTeamSize: 2,
        speakerPrivateContact: 'secret-speaker-999@private.org',
        status: 'published', // faculty requesting publish with requireApproval=true downgrades to pending_approval!
      },
    });
    const evId = evDraft.json?.data?.id;
    if (evId) createdEvtIds.push(evId);

    // Unapproved event must stay hidden from Student!
    const stuBeforePub = await reqJson(baseUrl, '/events/v2/events', { token: stu1Token });
    const seenBefore = (stuBeforePub.json?.data || []).some((x) => x.id === evId);
    assert(evDraft.status === 201 && evDraft.json?.data?.status === 'pending_approval' && !seenBefore, 'Unapproved faculty event held in pending_approval & hidden from students');

    // Overlapping booking at same venue blocked with 409!
    const overlapEvt = await reqJson(baseUrl, '/events/v2/events', {
      method: 'POST',
      token: chairToken,
      body: { eventTitle: `Conflict Event ${ts}`, description: 'Overlaps Test Hall', venueId, startDatetime: '2026-12-26T11:00:00Z', endDatetime: '2026-12-26T14:00:00Z' },
    });
    assert(overlapEvt.status === 409 && errCode(overlapEvt) === 'VENUE_OR_CALENDAR_CONFLICT', 'Overlapping venue booking rejected with 409 conflict');

    await reqJson(baseUrl, `/events/v2/events/${evId}/review`, { method: 'POST', token: chairToken, body: { decision: 'APPROVE' } });
    const pubEvt = await reqJson(baseUrl, `/events/v2/events/${evId}/review`, { method: 'POST', token: chairToken, body: { decision: 'PUBLISH' } });
    const stuAfterPub = await reqJson(baseUrl, '/events/v2/events', { token: stu1Token });
    const stuPubRow = (stuAfterPub.json?.data || []).find((x) => x.id === evId);
    assert(pubEvt.json?.data?.status === 'published' && stuPubRow && stuPubRow.speaker_private_contact === null, 'Published event visible to students with private speaker contact stripped');

    // 3. Individual Registration + Duplicate Blocked + Capacity Enforced + Team Registration
    const reg1 = await reqJson(baseUrl, `/events/v2/events/${evId}/register`, { method: 'POST', token: stu1Token, body: { participationMode: 'individual' } });
    const dupReg = await reqJson(baseUrl, `/events/v2/events/${evId}/register`, { method: 'POST', token: stu1Token, body: { participationMode: 'individual' } });
    const capReg = await reqJson(baseUrl, `/events/v2/events/${evId}/register`, { method: 'POST', token: stu2Token, body: { participationMode: 'individual' } });
    assert(reg1.status === 201 && dupReg.status === 409 && errCode(dupReg) === 'DUPLICATE_EVENT_REGISTRATION' && capReg.status === 409 && errCode(capReg) === 'EVENT_CAPACITY_FULL', 'Registration enforces duplicate prevention & maxParticipants capacity lock');

    const badTeam = await reqJson(baseUrl, `/events/v2/events/${evId}/teams`, {
      method: 'POST',
      token: stu1Token,
      body: { teamName: `SquadTooBig_${ts}`, memberStudentIds: [stu1Id, stu2Id, stu1Id, '00000000-0000-0000-0000-000000000001'] },
    });
    const okTeam = await reqJson(baseUrl, `/events/v2/events/${evId}/teams`, {
      method: 'POST',
      token: stu1Token,
      body: { teamName: `Alpha_${ts}`, memberStudentIds: [stu2Id] },
    });
    assert(badTeam.status === 400 && okTeam.status === 201 && okTeam.json?.data?.memberCount === 2, 'Team size validated & team created cleanly');

    // 4. Sports Tournament + Score History + Clubs + Educational Visit Parent Consent
    const spEvtRes = await reqJson(baseUrl, '/events/v2/events', {
      method: 'POST',
      token: chairToken,
      body: { eventTitle: `Cricket Shield ${ts}`, description: 'Inter-branch tournament', eventSubtype: 'sports', requiresApproval: false, status: 'published', startDatetime: '2026-12-27T09:00:00Z', endDatetime: '2026-12-27T17:00:00Z' },
    });
    const spEvId = spEvtRes.json?.data?.id;
    if (spEvId) createdEvtIds.push(spEvId);

    const tournRes = await reqJson(baseUrl, '/events/v2/tournaments', { method: 'POST', token: facToken, body: { eventId: spEvId, sportName: 'Cricket', tournamentFormat: 'knockout' } });
    const mRes = await reqJson(baseUrl, `/events/v2/tournaments/${tournRes.json?.data?.id}/matches`, {
      method: 'POST',
      token: facToken,
      body: { teamAName: 'MPC Titans', teamBName: 'BIPC Royals', matchDatetime: '2026-12-27T10:00:00Z' },
    });
    const scRes = await reqJson(baseUrl, `/events/v2/matches/${mRes.json?.data?.id}/score`, {
      method: 'POST',
      token: facToken,
      body: { scoreA: 142, scoreB: 138, winnerName: 'MPC Titans', reason: 'Final over result' },
    });
    const scoreHist = await query('SELECT * FROM sports_match_score_history WHERE match_id = $1', [mRes.json?.data?.id]);
    assert(scRes.status === 200 && scRes.json?.data?.winner_name === 'MPC Titans' && scoreHist.rows.length === 1, 'Sports match result & score correction history saved cleanly');

    const clubRes = await reqJson(baseUrl, '/events/v2/clubs', { method: 'POST', token: facToken, body: { code: `CLB_${ts}`, name: `Coding Club ${ts}` } });
    if (clubRes.json?.data?.id) createdClubIds.push(clubRes.json.data.id);
    const applyRes = await reqJson(baseUrl, `/events/v2/clubs/${clubRes.json?.data?.id}/apply`, { method: 'POST', token: stu1Token });
    const appClub = await reqJson(baseUrl, `/events/v2/club-memberships/${applyRes.json?.data?.id}`, { method: 'PATCH', token: facToken, body: { status: 'approved' } });
    assert(applyRes.status === 201 && appClub.json?.data?.status === 'approved', 'Club membership application & faculty approval workflow completed');

    // Educational Visit Consent Guard (Parent P1 granted for S1, blocked for unlinked S2)
    const visRes = await reqJson(baseUrl, '/events/v2/events', {
      method: 'POST',
      token: chairToken,
      body: { eventTitle: `ISRO Field Visit ${ts}`, description: 'Science tour', eventSubtype: 'industrial_visit', requiresParentConsent: true, requiresApproval: false, status: 'published', startDatetime: '2026-12-28T07:00:00Z', endDatetime: '2026-12-28T18:00:00Z' },
    });
    const visId = visRes.json?.data?.id;
    if (visId) createdEvtIds.push(visId);
    const visReg = await reqJson(baseUrl, `/events/v2/events/${visId}/register`, { method: 'POST', token: stu1Token, body: { participationMode: 'individual' } });
    const badCon = await reqJson(baseUrl, `/events/v2/events/${visId}/consent`, { method: 'POST', token: par1Token, body: { studentId: stu2Id, consentStatus: 'granted' } });
    const okCon = await reqJson(baseUrl, `/events/v2/events/${visId}/consent`, { method: 'POST', token: par1Token, body: { studentId: stu1Id, consentStatus: 'granted', emergencyContact: '9849004499' } });
    assert(visReg.json?.data?.status === 'pending' && badCon.status === 403 && okCon.json?.data?.consent_status === 'granted', 'Educational visit waits for linked parent consent & blocks unlinked student (403)');

    // 5. Event Attendance + Certificate Gate + Public Verification + Budget->Expense Link + RBAC
    const earlyCert = await reqJson(baseUrl, `/events/v2/events/${evId}/certificates`, { method: 'POST', token: facToken, body: { studentId: stu1Id } });
    assert(earlyCert.status === 400 && errCode(earlyCert) === 'ATTENDANCE_REQUIRED_FOR_CERT', 'Certificate blocked until verified event attendance recorded (400)');

    await reqJson(baseUrl, `/events/v2/events/${evId}/attendance`, { method: 'POST', token: facToken, body: { entries: [{ studentId: stu1Id, attendanceStatus: 'present' }] } });
    const okCert = await reqJson(baseUrl, `/events/v2/events/${evId}/certificates`, { method: 'POST', token: facToken, body: { studentId: stu1Id, awardCategory: 'Winner' } });
    const verPub = await reqJson(baseUrl, `/events/v2/certificates/verify/${okCert.json?.data?.verification_code}`);
    const acadAtt = await query(`SELECT COUNT(*)::int AS cnt FROM attendance_records WHERE student_id = $1`, [stu1Id]);
    assert(okCert.status === 201 && verPub.json?.data?.certificate_number === okCert.json?.data?.certificate_number && acadAtt.rows[0].cnt === 0, 'Verifiable certificate issued after attendance & regular academic attendance left untouched');

    const bpRes = await reqJson(baseUrl, '/events/v2/budgets', { method: 'POST', token: facToken, body: { eventId: evId, category: 'Equipment', estimatedAmount: 15000 } });
    const bpId = bpRes.json?.data?.id;
    const expLink = await reqJson(baseUrl, `/events/v2/budgets/${bpId}/action`, { method: 'POST', token: chairToken, body: { action: 'LINK_EXPENSE' } });
    if (expLink.json?.data?.expense_request_id) createdExpenseIds.push(expLink.json.data.expense_request_id);
    const dupLink = await reqJson(baseUrl, `/events/v2/budgets/${bpId}/action`, { method: 'POST', token: chairToken, body: { action: 'LINK_EXPENSE' } });
    assert(expLink.status === 200 && Boolean(expLink.json?.data?.expense_request_id) && dupLink.status === 409 && errCode(dupLink) === 'DUPLICATE_EXPENSE_LINK', 'Event budget integrates atomically with Expense Management & blocks duplicate link (409)');

    // Accountant accesses budgets (200) but blocked from private participant roster (403)
    const [accBud, accReg, fb1, fbDup] = await Promise.all([
      reqJson(baseUrl, '/events/v2/budgets', { token: accToken }),
      reqJson(baseUrl, '/events/v2/registrations', { token: accToken }),
      reqJson(baseUrl, `/events/v2/events/${evId}/feedback`, { method: 'POST', token: stu1Token, body: { overallRating: 5, organizationRating: 5, venueRating: 4, contentRating: 5, suggestions: 'Great event!' } }),
      reqJson(baseUrl, '/events/v2/reports?type=branch_participation', { token: chairToken }),
    ]);
    assert(accBud.status === 200 && accReg.status === 403 && fb1.status === 201 && fbDup.status === 200, 'Accountant scoped to finance, participant feedback recorded & branch participation report generated');
  } finally {
    if (createdExpenseIds.length) await query('DELETE FROM expense_requests WHERE id = ANY($1::uuid[])', [createdExpenseIds]).catch(() => {});
    if (createdClubIds.length) await query('DELETE FROM college_clubs WHERE id = ANY($1::uuid[])', [createdClubIds]).catch(() => {});
    if (createdEvtIds.length) await query('DELETE FROM college_events WHERE id = ANY($1::uuid[])', [createdEvtIds]).catch(() => {});
    await query('DELETE FROM event_venues WHERE code = $1', [testVenueCode]).catch(() => {});
    await query('DELETE FROM event_categories WHERE code = $1', [testCatCode]).catch(() => {});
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
      await query('DELETE FROM event_activity_logs WHERE actor_user_id = ANY($1::uuid[])', [createdUserIds]).catch(() => {});
      await query('DELETE FROM notifications WHERE user_id = ANY($1::uuid[])', [createdUserIds]).catch(() => {});
      await query('DELETE FROM users WHERE id = ANY($1::uuid[])', [createdUserIds]).catch(() => {});
    }
    if (testSecId) await query('DELETE FROM sections WHERE id = $1', [testSecId]).catch(() => {});

    server.closeAllConnections?.();
    await new Promise((resolve) => server.close(resolve));
    await closePool();
    console.log(`\n--------------------------------------------------------------------`);
    console.log(`  RESULT: ${passed} / ${total} Events & Activities Tests Passed`);
    console.log(`--------------------------------------------------------------------\n`);
    if (passed !== total) process.exit(1);
  }
}

run().catch(async (err) => {
  console.error(err);
  await closePool().catch(() => {});
  process.exit(1);
});
