import { Router } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { ROLES } from '../config/roles.js';
import { authenticateToken, authorizeRole } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validate.js';
import { enforceIdempotency } from '../middleware/idempotency.js';
import { BranchMasterController } from '../controllers/branch/branchMasterController.js';
import { BranchOperationsController } from '../controllers/branch/branchOperationsController.js';
import { BranchAnalyticsController } from '../controllers/branch/branchAnalyticsController.js';
import {
  branchCreateWizardSchema,
  branchUpdateSchema,
  branchLifecycleSchema,
  branchYearConfigSchema,
  branchCapacityUpdateSchema,
  branchAdmissionToggleSchema,
  branchCoordinatorSchema,
  branchFacultyAssignSchema,
  branchSubjectAssignSchema,
  branchSectionSchema,
  branchSectionTransferSchema,
  branchCustomFieldSchema,
  branchCustomValuesSchema,
} from '../validators/branch.schemas.js';

const router = Router();

// Optional JWT decode so unauthenticated public homepage requests still succeed safely
const optionalAuth = (req, res, next) => {
  const authHeader = req.headers.authorization;
  const token = authHeader?.startsWith('Bearer ') ? authHeader.split(' ')[1] : req.cookies?.accessToken;
  if (token) {
    try {
      req.user = jwt.verify(token, env.JWT_SECRET);
      req.user.id = req.user.id || req.user.userId;
    } catch {
      // treat as unauthenticated public caller
    }
  }
  next();
};

const requireChairman = [authenticateToken, authorizeRole(ROLES.CHAIRMAN, ROLES.SUPER_ADMIN)];
const requireExecutive = [authenticateToken, authorizeRole(ROLES.CHAIRMAN, ROLES.SUPER_ADMIN, ROLES.PRINCIPAL)];
const requireAcademicRead = [
  authenticateToken,
  authorizeRole(ROLES.CHAIRMAN, ROLES.SUPER_ADMIN, ROLES.PRINCIPAL, ROLES.ADMIN_STAFF, ROLES.FACULTY),
];
const requireFinanceRead = [
  authenticateToken,
  authorizeRole(ROLES.CHAIRMAN, ROLES.SUPER_ADMIN, ROLES.PRINCIPAL, ROLES.ACCOUNTANT),
];

// Public-safe master list (preserves existing array response contract)
router.get('/', optionalAuth, BranchMasterController.getPublicBranches);

// Collection & Workspace Routes (MUST precede /:id param routes)
router.get('/dashboard', ...requireAcademicRead, BranchMasterController.getDashboard);
router.get('/manage', ...requireAcademicRead, BranchMasterController.listManagedBranches);
router.get('/archives', ...requireExecutive, BranchMasterController.listArchives);
router.get('/reference-options', ...requireAcademicRead, BranchMasterController.getReferenceOptions);
router.get('/compare', ...requireExecutive, BranchAnalyticsController.compareBranches);

// Global collection endpoints across branches
router.get('/year-configurations', ...requireAcademicRead, BranchOperationsController.listYearConfigurations);
router.get('/coordinators', ...requireAcademicRead, BranchMasterController.listCoordinators);
router.patch('/coordinators/:assignmentId/end', ...requireChairman, BranchMasterController.endCoordinator);
router.get('/admissions', ...requireExecutive, BranchOperationsController.listAdmissionAvailability);
router.get('/subjects', ...requireAcademicRead, BranchOperationsController.listBranchSubjects);
router.delete('/subjects/:mappingId', ...requireExecutive, BranchOperationsController.removeSubject);
router.get('/sections', ...requireAcademicRead, BranchOperationsController.listBranchSections);
router.get('/faculty', ...requireAcademicRead, BranchOperationsController.listBranchFaculty);
router.patch('/faculty/:assignmentId/end', ...requireExecutive, BranchOperationsController.removeFacultyAssignment);

// Global analytics endpoints across branches
router.get('/students', ...requireAcademicRead, BranchAnalyticsController.getStudentSummary);
router.get('/attendance', ...requireAcademicRead, BranchAnalyticsController.getAttendanceSummary);
router.get('/examinations', ...requireAcademicRead, BranchAnalyticsController.getExaminationSummary);
router.get('/fees', ...requireFinanceRead, BranchAnalyticsController.getFeeOverview);

