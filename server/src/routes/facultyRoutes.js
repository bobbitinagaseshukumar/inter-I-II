import { Router } from 'express';
import { z } from 'zod';
import { ROLES } from '../config/roles.js';
import { authenticateToken, authorizeRole } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validate.js';
import { enforceIdempotency } from '../middleware/idempotency.js';
import { FacultyV2Controller } from '../controllers/faculty/facultyControllerV2.js';
import {
  facultyCreateSchema,
  facultyUpdateSchema,
  departmentSchema,
  branchAssignmentSchema,
  subjectAssignmentSchema,
  facultyAttendanceSchema,
  facultyLeaveRequestSchema,
  facultyLeaveDecisionSchema,
  facultyDocUploadSchema,
  facultyDocVerifySchema,
  facultyAccountSchema,
  facultyPerformanceSchema,
  facultySalaryProfileSchema,
  facultySalaryPayoutSchema,
  facultyCustomFieldSchema,
  facultySettingsSchema,
} from '../validators/faculty.schemas.js';

const router = Router();
const wrapBody = (schema) => validateRequest(z.object({ body: schema }));

const requireChairman = [authenticateToken, authorizeRole(ROLES.CHAIRMAN, ROLES.SUPER_ADMIN)];
const requireExecutive = [authenticateToken, authorizeRole(ROLES.CHAIRMAN, ROLES.SUPER_ADMIN, ROLES.PRINCIPAL)];
const requireTreasury = [authenticateToken, authorizeRole(ROLES.CHAIRMAN, ROLES.SUPER_ADMIN, ROLES.PRINCIPAL, ROLES.ACCOUNTANT)];
const requireSalaryRead = [authenticateToken, authorizeRole(ROLES.CHAIRMAN, ROLES.SUPER_ADMIN, ROLES.PRINCIPAL, ROLES.ACCOUNTANT, ROLES.FACULTY)];
const requireStaffOrFaculty = [authenticateToken, authorizeRole(ROLES.CHAIRMAN, ROLES.SUPER_ADMIN, ROLES.PRINCIPAL, ROLES.FACULTY, ROLES.ADMIN_STAFF)];

// Overview, Reference & Directory
router.get('/reference-options', ...requireExecutive, FacultyV2Controller.getReferenceOptions);
router.get('/overview', ...requireExecutive, FacultyV2Controller.getOverview);
router.get('/reports', ...requireExecutive, FacultyV2Controller.getReports);
router.get('/activity-logs', ...requireExecutive, FacultyV2Controller.listActivity);

// Departments
router.get('/departments', ...requireStaffOrFaculty, FacultyV2Controller.listDepartments);
router.post('/departments', ...requireExecutive, enforceIdempotency(), wrapBody(departmentSchema), FacultyV2Controller.createDepartment);
router.patch('/departments/:id', ...requireExecutive, wrapBody(departmentSchema), FacultyV2Controller.updateDepartment);

// Branch, Subject, Class Teachers & Workload
router.get('/branch-assignments', ...requireStaffOrFaculty, FacultyV2Controller.listBranchAssignments);
router.post('/branch-assignments', ...requireExecutive, enforceIdempotency(), wrapBody(branchAssignmentSchema), FacultyV2Controller.assignBranch);
router.post('/branch-assignments/:id/end', ...requireExecutive, FacultyV2Controller.endBranchAssignment);

router.get('/subject-assignments', ...requireStaffOrFaculty, FacultyV2Controller.listSubjectAssignments);
router.post('/subject-assignments', ...requireExecutive, enforceIdempotency(), wrapBody(subjectAssignmentSchema), FacultyV2Controller.assignSubject);

router.get('/class-teachers', ...requireStaffOrFaculty, FacultyV2Controller.listClassTeachers);
router.get('/workload', ...requireExecutive, FacultyV2Controller.getWorkload);

// Separate Employee Attendance & Leave Requests
router.get('/attendance', ...requireStaffOrFaculty, FacultyV2Controller.listAttendance);
router.post('/attendance', ...requireExecutive, wrapBody(facultyAttendanceSchema), FacultyV2Controller.markAttendance);

router.get('/leaves', ...requireStaffOrFaculty, FacultyV2Controller.listLeaves);
router.post('/leaves', ...requireStaffOrFaculty, enforceIdempotency(), wrapBody(facultyLeaveRequestSchema), FacultyV2Controller.submitLeave);
router.post('/leaves/:leaveId/decision', ...requireExecutive, wrapBody(facultyLeaveDecisionSchema), FacultyV2Controller.reviewLeave);

// Documents & Verification
router.get('/documents', ...requireExecutive, FacultyV2Controller.listDocuments);
router.get('/documents/:docId/download', ...requireStaffOrFaculty, FacultyV2Controller.downloadDocument);
router.post('/documents/:docId/verify', ...requireExecutive, wrapBody(facultyDocVerifySchema), FacultyV2Controller.verifyDocument);

// Confidential Performance & Canonical Salary Integration
router.get('/performance', ...requireStaffOrFaculty, FacultyV2Controller.listPerformance);
router.post('/performance', ...requireExecutive, enforceIdempotency(), wrapBody(facultyPerformanceSchema), FacultyV2Controller.createPerformance);

router.get('/salary', ...requireSalaryRead, FacultyV2Controller.getSalaryOverview);
router.put('/:facultyId/salary-profile', ...requireTreasury, wrapBody(facultySalaryProfileSchema), FacultyV2Controller.upsertSalaryProfile);
router.post('/salary/payout', ...requireTreasury, enforceIdempotency(), wrapBody(facultySalaryPayoutSchema), FacultyV2Controller.recordSalaryPayout);

// Custom Fields & Settings
router.get('/custom-fields', ...requireStaffOrFaculty, FacultyV2Controller.listCustomFields);
router.post('/custom-fields', ...requireExecutive, enforceIdempotency(), wrapBody(facultyCustomFieldSchema), FacultyV2Controller.createCustomField);
router.put('/settings', ...requireChairman, wrapBody(facultySettingsSchema), FacultyV2Controller.updateSettings);

// Canonical Faculty Directory & Registration & Individual Operations
router.get('/', ...requireTreasury, FacultyV2Controller.listFaculty);
router.post('/', ...requireExecutive, enforceIdempotency(), wrapBody(facultyCreateSchema), FacultyV2Controller.registerFaculty);

router.get('/:facultyId', ...requireStaffOrFaculty, FacultyV2Controller.getProfile);
router.put('/:facultyId', ...requireStaffOrFaculty, wrapBody(facultyUpdateSchema), FacultyV2Controller.updateProfile);
router.get('/:facultyId/timetable', ...requireStaffOrFaculty, FacultyV2Controller.getTimetable);
router.post('/:facultyId/documents', ...requireStaffOrFaculty, wrapBody(facultyDocUploadSchema), FacultyV2Controller.uploadDocument);
router.post('/:facultyId/account', ...requireExecutive, wrapBody(facultyAccountSchema), FacultyV2Controller.manageAccount);

export default router;
