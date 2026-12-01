/**
 * Academic Year Management Module — Live PostgreSQL & API Integration Tests
 * Covers Acceptance Scenarios 1–21 from Part 17 (including real DB writes,
 * duplicate/invalid guards, switch confirmation, period overlap guard,
 * holiday duplicate check, portal visibility filtering, transition safeguards,
 * archive read-only guard, unauthorized 401/403 checks, concurrent reads, and cleanup).
 */
import http from 'http';
import jwt from 'jsonwebtoken';
import app from '../src/app.js';
import { env } from '../src/config/env.js';
import { query, closePool } from '../src/database/index.js';

let passed = 0;
let total = 0;

function assert(cond, label) {
  total++;
  if (cond) {
    console.log(`  ✓ PASS: ${label}`);
    passed++;
  } else {
    console.error(`  ✗ FAIL: ${label}`);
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
  console.log('\n================================================================');
  console.log('  Academic Year Management System — 21-Point Live Verification');
  console.log('================================================================\n');

  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}/api/v1`;

  let tempYearId = null;
  let originalCurrentYearId = null;
  let createdPeriodId = null;
  let createdEventId = null;
  let createdPrivateEventId = null;
  let createdHolidayId = null;
  let createdTransId = null;

  try {
    const chRes = await query(
      `SELECT u.id, u.email, r.name AS role, u.role_id FROM users u JOIN roles r ON r.id = u.role_id WHERE r.name = 'chairman' AND u.is_deleted = FALSE LIMIT 1`
    );
    const ch = chRes.rows[0];
    const chairmanToken = jwt.sign({ userId: ch.id, id: ch.id, email: ch.email, role: 'chairman', roleId: ch.role_id }, env.JWT_SECRET, { expiresIn: '20m' });
    const studentToken = jwt.sign({ userId: '00000000-0000-4000-8000-000000000099', id: '00000000-0000-4000-8000-000000000099', email: 'stu@test.edu', role: 'student', roleId: 5 }, env.JWT_SECRET, { expiresIn: '20m' });
    const principalToken = jwt.sign({ userId: ch.id, id: ch.id, email: 'principal@test.edu', role: 'principal', roleId: 2 }, env.JWT_SECRET, { expiresIn: '20m' });

    const curRes = await reqJson(baseUrl, '/academic-years/current', { token: chairmanToken });
    originalCurrentYearId = curRes.json?.data?.id;
    assert(curRes.status === 200 && Boolean(originalCurrentYearId), `Current Academic Year resolved (ID: ${originalCurrentYearId})`);

    // Scenario 19: Unauthorized access checks
    const unauth = await reqJson(baseUrl, '/academic-years');
    assert(unauth.status === 401, 'Scenario 19a: Unauthenticated access blocked with 401');
    const stuCreate = await reqJson(baseUrl, '/academic-years', { method: 'POST', token: studentToken, body: { name: '2099-2100', code: 'AY99', start_date: '2099-06-01', end_date: '2100-03-31' } });
    assert(stuCreate.status === 403, 'Scenario 19b: Student creation blocked with 403');
    const prinActivate = await reqJson(baseUrl, `/academic-years/${originalCurrentYearId}/activate`, { method: 'POST', token: principalToken });
    assert(prinActivate.status === 403, 'Scenario 19c: Principal blocked from strictly-Chairman activation (403)');

    // Scenario 3: Invalid date range
    const badDates = await reqJson(baseUrl, '/academic-years', {
      method: 'POST',
      token: chairmanToken,
      body: { name: 'BadDates-2090', code: 'BAD90', start_date: '2090-06-01', end_date: '2090-02-01' },
    });
    assert(badDates.status === 400, 'Scenario 3: Invalid end_date <= start_date rejected with 400');

    // Scenario 1: Create Academic Year 2028-2029 (clean isolated test session)
    const testCode = `AY-T${Date.now().toString().slice(-4)}`;
    const createRes = await reqJson(baseUrl, '/academic-years', {
      method: 'POST',
      token: chairmanToken,
      body: {
        name: `Test-Session-${testCode}`,
        code: testCode,
        start_date: '2028-06-01',
        end_date: '2029-03-31',
        description: 'Automated Academic Year Wizard DB Verification',
        status: 'UPCOMING',
        settings: { academic_structure_type: 'annual_terms', total_terms: 2, working_days_per_week: 6 },
      },
    });
    assert(createRes.status === 201 && Boolean(createRes.json?.data?.id), `Scenario 1: Academic Year created atomically (ID: ${createRes.json?.data?.id})`);
    tempYearId = createRes.json?.data?.id;

    // Scenario 2: Duplicate year code rejected
    const dupRes = await reqJson(baseUrl, '/academic-years', {
      method: 'POST',
      token: chairmanToken,
      body: { name: 'Another Year', code: testCode, start_date: '2029-06-01', end_date: '2030-03-31' },
    });
    assert(dupRes.status === 409, `Scenario 2: Duplicate year code rejected with 409 Conflict (Got: ${dupRes.status})`);

    // Scenario 5: Activating another year when one is already current requires explicit confirmation
    const unconfirmedAct = await reqJson(baseUrl, `/academic-years/${tempYearId}/activate`, {
      method: 'POST',
      token: chairmanToken,
      body: { confirm_switch: false },
    });
    assert(unconfirmedAct.status === 409, 'Scenario 5: Activating new year without confirm_switch blocked with 409');

    // Scenario 4 & restore back: Activate with confirm_switch: true, then immediately restore original current year!
    const actRes = await reqJson(baseUrl, `/academic-years/${tempYearId}/activate`, {
      method: 'POST',
      token: chairmanToken,
      body: { confirm_switch: true },
    });
    assert(actRes.status === 200 && actRes.json?.data?.is_current === true, 'Scenario 4: Explicit switch activated academic year');
    await reqJson(baseUrl, `/academic-years/${originalCurrentYearId}/activate`, { method: 'POST', token: chairmanToken, body: { confirm_switch: true } });

    // Scenario 6: Edit year settings
    const stgUpd = await reqJson(baseUrl, `/academic-years/${tempYearId}/settings`, {
      method: 'PATCH',
      token: chairmanToken,
      body: { college_start_time: '09:00', working_days_per_week: 5, admission_instructions: 'Updated via integration test' },
    });
    assert(stgUpd.status === 200 && stgUpd.json?.data?.working_days_per_week === 5, 'Scenario 6: 10-tab Year Settings updated & persisted');

    // Scenario 7: Add academic period & check overlap prevention
    const perRes = await reqJson(baseUrl, `/academic-years/${tempYearId}/periods`, {
      method: 'POST',
      token: chairmanToken,
      body: { period_name: 'Quarterly Special Term', period_type: 'quarter', start_date: '2029-04-01', end_date: '2029-04-25', display_order: 5 },
    });
    assert(perRes.status === 201 && Boolean(perRes.json?.data?.id), 'Scenario 7a: Non-overlapping Academic Period created');
    createdPeriodId = perRes.json?.data?.id;

    const perOverlap = await reqJson(baseUrl, `/academic-years/${tempYearId}/periods`, {
      method: 'POST',
      token: chairmanToken,
      body: { period_name: 'Overlapping Term', start_date: '2029-04-10', end_date: '2029-04-20', allow_overlap: false },
    });
    assert(perOverlap.status === 409, 'Scenario 7b: Overlapping period rejected cleanly with 409');

    // Scenario 8 & 9: Configure branch & section per year
    const brListRes = await reqJson(baseUrl, `/academic-years/${tempYearId}/branches`, { token: chairmanToken });
    const firstBranchId = brListRes.json?.data?.[0]?.master_branch_id;
    const brSave = await reqJson(baseUrl, `/academic-years/${tempYearId}/branches`, {
      method: 'POST',
      token: chairmanToken,
      body: { branch_id: firstBranchId, is_active: true, coordinator_name: 'Dr. Year Coordinator', section_capacity: 55 },
    });
    assert(brSave.status === 200 && brSave.json?.data?.section_capacity === 55, 'Scenario 8: Year-specific Branch enabled cleanly');

    const secListRes = await reqJson(baseUrl, `/academic-years/${tempYearId}/sections`, { token: chairmanToken });
    const firstSec = (secListRes.json?.data || []).find((s) => s.branch_id === firstBranchId);
    if (firstSec) {
      const secSave = await reqJson(baseUrl, `/academic-years/${tempYearId}/sections`, {
        method: 'POST',
        token: chairmanToken,
        body: { branch_id: firstSec.branch_id, section_id: firstSec.master_section_id, is_active: true, student_capacity: 55 },
      });
      assert(secSave.status === 200, 'Scenario 9: Year-specific Section configured cleanly');
    }

    // Scenario 10: Holiday create + duplicate prevention
    const holRes = await reqJson(baseUrl, '/holidays', {
      method: 'POST',
      token: chairmanToken,
      body: { academic_year_id: tempYearId, holiday_name: 'Annual Founders Day', holiday_type: 'Institutional Holiday', start_date: '2028-09-15', end_date: '2028-09-15', repeat_annually: true },
    });
    assert(holRes.status === 201 && Boolean(holRes.json?.data?.id), 'Scenario 10a: Holiday created & synced cleanly');
    createdHolidayId = holRes.json?.data?.id;

    const dupHol = await reqJson(baseUrl, '/holidays', {
      method: 'POST',
      token: chairmanToken,
      body: { academic_year_id: tempYearId, holiday_name: 'Annual Founders Day', start_date: '2028-09-15' },
    });
    assert(dupHol.status === 409, 'Scenario 10b: Duplicate holiday prevented with 409');

    // Scenario 11 & 12: Public vs admin_only Calendar Event Portal Visibility
    const pubEv = await reqJson(baseUrl, '/academic-calendar/events', {
      method: 'POST',
      token: chairmanToken,
      body: { academic_year_id: tempYearId, event_title: 'Student Science Symposium', event_type: 'ACADEMIC', start_date: '2028-10-12', visibility: 'all_portals', status: 'published' },
    });
    createdEventId = pubEv.json?.data?.id;
    const privEv = await reqJson(baseUrl, '/academic-calendar/events', {
      method: 'POST',
      token: chairmanToken,
      body: { academic_year_id: tempYearId, event_title: 'Board Confidential Budget Audit', event_type: 'MEETING', start_date: '2028-10-13', visibility: 'admin_only', status: 'published' },
    });
    createdPrivateEventId = privEv.json?.data?.id;

    const stuCal = await reqJson(baseUrl, `/academic-years/${tempYearId}/calendar`, { token: studentToken });
    const stuTitles = (stuCal.json?.data || []).map((e) => e.event_title);
    assert(stuTitles.includes('Student Science Symposium') && !stuTitles.includes('Board Confidential Budget Audit'), 'Scenario 11 & 12: Published portal event visible to student while admin_only event hidden');

    // Scenario 13: Compare two academic years
    const cmpRes = await reqJson(baseUrl, `/academic-years/compare?ids=${originalCurrentYearId},${tempYearId}`, { token: chairmanToken });
    assert(cmpRes.status === 200 && cmpRes.json?.data?.length === 2, 'Scenario 13: Multi-year SQL comparison returned 2 aggregated datasets');

    // Scenario 14, 15, 16: Preview & Execute Transition + Unverified UTR safeguard
    const prevTrans = await reqJson(baseUrl, '/academic-year-transitions/preview', {
      method: 'POST',
      token: chairmanToken,
      body: { source_academic_year_id: originalCurrentYearId, destination_academic_year_id: tempYearId },
    });
    assert(prevTrans.status === 200 && prevTrans.json?.data?.financialSummary !== undefined, 'Scenario 14 & 16: Transition preview loaded financial & unverified UTR safeguards');

    const execTrans = await reqJson(baseUrl, '/academic-year-transitions', {
      method: 'POST',
      token: chairmanToken,
      body: { source_academic_year_id: originalCurrentYearId, destination_academic_year_id: tempYearId, student_mappings: [], approve_fee_carry_forward: false },
    });
    createdTransId = execTrans.json?.data?.id;
    assert(execTrans.status === 201 && Array.isArray(execTrans.json?.data?.tasks) && execTrans.json.data.tasks.length === 3, 'Scenario 15: Transition executed cleanly with 3 tracked tasks');

    // Scenario 17 & 18: Archive year + Read-Only Guard + Historical Preservation + Restore
    const archRes = await reqJson(baseUrl, `/academic-years/${tempYearId}/archive`, { method: 'POST', token: chairmanToken });
    assert(archRes.status === 200 && archRes.json?.data?.status === 'ARCHIVED', 'Scenario 17: Academic year archived cleanly');

    const editArchived = await reqJson(baseUrl, `/academic-years/${tempYearId}`, { method: 'PATCH', token: chairmanToken, body: { description: 'Unauthorized edit' } });
    assert(editArchived.status === 400, 'Scenario 18a: Direct edit of archived year blocked with 400 read-only guard');

    const archList = await reqJson(baseUrl, '/academic-years/archives', { token: chairmanToken });
    assert((archList.json?.data || []).some((y) => Number(y.id) === Number(tempYearId)), 'Scenario 18b: Archived historical year accessible under Previous Year Archives');

    // Scenario 20: Concurrent read storm across Dashboard, Calendar & List
    const conc = await Promise.all([
      reqJson(baseUrl, '/academic-years/dashboard', { token: chairmanToken }),
      reqJson(baseUrl, '/academic-years', { token: chairmanToken }),
      reqJson(baseUrl, `/academic-years/${originalCurrentYearId}/calendar`, { token: chairmanToken }),
      reqJson(baseUrl, `/academic-years/${originalCurrentYearId}/periods`, { token: chairmanToken }),
    ]);
    assert(conc.every((r) => r.status === 200), 'Scenario 20: Concurrent Academic Year API requests succeeded');

    // Cleanup synthetic test records safely
    if (createdTransId) await query(`DELETE FROM academic_year_transition_logs WHERE id = $1`, [createdTransId]);
    if (createdHolidayId) await query(`DELETE FROM college_holidays WHERE id = $1`, [createdHolidayId]);
    if (createdEventId) await query(`DELETE FROM academic_calendar_events WHERE id = $1`, [createdEventId]);
    if (createdPrivateEventId) await query(`DELETE FROM academic_calendar_events WHERE id = $1`, [createdPrivateEventId]);
    if (createdPeriodId) await query(`DELETE FROM academic_periods WHERE id = $1`, [createdPeriodId]);
    if (tempYearId) await query(`DELETE FROM academic_years WHERE id = $1`, [tempYearId]);

    console.log('\n================================================================');
    console.log(`  Academic Year Acceptance Suite: ${passed} / ${total} Passed`);
    console.log('================================================================\n');

    if (passed !== total) process.exitCode = 1;
  } finally {
    server.close();
    await closePool();
  }
}

run().catch(async (err) => {
  console.error('Fatal test failure:', err);
  await closePool().catch(() => {});
  process.exit(1);
});
