import { Router } from 'express';
import { AdminControlController } from '../controllers/adminControlController.js';
import { authenticateToken, authorizeRole } from '../middleware/auth.js';
import { ROLES } from '../config/roles.js';

const router = Router();

// Administrative guard: Chairman, Super Admin, and Principal
const requireAdmin = [
  authenticateToken,
  authorizeRole(ROLES.CHAIRMAN, ROLES.SUPER_ADMIN, ROLES.PRINCIPAL),
];

// =========================================================================
// 1. ADMISSIONS APPROVAL WORKFLOW
// =========================================================================
router.get('/admissions/applications', ...requireAdmin, AdminControlController.listApplications);
router.get('/admissions/applications/:id', ...requireAdmin, AdminControlController.getApplicationDetails);
router.post('/admissions/applications/:id/approve', ...requireAdmin, AdminControlController.approveApplication);
router.post('/admissions/applications/:id/reject', ...requireAdmin, AdminControlController.rejectApplication);
router.post('/admissions/applications/:id/waitlist', ...requireAdmin, AdminControlController.waitlistApplication);
router.post('/admissions/applications/:id/request-correction', ...requireAdmin, AdminControlController.requestCorrection);
router.post('/admissions/applications/:id/documents/:docId/verify', ...requireAdmin, AdminControlController.verifyDocument);
router.post('/admissions/applications/:id/enroll', ...requireAdmin, AdminControlController.enrollStudent);

// =========================================================================
// 2. FEE STRUCTURE GOVERNANCE & VERSIONING
// =========================================================================
router.get('/fees/structures', ...requireAdmin, AdminControlController.listFeeStructures);
router.get('/fees/structures/:id/versions', ...requireAdmin, AdminControlController.getFeeVersionHistory);
router.post('/fees/structures/:id/versions', ...requireAdmin, AdminControlController.createFeeVersion);
router.post('/fees/versions/:versionId/approve', ...requireAdmin, AdminControlController.approveFeeVersion);
router.post('/fees/versions/:versionId/publish', ...requireAdmin, AdminControlController.publishFeeVersion);

// =========================================================================
// 3. FACULTY & STUDENT REGISTRATIONS & ACADEMIC STRUCTURE
// =========================================================================
router.get('/faculty/requests', ...requireAdmin, AdminControlController.listFacultyRequests);
router.post('/faculty/requests', authenticateToken, AdminControlController.submitFacultyRequest);
router.post('/faculty/requests/:id/approve', ...requireAdmin, AdminControlController.approveFacultyRequest);
router.post('/faculty/requests/:id/reject', ...requireAdmin, AdminControlController.rejectFacultyRequest);

router.get('/students/requests', ...requireAdmin, AdminControlController.listStudentRequests);
router.post('/students/requests', authenticateToken, AdminControlController.submitStudentRequest);
router.post('/students/requests/:id/approve', ...requireAdmin, AdminControlController.approveStudentRequest);

router.get('/academics/hierarchy', ...requireAdmin, AdminControlController.getAcademicHierarchy);
router.get('/academics/impact-analysis', ...requireAdmin, AdminControlController.checkImpactAnalysis);

// =========================================================================
// 4. WEBSITE PUBLICATIONS & HOMEPAGE SECTIONS HUB
// =========================================================================
router.get('/publications', ...requireAdmin, AdminControlController.listPublications);
router.get('/publications/:id', ...requireAdmin, AdminControlController.getPublication);
router.post('/publications', ...requireAdmin, AdminControlController.createPublication);
router.put('/publications/:id', ...requireAdmin, AdminControlController.updatePublication);
router.post('/publications/:id/toggle-status', ...requireAdmin, AdminControlController.togglePublishStatus);
router.delete('/publications/:id', ...requireAdmin, AdminControlController.deletePublication);

router.get('/homepage/sections', ...requireAdmin, AdminControlController.getHomepageSections);
router.put('/homepage/sections/:key', ...requireAdmin, AdminControlController.updateHomepageSection);

export default router;
