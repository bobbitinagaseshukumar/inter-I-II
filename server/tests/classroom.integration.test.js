/**
 * Complete Digital Classroom, Homework, Assignments & Study Materials System (Prompt 15)
 * Live PostgreSQL, Faculty Class Assignment Guard, Versioned Deadlines, Extension Validation,
 * Resubmission History, Late Submission Timestamp, Evaluation Max Marks Guard,
 * Unsafe Video URL Guard, Confidential Question Paper Access Control,
 * Project Groups, Private Student Doubts, Linked Parent Visibility & RBAC.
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
  console.log('  Digital Classroom & Homework System (Prompt 15) — Live E2E');
  console.log('====================================================================\n');

  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}/api/v1`;

  const ts = Date.now().toString().slice(-6);
  const createdUserIds = [];
  const createdStuIds = [];
  let createdParentId = null;
  const createdFacIds = [];
  let testSecId = null;
  let otherSecId = null;
  const createdWorkIds = [];
  const createdMatIds = [];
  const createdQpIds = [];
  const createdProjIds = [];
  const createdAnnIds = [];
  const createdDoubtIds = [];
  let createdUnitId = null;
  let testCatCode = `CWCAT_${ts}`;

  try {
    const chair = (
      await query("SELECT id, email FROM users WHERE role_id IN (SELECT id FROM roles WHERE LOWER(name) IN ('chairman','super_admin')) AND is_active = TRUE LIMIT 1")
    ).rows[0];
    const signRole = (role, userId = chair.id, email = `${role}_${ts}@test.edu`) =>
      jwt.sign({ userId, id: userId, email, role }, env.JWT_SECRET, { expiresIn: '1h' });

    const chairToken = signRole('chairman');

    // 1. Metadata & Live Overview
    const [refsRes, ovRes] = await Promise.all([
      reqJson(baseUrl, '/classroom/v2/reference-options', { token: chairToken }),
      reqJson(baseUrl, '/classroom/v2/overview', { token: chairToken }),
    ]);
    assert(refsRes.status === 200 && refsRes.json?.data?.subjects?.length > 0, 'Classroom reference metadata loaded', `status=${refsRes.status}`);
    assert(ovRes.status === 200 && ovRes.json?.data?.cards?.active_homework !== undefined, 'Live Digital Classroom dashboard overview loaded');

    const refs = refsRes.json?.data || {};
    const curYear = refs.academicYears.find((y) => y.is_current) || refs.academicYears[0];
    const branch1 = refs.branches[0];
    const sub1 = refs.subjects[0];
    const year1 = (await query('SELECT id FROM years ORDER BY id ASC LIMIT 1')).rows[0];

    // Isolated temporary sections so production classrooms stay untouched
    testSecId = (
      await query(
        `INSERT INTO sections (institution_id, academic_year_id, branch_id, year_id, name, code, display_name, status, is_active, is_deleted)
         VALUES (1,$1,$2,$3,$4,$5,$5,'ACTIVE',TRUE,FALSE) RETURNING id`,
        [curYear.id, branch1.id, year1.id, `TSEC_${ts}`, `TSTSEC_${ts}`]
      )
    ).rows[0].id;
    otherSecId = (
      await query(
        `INSERT INTO sections (institution_id, academic_year_id, branch_id, year_id, name, code, display_name, status, is_active, is_deleted)
         VALUES (1,$1,$2,$3,$4,$5,$5,'ACTIVE',TRUE,FALSE) RETURNING id`,
        [curYear.id, branch1.id, year1.id, `OSEC_${ts}`, `OTHSEC_${ts}`]
      )
    ).rows[0].id;

    // Seed Faculty A (assigned), Faculty B (unassigned), Student S1 (in testSecId), Student S_other (in otherSecId), Parent P1 (linked to S1), Accountant
    const rolesRes = await query("SELECT id, LOWER(name) AS name FROM roles WHERE LOWER(name) IN ('student','parent','faculty','accountant')");
    const roleMap = new Map(rolesRes.rows.map((r) => [r.name, r.id]));
    const pwHash = await bcrypt.hash('Test@12345', 10);

    const insUser = async (prefix, rName) => {
      const u = (await query('INSERT INTO users (email, password_hash, role_id, is_active) VALUES ($1,$2,$3,TRUE) RETURNING id, email', [`${prefix}_${ts}@test.edu`, pwHash, roleMap.get(rName)])).rows[0];
      createdUserIds.push(u.id);
      return u;
    };

    const [uFacA, uFacB, uStu1, uStuOther, uPar1, uAcc] = await Promise.all([
      insUser('cw_faca', 'faculty'),
      insUser('cw_facb', 'faculty'),
      insUser('cw_stu1', 'student'),
      insUser('cw_stu2', 'student'),
      insUser('cw_par1', 'parent'),
      insUser('cw_acc', 'accountant'),
    ]);

    const facAToken = signRole('faculty', uFacA.id, uFacA.email);
    const facBToken = signRole('faculty', uFacB.id, uFacB.email);
    const stu1Token = signRole('student', uStu1.id, uStu1.email);
    const stuOtherToken = signRole('student', uStuOther.id, uStuOther.email);
    const par1Token = signRole('parent', uPar1.id, uPar1.email);
    const accToken = signRole('accountant', uAcc.id, uAcc.email);

    const facARow = (await query(`INSERT INTO faculty_profiles (user_id, employee_code, first_name, last_name, contact_phone, official_email, is_active) VALUES ($1,$2,'Prof. AssignA','Test','9848021001',$3,TRUE) RETURNING id`, [uFacA.id, `CWFACA_${ts}`, uFacA.email])).rows[0];
    const facBRow = (await query(`INSERT INTO faculty_profiles (user_id, employee_code, first_name, last_name, contact_phone, official_email, is_active) VALUES ($1,$2,'Prof. UnassignB','Test','9848021002',$3,TRUE) RETURNING id`, [uFacB.id, `CWFACB_${ts}`, uFacB.email])).rows[0];
    createdFacIds.push(facARow.id, facBRow.id);

    await query(
      `INSERT INTO section_subject_assignments (section_id, subject_id, academic_year_id, faculty_id, status)
       VALUES ($1,$2,$3,$4,'ACTIVE')`,
      [testSecId, sub1.id, curYear.id, facARow.id]
    );

    const mkStudent = async (uid, idx, secId) => {
      const s = (
        await query(
          `INSERT INTO student_profiles (user_id, admission_number, first_name, last_name, date_of_birth, gender, primary_phone, status, is_deleted)
           VALUES ($1,$2,$3,'Test','2008-06-20','Male','9849002200','Active',FALSE) RETURNING id`,
          [uid, `CWSTU${idx}_${ts}`, `ClassroomStu${idx}`]
        )
      ).rows[0];
      createdStuIds.push(s.id);
      await query(
        `INSERT INTO student_enrollments (student_id, academic_year_id, branch_id, year_id, section_id, roll_number, status)
         VALUES ($1,$2,$3,$4,$5,$6,'enrolled')`,
        [s.id, curYear.id, branch1.id, year1.id, secId, `CR${idx}`]
      );
      return s.id;
    };

    const stu1Id = await mkStudent(uStu1.id, '1', testSecId);
    const stuOtherId = await mkStudent(uStuOther.id, '2', otherSecId);

    const pRow = (await query(`INSERT INTO parent_profiles (user_id, father_name, father_phone, father_email) VALUES ($1,'CW Parent','9849002299',$2) RETURNING id`, [uPar1.id, uPar1.email])).rows[0];
    createdParentId = pRow.id;
    await query("INSERT INTO parent_student_links (parent_id, student_id, relationship_type, is_primary_contact) VALUES ($1,$2,'father',TRUE)", [createdParentId, stu1Id]);

    const futureDate = new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10);
    const futureExtDate = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);
    const pastDate = new Date(Date.now() - 2 * 86400000).toISOString().slice(0, 10);

    // 2. Faculty Class Assignment Enforcement (Faculty B -> 403, Faculty A -> 201)
    const unauthWork = await reqJson(baseUrl, '/classroom/v2/work', {
      method: 'POST',
      token: facBToken,
      body: {
        itemKind: 'homework',
        title: `Unauthorized HW ${ts}`,
        description: 'Should fail because Faculty B is not assigned to section',
        branchId: branch1.id,
        sectionId: testSecId,
        subjectId: sub1.id,
        dueAt: futureDate,
      },
    });
    assert(unauthWork.status === 403 && errCode(unauthWork) === 'UNAUTHORIZED_CLASS_ASSIGNMENT', 'Unassigned faculty blocked from posting to section (403)');

    // 3. Assigned Faculty Creates Homework + Deadline Extension Snapshot
    const hwRes = await reqJson(baseUrl, '/classroom/v2/work', {
      method: 'POST',
      token: facAToken,
      headers: { 'Idempotency-Key': `cw-hw-${ts}` },
      body: {
        itemKind: 'homework',
        title: `Calculus Worksheet ${ts}`,
        description: 'Complete problems 1 to 10.',
        instructions: 'Upload single PDF only.',
        branchId: branch1.id,
        sectionId: testSecId,
        subjectId: sub1.id,
        dueAt: futureDate,
        maximumMarks: 20,
        allowLateSubmission: true,
        allowResubmission: false,
        allowedFileTypes: ['pdf'],
        status: 'published',
      },
    });
    const hwId = hwRes.json?.data?.id;
    if (hwId) createdWorkIds.push(hwId);
    assert(hwRes.status === 201 && hwId, 'Assigned faculty published section homework cleanly');

    const extRes = await reqJson(baseUrl, `/classroom/v2/work/${hwId}/extend-deadline`, {
      method: 'POST',
      token: facAToken,
      body: { newDueAt: futureExtDate, extensionReason: 'Additional practice time' },
    });
    const verRows = await query('SELECT * FROM homework_versions WHERE homework_id = $1 ORDER BY version_number ASC', [hwId]);
    assert(extRes.status === 200 && Number(extRes.json?.data?.version_number) === 2 && verRows.rows.length === 2, 'Deadline extension increments version & records homework_versions history');

    // 4. Disallowed Extension + Valid Submit + Duplicate Submit Blocked + Cross-Section Submit Blocked
    const badExtSubmit = await reqJson(baseUrl, `/classroom/v2/work/${hwId}/submit`, {
      method: 'POST',
      token: stu1Token,
      body: {
        submissionText: 'Attached executable should fail',
        files: [{ fileName: 'virus.exe', fileType: 'application/octet-stream', fileSize: 1200, storagePath: 'sub/v.exe', fileUrl: 'https://vault.local/v.exe' }],
      },
    });
    assert(badExtSubmit.status === 400 && errCode(badExtSubmit) === 'DISALLOWED_FILE_EXTENSION', 'Disallowed submission file extension (.exe) rejected with 400');

    const crossSecSubmit = await reqJson(baseUrl, `/classroom/v2/work/${hwId}/submit`, {
      method: 'POST',
      token: stuOtherToken,
      body: { submissionText: 'Wrong section student attempt' },
    });
    assert(crossSecSubmit.status === 403 && errCode(crossSecSubmit) === 'STUDENT_NOT_TARGETED', 'Student from non-targeted section blocked from submitting (403)');

    const okSub1 = await reqJson(baseUrl, `/classroom/v2/work/${hwId}/submit`, {
      method: 'POST',
      token: stu1Token,
      body: {
        submissionText: 'Solved all 10 problems clearly.',
        files: [{ fileName: 'calculus_s1.pdf', fileType: 'application/pdf', fileSize: 20480, storagePath: `sub/${ts}.pdf`, fileUrl: `https://vault.local/sub/${ts}.pdf` }],
      },
    });
    const sub1Id = okSub1.json?.data?.submission?.id;
    assert(okSub1.status === 201 && okSub1.json?.data?.submission?.submission_status === 'submitted' && okSub1.json?.data?.submission?.is_late === false, 'On-time PDF homework submission stored cleanly');

    const dupSub = await reqJson(baseUrl, `/classroom/v2/work/${hwId}/submit`, {
      method: 'POST',
      token: stu1Token,
      body: { submissionText: 'Second attempt when disabled' },
    });
    assert(dupSub.status === 409 && errCode(dupSub) === 'DUPLICATE_SUBMISSION_BLOCKED', 'Duplicate submission blocked cleanly when allowResubmission=false (409)');

    // 5. Late Submission + Resubmission History Preservation + Evaluation Max Marks Guard
    const assignRes = await reqJson(baseUrl, '/classroom/v2/work', {
      method: 'POST',
      token: facAToken,
      headers: { 'Idempotency-Key': `cw-asgn-${ts}` },
      body: {
        itemKind: 'assignment',
        title: `Late & Resubmission Task ${ts}`,
        description: 'Submit draft & final report.',
        branchId: branch1.id,
        sectionId: testSecId,
        subjectId: sub1.id,
        homeworkType: 'project',
        dueAt: pastDate,
        maximumMarks: 25,
        allowLateSubmission: true,
        latePenaltyPercent: 10,
        allowResubmission: true,
        maxResubmissions: 3,
        status: 'published',
      },
    });
    const asgnId = assignRes.json?.data?.id;
    if (asgnId) createdWorkIds.push(asgnId);

    const late1 = await reqJson(baseUrl, `/classroom/v2/work/${asgnId}/submit`, {
      method: 'POST',
      token: stu1Token,
      body: { submissionText: 'Attempt 1 late submission draft' },
    });
    const resub2 = await reqJson(baseUrl, `/classroom/v2/work/${asgnId}/submit`, {
      method: 'POST',
      token: stu1Token,
      body: { submissionText: 'Attempt 2 improved final submission' },
    });
    const lateSubId = resub2.json?.data?.submission?.id;
    const subVers = await query('SELECT * FROM homework_submission_versions WHERE submission_id = $1 ORDER BY attempt_number ASC', [lateSubId]);
    assert(
      late1.status === 201 &&
        resub2.status === 201 &&
        resub2.json?.data?.submission?.is_late === true &&
        resub2.json?.data?.submission?.submission_status === 'late_submitted' &&
        Number(resub2.json?.data?.submission?.attempt_number) === 2 &&
        subVers.rows.length === 2,
      'Late submission flags late_submitted=true & resubmission preserves prior attempts cleanly'
    );

    const badMarks = await reqJson(baseUrl, `/classroom/v2/submissions/${lateSubId}/evaluate`, {
      method: 'POST',
      token: facAToken,
      body: { marksObtained: 30, feedback: 'Exceeds max 25' },
    });
    assert(badMarks.status === 400 && errCode(badMarks) === 'MARKS_EXCEED_MAXIMUM', 'Evaluation rejects marks greater than maximumMarks (400)');

    const okEval = await reqJson(baseUrl, `/classroom/v2/submissions/${lateSubId}/evaluate`, {
      method: 'POST',
      token: facAToken,
      body: { marksObtained: 22, feedback: 'Well structured revision', strengths: 'Clear derivations', areasForImprovement: 'Time management' },
    });
    const evalHist = await query('SELECT * FROM homework_evaluation_history WHERE submission_id = $1', [lateSubId]);
    assert(okEval.status === 200 && okEval.json?.data?.submission_status === 'evaluated' && Number(okEval.json?.data?.marks_obtained) === 22 && evalHist.rows.length === 1, 'Submission evaluation saved cleanly with audit history');

    // 6. Units, Resource Categories, Safe Study Materials & Unsafe Video URL Rejection
    const catRes = await reqJson(baseUrl, '/classroom/v2/categories', {
      method: 'POST',
      token: facAToken,
      body: { code: testCatCode, name: `Category ${ts}`, description: 'Integration category' },
    });
    const unitRes = await reqJson(baseUrl, '/classroom/v2/units', {
      method: 'POST',
      token: facAToken,
      body: { subjectId: sub1.id, branchId: branch1.id, unitNumber: 9, unitTitle: `Unit 9 Test ${ts}` },
    });
    createdUnitId = unitRes.json?.data?.id;
    assert(catRes.status === 201 && unitRes.status === 201 && createdUnitId, 'Resource category & subject unit created cleanly');

    const badVid = await reqJson(baseUrl, '/classroom/v2/materials', {
      method: 'POST',
      token: facAToken,
      headers: { 'Idempotency-Key': `vid-bad-${ts}` },
      body: { title: 'Malicious Vid', materialType: 'video_lecture', subjectId: sub1.id, sectionId: testSecId, externalVideoUrl: 'javascript:alert(1)' },
    });
    assert(badVid.status === 400 && errCode(badVid) === 'UNSAFE_VIDEO_URL', 'Unsafe video URL protocol rejected cleanly (400)');

    const okMat = await reqJson(baseUrl, '/classroom/v2/materials', {
      method: 'POST',
      token: facAToken,
      headers: { 'Idempotency-Key': `mat-ok-${ts}` },
      body: {
        title: `Lecture Notes ${ts}`,
        materialType: 'subject_notes',
        subjectId: sub1.id,
        branchId: branch1.id,
        sectionId: testSecId,
        unitId: createdUnitId,
        categoryId: catRes.json?.data?.id,
        fileUrl: `https://vault.local/notes_${ts}.pdf`,
        visibility: 'assigned_sections',
        status: 'published',
      },
    });
    if (okMat.json?.data?.id) createdMatIds.push(okMat.json.data.id);
    assert(okMat.status === 201 && okMat.json?.data?.id, 'Study material uploaded cleanly with unit & category taxonomy');

    // 7. Question Paper Confidentiality & Unit-Wise Important Questions
    const secretQp = await reqJson(baseUrl, '/classroom/v2/question-papers', {
      method: 'POST',
      token: facAToken,
      body: {
        title: `Confidential Midterm Key ${ts}`,
        documentType: 'official_answer_key',
        subjectId: sub1.id,
        fileUrl: `https://vault.local/secret_${ts}.pdf`,
        visibility: 'faculty_only',
        status: 'published',
        isRevisionOnly: false,
      },
    });
    const revQp = await reqJson(baseUrl, '/classroom/v2/question-papers', {
      method: 'POST',
      token: facAToken,
      body: {
        title: `Unit 9 Important Questions ${ts}`,
        documentType: 'important_questions',
        subjectId: sub1.id,
        unitId: createdUnitId,
        fileUrl: `https://vault.local/impq_${ts}.pdf`,
        visibility: 'students_immediate',
        status: 'published',
        isRevisionOnly: true,
      },
    });
    if (secretQp.json?.data?.id) createdQpIds.push(secretQp.json.data.id);
    if (revQp.json?.data?.id) createdQpIds.push(revQp.json.data.id);

    const stuQpList = await reqJson(baseUrl, '/classroom/v2/question-papers', { token: stu1Token });
    const qpIdsSeenByStudent = new Set((stuQpList.json?.data || []).map((x) => x.id));
    assert(
      !qpIdsSeenByStudent.has(secretQp.json?.data?.id) && qpIdsSeenByStudent.has(revQp.json?.data?.id),
      'Confidential faculty_only question paper hidden from student while students_immediate important questions are visible'
    );

    // 8. Practical Lab Work + Project Group Membership Guard & Evaluation
    const pracRes = await reqJson(baseUrl, '/classroom/v2/work', {
      method: 'POST',
      token: facAToken,
      headers: { 'Idempotency-Key': `prac-${ts}` },
      body: {
        itemKind: 'practical',
        experimentNumber: 'EXP-12',
        title: `Pendulum Experiment ${ts}`,
        description: 'Measure g using simple pendulum.',
        materialsRequired: 'Stop watch, bob, thread',
        branchId: branch1.id,
        sectionId: testSecId,
        subjectId: sub1.id,
        homeworkType: 'practical',
        dueAt: futureDate,
        maximumMarks: 25,
      },
    });
    if (pracRes.json?.data?.id) createdWorkIds.push(pracRes.json.data.id);
    assert(pracRes.status === 201 && pracRes.json?.data?.item_kind === 'practical', 'Practical lab work created cleanly');

    const projRes = await reqJson(baseUrl, '/classroom/v2/projects', {
      method: 'POST',
      token: facAToken,
      body: {
        title: `Physics Capstone ${ts}`,
        description: 'Group project with report & demo link.',
        subjectId: sub1.id,
        branchId: branch1.id,
        sectionId: testSecId,
        projectType: 'group',
        dueDate: futureDate,
        maximumMarks: 50,
        milestones: [{ milestoneTitle: 'Proposal', dueDate: futureDate, weightPercent: 40 }],
      },
    });
    const projId = projRes.json?.data?.id;
    if (projId) createdProjIds.push(projId);

    const grpRes = await reqJson(baseUrl, `/classroom/v2/projects/${projId}/groups`, {
      method: 'POST',
      token: facAToken,
      body: { groupName: `Alpha ${ts}`, leaderStudentId: stu1Id, memberStudentIds: [stu1Id] },
    });
    const grpId = grpRes.json?.data?.id;

    const nonMemSub = await reqJson(baseUrl, `/classroom/v2/project-groups/${grpId}/submit`, {
      method: 'POST',
      token: stuOtherToken,
      body: { submissionText: 'Intruder submit' },
    });
    assert(nonMemSub.status === 403 && errCode(nonMemSub) === 'NOT_PROJECT_GROUP_MEMBER', 'Non-member blocked from project group submission (403)');

    const memSub = await reqJson(baseUrl, `/classroom/v2/project-groups/${grpId}/submit`, {
      method: 'POST',
      token: stu1Token,
      body: { submissionText: 'Final group submission', demoLink: 'https://demo.local/p1' },
    });
    const grpEval = await reqJson(baseUrl, `/classroom/v2/project-groups/${grpId}/evaluate`, {
      method: 'POST',
      token: facAToken,
      body: { marksObtained: 46, facultyFeedback: 'Excellent demonstration & report' },
    });
    assert(memSub.status === 200 && grpEval.status === 200 && Number(grpEval.json?.data?.marks_obtained) === 46, 'Project group member submits & receives marks cleanly');

    // 9. Class Announcements + Private Student Doubts + Parent Learning Overview + Strict RBAC
    const annRes = await reqJson(baseUrl, '/classroom/v2/announcements', {
      method: 'POST',
      token: facAToken,
      body: { title: `Class Notice ${ts}`, content: 'Bring graph sheets tomorrow.', sectionId: testSecId, branchId: branch1.id, priority: 'important' },
    });
    if (annRes.json?.data?.id) createdAnnIds.push(annRes.json.data.id);
    assert(annRes.status === 201 && Boolean(annRes.json?.data?.id), 'Class announcement published cleanly to section');

    const doubtRes = await reqJson(baseUrl, '/classroom/v2/doubts', {
      method: 'POST',
      token: stu1Token,
      body: { subjectId: sub1.id, topic: 'Unit 9', title: `Doubt Q3 ${ts}`, description: 'How to factor denominator?' },
    });
    const doubtId = doubtRes.json?.data?.id;
    if (doubtId) createdDoubtIds.push(doubtId);

    const otherStuReply = await reqJson(baseUrl, `/classroom/v2/doubts/${doubtId}/reply`, {
      method: 'POST',
      token: stuOtherToken,
      body: { message: 'Should fail cross-student access' },
    });
    const facReply = await reqJson(baseUrl, `/classroom/v2/doubts/${doubtId}/reply`, {
      method: 'POST',
      token: facAToken,
      body: { message: 'Multiply numerator & denominator by conjugate.', nextStatus: 'ANSWERED' },
    });
    assert(otherStuReply.status === 403 && facReply.status === 201 && facReply.json?.data?.status === 'ANSWERED', 'Private student doubt isolates other students (403) & faculty reply resolves cleanly');

    const parOk = await reqJson(baseUrl, `/classroom/v2/parent/overview?studentId=${stu1Id}`, { token: par1Token });
    const parUnlinked = await reqJson(baseUrl, `/classroom/v2/parent/overview?studentId=${stuOtherId}`, { token: par1Token });
    assert(
      parOk.status === 200 && parOk.json?.data?.work?.some((w) => w.id === asgnId && Number(w.marks_obtained) === 22) && parUnlinked.status === 403,
      'Parent views linked ward homework/marks & is blocked from unlinked student (403)'
    );

    const [accWork, accDoubts] = await Promise.all([
      reqJson(baseUrl, '/classroom/v2/work', { token: accToken }),
      reqJson(baseUrl, '/classroom/v2/doubts', { token: accToken }),
    ]);
    assert(accWork.status === 403 && accDoubts.status === 403, 'Accountant denied access to classroom student homework & doubts (403)');

    // 10. Official Reports & Governance Audit Log
    const [repRes, actRes] = await Promise.all([
      reqJson(baseUrl, '/classroom/v2/reports?type=branch_wise', { token: chairToken }),
      reqJson(baseUrl, '/classroom/v2/activity', { token: chairToken }),
    ]);
    assert(repRes.status === 200 && Array.isArray(repRes.json?.data) && actRes.status === 200 && actRes.json?.data?.length > 0, 'Classroom analytical reports & immutable audit logs loaded');
  } finally {
    // Thorough teardown of isolated test fixtures
    if (createdDoubtIds.length) await query('DELETE FROM student_doubts WHERE id = ANY($1::uuid[])', [createdDoubtIds]).catch(() => {});
    if (createdAnnIds.length) await query('DELETE FROM announcements WHERE id = ANY($1::uuid[])', [createdAnnIds]).catch(() => {});
    if (createdProjIds.length) await query('DELETE FROM project_work WHERE id = ANY($1::uuid[])', [createdProjIds]).catch(() => {});
    if (createdQpIds.length) await query('DELETE FROM examination_documents WHERE id = ANY($1::uuid[])', [createdQpIds]).catch(() => {});
    if (createdMatIds.length) await query('DELETE FROM academic_learning_materials WHERE id = ANY($1::uuid[])', [createdMatIds]).catch(() => {});
    if (createdWorkIds.length) await query('DELETE FROM faculty_homework WHERE id = ANY($1::uuid[])', [createdWorkIds]).catch(() => {});
    if (createdUnitId) await query('DELETE FROM subject_units WHERE id = $1', [createdUnitId]).catch(() => {});
    await query('DELETE FROM learning_resource_categories WHERE code = $1', [testCatCode]).catch(() => {});
    if (testSecId) await query('DELETE FROM section_subject_assignments WHERE section_id = $1', [testSecId]).catch(() => {});
    if (createdParentId) {
      await query('DELETE FROM parent_student_links WHERE parent_id = $1', [createdParentId]).catch(() => {});
      await query('DELETE FROM parent_profiles WHERE id = $1', [createdParentId]).catch(() => {});
    }
    if (createdStuIds.length) {
      await query('DELETE FROM student_enrollments WHERE student_id = ANY($1::uuid[])', [createdStuIds]).catch(() => {});
      await query('DELETE FROM student_profiles WHERE id = ANY($1::uuid[])', [createdStuIds]).catch(() => {});
    }
    if (createdFacIds.length) await query('DELETE FROM faculty_profiles WHERE id = ANY($1::uuid[])', [createdFacIds]).catch(() => {});
    if (createdUserIds.length) {
      await query('DELETE FROM notifications WHERE user_id = ANY($1::uuid[])', [createdUserIds]).catch(() => {});
      await query('DELETE FROM users WHERE id = ANY($1::uuid[])', [createdUserIds]).catch(() => {});
    }
    if (testSecId) await query('DELETE FROM sections WHERE id = $1', [testSecId]).catch(() => {});
    if (otherSecId) await query('DELETE FROM sections WHERE id = $1', [otherSecId]).catch(() => {});

    server.closeAllConnections?.();
    await new Promise((resolve) => server.close(resolve));
    await closePool();
    console.log(`\n--------------------------------------------------------------------`);
    console.log(`  RESULT: ${passed} / ${total} Digital Classroom Tests Passed`);
    console.log(`--------------------------------------------------------------------\n`);
    if (passed !== total) process.exit(1);
  }
}

run().catch(async (err) => {
  console.error(err);
  await closePool().catch(() => {});
  process.exit(1);
});
