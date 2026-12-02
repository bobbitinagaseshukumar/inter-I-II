import { Router } from 'express';
import { z } from 'zod';
import { ROLES } from '../config/roles.js';
import { authenticateToken, authorizeRole } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validate.js';
import { PortalController } from '../controllers/portal/portalController.js';
import {
  profileChangeRequestSchema,
  profileChangeDecisionSchema,
  portalPrefsSchema,
} from '../validators/portal.schemas.js';

const router = Router();
const wrapBody = (schema) => validateRequest(z.object({ body: schema }));

const requireStudent = [authenticateToken, authorizeRole(ROLES.STUDENT)];
const requireParent = [authenticateToken, authorizeRole(ROLES.PARENT)];
const requireStudentOrParent = [
  authenticateToken,
  authorizeRole(ROLES.STUDENT, ROLES.PARENT, ROLES.CHAIRMAN, ROLES.SUPER_ADMIN, ROLES.PRINCIPAL),
];
const requireExecutive = [
  authenticateToken,
  authorizeRole(ROLES.CHAIRMAN, ROLES.SUPER_ADMIN, ROLES.PRINCIPAL),
];

// Student Portal Routes
router.get('/student/dashboard', ...requireStudent, PortalController.getStudentDashboard);

// Parent Portal Routes (Strict verified parent_student_links validation on every child request)
router.get('/parent/dashboard', ...requireParent, PortalController.getParentDashboard);
router.get('/parent/children', ...requireParent, PortalController.listLinkedChildren);
router.get('/parent/children/:studentId/dashboard', ...requireStudentOrParent, PortalController.getParentChildDashboard);
router.get('/parent/children/:studentId/academics', ...requireStudentOrParent, PortalController.getAcademicOverview);
router.get('/parent/children/:studentId/attendance', ...requireStudentOrParent, PortalController.getParentChildAttendance);
router.get('/parent/children/:studentId/timetable', ...requireStudentOrParent, PortalController.getParentChildTimetable);
router.get('/parent/children/:studentId/fees', ...requireStudentOrParent, PortalController.getParentChildFees);
router.get('/parent/children/:studentId/examinations', ...requireStudentOrParent, PortalController.getParentChildExams);

// Shared Portal Workspace (Student self or Verified Parent or Executive preview)
router.get('/academics', ...requireStudentOrParent, PortalController.getAcademicOverview);
router.get('/profile', ...requireStudentOrParent, PortalController.getProfileWorkspace);
router.post('/profile-change-requests', ...requireStudentOrParent, wrapBody(profileChangeRequestSchema), PortalController.submitProfileChangeRequest);
router.get('/profile-change-requests', ...requireExecutive, PortalController.listChangeRequests);
router.post('/profile-change-requests/:requestId/decision', ...requireExecutive, wrapBody(profileChangeDecisionSchema), PortalController.reviewProfileChangeRequest);

// Account Security, Session Controls, Preferences & Unified Notifications
router.get('/security', authenticateToken, PortalController.getSecurityAndActivity);
router.put('/preferences', authenticateToken, wrapBody(portalPrefsSchema), PortalController.updatePreferences);
router.post('/security/revoke-sessions', authenticateToken, PortalController.revokeOtherSessions);
router.get('/notifications', authenticateToken, PortalController.listNotifications);
router.post('/notifications/mark-all-read', authenticateToken, PortalController.markAllNotificationsRead);

export default router;
