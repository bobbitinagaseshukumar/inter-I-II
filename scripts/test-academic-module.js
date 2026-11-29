/**
 * Automated Verification Test Suite — Module 08
 * Complete Academic Structure, Branch, Class, Section, Subject & Faculty Allocation System
 */

import { AcademicService } from '../server/src/services/academic.service.js';

let passedTests = 0;
let failedTests = 0;

function assert(condition, testName, details = '') {
  if (condition) {
    console.log(`  ✓ PASS: ${testName}`);
    passedTests++;
  } else {
    console.error(`  ✗ FAIL: ${testName} - ${details}`);
    failedTests++;
  }
}

async function runTests() {
  console.log('\n================================================================================');
  console.log('  Academic Structure & Configuration Test Suite — Module 08');
  console.log('================================================================================\n');

  let testAcademicYear = null;
  let testCourse = null;
  let testBranch = null;
  let testSection = null;
  let testSubject = null;
  let testCurriculum = null;
  let testClassroom = null;

  // --- Group 1: Academic Year Management & Overlap Guard ---
  console.log('[Test Group 1] Academic Year Management & Non-Overlapping Cycles');
  try {
    testAcademicYear = await AcademicService.createAcademicYear({
      name: '2028-2029',
      start_date: '2028-06-01',
      end_date: '2029-04-30',
      status: 'scheduled',
    });
    assert(testAcademicYear && testAcademicYear.id, 'Create an academic year');
    assert(testAcademicYear.code.startsWith('AY-'), `Generated code for academic year (${testAcademicYear.code})`);

    const activated = await AcademicService.activateAcademicYear(testAcademicYear.id);
    assert(activated.status === 'active' && activated.is_current, 'Activate an academic year');

    // Prevent invalid overlapping active academic years
    try {
      await AcademicService.createAcademicYear({
        name: '2028-2029-Overlap',
        start_date: '2028-07-01',
        end_date: '2029-03-31',
        status: 'active',
      });
      assert(false, 'Prevent invalid overlapping academic years');
    } catch (err) {
      assert(err.statusCode === 409, 'Prevent invalid overlapping active academic years rejected with 409 Conflict');
    }

    // Restore 2026-2027 as current active
    await AcademicService.activateAcademicYear(1);
  } catch (err) {
    console.error('Group 1 error:', err);
    failedTests++;
  }

  // --- Group 2: Course & Program Master ---
  console.log('\n[Test Group 2] Course & Program Master');
  try {
    const courses = await AcademicService.getCourses();
    assert(courses.length >= 1, `Courses list retrieved (${courses.length} courses)`);

    testCourse = await AcademicService.createCourse({
      code: 'VOCATIONAL-INTER',
      name: 'Vocational Intermediate Curriculum',
      duration_years: 2,
      degree_level: 'Diploma / Intermediate',
    });
    assert(testCourse && testCourse.code === 'VOCATIONAL-INTER', 'Create a course / program');

    // Duplicate course code check
    try {
      await AcademicService.createCourse({
        code: 'VOCATIONAL-INTER',
        name: 'Duplicate Check',
      });
      assert(false, 'Duplicate course code rejected');
    } catch (err) {
      assert(err.statusCode === 409, 'Duplicate course code rejected with 409');
    }
  } catch (err) {
    console.error('Group 2 error:', err);
    failedTests++;
  }

  // --- Group 3: Branches Management & Custom Streams ---
  console.log('\n[Test Group 3] Branches Management & Configurable Custom Streams');
  try {
    const existingBranches = await AcademicService.getBranches();
    assert(existingBranches.some((b) => b.code === 'MPC'), 'Branch MPC exists');
    assert(existingBranches.some((b) => b.code === 'BiPC'), 'Branch BiPC exists');
    assert(existingBranches.some((b) => b.code === 'MA'), 'Branch MA exists');

    testBranch = await AcademicService.createBranch({
      code: 'CEC',
      name: 'Commerce, Economics, Civics',
      seat_capacity: 80,
      duration_years: 2,
      coordinator_name: 'Dr. Ramesh Kumar',
    });
    assert(testBranch && testBranch.code === 'CEC', 'Add a custom branch (CEC)');

    const branchDetails = await AcademicService.getBranchById(testBranch.id);
    assert(branchDetails.coordinator_name === 'Dr. Ramesh Kumar', 'Assign and retrieve branch coordinator');
  } catch (err) {
    console.error('Group 3 error:', err);
    failedTests++;
  }

  // --- Group 4: Study Years & Section Management ---
  console.log('\n[Test Group 4] Study Years & Section Management');
  try {
    const studyYears = await AcademicService.getStudyYears();
    assert(studyYears.length >= 2, `Configured study years (1st Year, 2nd Year)`);

    testSection = await AcademicService.createSection({
      branch_id: testBranch.id,
      year_id: 1,
      name: 'Section A',
      max_capacity: 60,
      class_teacher_name: 'Dr. Ramesh Kumar',
    });
    assert(testSection && testSection.code.startsWith('CEC-'), `Create section with unique code (${testSection.code})`);

    // Duplicate section code prevention
    try {
      await AcademicService.createSection({
        branch_id: testBranch.id,
        year_id: 1,
        name: 'Section A',
      });
      assert(false, 'Prevent duplicate section codes');
    } catch (err) {
      assert(err.statusCode === 409, 'Prevent duplicate section codes within branch and year rejected with 409');
    }
  } catch (err) {
    console.error('Group 4 error:', err);
    failedTests++;
  }

  // --- Group 5: Subject Master Database ---
  console.log('\n[Test Group 5] Subject Master Database & Categories');
  try {
    const categories = await AcademicService.getSubjectCategories();
    assert(categories.length >= 4, `Subject categories configured (${categories.length} categories)`);

    testSubject = await AcademicService.createSubject({
      branch_id: testBranch.id,
      year_id: 1,
      code: 'COMM-1',
      name: 'Commerce Theory 1',
      category_id: 1,
      is_practical: false,
      credits: 4,
      weekly_hours: 5,
    });
    assert(testSubject && testSubject.code === 'COMM-1', 'Create subject in master database');

    // Duplicate subject code check
    try {
      await AcademicService.createSubject({
        branch_id: testBranch.id,
        year_id: 1,
        code: 'COMM-1',
        name: 'Duplicate',
      });
      assert(false, 'Duplicate subject code rejected');
    } catch (err) {
      assert(err.statusCode === 409, 'Duplicate subject code in same branch rejected with 409');
    }
  } catch (err) {
    console.error('Group 5 error:', err);
    failedTests++;
  }

  // --- Group 6: Curriculum Configuration ---
  console.log('\n[Test Group 6] Branch-Specific Curriculum Configuration');
  try {
    testCurriculum = await AcademicService.createCurriculumStructure({
      branch_id: testBranch.id,
      year_id: 1,
      title: 'CEC 1st Year Board Curriculum 2026-27',
    });
    assert(testCurriculum && testCurriculum.id, 'Create branch-specific curriculum structure');

    const addedSubject = await AcademicService.assignSubjectToCurriculum(testCurriculum.id, {
      subject_id: testSubject.id,
      weekly_periods: 5,
      max_marks: 100,
    });
    assert(addedSubject && addedSubject.subject_id === testSubject.id, 'Assign subject to curriculum');

    // Duplicate subject in curriculum prevention
    try {
      await AcademicService.assignSubjectToCurriculum(testCurriculum.id, {
        subject_id: testSubject.id,
      });
      assert(false, 'Prevent duplicate subject in same curriculum');
    } catch (err) {
      assert(err.statusCode === 409, 'Prevent duplicate subject in curriculum rejected with 409');
    }
  } catch (err) {
    console.error('Group 6 error:', err);
    failedTests++;
  }

  // --- Group 7: Class Allocations & Faculty Workloads ---
  console.log('\n[Test Group 7] Class Allocations & Faculty Workload Guardrails');
  try {
    const allocation = await AcademicService.assignSubjectToSection({
      section_id: testSection.id,
      subject_id: testSubject.id,
      faculty_name: 'Dr. Ramesh Kumar',
      assignment_type: 'theory',
      weekly_periods: 5,
    });
    assert(allocation && allocation.id, 'Assign faculty to subject and section');

    // Prevent invalid faculty assignment (Subject from different branch)
    try {
      await AcademicService.assignSubjectToSection({
        section_id: testSection.id, // CEC branch
        subject_id: 1, // MATH-1A (MPC branch)
        faculty_name: 'Dr. G. V. Rao',
      });
      assert(false, 'Prevent assigning subject from wrong branch to class');
    } catch (err) {
      assert(err.statusCode === 400, 'Cross-branch subject assignment rejected with 400');
    }

    // Workload limit enforcement (Max 24 periods)
    try {
      await AcademicService.assignSubjectToSection({
        section_id: testSection.id,
        subject_id: testSubject.id,
        faculty_name: 'Dr. Ramesh Kumar',
        weekly_periods: 22, // 5 + 22 = 27 > 24
      });
      assert(false, 'Prevent exceeding weekly workload limit');
    } catch (err) {
      assert(err.statusCode === 400, 'Faculty workload cap (24 periods/week) strictly enforced with 400');
    }

    // Class teacher responsibility
    const resp = await AcademicService.assignFacultyResponsibility({
      faculty_name: 'Dr. Ramesh Kumar',
      responsibility_type: 'class_teacher',
      section_id: testSection.id,
      is_primary: true,
    });
    assert(resp && resp.is_primary, 'Assign primary class teacher to section');
  } catch (err) {
    console.error('Group 7 error:', err);
    failedTests++;
  }

  // --- Group 8: Classrooms & Capacity Enforcement ---
  console.log('\n[Test Group 8] Classrooms & Section Capacity Enforcement');
  try {
    testClassroom = await AcademicService.createClassroom({
      room_number: 'Room 305',
      building: 'Commerce Block',
      capacity: 60,
      room_type: 'Classroom',
      equipment: 'Projector, Podium',
    });
    assert(testClassroom && testClassroom.id, 'Create classroom / facility record');

    // Assign student to section
    const placement = await AcademicService.assignStudentToSection(testSection.id, {
      student_id: 'stu-test-cec-01',
      student_name: 'Aditya Varma',
    });
    assert(placement && placement.student_id === 'stu-test-cec-01', 'Assign student to section placement');

    // Capacity violation guard
    testSection.max_capacity = 1; // Temporarily simulate 1-seat section
    try {
      await AcademicService.assignStudentToSection(testSection.id, {
        student_id: 'stu-test-cec-02',
        student_name: 'Overflow Student',
      });
      assert(false, 'Prevent section capacity violation');
    } catch (err) {
      assert(err.statusCode === 400, 'Section capacity violation rejected with 400');
    }
    testSection.max_capacity = 60; // Restore
  } catch (err) {
    console.error('Group 8 error:', err);
    failedTests++;
  }

  // --- Group 9: Hierarchical Visual Tree & Reports ---
  console.log('\n[Test Group 9] Hierarchical Academic Tree & Overview Reports');
  try {
    const tree = await AcademicService.getHierarchyTree();
    assert(tree.academic_year.includes('2026-2027'), 'Hierarchical tree root includes active academic year');
    assert(tree.hierarchy.length >= 1, 'Hierarchy contains courses program level');
    assert(tree.hierarchy[0].branches.length >= 3, 'Hierarchy contains branches (MPC, BiPC, MA)');

    const report = await AcademicService.getAcademicOverviewReport();
    assert(report.metrics.total_courses >= 1, 'Report metrics: Total courses count');
    assert(report.metrics.total_branches >= 3, 'Report metrics: Total branches count');
    assert(report.metrics.total_sections >= 5, 'Report metrics: Total sections count');
    assert(report.metrics.total_subjects >= 7, 'Report metrics: Total subjects count');
    assert(Array.isArray(report.capacity_utilization), 'Report: Section capacity utilization breakdown');
  } catch (err) {
    console.error('Group 9 error:', err);
    failedTests++;
  }

  // --- Summary ---
  console.log('\n================================================================================');
  console.log(`  Tests Passed: ${passedTests} | Tests Failed: ${failedTests}`);
  console.log('================================================================================\n');

  if (failedTests > 0) {
    process.exit(1);
  } else {
    console.log('ALL MODULE 08 ACADEMIC STRUCTURE TESTS PASSED CLEANLY.\n');
  }
}

runTests();
