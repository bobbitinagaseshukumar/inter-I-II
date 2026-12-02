import { Router } from 'express';
import { ROLES } from '../config/roles.js';
import { marksController } from '../controllers/marksController.js';
import { authenticateToken, authorizeRole } from '../middleware/auth.js';

const router = Router();
const requireExecutive = [authenticateToken, authorizeRole(ROLES.CHAIRMAN, ROLES.SUPER_ADMIN, ROLES.PRINCIPAL)];
const requireAcademic = [authenticateToken, authorizeRole(ROLES.CHAIRMAN, ROLES.SUPER_ADMIN, ROLES.PRINCIPAL, ROLES.FACULTY)];
const requireAllPortal = [authenticateToken, authorizeRole(ROLES.CHAIRMAN, ROLES.SUPER_ADMIN, ROLES.PRINCIPAL, ROLES.FACULTY, ROLES.STUDENT, ROLES.PARENT)];

router.get('/configs', ...requireAcademic, marksController.getConfigs);
router.post('/configs', ...requireExecutive, marksController.createConfig);
router.get('/sessions', ...requireAcademic, marksController.getSessions);
router.get('/sessions/:id', ...requireAcademic, marksController.getSessionDetails);
router.post('/sessions/:id/bulk', ...requireAcademic, marksController.saveBulkMarks);
router.post('/sessions/:id/submit', ...requireAcademic, marksController.submitSession);
router.post('/sessions/:id/verify', ...requireExecutive, marksController.verifySession);
router.post('/sessions/:id/approve', ...requireExecutive, marksController.approveSession);
router.post('/sessions/:id/publish', ...requireExecutive, marksController.publishSession);
router.post('/corrections', ...requireAcademic, marksController.submitCorrection);
router.get('/corrections', ...requireAcademic, marksController.getCorrections);
router.patch('/corrections/:id/review', ...requireExecutive, marksController.reviewCorrection);
router.get('/student/:studentId', ...requireAllPortal, marksController.getStudentProfile);
router.get('/parent/:studentId', ...requireAllPortal, marksController.getParentStudentProfile);
router.get('/report-cards/:studentId', ...requireAllPortal, marksController.getReportCard);
router.get('/analytics/overview', ...requireAcademic, marksController.getAnalytics);
router.get('/excel/template', ...requireAcademic, marksController.getExcelTemplate);
router.post('/excel/validate', ...requireAcademic, marksController.validateExcelImport);

export default router;
