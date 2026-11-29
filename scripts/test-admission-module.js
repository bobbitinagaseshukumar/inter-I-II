/**
 * Online Admission, Application & Student Enrollment Test Suite
 * Module 06: Verification of Campaigns, Multi-Step Applications,
 *            Documents, Eligibility, Offers & Idempotent Enrollment
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { AdmissionService, generateApplicationNumber, generateOfferNumber, generateAdmissionNumber } from '../server/src/services/admission.service.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

let totalTests = 0;
let passedTests = 0;
let failedTests = 0;

function assert(condition, message) {
  totalTests++;
  if (condition) {
    passedTests++;
    console.log(`  ✓ PASS: ${message}`);
  } else {
    failedTests++;
    console.error(`  ✗ FAIL: ${message}`);
  }
}

async function runTests() {
  console.log('====================================================');
  console.log('  Module 06: Online Admission & Enrollment Tests   ');
  console.log('====================================================\n');

  // -----------------------------------------------------------------
  // Test Group 1: Database Migration Schema Integrity
  // -----------------------------------------------------------------
  console.log('[Test Group 1] Database Migration Schema Integrity');
  const migrationPath = path.join(rootDir, 'server/src/database/migrations/007_admission_management_schema.sql');
  assert(fs.existsSync(migrationPath), 'Migration 007_admission_management_schema.sql exists');

  const migrationContent = fs.readFileSync(migrationPath, 'utf8');
  assert(migrationContent.includes('CREATE TABLE IF NOT EXISTS admission_campaigns'), 'Defines admission_campaigns table');
  assert(migrationContent.includes('CREATE TABLE IF NOT EXISTS admission_seat_allocations'), 'Defines admission_seat_allocations table');
  assert(migrationContent.includes('ALTER TABLE admission_applications'), 'Extends admission_applications with preferences and rankings');
  assert(migrationContent.includes('CREATE TABLE IF NOT EXISTS admission_document_uploads'), 'Defines admission_document_uploads table');
  assert(migrationContent.includes('CREATE TABLE IF NOT EXISTS admission_status_history'), 'Defines admission_status_history audit table');
  assert(migrationContent.includes('CREATE TABLE IF NOT EXISTS admission_interviews'), 'Defines admission_interviews table');
  assert(migrationContent.includes('CREATE TABLE IF NOT EXISTS admission_offers'), 'Defines admission_offers table');
  assert(migrationContent.includes('CREATE TABLE IF NOT EXISTS admission_enrollments'), 'Defines admission_enrollments table');
  assert(migrationContent.includes('CREATE TABLE IF NOT EXISTS admission_audit_logs'), 'Defines admission_audit_logs table');

  // -----------------------------------------------------------------
  // Test Group 2: Unique Identifier Generators
  // -----------------------------------------------------------------
  console.log('\n[Test Group 2] Unique Identifier Generators');
  const appNum = generateApplicationNumber();
  assert(appNum.startsWith('APP-') && appNum.length >= 16, `Generated unique application reference: ${appNum}`);

  const offerNum = generateOfferNumber();
  assert(offerNum.startsWith('OFFER-') && offerNum.length >= 18, `Generated unique admission offer number: ${offerNum}`);

  const admNum = generateAdmissionNumber();
  assert(admNum.startsWith('ADM-') && admNum.length >= 12, `Generated unique matriculation admission number: ${admNum}`);

  // -----------------------------------------------------------------
  // Test Group 3: Admission Campaign Lifecycle
  // -----------------------------------------------------------------
  console.log('\n[Test Group 3] Admission Campaign Management');
  const campaigns = await AdmissionService.getAdmissionCampaigns();
  assert(campaigns.length >= 2, `Retrieved ${campaigns.length} existing admission campaigns`);

  const newCampaign = await AdmissionService.createAdmissionCampaign({
    title: 'Intermediate BiPC Special Science Intake 2026',
    code: 'ADM-BIPC-SPEC-2026',
    academic_year_id: 1,
    start_date: '2026-06-01',
    end_date: '2026-08-15',
    application_fee: 500.00,
    admission_fee: 5000.00,
    selection_method: 'merit',
  }, 'admin-001');
  assert(newCampaign.code === 'ADM-BIPC-SPEC-2026', 'Created new admission campaign in draft state');
  assert(newCampaign.status === 'draft', 'Campaign initially set to draft');

  const publishedCampaign = await AdmissionService.publishAdmissionCampaign(newCampaign.id, 'principal-001');
  assert(publishedCampaign.is_published === true && publishedCampaign.status === 'open', 'Campaign published and opened to public');

  const publicCampaigns = await AdmissionService.getAdmissionCampaigns({ is_published: true });
  assert(publicCampaigns.some((c) => c.id === newCampaign.id), 'Published campaign visible on public admission portal');

  // -----------------------------------------------------------------
  // Test Group 4: Application Draft Intake & Validation
  // -----------------------------------------------------------------
  console.log('\n[Test Group 4] Application Draft Intake & Validation');
  const draftApp = await AdmissionService.createApplicationDraft({
    campaign_id: 1,
    applicant_name: 'Varun Teja',
    applicant_email: 'varun.teja@example.com',
    applicant_phone: '9848019922',
    date_of_birth: '2010-05-18',
    tenth_school_name: 'Silver Oaks High School',
    tenth_board: 'CBSE',
    previous_percentage: 91.5,
    first_preference_branch_id: 1, // MPC
  });
  assert(draftApp.application_number.startsWith('APP-'), 'Created application draft with unique tracking reference');
  assert(draftApp.status === 'draft', 'Initial application status is draft');
  assert(draftApp.applicant_name === 'Varun Teja', 'Stored candidate personal details');

  // Prevent duplicate application under same campaign
  let dupFailed = false;
  try {
    await AdmissionService.createApplicationDraft({
      campaign_id: 1,
      applicant_name: 'Varun Duplicate',
      applicant_email: 'varun.teja@example.com',
      applicant_phone: '9848019922',
    });
  } catch (err) {
    dupFailed = true;
  }
  assert(dupFailed, 'Prevented duplicate application registration with identical email/phone under same campaign');

  // Update draft steps
  const updatedDraft = await AdmissionService.updateApplicationDraft(draftApp.id, {
    father_name: 'Satyanarayana Teja',
    father_phone: '9848011220',
    current_address: 'Plot 88, Madhapur, Hyderabad',
    permanent_address: 'Plot 88, Madhapur, Hyderabad',
    hostel_required: true,
  });
  assert(updatedDraft.father_name === 'Satyanarayana Teja', 'Updated parent/guardian details in draft');
  assert(updatedDraft.hostel_required === true, 'Updated accommodation preferences');

  // -----------------------------------------------------------------
  // Test Group 5: Document Uploads & Validation Rules
  // -----------------------------------------------------------------
  console.log('\n[Test Group 5] Document Uploads & Verification Rules');
  const uploadedDoc = await AdmissionService.uploadApplicationDocument(draftApp.id, {
    document_type: 'tenth_marks_memo',
    original_filename: 'cbse_tenth_marks.pdf',
    file_size_kb: 450,
  });
  assert(uploadedDoc.verification_status === 'pending', 'Uploaded document initially in pending verification state');
  assert(uploadedDoc.mime_type === 'application/pdf', 'Accurately classified PDF MIME type');

  // Reject invalid file format
  let invalidFormatFailed = false;
  try {
    await AdmissionService.uploadApplicationDocument(draftApp.id, {
      document_type: 'tenth_marks_memo',
      original_filename: 'malicious_script.exe',
      file_size_kb: 100,
    });
  } catch (err) {
    invalidFormatFailed = true;
  }
  assert(invalidFormatFailed, 'Strictly rejected unauthorized executable file format');

  // Verify and reject actions by reviewer
  const verifiedDoc = await AdmissionService.verifyApplicationDocument(uploadedDoc.id, 'officer-001');
  assert(verifiedDoc.verification_status === 'verified', 'Admission officer successfully verified valid document');

  const rejectedDoc = await AdmissionService.rejectApplicationDocument(uploadedDoc.id, 'officer-001', 'Blurred seal, please re-upload clear scan');
  assert(rejectedDoc.verification_status === 'rejected', 'Recorded document rejection with specific justification');

  // -----------------------------------------------------------------
  // Test Group 6: Final Submission & Status Tracking
  // -----------------------------------------------------------------
  console.log('\n[Test Group 6] Final Submission & Status Tracking');
  const submittedApp = await AdmissionService.validateAndSubmitApplication(draftApp.id);
  assert(submittedApp.status === 'submitted', 'Application status transitioned to submitted');

  // Verify secure tracking by application reference
  const trackedApp = await AdmissionService.getApplicationByNumber(submittedApp.application_number, submittedApp.applicant_email);
  assert(trackedApp.id === draftApp.id, 'Retrieved application securely via tracking number and email guard');

  // -----------------------------------------------------------------
  // Test Group 7: Configurable Eligibility Evaluation
  // -----------------------------------------------------------------
  console.log('\n[Test Group 7] Configurable Eligibility Engine');
  const eligibilityResult = await AdmissionService.evaluateApplicationEligibility(draftApp.id);
  assert(eligibilityResult.eligibility_status === 'eligible', 'Candidate with 91.5% marked eligible for MPC (cutoff 60%)');
  assert(eligibilityResult.candidate_percentage === 91.5, 'Recorded candidate matriculation percentage');

  // -----------------------------------------------------------------
  // Test Group 8: Merit Rankings & Selection
  // -----------------------------------------------------------------
  console.log('\n[Test Group 8] Merit Rankings & Selection');
  const meritList = await AdmissionService.generateMeritList(1);
  assert(meritList.length >= 2, `Generated merit list with ${meritList.length} candidates`);
  assert(meritList[0].merit_rank === 1, 'Top candidate assigned rank #1');
  assert(Number(meritList[0].previous_percentage) >= Number(meritList[1].previous_percentage), 'Rankings sorted strictly in descending order of marks');

  // -----------------------------------------------------------------
  // Test Group 9: Admission Offer & Acceptance Workflow
  // -----------------------------------------------------------------
  console.log('\n[Test Group 9] Admission Offer & Acceptance Workflow');
  const offer = await AdmissionService.issueAdmissionOffer(draftApp.id, {
    branch_id: 1, // MPC
  }, 'principal-001');
  assert(offer.offer_number.startsWith('OFFER-'), 'Generated formal admission offer with unique voucher number');
  assert(offer.status === 'issued', 'Offer status is issued');

  const acceptedOffer = await AdmissionService.acceptAdmissionOffer(offer.id);
  assert(acceptedOffer.status === 'accepted', 'Candidate successfully accepted admission offer');

  const appAfterAcceptance = await AdmissionService.getApplicationById(draftApp.id);
  assert(appAfterAcceptance.status === 'offer_accepted', 'Application status updated to offer_accepted');

  // -----------------------------------------------------------------
  // Test Group 10: Idempotent Final Student Enrollment
  // -----------------------------------------------------------------
  console.log('\n[Test Group 10] Idempotent Final Student Enrollment');
  const enrollmentResult1 = await AdmissionService.enrollStudent(draftApp.id, {
    branch_id: 1,
    year_id: 1,
    section_id: 1,
  }, 'admin-001');

  assert(enrollmentResult1.is_duplicate === false, 'First enrollment executed cleanly');
  assert(enrollmentResult1.admission_number.startsWith('ADM-'), 'Assigned official collegiate admission number');
  assert(enrollmentResult1.student_id !== undefined, 'Created student profile system ID');

  // Idempotency: execute enrollment second time on same application
  const enrollmentResult2 = await AdmissionService.enrollStudent(draftApp.id, {}, 'admin-001');
  assert(enrollmentResult2.is_duplicate === true, 'Subsequent enrollment safely recognized duplicate call idempotently');
  assert(enrollmentResult2.enrollment.admission_number === enrollmentResult1.admission_number, 'Preserved original admission number without re-creating student profile');

  // -----------------------------------------------------------------
  // Test Group 11: Admission Dashboard & Seat Analytics
  // -----------------------------------------------------------------
  console.log('\n[Test Group 11] Admission Dashboard & Seat Analytics');
  const stats = await AdmissionService.getAdmissionDashboardStats(1);
  assert(stats.total_applications > 0, 'Dashboard tracks total registered applications');
  assert(stats.seat_utilization.length >= 3, 'Reports branch-wise seat utilization capacity');

  // -----------------------------------------------------------------
  // Test Group 12: REST API Routes & Controller Integration
  // -----------------------------------------------------------------
  console.log('\n[Test Group 12] REST API Routes & Controllers');
  const routesIndexPath = path.join(rootDir, 'server/src/routes/index.js');
  const routesIndexContent = fs.readFileSync(routesIndexPath, 'utf8');
  assert(routesIndexContent.includes("router.use('/admissions', admissionRoutes);"), "Mounted admissionRoutes at '/admissions'");

  const admissionRoutesPath = path.join(rootDir, 'server/src/routes/admissionRoutes.js');
  assert(fs.existsSync(admissionRoutesPath), 'server/src/routes/admissionRoutes.js exists');

  // -----------------------------------------------------------------
  // Test Group 13: Frontend Route & Bundle Verification
  // -----------------------------------------------------------------
  console.log('\n[Test Group 13] Frontend Route & Bundle Verification');
  const routePathsContent = fs.readFileSync(path.join(rootDir, 'client/src/routes/routePaths.js'), 'utf8');
  assert(routePathsContent.includes("ADMISSIONS: '/admissions'"), 'ROUTES.ADMISSIONS route constant defined');

  const clientRouterContent = fs.readFileSync(path.join(rootDir, 'client/src/routes/index.jsx'), 'utf8');
  assert(clientRouterContent.includes('AdmissionManagementPage'), 'AdmissionManagementPage registered in client router');

  const distAssetsPath = path.join(rootDir, 'client/dist/assets');
  const distFiles = fs.readdirSync(distAssetsPath);
  const admissionBundleExists = distFiles.some((f) => f.startsWith('AdmissionManagementPage-') && f.endsWith('.js'));
  assert(admissionBundleExists, 'Vite production build generated code-split AdmissionManagementPage bundle');

  console.log('\n====================================================');
  console.log(`  Module 06 Tests Completed: ${passedTests} / ${totalTests} Passed`);
  console.log('====================================================\n');

  if (failedTests > 0) {
    console.error(`FAILED: ${failedTests} test(s) failed in Module 06.`);
    process.exit(1);
  } else {
    console.log('ALL MODULE 06 ADMISSION & ENROLLMENT TESTS PASSED CLEANLY.\n');
  }
}

runTests().catch((err) => {
  console.error('Test execution error:', err);
  process.exit(1);
});
