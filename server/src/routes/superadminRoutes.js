import { Router } from 'express';
import { SuperadminController } from '../controllers/superadminController.js';
import { authenticateToken, authorizeRole } from '../middleware/auth.js';
import { contactEnquiryLimiter } from '../middleware/rateLimiter.js';
import { ROLES } from '../config/roles.js';

const router = Router();

// Public routes for college settings and public reviews
router.get('/public/college-settings', SuperadminController.getCollegeSettings);
router.get('/public/reviews', (req, res, next) => {
  req.query.status = 'approved';
  SuperadminController.listReviews(req, res, next);
});
router.post('/public/reviews', contactEnquiryLimiter, SuperadminController.submitReview);

// Protected routes: Strictly restricted to Chairman, Principal, and Super Admin
const requireSuperadmin = [
  authenticateToken,
  authorizeRole(ROLES.CHAIRMAN, ROLES.SUPER_ADMIN, ROLES.PRINCIPAL),
];

// Dashboard KPI overview
router.get('/admin/overview', ...requireSuperadmin, SuperadminController.getDashboardOverview);

// User account management
router.get('/admin/accounts', ...requireSuperadmin, SuperadminController.listAccounts);
router.post('/admin/accounts/:id/lock', ...requireSuperadmin, SuperadminController.lockAccount);
router.post('/admin/accounts/:id/unlock', ...requireSuperadmin, SuperadminController.unlockAccount);
router.post('/admin/accounts/:id/suspend', ...requireSuperadmin, SuperadminController.suspendAccount);
router.post('/admin/accounts/:id/reactivate', ...requireSuperadmin, SuperadminController.reactivateAccount);
router.post('/admin/accounts/:id/send-password-reset', ...requireSuperadmin, SuperadminController.sendPasswordReset);
router.post('/admin/accounts/:id/force-password-reset', ...requireSuperadmin, SuperadminController.forcePasswordReset);
router.post('/admin/accounts/:id/revoke-sessions', ...requireSuperadmin, SuperadminController.revokeSessions);
router.post('/admin/accounts/:id/change-email', ...requireSuperadmin, SuperadminController.changeUserEmail);

// College website settings & branding
router.get('/admin/college-settings', ...requireSuperadmin, SuperadminController.getCollegeSettings);
router.put('/admin/college-settings', ...requireSuperadmin, SuperadminController.updateCollegeSettings);

// Reviews moderation
router.get('/admin/reviews', ...requireSuperadmin, SuperadminController.listReviews);
router.post('/admin/reviews/:id/moderate', ...requireSuperadmin, SuperadminController.moderateReview);

// Audit logs
router.get('/admin/audit-logs', ...requireSuperadmin, SuperadminController.getAuditLogs);

export default router;
