/**
 * Automated Verification Test Suite — Module 07
 * Complete Student, Parent & Guardian Information Management System
 */

import { StudentService } from '../server/src/services/student.service.js';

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
  console.log('  Student, Parent & Guardian Management Test Suite — Module 07');
  console.log('================================================================================\n');

  let testStudent = null;
  let testGuardian = null;
  let testRelationship = null;
  let testTransferRequest = null;
  let testIdCard = null;
  let testCertificate = null;
  let testDocument = null;

  // --- Group 1: Student Record Creation & Numbering ---
  console.log('[Test Group 1] Student Record Creation & Configurable Identifiers');
  try {
    testStudent = await StudentService.createStudent({
      first_name: 'Varun',
      last_name: 'Teja',
      date_of_birth: '2009-05-18',
      gender: 'Male',
      blood_group: 'B+',
      primary_phone: '+91 98480 55555',
      branch_id: 1,
      year_id: 1,
      section_id: 1,
      admission_category: 'Convenor / Merit',
    });

    assert(testStudent && testStudent.id, 'Create a student record returns valid ID');
    assert(testStudent.admission_number.startsWith('ADM-'), `Unique admission number generated (${testStudent.admission_number})`);
    assert(testStudent.roll_number.includes('MPC'), `Roll number contains branch code (${testStudent.roll_number})`);
    assert(testStudent.status === 'Active', 'Initial student status is Active');

    // Duplicate admission check
    try {
      await StudentService.createStudent({
        first_name: 'Varun',
        last_name: 'Duplicate',
        date_of_birth: '2009-05-18',
        primary_phone: '+91 98480 55556',
        custom_admission_number: testStudent.admission_number,
      });
      assert(false, 'Prevent duplicate student identifiers');
    } catch (err) {
      assert(err.statusCode === 409, 'Prevent duplicate student identifiers rejected with 409 Conflict');
    }
  } catch (err) {
    console.error('Group 1 error:', err);
    failedTests++;
  }

  // --- Group 2: Student Directory & Advanced Search ---
  console.log('\n[Test Group 2] Student Directory & Advanced Search Filtering');
  try {
    const allStudents = await StudentService.getStudents();
    assert(allStudents.data.length >= 3, `Directory returns student list (Got: ${allStudents.data.length})`);

    const searchRes = await StudentService.getStudents({ search: 'Varun' });
    assert(searchRes.data.length >= 1 && searchRes.data[0].first_name === 'Varun', 'Search by name returns matching student');

    const branchRes = await StudentService.getStudents({ branch_id: 2 });
    assert(branchRes.data.every((s) => s.branch_id === 2), 'Filter by branch correctly isolates BiPC students');
  } catch (err) {
    console.error('Group 2 error:', err);
    failedTests++;
  }

  // --- Group 3: 14-Section Full Student Profile ---
  console.log('\n[Test Group 3] 14-Section Profile Aggregation');
  try {
    const fullProfile = await StudentService.getStudentFullProfile('stu-uuid-001');
    assert(fullProfile.student_id === 'stu-uuid-001', 'Retrieve 14-section student profile');
    assert(fullProfile.personal_information.first_name === 'Rahul', 'Section 2: Personal information retrieved');
    assert(fullProfile.academic_information.branch_name.includes('MPC'), 'Section 3: Academic placement retrieved');
    assert(Array.isArray(fullProfile.parents_guardians), 'Section 4: Parents and guardians array present');
    assert(fullProfile.fee_summary && typeof fullProfile.fee_summary.total_fee === 'number', 'Section 9: Fee summary integrated');
    assert(fullProfile.attendance_summary && fullProfile.attendance_summary.percentage, 'Section 10: Attendance summary integrated');
    assert(fullProfile.academic_marks_summary && fullProfile.academic_marks_summary.grade, 'Section 11: Academic performance summary integrated');
  } catch (err) {
    console.error('Group 3 error:', err);
    failedTests++;
  }

  // --- Group 4: Parent & Guardian Management ---
  console.log('\n[Test Group 4] Parent & Guardian Management & Sibling Linking');
  try {
    testGuardian = await StudentService.createGuardian({
      father_name: 'Nagarjuna Rao',
      father_phone: '+91 98480 66666',
      occupation: 'Chartered Accountant',
      email: 'nagarjuna.rao@example.com',
    });
    assert(testGuardian && testGuardian.id, 'Create a new guardian record');

    // Link parent to testStudent
    testRelationship = await StudentService.linkParentToStudent(testStudent.id, {
      parent_id: testGuardian.id,
      relationship_type: 'Father',
      auto_verify: false,
    });
    assert(testRelationship && testRelationship.verification_status === 'pending', 'Link existing parent to student (Initial: Pending)');

    // Link same parent to another student (sibling support)
    const siblingLink = await StudentService.linkParentToStudent('stu-uuid-002', {
      parent_id: testGuardian.id,
      relationship_type: 'Father',
      auto_verify: false,
    });
    assert(siblingLink && siblingLink.parent_id === testGuardian.id, 'Associate one parent with multiple students (siblings)');

    // Duplicate link prevention
    try {
      await StudentService.linkParentToStudent(testStudent.id, {
        parent_id: testGuardian.id,
      });
      assert(false, 'Duplicate relationship link prevented');
    } catch (err) {
      assert(err.statusCode === 409, 'Duplicate relationship link rejected with 409');
    }
  } catch (err) {
    console.error('Group 4 error:', err);
    failedTests++;
  }

  // --- Group 5: Relationship Verification & Revocation ---
  console.log('\n[Test Group 5] Parent-Student Relationship Verification & Revocation');
  try {
    const verified = await StudentService.verifyParentRelationship(testRelationship.id, {
      action: 'verified',
      method: 'otp_verification',
      notes: 'Parent OTP validated on registered mobile.',
    });
    assert(verified.verification_status === 'verified', 'Verify parent-student relationship');

    const revoked = await StudentService.verifyParentRelationship(testRelationship.id, {
      action: 'revoked',
      notes: 'Custody arrangement change.',
    });
    assert(revoked.verification_status === 'revoked', 'Revoke parent-student relationship access');
  } catch (err) {
    console.error('Group 5 error:', err);
    failedTests++;
  }

  // --- Group 6: Student Lifecycle & Status Transitions ---
  console.log('\n[Test Group 6] Student Lifecycle & Status Transitions');
  try {
    const statusRes = await StudentService.updateStudentStatus(testStudent.id, {
      new_status: 'On Leave',
      reason: 'Medical treatment leave approved for 14 days.',
    });
    assert(statusRes.new_status === 'On Leave', 'Transition student status to On Leave');

    const history = await StudentService.getStudentStatusHistory(testStudent.id);
    assert(history.length >= 2, 'Status transition logged in immutable history');

    // Invalid status guard
    try {
      await StudentService.updateStudentStatus(testStudent.id, {
        new_status: 'DISMISSED_UNKNOWN',
        reason: 'Invalid test',
      });
      assert(false, 'Invalid lifecycle status rejected');
    } catch (err) {
      assert(err.statusCode === 400, 'Invalid lifecycle status rejected with 400');
    }
  } catch (err) {
    console.error('Group 6 error:', err);
    failedTests++;
  }

  // --- Group 7: Student Transfers (Section & Branch) ---
  console.log('\n[Test Group 7] Student Transfer Workflows & Placement Preservation');
  try {
    testTransferRequest = await StudentService.submitTransferRequest(testStudent.id, {
      transfer_type: 'section_transfer',
      target_branch_id: 1,
      target_year_id: 1,
      target_section_id: 2,
      reason: 'Batch realignment due to lab schedule.',
    });
    assert(testTransferRequest.status === 'pending', 'Submit student transfer request');

    const approvedTransfer = await StudentService.reviewTransferRequest(testTransferRequest.id, {
      action: 'approved',
      review_remarks: 'Approved by Vice-Principal.',
    });
    assert(approvedTransfer.status === 'approved', 'Approve student transfer request');

    const updatedStudent = await StudentService.getStudentById(testStudent.id);
    assert(updatedStudent.section_id === 2, 'Student section updated to Section B');
  } catch (err) {
    console.error('Group 7 error:', err);
    failedTests++;
  }

  // --- Group 8: Year Progression & Student Promotion ---
  console.log('\n[Test Group 8] Year Progression & Promotion Engine');
  try {
    const preview = await StudentService.previewProgression({
      sourceAcademicYearId: 1,
      targetAcademicYearId: 2,
      sourceYearId: 1,
      targetYearId: 2,
    });
    assert(preview.total_candidates > 0, `Preview eligible students for progression (Candidates: ${preview.total_candidates})`);

    const executeRes = await StudentService.executeProgression({
      sourceAcademicYearId: 1,
      targetAcademicYearId: 2,
      sourceYearId: 1,
      targetYearId: 2,
      promotions: [
        {
          studentId: 'stu-uuid-001',
          targetSectionId: 4,
          status: 'promoted',
        },
      ],
    });
    assert(executeRes.batch && executeRes.batch.promoted_count === 1, 'Execute year progression and promote student');

    // Duplicate promotion prevention
    try {
      await StudentService.executeProgression({
        sourceAcademicYearId: 1,
        targetAcademicYearId: 2,
        sourceYearId: 1,
        targetYearId: 2,
        promotions: [
          {
            studentId: 'stu-uuid-001',
            targetSectionId: 4,
            status: 'promoted',
          },
        ],
      });
      assert(false, 'Prevent duplicate promotion in same cycle');
    } catch (err) {
      assert(err.statusCode === 409, 'Prevent duplicate promotion rejected with 409');
    }
  } catch (err) {
    console.error('Group 8 error:', err);
    failedTests++;
  }

  // --- Group 9: Student Documents Management ---
  console.log('\n[Test Group 9] Student Documents Repository & MIME Validation');
  try {
    testDocument = await StudentService.uploadDocument(testStudent.id, {
      document_category: 'study_certificate',
      document_title: 'Study & Conduct Certificate',
      file_name: 'study_cert.pdf',
      file_url: 'https://storage.supabase.co/docs/study_cert.pdf',
      mime_type: 'application/pdf',
      file_size_bytes: 512000,
      is_restricted: false,
    });
    assert(testDocument && testDocument.id, 'Upload valid student document (PDF, 512KB)');

    // Invalid MIME
    try {
      await StudentService.uploadDocument(testStudent.id, {
        document_category: 'other',
        file_name: 'script.exe',
        mime_type: 'application/x-msdownload',
        file_size_bytes: 2000,
      });
      assert(false, 'Reject invalid document MIME type');
    } catch (err) {
      assert(err.statusCode === 400, 'Reject invalid document MIME type with 400');
    }

    // Over-size file (5MB limit)
    try {
      await StudentService.uploadDocument(testStudent.id, {
        document_category: 'other',
        file_name: 'huge_scan.pdf',
        mime_type: 'application/pdf',
        file_size_bytes: 6 * 1024 * 1024,
      });
      assert(false, 'Reject document exceeding 5MB');
    } catch (err) {
      assert(err.statusCode === 400, 'Reject document exceeding 5MB with 400');
    }

    const verifiedDoc = await StudentService.verifyDocument(testDocument.id, {
      action: 'verified',
      notes: 'Physical copy verified against original.',
    });
    assert(verifiedDoc.verification_status === 'verified', 'Verify document successfully');
  } catch (err) {
    console.error('Group 9 error:', err);
    failedTests++;
  }

  // --- Group 10: ID Cards & Certificates ---
  console.log('\n[Test Group 10] Student ID Cards & Official Certificates');
  try {
    testIdCard = await StudentService.generateIdCard(testStudent.id);
    assert(testIdCard.card_number.startsWith('IDC-'), `Generate student ID card (${testIdCard.card_number})`);
    assert(testIdCard.qr_code_token.startsWith('QR-'), 'Secure QR token generated for card');

    const qrVerification = await StudentService.verifyIdCardQr(testIdCard.qr_code_token);
    assert(qrVerification.is_valid && qrVerification.card_status === 'active', 'Verify ID card via QR token');

    testCertificate = await StudentService.issueCertificate(testStudent.id, {
      certificate_type: 'BONAFIDE',
      signatory_name: 'Dr. K. S. Ramanujam',
      signatory_designation: 'Principal',
    });
    assert(testCertificate.certificate_number.startsWith('CERT-'), `Issue official certificate (${testCertificate.certificate_number})`);
  } catch (err) {
    console.error('Group 10 error:', err);
    failedTests++;
  }

  // --- Group 11: Bulk Student Import & Operations ---
  console.log('\n[Test Group 11] Bulk Student Import & Validation');
  try {
    const importRows = [
      {
        admission_number: 'ADM-BULK-001',
        first_name: 'Manoj',
        last_name: 'Kumar',
        date_of_birth: '2009-02-14',
        primary_phone: '+91 98480 77701',
        branch_code: 'MPC',
      },
      {
        admission_number: 'ADM-BULK-002',
        first_name: 'Swathi',
        last_name: 'Nair',
        date_of_birth: '2009-06-20',
        primary_phone: '+91 98480 77702',
        branch_code: 'BiPC',
      },
      {
        admission_number: 'ADM-BULK-003',
        first_name: 'Invalid',
        last_name: 'MissingDob',
        date_of_birth: '', // missing
        primary_phone: '',
      },
    ];

    const preview = await StudentService.previewBulkImport(importRows);
    assert(preview.valid_rows === 2, `Dry run detects valid rows (Expected 2, Got ${preview.valid_rows})`);
    assert(preview.invalid_rows === 1, `Dry run detects invalid rows (Expected 1, Got ${preview.invalid_rows})`);

    const execution = await StudentService.executeBulkImport({
      rows: importRows,
      allowPartialSuccess: true,
    });
    assert(execution.imported_count === 2, `Bulk import executes valid records with partial success (${execution.imported_count} imported)`);
  } catch (err) {
    console.error('Group 11 error:', err);
    failedTests++;
  }

  // --- Group 12: Self-Service Profile Corrections & Access Controls ---
  console.log('\n[Test Group 12] Self-Service Profile Corrections & Portal Access');
  try {
    const correctionReq = await StudentService.submitCorrectionRequest(testStudent.id, {
      field_name: 'primary_phone',
      requested_value: '+91 98480 99999',
      reason: 'New primary mobile number for SMS notifications.',
    });
    assert(correctionReq.status === 'pending_review', 'Submit profile correction request');

    // Immutable field protection
    try {
      await StudentService.submitCorrectionRequest(testStudent.id, {
        field_name: 'admission_number',
        requested_value: 'ADM-HACKED-001',
        reason: 'Attempted modification',
      });
      assert(false, 'Protected field modification rejected');
    } catch (err) {
      assert(err.statusCode === 403, 'Protected core field rejected with 403 Forbidden');
    }

    const reviewedCorrection = await StudentService.reviewCorrectionRequest(correctionReq.id, {
      action: 'approved',
      review_notes: 'Verified with father via call.',
    });
    assert(reviewedCorrection.status === 'approved', 'Approve profile correction request');

    // Portal Access suspension
    const portalSuspended = await StudentService.updatePortalAccess(testStudent.id, {
      portal_access_status: 'suspended',
      reason: 'Disciplinary review hold.',
    });
    assert(portalSuspended.portal_access_status === 'suspended', 'Suspend student portal access');

    // Reports Generation
    const reports = await StudentService.getStudentReports();
    assert(reports.summary && reports.summary.total_students >= 5, `Generate student institutional reports (${reports.summary.total_students} total)`);
  } catch (err) {
    console.error('Group 12 error:', err);
    failedTests++;
  }

  // Summary
  console.log('\n================================================================================');
  console.log(`  Tests Passed: ${passedTests} | Tests Failed: ${failedTests}`);
  console.log('================================================================================\n');

  if (failedTests > 0) {
    process.exit(1);
  } else {
    console.log('ALL MODULE 07 STUDENT MANAGEMENT TESTS PASSED CLEANLY.\n');
  }
}

runTests();
