import { Router } from 'express';
import { z } from 'zod';
import { ROLES } from '../config/roles.js';
import { attendanceController } from '../controllers/attendanceController.js';
import { AttendanceV2Controller } from '../controllers/attendance/attendanceControllerV2.js';
import { authenticateToken, authorizeRole } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validate.js';
import { enforceIdempotency } from '../middleware/idempotency.js';
import {
  saveSessionSchema,
  qrGenerateSchema,
  qrScanSchema,
  facultyAttendanceV2Schema,
  studentLeaveSchema,
  decisionSchema,
  correctionRequestSchema,
  policyUpdateSchema,
  attendanceSettingsSchema,
  sessionLockSchema,
  facultyCheckEventSchema,
  facultyCorrectionSchema,
  lateEarlySchema,
  deviceCreateSchema,
  deviceIngestSchema,
  shortageAlertDispatchSchema,
} from '../validators/attendance.schemas.js';

const router = Router();
const wrapBody = (schema) => validateRequest(z.object({ body: schema }));

const requireExecutive = [authenticateToken, authorizeRole(ROLES.CHAIRMAN, ROLES.SUPER_ADMIN, ROLES.PRINCIPAL)];
const requireChairman = [authenticateToken, authorizeRole(ROLES.CHAIRMAN, ROLES.SUPER_ADMIN)];
const requireAcademicStaff = [authenticateToken, authorizeRole(ROLES.CHAIRMAN, ROLES.SUPER_ADMIN, ROLES.PRINCIPAL, ROLES.FACULTY)];
const requireAllPortal = [authenticateToken, authorizeRole(ROLES.CHAIRMAN, ROLES.SUPER_ADMIN, ROLES.PRINCIPAL, ROLES.FACULTY, ROLES.STUDENT, ROLES.PARENT)];

// ==========================================
// PROMPT 9: ENTERPRISE ATTENDANCE V2 APIs
// ==========================================
router.get('/v2/reference-options', ...requireAcademicStaff, AttendanceV2Controller.getReferenceOptions);
router.get('/v2/overview', ...requireAcademicStaff, AttendanceV2Controller.getOverview);
router.get('/v2/roster', ...requireAcademicStaff, AttendanceV2Controller.getRoster);
router.post('/v2/sessions', ...requireAcademicStaff, enforceIdempotency(), wrapBody(saveSessionSchema), AttendanceV2Controller.saveSession);

// Dynamic Time-Limited QR Attendance
router.post('/v2/qr/generate', ...requireAcademicStaff, wrapBody(qrGenerateSchema), AttendanceV2Controller.generateQrToken);
router.post('/v2/qr/scan', authenticateToken, authorizeRole(ROLES.STUDENT), wrapBody(qrScanSchema), AttendanceV2Controller.scanQr);

// Faculty Attendance (Separate canonical faculty_attendance table)
router.get('/v2/faculty', ...requireAcademicStaff, AttendanceV2Controller.listFacultyAttendance);
router.post('/v2/faculty', ...requireExecutive, wrapBody(facultyAttendanceV2Schema), AttendanceV2Controller.markFacultyAttendance);
router.get('/v2/faculty-leave-impact', ...requireAcademicStaff, AttendanceV2Controller.getFacultyLeaveImpact);

// Student Attendance Summary, History, Calendar & Shortage
router.get('/v2/students', ...requireAcademicStaff, AttendanceV2Controller.listStudentsSummary);
router.get('/v2/students/:studentId', ...requireAllPortal, AttendanceV2Controller.getStudentHistory);
router.get('/v2/calendar', ...requireAllPortal, AttendanceV2Controller.getCalendar);

// Student Leave Applications (Always starts PENDING)
router.get('/v2/leaves', ...requireAllPortal, AttendanceV2Controller.listLeaves);
router.post('/v2/leaves', ...requireAllPortal, enforceIdempotency(), wrapBody(studentLeaveSchema), AttendanceV2Controller.submitLeave);
router.post('/v2/leaves/:leaveId/decision', ...requireAcademicStaff, wrapBody(decisionSchema), AttendanceV2Controller.reviewLeave);

// Corrections (Students/Parents cannot directly mutate attendance)
router.get('/v2/corrections', ...requireAllPortal, AttendanceV2Controller.listCorrections);
router.post('/v2/corrections', ...requireAllPortal, enforceIdempotency(), wrapBody(correctionRequestSchema), AttendanceV2Controller.submitCorrection);
router.post('/v2/corrections/:correctionId/decision', ...requireExecutive, wrapBody(decisionSchema), AttendanceV2Controller.reviewCorrection);

// Approval Queue, Notifications, Audit, Reports, Policy & Settings
router.get('/v2/approvals', ...requireExecutive, AttendanceV2Controller.listApprovalQueue);
router.post('/v2/approvals/sessions/:sessionId', ...requireExecutive, wrapBody(decisionSchema), AttendanceV2Controller.reviewSessionApproval);
router.get('/v2/alerts', ...requireExecutive, AttendanceV2Controller.listAlerts);
router.post('/v2/alerts/:alertId/retry', ...requireExecutive, AttendanceV2Controller.retryAlert);
router.get('/v2/reports', ...requireAcademicStaff, AttendanceV2Controller.getReports);
router.get('/v2/audit-logs', ...requireExecutive, AttendanceV2Controller.listAuditLogs);
router.put('/v2/policy-settings', ...requireChairman, wrapBody(policyUpdateSchema.merge(attendanceSettingsSchema).partial()), AttendanceV2Controller.updatePolicyAndSettings);

