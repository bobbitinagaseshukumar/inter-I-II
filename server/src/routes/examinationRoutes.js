import { Router } from 'express';
import { z } from 'zod';
import { ROLES } from '../config/roles.js';
import { examinationController } from '../controllers/examinationController.js';
import { ExamV2Controller } from '../controllers/examination/examControllerV2.js';
import { authenticateToken, authorizeRole } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validate.js';
import { enforceIdempotency } from '../middleware/idempotency.js';
import {
  categorySchema,
  examinationCreateSchema,
  examScheduleItemSchema,
  examRegistrationSchema,
  examAttendanceMarkSchema,
  assessmentComponentSchema,
  marksEntrySaveSchema,
  sessionActionSchema,
  approvedCorrectionSchema,
  gradingSchemeSchema,
  revaluationCreateSchema,
  revaluationDecisionSchema,
  examSettingsSchema,
  eligibilityReviewSchema,
  moderationCreateSchema,
  moderationDecisionSchema,
  supplementaryCreateSchema,
} from '../validators/examination.schemas.js';

const router = Router();
const wrapBody = (schema) => validateRequest(z.object({ body: schema }));

const requireChairman = [authenticateToken, authorizeRole(ROLES.CHAIRMAN, ROLES.SUPER_ADMIN)];
const requireExecutive = [authenticateToken, authorizeRole(ROLES.CHAIRMAN, ROLES.SUPER_ADMIN, ROLES.PRINCIPAL)];
const requireAcademic = [authenticateToken, authorizeRole(ROLES.CHAIRMAN, ROLES.SUPER_ADMIN, ROLES.PRINCIPAL, ROLES.FACULTY)];
const requireAllPortal = [authenticateToken, authorizeRole(ROLES.CHAIRMAN, ROLES.SUPER_ADMIN, ROLES.PRINCIPAL, ROLES.FACULTY, ROLES.STUDENT, ROLES.PARENT)];

// ==========================================
// PROMPT 10: ENTERPRISE EXAMINATION & MARKS V2 APIs
// ==========================================
router.get('/v2/reference-options', ...requireAcademic, ExamV2Controller.getReferenceOptions);
router.get('/v2/overview', ...requireAcademic, ExamV2Controller.getOverview);

// Categories & Examinations
router.get('/v2/categories', ...requireAcademic, ExamV2Controller.listCategories);
router.post('/v2/categories', ...requireExecutive, enforceIdempotency(), wrapBody(categorySchema), ExamV2Controller.createCategory);
router.put('/v2/categories/:id', ...requireExecutive, wrapBody(categorySchema), ExamV2Controller.updateCategory);

router.get('/v2/exams', ...requireAllPortal, ExamV2Controller.listExaminations);
router.post('/v2/exams', ...requireExecutive, enforceIdempotency(), wrapBody(examinationCreateSchema), ExamV2Controller.createExamination);

// Schedule & Exam Timetable
router.get('/v2/schedule', ...requireAllPortal, ExamV2Controller.listSchedule);
router.post('/v2/schedule', ...requireExecutive, enforceIdempotency(), wrapBody(examScheduleItemSchema), ExamV2Controller.addScheduleEntry);
router.post('/v2/exams/:examId/publish-schedule', ...requireExecutive, ExamV2Controller.publishSchedule);

// Registrations, Hall Tickets & Distinct Exam Attendance
router.get('/v2/registrations', ...requireAcademic, ExamV2Controller.listRegistrations);
router.post('/v2/registrations', ...requireExecutive, wrapBody(examRegistrationSchema), ExamV2Controller.registerStudents);
router.post('/v2/exams/:examId/hall-tickets', ...requireExecutive, ExamV2Controller.generateHallTickets);
router.get('/v2/my/hall-ticket/:examId', ...requireAllPortal, ExamV2Controller.getMyHallTicket);
router.post('/v2/exam-attendance', ...requireAcademic, wrapBody(examAttendanceMarkSchema), ExamV2Controller.markExamAttendance);

// Marks Entry, Internal Assessments, Verification, Approval & Locking
router.get('/v2/assessment-components', ...requireAcademic, ExamV2Controller.listAssessmentComponents);
router.post('/v2/assessment-components', ...requireExecutive, wrapBody(assessmentComponentSchema), ExamV2Controller.createAssessmentComponent);
router.get('/v2/marks-sheet', ...requireAcademic, ExamV2Controller.getMarksSheet);
router.post('/v2/marks', ...requireAcademic, wrapBody(marksEntrySaveSchema), ExamV2Controller.saveBulkMarks);
router.post('/v2/marks/validate-import', ...requireAcademic, ExamV2Controller.validateMarksImport);

