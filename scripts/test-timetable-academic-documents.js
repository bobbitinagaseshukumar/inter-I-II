import { getPool, closePool } from '../server/src/database/pool.js';
import { TimetableEngineService } from '../server/src/services/timetableEngine.service.js';
import { AcademicDocumentsService } from '../server/src/services/academicDocuments.service.js';
import { HomeworkService } from '../server/src/services/homework.service.js';

const pool = getPool();

let passedTests = 0;
let totalTests = 0;

function assert(condition, message) {
  totalTests++;
  if (!condition) {
    console.error(`❌ FAIL: ${message}`);
    throw new Error(`Assertion failed: ${message}`);
  }
  passedTests++;
  console.log(`✅ PASS: ${message}`);
}

async function runTestSuite() {
  console.log('\n========================================================================');
  console.log('   TIMETABLE GENERATOR, ANSWER SHEETS & LEARNING PORTAL TEST SUITE');
  console.log('========================================================================\n');

  try {
    // -------------------------------------------------------------------------
    // TEST 1: Database Connectivity & Core Seed Data
    // -------------------------------------------------------------------------
    console.log('\n--- 1. Database Connectivity & Core Academic Entities ---');
    const dbCheck = await pool.query('SELECT NOW() AS current_time');
    assert(dbCheck.rows.length > 0, 'Database pool is connected to Neon PostgreSQL');

    const sectionsRes = await pool.query(`
      SELECT s.id, s.name, b.name as branch_name, y.name as year_name
      FROM sections s
      JOIN branches b ON s.branch_id = b.id
      JOIN years y ON s.year_id = y.id
      ORDER BY s.id ASC
    `);
    assert(sectionsRes.rows.length > 0, `Sections exist in database (${sectionsRes.rows.length} found)`);
    const testSection = sectionsRes.rows[0];
    console.log(`Using Test Section: ID ${testSection.id} (${testSection.branch_name} - ${testSection.year_name} Sec ${testSection.name})`);

    const classroomsRes = await pool.query('SELECT id, room_number FROM classrooms');
    assert(classroomsRes.rows.length >= 2, `Classrooms exist (${classroomsRes.rows.length} found)`);

    const labsRes = await pool.query('SELECT id, name FROM labs');
    assert(labsRes.rows.length >= 1, `Laboratories exist (${labsRes.rows.length} found)`);

    const facultyRes = await pool.query(`
      SELECT fp.id as faculty_profile_id, fp.user_id, CONCAT(fp.first_name, ' ', fp.last_name) as name, fp.employee_code
      FROM faculty_profiles fp
    `);
    assert(facultyRes.rows.length >= 2, `Faculty members exist (${facultyRes.rows.length} found)`);
    const testFaculty = facultyRes.rows[0];

    // Find or create test student
    let studentRes = await pool.query(`
      SELECT sp.id, sp.user_id, sp.admission_number, CONCAT(sp.first_name, ' ', sp.last_name) as name
      FROM student_profiles sp
      LIMIT 1
    `);
    if (studentRes.rows.length === 0) {
      console.log('Creating mock student profile for answer sheet test...');
      const roleRes = await pool.query("SELECT id FROM roles WHERE name = 'student'");
      const roleId = roleRes.rows[0]?.id || 4;
      const userInsert = await pool.query(`
        INSERT INTO users (email, password_hash, role_id, is_email_verified, is_active)
        VALUES ('acadstudent@intercollege.edu', '$2b$10$abcdef', $1, true, true)
        RETURNING id
      `, [roleId]);
      const stuInsert = await pool.query(`
        INSERT INTO student_profiles (user_id, admission_number, first_name, last_name, date_of_birth, primary_phone, status)
        VALUES ($1, 'ADM-2026-TEST01', 'Academic', 'Student', '2008-05-15', '9876543210', 'active')
        RETURNING id, user_id, admission_number, CONCAT(first_name, ' ', last_name) as name
      `, [userInsert.rows[0].id]);
      studentRes = stuInsert;
    }
    const testStudent = studentRes.rows[0];
    console.log(`Using Test Student: ID ${testStudent.id}, User ID ${testStudent.user_id}, Admission ${testStudent.admission_number}`);

    // -------------------------------------------------------------------------
    // TEST 2: Working Hours & Period Configuration
    // -------------------------------------------------------------------------
    console.log('\n--- 2. Working Settings & Period Builder ---');
    const updatedSettings = await TimetableEngineService.updateWorkingSettings({
      college_start_time: '08:30',
      college_end_time: '16:30',
      standard_period_minutes: 50,
      lunch_duration_minutes: 45,
      break_duration_minutes: 15,
      working_days: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
      enable_practical_blocks: true,
    }, testFaculty.user_id || 1);

    assert(updatedSettings.college_start_time.startsWith('08:30'), 'College start time updated to 08:30');
    assert(updatedSettings.standard_period_minutes === 50, 'Standard period duration set to 50 minutes');

    const periods = await TimetableEngineService.getPeriods();
    assert(periods.length >= 7, `Periods configured correctly (${periods.length} slots present)`);
    const teachingPeriods = periods.filter(p => !p.is_break);
    const breakPeriods = periods.filter(p => p.is_break);
    assert(teachingPeriods.length >= 6, `At least 6 teaching periods found (${teachingPeriods.length})`);
    assert(breakPeriods.length >= 1, `At least 1 interval/lunch break found (${breakPeriods.length})`);

    // -------------------------------------------------------------------------
    // TEST 3: Subject Requirements Allocation
    // -------------------------------------------------------------------------
    console.log('\n--- 3. Subject Period Allotment (Section Requirements) ---');
    const subjectsRes = await pool.query('SELECT id, name, code FROM subjects ORDER BY id ASC LIMIT 4');
    assert(subjectsRes.rows.length >= 2, 'Subjects available for allocation');

    const sub1 = subjectsRes.rows[0];
    const sub2 = subjectsRes.rows[1];

    // Allocate Subject 1 (Theory, 4 periods/week)
    await TimetableEngineService.saveSubjectRequirement({
      section_id: testSection.id,
      subject_id: sub1.id,
      faculty_id: facultyRes.rows[0].faculty_profile_id,
      weekly_periods_required: 4,
      consecutive_periods_required: 1,
      requires_lab: false,
    });

    // Allocate Subject 2 (Lab Practical, 2 consecutive periods/week)
    const labRoom = labsRes.rows[0];
    await TimetableEngineService.saveSubjectRequirement({
      section_id: testSection.id,
      subject_id: sub2.id,
      faculty_id: facultyRes.rows[1]?.faculty_profile_id || facultyRes.rows[0].faculty_profile_id,
      weekly_periods_required: 2,
      consecutive_periods_required: 2,
      requires_lab: true,
      lab_id: labRoom.id,
    });

    const activeRequirements = await TimetableEngineService.getSubjectRequirements(testSection.id);
    assert(activeRequirements.length >= 2, `Subject requirements recorded (${activeRequirements.length} entries)`);
    const labReq = activeRequirements.find(r => r.subject_id === sub2.id);
    assert(labReq && labReq.consecutive_periods_required === 2, 'Lab practical block requirement registered with 2 consecutive periods');

    // -------------------------------------------------------------------------
    // TEST 4: Constraint-Satisfaction Automatic Timetable Generator
    // -------------------------------------------------------------------------
    console.log('\n--- 4. Automatic Timetable Generation Engine ---');
    const genResult = await TimetableEngineService.generateTimetableForSection(testSection.id, {
      maxIterations: 1000,
      generatedByUserId: testFaculty.user_id,
    });

    assert(genResult.success === true, 'Timetable generation algorithm returned success status');
    assert(genResult.scheduledEntriesCount > 0, `Scheduled ${genResult.scheduledEntriesCount} class slots`);
    console.log(`Generated Timetable Version: ID ${genResult.versionId}, Status: ${genResult.status}`);

    // Verify Schedule Retrieval
    const schedule = await TimetableEngineService.getSectionSchedule(testSection.id);
    assert(schedule.entries.length === genResult.scheduledEntriesCount, 'Retrieved schedule matches generated entries count');

    // Verify Zero Hard Conflicts in Generated Schedule
    console.log('Verifying zero hard conflicts (Faculty Double-Booking & Room Collision)...');
    const slotFacultyMap = {};
    const slotRoomMap = {};

    for (const entry of schedule.entries) {
      const slotKey = `${entry.day_of_week}-${entry.period_id}`;
      
      // Faculty clash check
      if (entry.faculty_id) {
        const facKey = `${slotKey}-fac-${entry.faculty_id}`;
        assert(!slotFacultyMap[facKey], `Zero faculty double booking violated for faculty ${entry.faculty_name} at slot ${slotKey}`);
        slotFacultyMap[facKey] = true;
      }

      // Room / Lab clash check
      const roomOrLabId = entry.lab_id || entry.classroom_id;
      if (roomOrLabId) {
        const roomKey = `${slotKey}-room-${roomOrLabId}`;
        assert(!slotRoomMap[roomKey], `Zero room collision violated for room ${roomOrLabId} at slot ${slotKey}`);
        slotRoomMap[roomKey] = true;
      }
    }
    console.log('Zero faculty clashes and zero room clashes confirmed across all generated slots!');

    // -------------------------------------------------------------------------
    // TEST 5: Manual Move / Swap Slot Validation
    // -------------------------------------------------------------------------
    console.log('\n--- 5. Manual Move & Swap Slot Validation ---');
    if (schedule.entries.length >= 2) {
      const entryA = schedule.entries[0];
      const entryB = schedule.entries[1];

      const swapResult = await TimetableEngineService.manualMoveSlot({
        sectionId: testSection.id,
        sourceEntryId: entryA.id,
        targetDay: entryB.day_of_week,
        targetPeriodId: entryB.period_id,
        swapWithTarget: true,
        changedByUserId: testFaculty.user_id,
      });

      assert(swapResult.success === true, 'Manual slot swap completed and recorded');
    }

    // -------------------------------------------------------------------------
    // TEST 6: Timetable Publishing & Version Audit
    // -------------------------------------------------------------------------
    console.log('\n--- 6. Timetable Versioning & Approval Workflow ---');
    const pubResult = await TimetableEngineService.publishTimetable({
      sectionId: testSection.id,
      versionId: genResult.versionId,
      publishedByUserId: testFaculty.user_id,
      comments: 'Official Semester 1 published schedule approved by Principal.',
    });
    assert(pubResult.success === true, 'Timetable officially published');

    const versions = await TimetableEngineService.getSectionVersions(testSection.id);
    assert(versions.length > 0, `Version history preserved (${versions.length} versions)`);
    const activeVersion = versions.find(v => v.id === pubResult.version?.id || v.version_number === pubResult.version?.version_number);
    assert(activeVersion && activeVersion.status === 'published', 'Active version recorded with published status');

    // -------------------------------------------------------------------------
    // TEST 7: Digital Answer Sheets Management & Security Gating
    // -------------------------------------------------------------------------
    console.log('\n--- 7. Digital Answer Sheets Management & Privacy Gating ---');
    const examRes = await pool.query('SELECT id, title FROM examinations LIMIT 1');
    assert(examRes.rows.length > 0, 'Examination record available');
    const testExam = examRes.rows[0];

    // Upload an evaluated answer sheet
    const uploadedSheet = await AcademicDocumentsService.uploadAnswerSheet({
      student_admission_number: testStudent.admission_number,
      examination_id: testExam.id,
      subject_id: sub1.id,
      marks_awarded: 92.5,
      max_marks: 100,
      file_url: 'https://images.unsplash.com/photo-1588072432836-e10032774350?auto=format&fit=crop&w=1200&q=80',
      file_name: 'Evaluated_Answer_Sheet_Mathematics.pdf',
      evaluator_remarks: 'Outstanding performance in calculus and coordinate geometry.',
    }, testFaculty.user_id);

    assert(uploadedSheet && uploadedSheet.id, 'Answer sheet successfully indexed and saved');
    assert(uploadedSheet.status === 'pending_review', 'Uploaded sheet starts in pending_review status');

    // Admin / Reviewer approves and publishes answer sheet
    const reviewedSheet = await AcademicDocumentsService.updateAnswerSheetStatus({
      sheetId: uploadedSheet.id,
      status: 'published',
      comments: 'Verified marks match evaluator score card.',
      reviewerUserId: testFaculty.user_id,
    });
    assert(reviewedSheet.status === 'published', 'Answer sheet marked published for student access');

    // Student view query: student should see their own published answer sheet
    const studentSheets = await AcademicDocumentsService.getStudentAnswerSheets(testStudent.user_id);
    assert(studentSheets.length > 0, `Student successfully retrieved their answer sheet (${studentSheets.length} found)`);
    const foundMySheet = studentSheets.find(s => s.id === uploadedSheet.id);
    assert(foundMySheet && parseFloat(foundMySheet.marks_awarded) === 92.5, 'Student sees accurate marks (92.5 / 100)');

    // Security check: Another student querying should NOT see this student's sheet
    const otherStudentSheets = await AcademicDocumentsService.getStudentAnswerSheets('00000000-0000-0000-0000-000000000000');
    assert(otherStudentSheets.length === 0, 'Strict student isolation: Other student receives 0 results for this sheet');

    // -------------------------------------------------------------------------
    // TEST 8: Question Papers & Scheduled Release Gating
    // -------------------------------------------------------------------------
    console.log('\n--- 8. Question Papers & Scheduled Release Gating ---');
    // Upload unreleased question paper (release in future)
    const futureDate = new Date(Date.now() + 86400000 * 7).toISOString(); // 7 days in future
    const unreleasedPaper = await AcademicDocumentsService.uploadQuestionPaper({
      title: 'Confidential Final Exam Question Paper 2026',
      document_type: 'question_paper',
      branch_id: 1,
      year_id: 1,
      subject_id: sub1.id,
      examination_id: testExam.id,
      exam_year: 2026,
      file_url: 'https://example.com/confidential-paper.pdf',
      file_name: 'Confidential_Final_2026.pdf',
      release_at: futureDate,
      status: 'scheduled',
    }, testFaculty.user_id);

    // Query as student: unreleased paper must NOT be visible
    const studentPapers = await AcademicDocumentsService.getQuestionPapers({ subjectId: sub1.id }, 'student');
    const leakedPaper = studentPapers.find(p => p.id === unreleasedPaper.id);
    assert(!leakedPaper, 'Security Gating: Unreleased question paper is strictly HIDDEN from students');

    // Query as principal/faculty: paper MUST be visible for administration
    const adminPapers = await AcademicDocumentsService.getQuestionPapers({ subjectId: sub1.id }, 'principal');
    const adminFound = adminPapers.find(p => p.id === unreleasedPaper.id);
    assert(adminFound != null, 'Principal & Faculty can view and manage scheduled question paper');

    // Upload an immediately released question paper
    const publicPaper = await AcademicDocumentsService.uploadQuestionPaper({
      title: 'Previous Year Model Paper 2025',
      document_type: 'model_paper',
      branch_id: 1,
      year_id: 1,
      subject_id: sub1.id,
      examination_id: testExam.id,
      exam_year: 2025,
      file_url: 'https://example.com/model-paper-2025.pdf',
      file_name: 'Model_Paper_2025.pdf',
      release_at: new Date(Date.now() - 3600000).toISOString(), // 1 hour ago
      status: 'published',
    }, testFaculty.user_id);

    const updatedStudentPapers = await AcademicDocumentsService.getQuestionPapers({ subjectId: sub1.id }, 'student');
    const studentFoundPublic = updatedStudentPapers.find(p => p.id === publicPaper.id);
    assert(studentFoundPublic != null, 'Released model question paper is accessible to students');

    // -------------------------------------------------------------------------
    // TEST 9: Faculty Homework & Student Submission Workflow
    // -------------------------------------------------------------------------
    console.log('\n--- 9. Faculty Homework & Student Evaluation Workflow ---');
    const homework = await HomeworkService.createHomework({
      title: 'Calculus Assignment 1 - Limits and Derivatives',
      description: 'Solve questions 1 through 10 from chapter 3.',
      section_id: testSection.id,
      subject_id: sub1.id,
      due_date: new Date(Date.now() + 86400000 * 3).toISOString(), // 3 days in future
      max_marks: 20,
      attachments: [{ file_name: 'Assignment_Questions.pdf', file_url: 'https://example.com/questions.pdf' }],
    }, testFaculty.user_id);

    assert(homework && homework.id, 'Homework assignment created by faculty');

    // Student fetches assigned homework
    const studentHomeworks = await HomeworkService.getStudentHomework(testStudent.user_id);
    assert(studentHomeworks.length > 0, `Student retrieved active homework assignments (${studentHomeworks.length} found)`);

    // Student submits assignment
    const submission = await HomeworkService.submitHomework({
      homework_id: homework.id,
      studentUserId: testStudent.user_id,
      submission_text: 'Completed all 10 problems with complete step-by-step proofs.',
      files: [{ file_name: 'My_Calculus_Homework.pdf', file_url: 'https://example.com/my-solution.pdf' }],
    });

    assert(submission && submission.id, 'Student homework submission successfully recorded');
    assert(submission.status === 'submitted', 'Submission status is submitted');

    // Faculty reviews and evaluates submission
    const evaluation = await HomeworkService.evaluateSubmission({
      submissionId: submission.id,
      marks_awarded: 19.5,
      feedback: 'Excellent rigor and neat diagrams.',
      evaluatorUserId: testFaculty.user_id,
    });

    assert(evaluation.status === 'evaluated', 'Submission marked as evaluated');
    assert(parseFloat(evaluation.marks_awarded) === 19.5, 'Marks awarded recorded accurately (19.5 / 20)');

    // -------------------------------------------------------------------------
    // TEST 10: Study Materials Library & Bookmarks
    // -------------------------------------------------------------------------
    console.log('\n--- 10. Study Materials Library & Student Bookmarks ---');
    const material = await AcademicDocumentsService.uploadLearningMaterial({
      title: 'Physics Mechanics & Newton Laws Notes',
      category: 'lecture_notes',
      branch_id: 1,
      year_id: 1,
      subject_id: sub2.id,
      unit_name: 'Unit 2: Laws of Motion',
      description: 'Comprehensive lecture slides and solved numerical problems.',
      file_url: 'https://example.com/physics-mechanics.pdf',
      file_name: 'Physics_Unit2_Notes.pdf',
    }, testFaculty.user_id);

    assert(material && material.id, 'Study material registered in library');

    // Student bookmarks the material
    const bookmarkRes = await AcademicDocumentsService.toggleBookmark(material.id, testStudent.user_id);
    assert(bookmarkRes.is_bookmarked === true, 'Student successfully bookmarked the study material');

    // Student un-bookmarks
    const unbookmarkRes = await AcademicDocumentsService.toggleBookmark(material.id, testStudent.user_id);
    assert(unbookmarkRes.is_bookmarked === false, 'Student toggled off bookmark');

    // -------------------------------------------------------------------------
    // TEST 11: Document Audit Logs
    // -------------------------------------------------------------------------
    console.log('\n--- 11. Document Governance Audit Logs ---');
    const auditLogs = await AcademicDocumentsService.getDocumentAuditLogs(10);
    assert(auditLogs.length > 0, `Audit logs captured administrative actions (${auditLogs.length} logs found)`);
    console.log(`Latest audit log: ${auditLogs[0].action} by user ${auditLogs[0].user_id} on ${auditLogs[0].document_type}`);

    console.log('\n========================================================================');
    console.log(`🎉 ALL TESTS COMPLETED: ${passedTests}/${totalTests} PASSED (100% SUCCESS)`);
    console.log('========================================================================\n');
  } catch (err) {
    console.error('\n❌ TEST SUITE FAILED WITH ERROR:', err);
    process.exit(1);
  } finally {
    await closePool();
  }
}

runTestSuite();
