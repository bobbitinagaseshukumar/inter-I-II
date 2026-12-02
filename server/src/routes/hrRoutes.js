import { Router } from 'express';
import { z } from 'zod';
import { ROLES } from '../config/roles.js';
import { HrV2Controller } from '../controllers/hr/hrControllerV2.js';
import { authenticateToken, authorizeRole } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validate.js';
import {
  hrCategorySchema,
  hrDesignationSchema,
  hrDeptExtendedSchema,
  hrEmployeeCreateSchema,
  hrAssignmentSchema,
  hrStatusChangeSchema,
  hrQualExpDocSchema,
  hrDocVerifySchema,
  hrAccountManageSchema,
  hrRecruitmentReqSchema,
  hrRecruitmentDecSchema,
  hrVacancySchema,
  hrJobAppSchema,
  hrAppScreenSchema,
  hrInterviewSchema,
  hrInterviewFeedbackSchema,
  hrSelectionSchema,
  hrOnboardingPatchSchema,
  hrContractSchema,
  hrTransferSchema,
  hrPromotionSchema,
  hrSalaryVersionSchema,
  hrSalaryRevisionSchema,
  hrPayrollPrepareSchema,
  hrPayrollActionSchema,
  hrPerformanceSchema,
  hrTrainingSchema,
  hrGrievanceSchema,
  hrDisciplineSchema,
  hrBenefitSchema,
  hrExitSchema,
  hrExitDecisionSchema,
  hrClearanceUpdateSchema,
  hrSettingsSchema,
} from '../validators/hr.schemas.js';

const router = Router();
const wrapBody = (schema) => validateRequest(z.object({ body: schema }));

const requireAnyStaffPortal = [
  authenticateToken,
  authorizeRole(
    ROLES.CHAIRMAN, ROLES.SUPER_ADMIN, ROLES.PRINCIPAL, ROLES.HR_ADMIN, ROLES.DEPARTMENT_HEAD,
    ROLES.ACCOUNTANT, ROLES.RECRUITMENT_REVIEWER, ROLES.FACULTY, ROLES.ADMIN_STAFF,
    ROLES.LIBRARIAN, ROLES.ASSISTANT_LIBRARIAN, ROLES.TRANSPORT_ADMIN, ROLES.HOSTEL_ADMIN,
    ROLES.CHIEF_WARDEN, ROLES.WARDEN, ROLES.INVENTORY_ADMIN, ROLES.LAB_STAFF
  ),
];

const requireHrOps = [
  authenticateToken,
  authorizeRole(ROLES.CHAIRMAN, ROLES.SUPER_ADMIN, ROLES.PRINCIPAL, ROLES.HR_ADMIN),
];

const requireOverviewRoles = [
  authenticateToken,
  authorizeRole(ROLES.CHAIRMAN, ROLES.SUPER_ADMIN, ROLES.PRINCIPAL, ROLES.HR_ADMIN, ROLES.DEPARTMENT_HEAD),
];

const requireRecruitPanel = [
  authenticateToken,
  authorizeRole(ROLES.CHAIRMAN, ROLES.SUPER_ADMIN, ROLES.PRINCIPAL, ROLES.HR_ADMIN, ROLES.RECRUITMENT_REVIEWER, ROLES.DEPARTMENT_HEAD),
];

const requireFinanceHr = [
  authenticateToken,
  authorizeRole(ROLES.CHAIRMAN, ROLES.SUPER_ADMIN, ROLES.PRINCIPAL, ROLES.HR_ADMIN, ROLES.ACCOUNTANT),
];

const requireExecutive = [
  authenticateToken,
  authorizeRole(ROLES.CHAIRMAN, ROLES.SUPER_ADMIN, ROLES.PRINCIPAL),
];

router.get('/v2/reference-options', ...requireAnyStaffPortal, HrV2Controller.getReferenceOptions);
router.get('/v2/overview', ...requireOverviewRoles, HrV2Controller.getOverview);
router.get('/v2/my-overview', ...requireAnyStaffPortal, HrV2Controller.getMyOverview);

// Categories, Designations & Canonical Departments
router.post('/v2/categories', ...requireHrOps, wrapBody(hrCategorySchema), HrV2Controller.saveCategory);
router.post('/v2/designations', ...requireHrOps, wrapBody(hrDesignationSchema), HrV2Controller.saveDesignation);
router.post('/v2/departments', ...requireExecutive, wrapBody(hrDeptExtendedSchema), HrV2Controller.saveDepartment);

// Employee Directory, Profiles, Assignments, Documents, Status, Accounts
router.get('/v2/employees', ...requireOverviewRoles, HrV2Controller.listEmployees);
router.post('/v2/employees', ...requireHrOps, wrapBody(hrEmployeeCreateSchema), HrV2Controller.createEmployee);
router.get('/v2/employees/:empId', ...requireAnyStaffPortal, HrV2Controller.getEmployeeProfile);
router.post('/v2/assignments/department', ...requireHrOps, wrapBody(hrAssignmentSchema), HrV2Controller.assignDepartment);
router.post('/v2/assignments/branch', ...requireHrOps, wrapBody(hrAssignmentSchema), HrV2Controller.assignBranch);
router.post('/v2/employee-records', ...requireAnyStaffPortal, wrapBody(hrQualExpDocSchema), HrV2Controller.addQualExpDoc);
router.post('/v2/documents/:docId/verify', ...requireHrOps, wrapBody(hrDocVerifySchema), HrV2Controller.verifyDocument);
router.post('/v2/employees/:empId/status', ...requireHrOps, wrapBody(hrStatusChangeSchema), HrV2Controller.changeStatus);
router.post('/v2/employees/:empId/account', ...requireHrOps, wrapBody(hrAccountManageSchema), HrV2Controller.manageAccount);

