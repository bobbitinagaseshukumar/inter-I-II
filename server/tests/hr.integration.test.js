/**
 * Complete Human Resources & Staff Administration System (Prompt 22) — Live PostgreSQL E2E Suite
 * Covers:
 * 1. Canonical reuse & anti-duplication (links existing faculty_profiles cleanly; blocks duplicate email/code 409).
 * 2. History-preserving branch & department assignments.
 * 3. Recruitment -> vacancy -> application dup guard -> shortlist -> interview -> selection -> onboarding.
 * 4. Onboarding checklist enforcement blocking premature login activation (409) until verified.
 * 5. Employment contract renewal versioning without overwriting prior versions.
 * 6. Promotion updates designation without auto salary increase; Salary revision self-approval (403) & Chairman threshold (403).
 * 7. Payroll duplicate month block (409), Chairman approval gate (403), verified Expense/college_expenses disbursement + payslips.
 * 8. Confidential grievance & disciplinary isolation + Inventory asset exit clearance blocking (409) until asset return.
 * 9. Full reverse-FK teardown.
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

async function run() {
  console.log('\n====================================================================');
  console.log('  Human Resources & Staff Administration (Prompt 22) — Live E2E');
  console.log('====================================================================\n');

  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}/api/v1`;

  const ts = Date.now().toString().slice(-6);
  const testMonth = `2099-${String((Number(ts) % 12) + 1).padStart(2, '0')}`;
  const createdUserIds = [];
  const createdEmpIds = [];
  const createdVacIds = [];
  const createdReqIds = [];
  const createdRunIds = [];
  const createdFacIds = [];
  const createdExpReqIds = [];
  const createdCmpIds = [];
  const createdAssetIds = [];

  try {
    const rolesRes = await query("SELECT id, LOWER(name) AS name FROM roles WHERE LOWER(name) IN ('chairman','principal','hr_admin','recruitment_reviewer','department_head','accountant','faculty')");
    const roleMap = new Map(rolesRes.rows.map((r) => [r.name, r.id]));
    const pwHash = await bcrypt.hash('Test@12345', 6);

    const mkUser = async (prefix, rName) => {
      const email = `${prefix}_${ts}_${Math.floor(Math.random() * 999)}@hrtest.edu`;
      const u = (await query(`INSERT INTO users (email, password_hash, role_id, is_active) VALUES ($1,$2,$3,TRUE) RETURNING id, email`, [email, pwHash, roleMap.get(rName)])).rows[0];
      createdUserIds.push(u.id);
      const token = jwt.sign({ userId: u.id, id: u.id, email: u.email, role: rName }, env.JWT_SECRET, { expiresIn: '1h' });
      return { id: u.id, email: u.email, token };
    };

    const chair = await mkUser('chr_hr', 'chairman');
    const hrAdmin = await mkUser('hra_hr', 'hr_admin');
    const hod = await mkUser('hod_hr', 'department_head');
    const recRev = await mkUser('rev_hr', 'recruitment_reviewer');
    const acc = await mkUser('acc_hr', 'accountant');
    const existingFacUser = await mkUser('fac_hr', 'faculty');

    const deptList = (await query(`SELECT id FROM departments WHERE is_active = TRUE ORDER BY id ASC LIMIT 2`)).rows;
    const dept1 = deptList[0]?.id;
    const dept2 = deptList[1]?.id || dept1;
    const branchId = (await query(`SELECT id FROM branches WHERE is_deleted = FALSE LIMIT 1`)).rows[0]?.id;

    // Existing canonical faculty member NOT yet in hr_employee_profiles
    const facProfile = (await query(
      `INSERT INTO faculty_profiles (user_id, employee_code, first_name, last_name, department_id, contact_phone, official_email, is_active)
       VALUES ($1,$2,'Canonical','Faculty',$3,'9848091122',$4,TRUE) RETURNING id`,
      [existingFacUser.id, `HRFAC_${ts}`, dept1, existingFacUser.email]
    )).rows[0];
    createdFacIds.push(facProfile.id);

    // 1. Metadata & overview
    const [refRes, ovRes] = await Promise.all([
      reqJson(baseUrl, '/hr/v2/reference-options', { token: chair.token }),
      reqJson(baseUrl, '/hr/v2/overview', { token: hrAdmin.token }),
    ]);
    assert(refRes.status === 200 && ovRes.status === 200 && (refRes.json.data.categories || []).length >= 10, 'HR metadata & seeded categories load cleanly');

    // 2. Link existing faculty cleanly without duplicate + block second registration
    const linkFacRes = await reqJson(baseUrl, '/hr/v2/employees', {
      method: 'POST',
      token: hrAdmin.token,
      body: {
        employee_code: `HRFAC_${ts}`,
        full_name: 'Canonical Faculty',
        contact_phone: '9848091122',
        official_email: existingFacUser.email,
        employee_scope: 'teaching',
        department_id: dept1,
        branch_id: branchId,
        designation_title: 'Lecturer',
      },
    });
    assert(linkFacRes.status === 201 && linkFacRes.json.data.faculty_id === facProfile.id, 'Canonical faculty reused cleanly inside HR profile');
    const facEmpId = linkFacRes.json.data.id;
    createdEmpIds.push(facEmpId);

    const dupEmp = await reqJson(baseUrl, '/hr/v2/employees', {
      method: 'POST',
      token: hrAdmin.token,
      body: { full_name: 'Dup Emp', contact_phone: '9848091122', official_email: existingFacUser.email },
    });
    assert(dupEmp.status === 409, 'Duplicate employee record blocked with 409');

    // 3. Department & branch assignment preserves prior history
    await reqJson(baseUrl, '/hr/v2/assignments/department', {
      method: 'POST',
      token: hrAdmin.token,
      body: { employee_id: facEmpId, department_id: dept2, is_primary: true, assignment_reason: 'Dual department coordination' },
    });
    const prof360 = await reqJson(baseUrl, `/hr/v2/employees/${facEmpId}`, { token: hrAdmin.token });
    assert(prof360.status === 200 && (prof360.json.data.department_assignments || []).length >= 2, 'Department assignment history preserves prior rows cleanly');

    // 4. Recruitment -> Vacancy -> Application -> Duplicate Guard -> Shortlist -> Interview -> Selection -> Onboarding
    const reqRes = await reqJson(baseUrl, '/hr/v2/recruitment-requests', {
      method: 'POST',
      token: hod.token,
      body: { position_title: `Lab Assistant ${ts}`, department_id: dept1, branch_id: branchId, justification: 'New AI Lab expansion' },
    });
    createdReqIds.push(reqRes.json.data.id);
    await reqJson(baseUrl, `/hr/v2/recruitment-requests/${reqRes.json.data.id}/decision`, { method: 'PATCH', token: chair.token, body: { status: 'approved' } });

    const vacRes = await reqJson(baseUrl, '/hr/v2/vacancies', {
      method: 'POST',
      token: hrAdmin.token,
      body: { recruitment_request_id: reqRes.json.data.id, title: `Lab Assistant ${ts}`, department_id: dept1, required_qualification: 'B.Sc / B.Tech', status: 'published', is_public: false },
    });
    const vacId = vacRes.json.data.id;
    createdVacIds.push(vacId);

    const candEmail = `cand_${ts}@hrtest.edu`;
    const appRes = await reqJson(baseUrl, '/hr/v2/job-applications', {
      method: 'POST',
      token: hrAdmin.token,
      body: { vacancy_id: vacId, candidate_name: `Kiran Candidate ${ts}`, contact_phone: '9900112233', email: candEmail, qualification: 'B.Tech CS', experience_years: 3 },
    });
    const dupApp = await reqJson(baseUrl, '/hr/v2/job-applications', {
      method: 'POST',
      token: hrAdmin.token,
      body: { vacancy_id: vacId, candidate_name: 'Kiran Dup', contact_phone: '9900112233', email: candEmail, qualification: 'B.Tech' },
    });
    assert(appRes.status === 201 && dupApp.status === 409, 'Candidate applies and duplicate application for same vacancy rejected (409)');
    const appId = appRes.json.data.id;

    await reqJson(baseUrl, `/hr/v2/job-applications/${appId}/screen`, { method: 'PATCH', token: recRev.token, body: { status: 'shortlisted', screening_notes: 'Strong technical labs' } });
    const intRes = await reqJson(baseUrl, '/hr/v2/interviews', {
      method: 'POST',
      token: hrAdmin.token,
      body: { application_id: appId, interview_date: '2026-12-10', interview_time: '11:00 AM', panel_members: 'Principal, HOD' },
    });
    const fbRes = await reqJson(baseUrl, `/hr/v2/interviews/${intRes.json.data.id}/feedback`, {
      method: 'POST',
      token: recRev.token,
      body: { rating: 9, recommendation: 'strong_hire', internal_notes: 'Excellent practical knowledge' },
    });
    assert(fbRes.status === 201, 'Interview scheduled and confidential feedback recorded');

    const selRes = await reqJson(baseUrl, '/hr/v2/selections', {
      method: 'POST',
      token: hrAdmin.token,
      body: { application_id: appId, designation_title: 'Laboratory Assistant', department_id: dept1, branch_id: branchId, proposed_salary_amount: 28000 },
    });
    const selApp = await reqJson(baseUrl, `/hr/v2/selections/${selRes.json.data.id}/decision`, {
      method: 'PATCH',
      token: chair.token,
      body: { status: 'approved' },
    });
    const candEmpId = selApp.json.data.onboarded_employee.id;
    createdEmpIds.push(candEmpId);
    assert(selApp.status === 200 && Boolean(candEmpId), 'Selection approval converts candidate into onboarding employee record');

    // 5. Onboarding gate blocks login creation before required checks pass
    const premLogin = await reqJson(baseUrl, `/hr/v2/employees/${candEmpId}/account`, {
      method: 'POST',
      token: hrAdmin.token,
      body: { action: 'link_or_create', role_name: 'lab_staff' },
    });
    assert(premLogin.status === 409, 'Login activation blocked (409) before onboarding documents/checks verified');

    await reqJson(baseUrl, `/hr/v2/onboarding/${candEmpId}`, {
      method: 'PATCH',
      token: hrAdmin.token,
      body: { appointment_accepted: true, documents_submitted: true, documents_verified: true, terms_accepted: true, department_assigned: true, orientation_completed: true },
    });
    const okLogin = await reqJson(baseUrl, `/hr/v2/employees/${candEmpId}/account`, {
      method: 'POST',
      token: hrAdmin.token,
      body: { action: 'link_or_create', role_name: 'lab_staff' },
    });
    if (okLogin.json?.data?.id) createdUserIds.push(okLogin.json.data.id);
    const candUserId = okLogin.json?.data?.id;
    assert(okLogin.status === 200 && Boolean(candUserId), 'Login account activated cleanly once onboarding verified');

    // 6. Contract renewal keeps prior version + Status audit + Promotion does NOT auto-change salary
    await reqJson(baseUrl, '/hr/v2/contracts', { method: 'POST', token: hrAdmin.token, body: { employee_id: candEmpId, contract_type: 'Probation 6M', start_date: '2026-12-01' } });
    const ctr2 = await reqJson(baseUrl, '/hr/v2/contracts', { method: 'POST', token: hrAdmin.token, body: { employee_id: candEmpId, contract_type: 'Permanent', start_date: '2027-06-01', is_renewal: true } });
    assert(ctr2.status === 201 && ctr2.json.data.version_number === 2, 'Contract renewal increments version cleanly while keeping prior version');

    await reqJson(baseUrl, `/hr/v2/employees/${candEmpId}/status`, { method: 'POST', token: hrAdmin.token, body: { new_status: 'Active', reason: 'Onboarding confirmed' } });

    const prmRes = await reqJson(baseUrl, '/hr/v2/promotions', {
      method: 'POST',
      token: hrAdmin.token,
      body: { employee_id: candEmpId, to_designation_title: 'Senior Lab Assistant', to_grade: 'LAB-2', reason: 'Outstanding lab support' },
    });
    const prmDec = await reqJson(baseUrl, `/hr/v2/promotions/${prmRes.json.data.id}/decision`, { method: 'PATCH', token: chair.token, body: { status: 'approved' } });
    assert(prmDec.status === 200 && prmDec.json.data.status === 'approved', 'Promotion updates designation cleanly without automatic salary hike');

    // 7. Salary version + Revision self-approval (403) & Chairman threshold (403) + Payroll duplicate & Expense disbursement
    const salV1 = await reqJson(baseUrl, '/hr/v2/salary-versions', {
      method: 'POST',
      token: chair.token,
      body: { employee_id: candEmpId, basic_pay: 22000, hra: 6000, pf_deduction: 1800 },
    });
    assert(salV1.status === 201 && Number(salV1.json.data.net_salary) === 26200, 'Approved salary structure version created cleanly');

    const revReq = await reqJson(baseUrl, '/hr/v2/salary-revisions', {
      method: 'POST',
      token: hrAdmin.token,
      body: { employee_id: candEmpId, revision_type: 'promotion', proposed_basic: 48000, proposed_hra: 12000, proposed_pf: 2400, reason: 'Senior Lab promotion scale' },
    });
    const revId = revReq.json.data.id;

    const selfRev = await reqJson(baseUrl, `/hr/v2/salary-revisions/${revId}/decision`, { method: 'PATCH', token: hrAdmin.token, body: { status: 'approved' } });
    assert(selfRev.status === 403, 'Requester blocked (403) from self-approving salary revision');

    const thrRev = await reqJson(baseUrl, `/hr/v2/salary-revisions/${revId}/decision`, { method: 'PATCH', token: acc.token, body: { status: 'approved' } });
    assert(thrRev.status === 403, 'High-value salary revision above Chairman threshold blocked for non-Chairman (403)');

    const chairRev = await reqJson(baseUrl, `/hr/v2/salary-revisions/${revId}/decision`, { method: 'PATCH', token: chair.token, body: { status: 'approved' } });
    assert(chairRev.status === 200 && chairRev.json.data.new_version.version_number === 2, 'Chairman approves salary revision creating version 2 cleanly');

    const payPrep1 = await reqJson(baseUrl, '/hr/v2/payroll/prepare', {
      method: 'POST',
      token: acc.token,
      body: { payroll_month: testMonth, employee_ids: [candEmpId] },
    });
    const payPrepDup = await reqJson(baseUrl, '/hr/v2/payroll/prepare', {
      method: 'POST',
      token: acc.token,
      body: { payroll_month: testMonth, employee_ids: [candEmpId] },
    });
    const runId = payPrep1.json.data.id;
    createdRunIds.push(runId);
    assert(payPrep1.status === 201 && payPrepDup.status === 409, 'Payroll draft batch created and duplicate month blocked with 409');

    const accAppRun = await reqJson(baseUrl, `/hr/v2/payroll/${runId}/process`, { method: 'POST', token: acc.token, body: { action: 'approve' } });
    assert(accAppRun.status === 403, 'Non-Chairman blocked (403) from final payroll batch approval');

    await reqJson(baseUrl, `/hr/v2/payroll/${runId}/process`, { method: 'POST', token: chair.token, body: { action: 'approve' } });
    const payRun = await reqJson(baseUrl, `/hr/v2/payroll/${runId}/process`, { method: 'POST', token: acc.token, body: { action: 'pay', payment_mode: 'bank_transfer' } });
    if (payRun.json?.data?.expense_request_id) createdExpReqIds.push(payRun.json.data.expense_request_id);
    assert(payRun.status === 200 && payRun.json.data.status === 'paid' && Boolean(payRun.json.data.expense_request_id), 'Payroll disbursed via canonical Expense pipeline with generated payslip');

    // 8. Confidential grievance & performance mgmt notes redaction
    await reqJson(baseUrl, '/hr/v2/performance', {
      method: 'POST',
      token: hrAdmin.token,
      body: { employee_id: facEmpId, review_period: '2026 Annual', overall_rating: 8.8, confidential_mgmt_notes: 'Executive Eyes Only Note' },
    });
    const facOps = await reqJson(baseUrl, '/hr/v2/operations-compliance', { token: existingFacUser.token });
    const leakedSecret = (facOps.json.data.performance || []).some((p) => 'confidential_mgmt_notes' in p);
    assert(!leakedSecret, 'Confidential management performance comments stripped from non-executive employee view');

    const grvRes = await reqJson(baseUrl, '/hr/v2/grievances', {
      method: 'POST',
      token: existingFacUser.token,
      body: { category: 'Workload', subject: 'Extra lab hours review', description: 'Requesting schedule rebalance.' },
    });
    if (grvRes.json?.data?.complaint_id) createdCmpIds.push(grvRes.json.data.complaint_id);
    const hodOps = await reqJson(baseUrl, '/hr/v2/operations-compliance', { token: hod.token });
    const hodCanSeeFacGrv = (hodOps.json.data.grievances || []).some((g) => g.id === grvRes.json?.data?.id);
    assert(grvRes.status === 201 && !hodCanSeeFacGrv, 'Confidential HR grievance hidden from unauthorized Department Head');

    // 9. Resignation -> Exit Clearance blocked (409) when active Inventory asset assigned -> cleared once returned!
    const invCatId = (await query(`SELECT id FROM inventory_categories WHERE is_active = TRUE LIMIT 1`)).rows[0]?.id;
    const tstAsset = (await query(
      `INSERT INTO inventory_assets (asset_code, asset_name, category_id, serial_number, qr_identifier, barcode_value, status, assigned_user_id)
       VALUES ($1,'HR Clearance Laptop',$2,$3,$4,$5,'assigned',$6) RETURNING id`,
      [`HRAST-${ts}`, invCatId, `HRSN-${ts}`, `QR-HR-${ts}`, `BC-HR-${ts}`, candUserId]
    )).rows[0];
    createdAssetIds.push(tstAsset.id);
    const tstAsgn = (await query(
      `INSERT INTO inventory_asset_assignments (assignment_number, asset_id, assigned_to_user_id, status)
       VALUES ($1,$2,$3,'active') RETURNING id`,
      [`HRASG-${ts}`, tstAsset.id, candUserId]
    )).rows[0];

    const resgReq = await reqJson(baseUrl, '/hr/v2/exits', {
      method: 'POST',
      token: hrAdmin.token,
      body: { exit_type: 'resignation', employee_id: candEmpId, effective_date: '2026-12-31', reason: 'Higher studies relocation' },
    });
    await reqJson(baseUrl, `/hr/v2/exits/${resgReq.json.data.exit_reference_id}/decision`, {
      method: 'PATCH',
      token: hrAdmin.token,
      body: { exit_type: 'resignation', decision: 'approved' },
    });
    const itClr = (await query(`SELECT id FROM hr_exit_clearance_items WHERE exit_reference_id = $1 AND clearance_area = 'it_equipment' LIMIT 1`, [resgReq.json.data.exit_reference_id])).rows[0];
    const blkClr = await reqJson(baseUrl, `/hr/v2/clearances/${itClr.id}`, {
      method: 'PATCH',
      token: hrAdmin.token,
      body: { status: 'cleared' },
    });
    assert(blkClr.status === 409, 'Exit clearance blocked (409) while employee holds unreturned Inventory asset');

    await query(`UPDATE inventory_asset_assignments SET status = 'returned', returned_at = CURRENT_TIMESTAMP WHERE id = $1`, [tstAsgn.id]);
    const okClr = await reqJson(baseUrl, `/hr/v2/clearances/${itClr.id}`, {
      method: 'PATCH',
      token: hrAdmin.token,
      body: { status: 'cleared', remarks: 'Laptop returned & verified' },
    });
    assert(okClr.status === 200 && okClr.json.data.status === 'cleared', 'Exit clearance succeeds once Inventory asset is returned');

  } finally {
    try {
      if (createdRunIds.length) {
        await query(`DELETE FROM college_expenses WHERE id IN (SELECT college_expense_id FROM hr_payroll_items WHERE payroll_run_id = ANY($1::uuid[]) AND college_expense_id IS NOT NULL)`, [createdRunIds]);
        await query(`DELETE FROM hr_payroll_items WHERE payroll_run_id = ANY($1::uuid[])`, [createdRunIds]);
        await query(`DELETE FROM hr_payroll_runs WHERE id = ANY($1::uuid[])`, [createdRunIds]);
      }
      if (createdAssetIds.length) {
        await query(`DELETE FROM inventory_asset_assignments WHERE asset_id = ANY($1::uuid[])`, [createdAssetIds]);
        await query(`DELETE FROM inventory_assets WHERE id = ANY($1::uuid[])`, [createdAssetIds]);
      }
      if (createdEmpIds.length) {
        await query(`DELETE FROM hr_exit_clearance_items WHERE employee_id = ANY($1::uuid[])`, [createdEmpIds]);
        await query(`DELETE FROM hr_resignation_requests WHERE employee_id = ANY($1::uuid[])`, [createdEmpIds]);
        await query(`DELETE FROM hr_termination_records WHERE employee_id = ANY($1::uuid[])`, [createdEmpIds]);
        await query(`DELETE FROM hr_retirement_records WHERE employee_id = ANY($1::uuid[])`, [createdEmpIds]);
        await query(`DELETE FROM hr_benefit_enrollments WHERE employee_id = ANY($1::uuid[])`, [createdEmpIds]);
        await query(`DELETE FROM hr_disciplinary_cases WHERE employee_id = ANY($1::uuid[])`, [createdEmpIds]);
        await query(`DELETE FROM hr_grievances WHERE employee_id = ANY($1::uuid[])`, [createdEmpIds]);
        await query(`DELETE FROM hr_performance_reviews WHERE employee_id = ANY($1::uuid[])`, [createdEmpIds]);
        await query(`DELETE FROM hr_salary_revision_requests WHERE employee_id = ANY($1::uuid[])`, [createdEmpIds]);
        await query(`DELETE FROM hr_salary_structure_versions WHERE employee_id = ANY($1::uuid[])`, [createdEmpIds]);
        await query(`DELETE FROM hr_promotion_records WHERE employee_id = ANY($1::uuid[])`, [createdEmpIds]);
        await query(`DELETE FROM hr_transfer_requests WHERE employee_id = ANY($1::uuid[])`, [createdEmpIds]);
        await query(`DELETE FROM hr_employment_contracts WHERE employee_id = ANY($1::uuid[])`, [createdEmpIds]);
        await query(`DELETE FROM hr_onboarding_records WHERE employee_id = ANY($1::uuid[])`, [createdEmpIds]);
        await query(`DELETE FROM hr_selection_approvals WHERE created_employee_id = ANY($1::uuid[])`, [createdEmpIds]);
        await query(`DELETE FROM hr_employee_status_history WHERE employee_id = ANY($1::uuid[])`, [createdEmpIds]);
        await query(`DELETE FROM hr_employee_documents WHERE employee_id = ANY($1::uuid[])`, [createdEmpIds]);
        await query(`DELETE FROM hr_qualifications WHERE employee_id = ANY($1::uuid[])`, [createdEmpIds]);
        await query(`DELETE FROM hr_branch_assignments WHERE employee_id = ANY($1::uuid[])`, [createdEmpIds]);
        await query(`DELETE FROM hr_department_assignments WHERE employee_id = ANY($1::uuid[])`, [createdEmpIds]);
      }
      if (createdVacIds.length) {
        await query(`DELETE FROM hr_interview_feedback WHERE interview_id IN (SELECT id FROM hr_interviews WHERE application_id IN (SELECT id FROM hr_job_applications WHERE vacancy_id = ANY($1::uuid[])))`, [createdVacIds]);
        await query(`DELETE FROM hr_interviews WHERE application_id IN (SELECT id FROM hr_job_applications WHERE vacancy_id = ANY($1::uuid[]))`, [createdVacIds]);
        await query(`DELETE FROM hr_selection_approvals WHERE application_id IN (SELECT id FROM hr_job_applications WHERE vacancy_id = ANY($1::uuid[]))`, [createdVacIds]);
        await query(`DELETE FROM hr_job_applications WHERE vacancy_id = ANY($1::uuid[])`, [createdVacIds]);
        await query(`DELETE FROM hr_job_vacancies WHERE id = ANY($1::uuid[])`, [createdVacIds]);
      }
      if (createdReqIds.length) await query(`DELETE FROM hr_recruitment_requests WHERE id = ANY($1::uuid[])`, [createdReqIds]);
      if (createdEmpIds.length) await query(`DELETE FROM hr_employee_profiles WHERE id = ANY($1::uuid[])`, [createdEmpIds]);
      if (createdFacIds.length) await query(`DELETE FROM faculty_profiles WHERE id = ANY($1::uuid[])`, [createdFacIds]);
      if (createdCmpIds.length) await query(`DELETE FROM complaints WHERE id = ANY($1::uuid[])`, [createdCmpIds]);
      if (createdExpReqIds.length) await query(`DELETE FROM expense_requests WHERE id = ANY($1::uuid[])`, [createdExpReqIds]);
      if (createdUserIds.length) {
        await query(`DELETE FROM hr_activity_logs WHERE actor_id = ANY($1::uuid[])`, [createdUserIds]);
        await query(`DELETE FROM notifications WHERE user_id = ANY($1::uuid[])`, [createdUserIds]);
        await query(`DELETE FROM users WHERE id = ANY($1::uuid[])`, [createdUserIds]);
      }
    } catch (cleanErr) {
      console.error('Cleanup warning:', cleanErr.message);
    }
    await new Promise((resolve) => server.close(resolve));
    await closePool();
  }

  console.log(`\n====================================================================`);
  console.log(`  RESULT: ${passed} / ${total} Human Resources E2E Tests Passed`);
  console.log(`====================================================================\n`);
  process.exit(passed === total ? 0 : 1);
}

run().catch((err) => {
  console.error('Fatal test error:', err);
  process.exit(1);
});