// Prompt 13 Enterprise Routes (Locking, Subject-wise, Records, Faculty Check-In/Out & Corrections, Shortage Dispatch, Biometric Devices)
router.post('/v2/sessions/:sessionId/lock', ...requireExecutive, wrapBody(sessionLockSchema), AttendanceV2Controller.lockOrReopenSession);
router.get('/v2/subject-wise', ...requireAcademicStaff, AttendanceV2Controller.getSubjectWiseSummary);
router.get('/v2/records', ...requireAcademicStaff, AttendanceV2Controller.getAllRecords);
router.get('/v2/faculty/records', ...requireAcademicStaff, AttendanceV2Controller.getFacultyRecordsAndEvents);
router.post('/v2/faculty/check-event', ...requireAcademicStaff, wrapBody(facultyCheckEventSchema), AttendanceV2Controller.recordFacultyCheckEvent);
router.get('/v2/faculty/corrections', ...requireAcademicStaff, AttendanceV2Controller.listFacultyCorrections);
router.post('/v2/faculty/corrections', ...requireAcademicStaff, enforceIdempotency(), wrapBody(facultyCorrectionSchema), AttendanceV2Controller.submitFacultyCorrection);
router.post('/v2/faculty/corrections/:correctionId/decision', ...requireExecutive, wrapBody(decisionSchema), AttendanceV2Controller.reviewFacultyCorrection);
router.post('/v2/shortage-alerts/dispatch', ...requireExecutive, wrapBody(shortageAlertDispatchSchema), AttendanceV2Controller.dispatchShortageAlerts);
router.post('/v2/late-arrivals', ...requireAcademicStaff, wrapBody(lateEarlySchema), AttendanceV2Controller.recordLateArrivalV2);
router.post('/v2/early-departures', ...requireAcademicStaff, wrapBody(lateEarlySchema), AttendanceV2Controller.recordEarlyDepartureV2);
router.get('/v2/faculty/my-today-timetable', ...requireAcademicStaff, AttendanceV2Controller.listFacultyTimetableToday);
router.get('/v2/parent/children', authenticateToken, authorizeRole(ROLES.PARENT), AttendanceV2Controller.listParentChildren);
router.get('/v2/devices', ...requireExecutive, AttendanceV2Controller.listDevices);
router.post('/v2/devices', ...requireChairman, wrapBody(deviceCreateSchema), AttendanceV2Controller.registerDevice);
router.patch('/v2/devices/:deviceId/status', ...requireChairman, AttendanceV2Controller.toggleDeviceStatus);
router.post('/v2/devices/:deviceId/ingest', ...requireExecutive, wrapBody(deviceIngestSchema), AttendanceV2Controller.ingestDeviceEvents);
router.get('/v2/device-events', ...requireExecutive, AttendanceV2Controller.listDeviceEvents);
router.post('/v2/device-events/:eventId/retry', ...requireExecutive, AttendanceV2Controller.retryDeviceEvent);

// ==========================================
// LEGACY / PORTAL COMPATIBLE ROUTES (Now Secured with Auth!)
// ==========================================
router.get('/policy', authenticateToken, attendanceController.getPolicy);
router.put('/policy', ...requireChairman, attendanceController.updatePolicy);
router.get('/faculty/classes', ...requireAcademicStaff, attendanceController.getFacultyClasses);
router.get('/students/enrolled', ...requireAcademicStaff, attendanceController.getEnrolledStudents);
router.post('/sessions', ...requireAcademicStaff, attendanceController.submitSession);
router.get('/sessions/:id', ...requireAcademicStaff, attendanceController.getSession);
router.get('/daily-overview', ...requireAcademicStaff, attendanceController.getDailyOverview);
router.get('/student/:studentId', ...requireAllPortal, attendanceController.getStudentProfile);
router.get('/parent/:studentId', ...requireAllPortal, attendanceController.getParentAttendance);
router.post('/leaves', ...requireAllPortal, attendanceController.submitLeave);
router.get('/leaves', ...requireAllPortal, attendanceController.getLeaves);
router.patch('/leaves/:id/review', ...requireAcademicStaff, attendanceController.reviewLeave);
router.post('/corrections', ...requireAllPortal, attendanceController.submitCorrection);
router.get('/corrections', ...requireAllPortal, attendanceController.getCorrections);
router.patch('/corrections/:id/review', ...requireExecutive, attendanceController.reviewCorrection);
router.post('/late-arrival', ...requireAcademicStaff, attendanceController.recordLateArrival);
router.post('/early-departure', ...requireAcademicStaff, attendanceController.recordEarlyDeparture);
router.get('/reports/shortage', ...requireAcademicStaff, attendanceController.getShortageReport);
router.get('/excel/template', ...requireAcademicStaff, attendanceController.getExcelTemplate);
router.post('/excel/validate', ...requireAcademicStaff, attendanceController.validateExcelImport);

export default router;