// Recruitment -> Applications -> Interviews -> Selection
router.get('/v2/recruitment', ...requireRecruitPanel, HrV2Controller.listRecruitment);
router.post('/v2/recruitment-requests', ...requireOverviewRoles, wrapBody(hrRecruitmentReqSchema), HrV2Controller.submitRecruitmentRequest);
router.patch('/v2/recruitment-requests/:id/decision', ...requireExecutive, wrapBody(hrRecruitmentDecSchema), HrV2Controller.decideRecruitmentRequest);
router.post('/v2/vacancies', ...requireHrOps, wrapBody(hrVacancySchema), HrV2Controller.saveVacancy);
router.post('/v2/job-applications', ...requireRecruitPanel, wrapBody(hrJobAppSchema), HrV2Controller.submitJobApplication);
router.patch('/v2/job-applications/:appId/screen', ...requireRecruitPanel, wrapBody(hrAppScreenSchema), HrV2Controller.screenApplication);
router.post('/v2/interviews', ...requireRecruitPanel, wrapBody(hrInterviewSchema), HrV2Controller.scheduleInterview);
router.post('/v2/interviews/:intId/feedback', ...requireRecruitPanel, wrapBody(hrInterviewFeedbackSchema), HrV2Controller.submitInterviewFeedback);
router.post('/v2/selections', ...requireHrOps, wrapBody(hrSelectionSchema), HrV2Controller.createSelectionApproval);
router.patch('/v2/selections/:selId/decision', ...requireExecutive, HrV2Controller.decideSelectionApproval);

// Onboarding & Contracts
router.get('/v2/onboarding-contracts', ...requireHrOps, HrV2Controller.listOnboardingAndContracts);
router.patch('/v2/onboarding/:empId', ...requireHrOps, wrapBody(hrOnboardingPatchSchema), HrV2Controller.updateOnboarding);
router.post('/v2/contracts', ...requireHrOps, wrapBody(hrContractSchema), HrV2Controller.saveContract);

// Transfers & Promotions
router.get('/v2/transfers-promotions', ...requireOverviewRoles, HrV2Controller.listTransfersPromotions);
router.post('/v2/transfers', ...requireHrOps, wrapBody(hrTransferSchema), HrV2Controller.createTransfer);
router.patch('/v2/transfers/:id/decision', ...requireExecutive, HrV2Controller.decideTransfer);
router.post('/v2/promotions', ...requireHrOps, wrapBody(hrPromotionSchema), HrV2Controller.createPromotion);
router.patch('/v2/promotions/:id/decision', ...requireExecutive, HrV2Controller.decidePromotion);

// Salary & Payroll
router.get('/v2/salary-payroll', ...requireAnyStaffPortal, HrV2Controller.listSalaryAndPayroll);
router.post('/v2/salary-versions', ...requireFinanceHr, wrapBody(hrSalaryVersionSchema), HrV2Controller.createSalaryVersion);
router.post('/v2/salary-revisions', ...requireFinanceHr, wrapBody(hrSalaryRevisionSchema), HrV2Controller.requestSalaryRevision);
router.patch('/v2/salary-revisions/:revId/decision', ...requireFinanceHr, HrV2Controller.decideSalaryRevision);
router.post('/v2/payroll/prepare', ...requireFinanceHr, wrapBody(hrPayrollPrepareSchema), HrV2Controller.preparePayrollRun);
router.post('/v2/payroll/:runId/process', ...requireFinanceHr, wrapBody(hrPayrollActionSchema), HrV2Controller.processPayrollRun);

// Operations, Performance, Training, Grievances, Discipline, Benefits, Exit & Clearance
router.get('/v2/operations-compliance', ...requireAnyStaffPortal, HrV2Controller.listOpsAndCompliance);
router.post('/v2/performance', ...requireOverviewRoles, wrapBody(hrPerformanceSchema), HrV2Controller.savePerformance);
router.post('/v2/training', ...requireHrOps, wrapBody(hrTrainingSchema), HrV2Controller.createTraining);
router.post('/v2/grievances', ...requireAnyStaffPortal, wrapBody(hrGrievanceSchema), HrV2Controller.submitGrievance);
router.post('/v2/discipline', ...requireHrOps, wrapBody(hrDisciplineSchema), HrV2Controller.createDiscipline);
router.post('/v2/benefits', ...requireHrOps, wrapBody(hrBenefitSchema), HrV2Controller.enrollBenefit);
router.post('/v2/exits', ...requireAnyStaffPortal, wrapBody(hrExitSchema), HrV2Controller.submitExit);
router.patch('/v2/exits/:refId/decision', ...requireHrOps, wrapBody(hrExitDecisionSchema), HrV2Controller.decideExit);
router.patch('/v2/clearances/:clrId', ...requireHrOps, wrapBody(hrClearanceUpdateSchema), HrV2Controller.updateClearance);

router.get('/v2/workload', ...requireOverviewRoles, HrV2Controller.getWorkload);
router.put('/v2/settings', ...requireExecutive, wrapBody(hrSettingsSchema), HrV2Controller.updateSettings);
router.get('/v2/activity-logs', ...requireExecutive, HrV2Controller.listActivity);

export default router;