router.get('/v2/marks-sessions', ...requireAcademic, ExamV2Controller.listMarksSessions);
router.post('/v2/marks-sessions/:sessionId/submit', ...requireAcademic, ExamV2Controller.submitSession);
router.post('/v2/marks-sessions/:sessionId/verify', ...requireExecutive, wrapBody(sessionActionSchema), ExamV2Controller.verifySession);
router.post('/v2/marks-sessions/:sessionId/approve', ...requireExecutive, wrapBody(sessionActionSchema), ExamV2Controller.approveSession);
router.post('/v2/marks/correct-approved', ...requireExecutive, wrapBody(approvedCorrectionSchema), ExamV2Controller.correctApprovedMark);

// Grading, Calculation, Publication, Student/Parent Portals, Rankings, Revaluation, Reports, Settings
router.get('/v2/grading-schemes', ...requireAcademic, ExamV2Controller.listGradingSchemes);
router.post('/v2/grading-schemes', ...requireChairman, wrapBody(gradingSchemeSchema), ExamV2Controller.createGradingScheme);

router.post('/v2/exams/:examId/calculate-results', ...requireExecutive, ExamV2Controller.calculateResults);
router.post('/v2/exams/:examId/publish-results', ...requireExecutive, ExamV2Controller.publishResults);
router.get('/v2/results', ...requireAcademic, ExamV2Controller.listResults);
router.get('/v2/portal/my-results', ...requireAllPortal, ExamV2Controller.getMyPublishedResults);
router.get('/v2/rankings', ...requireAllPortal, ExamV2Controller.getRankings);

router.get('/v2/revaluations', ...requireAllPortal, ExamV2Controller.listRevaluations);
router.post('/v2/revaluations', ...requireAllPortal, enforceIdempotency(), wrapBody(revaluationCreateSchema), ExamV2Controller.submitRevaluation);
router.post('/v2/revaluations/:id/decision', ...requireExecutive, wrapBody(revaluationDecisionSchema), ExamV2Controller.reviewRevaluation);

router.get('/v2/reports', ...requireAcademic, ExamV2Controller.getReports);
router.put('/v2/settings', ...requireChairman, wrapBody(examSettingsSchema), ExamV2Controller.updateSettings);
router.patch('/v2/registrations/:registrationId/eligibility', ...requireExecutive, wrapBody(eligibilityReviewSchema), ExamV2Controller.reviewEligibility);
router.get('/v2/moderations', ...requireAcademic, ExamV2Controller.listModerations);
router.post('/v2/moderations', ...requireAcademic, wrapBody(moderationCreateSchema), ExamV2Controller.createModeration);
router.post('/v2/moderations/:moderationId/decision', ...requireExecutive, wrapBody(moderationDecisionSchema), ExamV2Controller.reviewModeration);
router.get('/v2/backlogs', ...requireAcademic, ExamV2Controller.listBacklogs);
router.get('/v2/supplementary', ...requireAcademic, ExamV2Controller.listSupplementary);
router.post('/v2/supplementary', ...requireExecutive, wrapBody(supplementaryCreateSchema), ExamV2Controller.registerSupplementary);
router.get('/v2/notifications', ...requireExecutive, ExamV2Controller.listNotifications);

// ==========================================
// SECURED LEGACY COMPATIBLE ROUTES
// ==========================================
router.get('/dashboard/stats', ...requireAcademic, examinationController.getDashboardStats);
router.get('/', ...requireAllPortal, examinationController.getExaminations);
router.post('/', ...requireExecutive, examinationController.createExamination);
router.get('/halls/list', ...requireAcademic, examinationController.getHalls);
router.post('/halls', ...requireExecutive, examinationController.createHall);
router.get('/faculty/duties', ...requireAcademic, examinationController.getFacultyDuties);
router.get('/incidents/list', ...requireAcademic, examinationController.getIncidents);
router.get('/verify/:token', authenticateToken, examinationController.verifyHallTicket);
router.get('/:id', ...requireAllPortal, examinationController.getExaminationById);
router.post('/:id/publish', ...requireExecutive, examinationController.publishExamination);
router.post('/:id/reschedule', ...requireExecutive, examinationController.rescheduleExamination);
router.post('/:id/subjects', ...requireExecutive, examinationController.addSubject);
router.get('/:id/validate-schedule', ...requireAcademic, examinationController.validateSchedule);
router.post('/:id/register-students', ...requireExecutive, examinationController.registerStudents);
router.patch('/:id/students/:studentId/eligibility', ...requireExecutive, examinationController.reviewEligibility);
router.post('/subjects/:subjectExamId/allocate-halls', ...requireExecutive, examinationController.allocateHalls);
router.get('/subjects/:subjectExamId/seating', ...requireAcademic, examinationController.getSeatingPlan);
router.post('/:id/hall-tickets/generate', ...requireExecutive, examinationController.generateHallTickets);
router.get('/:id/students/:studentId/hall-ticket', ...requireAllPortal, examinationController.getStudentHallTicket);
router.post('/invigilators', ...requireExecutive, examinationController.assignInvigilator);
router.post('/attendance', ...requireAcademic, examinationController.submitAttendance);
router.post('/incidents', ...requireAcademic, examinationController.reportIncident);
router.patch('/incidents/:id/review', ...requireExecutive, examinationController.reviewIncident);

export default router;