// Custom Branch Fields Schema Management (Strictly Chairman)
router.get('/custom-fields', ...requireAcademicRead, BranchMasterController.listCustomFields);
router.post('/custom-fields', ...requireChairman, enforceIdempotency(), validateRequest(branchCustomFieldSchema), BranchMasterController.createCustomField);
router.patch('/custom-fields/:fieldId', ...requireChairman, BranchMasterController.updateCustomField);

// Master Create (Strictly Chairman)
router.post('/', ...requireChairman, enforceIdempotency(), validateRequest(branchCreateWizardSchema), BranchMasterController.createBranch);

// Per-Branch Scoped Routes (/:id)
router.get('/:id', authenticateToken, BranchMasterController.getBranchOverview);
router.patch('/:id', ...requireChairman, validateRequest(branchUpdateSchema), BranchMasterController.updateBranch);

// Lifecycle Transitions (Strictly Chairman)
router.post('/:id/activate', ...requireChairman, validateRequest(branchLifecycleSchema), BranchMasterController.activateBranch);
router.post('/:id/deactivate', ...requireChairman, validateRequest(branchLifecycleSchema), BranchMasterController.deactivateBranch);
router.post('/:id/archive', ...requireChairman, validateRequest(branchLifecycleSchema), BranchMasterController.archiveBranch);
router.post('/:id/restore', ...requireChairman, validateRequest(branchLifecycleSchema), BranchMasterController.restoreBranch);

// Year Configurations & Admissions
router.get('/:id/year-configurations', ...requireAcademicRead, BranchOperationsController.listYearConfigurations);
router.put('/:id/year-configurations', ...requireChairman, validateRequest(branchYearConfigSchema), BranchOperationsController.upsertYearConfiguration);
router.post('/:id/admissions/toggle', ...requireChairman, validateRequest(branchAdmissionToggleSchema), BranchOperationsController.toggleAdmissionAvailability);

// Capacity Management & Immutable History
router.post('/:id/capacity', ...requireChairman, validateRequest(branchCapacityUpdateSchema), BranchMasterController.updateCapacity);
router.get('/:id/capacity-history', ...requireAcademicRead, BranchMasterController.getCapacityHistory);

// Coordinators
router.get('/:id/coordinators', ...requireAcademicRead, BranchMasterController.listCoordinators);
router.post('/:id/coordinators', ...requireChairman, validateRequest(branchCoordinatorSchema), BranchMasterController.assignCoordinator);

// Faculty
router.get('/:id/faculty', ...requireAcademicRead, BranchOperationsController.listBranchFaculty);
router.post('/:id/faculty', ...requireExecutive, validateRequest(branchFacultyAssignSchema), BranchOperationsController.assignFaculty);

// Subjects
router.get('/:id/subjects', ...requireAcademicRead, BranchOperationsController.listBranchSubjects);
router.post('/:id/subjects', ...requireExecutive, validateRequest(branchSubjectAssignSchema), BranchOperationsController.assignSubject);

// Sections & Student Section Transfers
router.get('/:id/sections', ...requireAcademicRead, BranchOperationsController.listBranchSections);
router.post('/:id/sections', ...requireExecutive, validateRequest(branchSectionSchema), BranchOperationsController.upsertBranchSection);
router.post('/:id/sections/transfer-students', ...requireExecutive, validateRequest(branchSectionTransferSchema), BranchOperationsController.transferSectionStudents);

// Branch-Specific Analytics & Audit History (used by 16-tab Branch Details page)
router.get('/:id/students', ...requireAcademicRead, BranchAnalyticsController.getStudentSummary);
router.get('/:id/attendance', ...requireAcademicRead, BranchAnalyticsController.getAttendanceSummary);
router.get('/:id/examinations', ...requireAcademicRead, BranchAnalyticsController.getExaminationSummary);
router.get('/:id/fees', ...requireFinanceRead, BranchAnalyticsController.getFeeOverview);
router.put('/:id/custom-values', ...requireChairman, validateRequest(branchCustomValuesSchema), BranchMasterController.saveCustomFieldValues);
router.get('/:id/audit-logs', ...requireExecutive, BranchMasterController.getBranchAuditLogs);

export default router;
