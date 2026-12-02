/**
 * Canonical Student Management REST Routes (RBAC + Ownership Protected)
 */
import { Router } from 'express';
import { ROLES } from '../config/roles.js';
import { authenticateToken, authorizeRole } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validate.js';
import { enforceIdempotency } from '../middleware/idempotency.js';
import { StudentV2Controller } from '../controllers/student/studentControllerV2.js';
import {
  studentCreateWizardSchema,
  studentUpdateSchema,
  studentParentLinkSchema,
  studentEnrollmentCreateSchema,
  studentPromotionPreviewSchema,
  studentPromotionExecuteSchema,
  studentTransferCreateSchema,
  studentStatusChangeSchema,
  studentDocVerifySchema,
  studentIdCardGenerateSchema,
  studentAccountManageSchema,
  studentCustomFieldSchema,
} from '../validators/student.schemas.js';

const router = Router();

const requireChairman = [authenticateToken, authorizeRole(ROLES.CHAIRMAN, ROLES.SUPER_ADMIN)];
const requireExecutive = [authenticateToken, authorizeRole(ROLES.CHAIRMAN, ROLES.SUPER_ADMIN, ROLES.PRINCIPAL)];
const requireStaffRead = [
  authenticateToken,
  authorizeRole(ROLES.CHAIRMAN, ROLES.SUPER_ADMIN, ROLES.PRINCIPAL, ROLES.ADMIN_STAFF, ROLES.FACULTY, ROLES.ACCOUNTANT),
];
const requireDocumentStaff = [authenticateToken, authorizeRole(ROLES.CHAIRMAN, ROLES.SUPER_ADMIN, ROLES.PRINCIPAL, ROLES.ADMIN_STAFF)];

// Public non-PII QR verification badge ONLY
router.get('/id-cards/verify-qr/:token', StudentV2Controller.verifyIdCardQr);

// Overview, Reports, Audit, Accounts, Documents, ID Cards, Custom Fields, Transfers, Promotion
router.get('/overview', ...requireStaffRead, StudentV2Controller.getOverview);
router.get('/reports', ...requireExecutive, StudentV2Controller.getReports);
router.get('/audit-logs', ...requireExecutive, StudentV2Controller.getGlobalActivity);
router.get('/guardians', ...requireExecutive, StudentV2Controller.searchParents);
router.get('/accounts', ...requireExecutive, StudentV2Controller.listAccounts);

router.get('/documents', ...requireDocumentStaff, StudentV2Controller.listDocuments);
router.post('/documents/:documentId/verify', ...requireDocumentStaff, validateRequest(studentDocVerifySchema), StudentV2Controller.verifyDocument);
router.get('/documents/:documentId/download', authenticateToken, StudentV2Controller.getSignedDocumentDownload);

router.get('/id-cards', ...requireExecutive, StudentV2Controller.listIdCards);
router.post('/id-cards/generate', ...requireExecutive, enforceIdempotency(), validateRequest(studentIdCardGenerateSchema), StudentV2Controller.generateIdCards);
router.post('/id-cards/:cardId/status', ...requireExecutive, StudentV2Controller.updateIdCardStatus);
router.put('/id-cards/template', ...requireChairman, StudentV2Controller.updateIdCardTemplate);

router.get('/promotion-policy', ...requireExecutive, StudentV2Controller.getPromotionPolicy);
router.post('/progression/preview', ...requireExecutive, validateRequest(studentPromotionPreviewSchema), StudentV2Controller.previewPromotion);
router.post('/progression/execute', ...requireExecutive, enforceIdempotency(), validateRequest(studentPromotionExecuteSchema), StudentV2Controller.executePromotion);

router.get('/transfers', ...requireExecutive, StudentV2Controller.listTransfers);
router.post('/transfers', ...requireExecutive, enforceIdempotency(), validateRequest(studentTransferCreateSchema), StudentV2Controller.createTransfer);
router.post('/transfers/:requestId/approve', ...requireExecutive, StudentV2Controller.approveTransfer);
router.post('/transfers/:requestId/reject', ...requireExecutive, StudentV2Controller.rejectTransfer);

router.post('/import/preview', ...requireExecutive, StudentV2Controller.previewImport);
router.post('/import/execute', ...requireExecutive, StudentV2Controller.executeImport);

router.get('/custom-fields', ...requireStaffRead, StudentV2Controller.listCustomFields);
router.post('/custom-fields', ...requireChairman, enforceIdempotency(), validateRequest(studentCustomFieldSchema), StudentV2Controller.createCustomField);
router.patch('/custom-fields/:fieldId', ...requireChairman, StudentV2Controller.updateCustomField);

// Directory & Creation
router.get('/', authenticateToken, StudentV2Controller.listStudents);
router.post('/', ...requireExecutive, enforceIdempotency(), validateRequest(studentCreateWizardSchema), StudentV2Controller.registerStudent);

// Per-Student Profile & Ownership-Protected 9 Tabs
router.get('/:studentId', authenticateToken, StudentV2Controller.getProfileOverview);
router.get('/:studentId/full-profile', authenticateToken, StudentV2Controller.getProfileOverview);
router.put('/:studentId', ...requireExecutive, validateRequest(studentUpdateSchema), StudentV2Controller.updateProfile);

router.get('/:studentId/parents', authenticateToken, StudentV2Controller.getTabParents);
router.post('/:studentId/guardians', ...requireExecutive, validateRequest(studentParentLinkSchema), StudentV2Controller.linkParent);
router.get('/:studentId/academics', authenticateToken, StudentV2Controller.getTabAcademics);
router.post('/:studentId/enrollments', ...requireExecutive, validateRequest(studentEnrollmentCreateSchema), StudentV2Controller.addEnrollment);
router.get('/:studentId/attendance', authenticateToken, StudentV2Controller.getTabAttendance);
router.get('/:studentId/examinations', authenticateToken, StudentV2Controller.getTabExams);
router.get('/:studentId/fees', authenticateToken, StudentV2Controller.getTabFees);
router.get('/:studentId/documents', authenticateToken, StudentV2Controller.listDocuments);
router.post('/:studentId/documents', authenticateToken, StudentV2Controller.uploadDocument);
router.get('/:studentId/activity', authenticateToken, StudentV2Controller.getTabActivity);

router.post('/:studentId/status', ...requireExecutive, validateRequest(studentStatusChangeSchema), StudentV2Controller.updateStatus);
router.post('/:studentId/portal-access', ...requireExecutive, validateRequest(studentAccountManageSchema), StudentV2Controller.manageAccount);

export default router;
