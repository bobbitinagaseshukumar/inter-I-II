import { Router } from 'express';
import { ControlCenterController } from '../controllers/controlCenterController.js';
import { authenticateToken, authorizeRole } from '../middleware/auth.js';
import { ROLES } from '../config/roles.js';

const router = Router();

const requireExecutiveOrPrincipal = [
  authenticateToken,
  authorizeRole(ROLES.CHAIRMAN, ROLES.SUPER_ADMIN, ROLES.PRINCIPAL),
];

const requireChairman = [
  authenticateToken,
  authorizeRole(ROLES.CHAIRMAN, ROLES.SUPER_ADMIN),
];

// Any authenticated staff/management role can reach their own authorized dashboardKey (fine-grained check inside service)
router.get('/kpis', authenticateToken, ControlCenterController.getKpiCatalog);
router.get('/dashboard/:dashboardKey', authenticateToken, ControlCenterController.getDashboard);
router.get('/preferences/:dashboardKey', authenticateToken, ControlCenterController.getPreferences);
router.put('/preferences/:dashboardKey', authenticateToken, ControlCenterController.savePreferences);

// Analytics & Comparative Intelligence
router.get('/analytics', authenticateToken, ControlCenterController.getAnalytics);
router.get('/compare', ...requireExecutiveOrPrincipal, ControlCenterController.compareEntities);

// Centralized Approvals (Module-safe RBAC & SOD enforced inside service)
router.get('/approvals', authenticateToken, ControlCenterController.listApprovals);
router.post('/approvals/:category/:entityId', authenticateToken, ControlCenterController.executeApproval);

// Alerts & Exception Lifecycle
router.get('/alerts', authenticateToken, ControlCenterController.listAlerts);
router.patch('/alerts/:alertId', authenticateToken, ControlCenterController.updateAlertStatus);

// Executive Reports & Exports
router.get('/reports/catalog', authenticateToken, ControlCenterController.getReportsCatalog);
router.get('/reports/history', authenticateToken, ControlCenterController.getReportHistory);
router.get('/reports/:category', authenticateToken, ControlCenterController.generateReport);

// Centralized Immutable Audit View & Live System Health
router.get('/audit-logs', ...requireExecutiveOrPrincipal, ControlCenterController.listAuditLogs);
router.get('/system-health', ...requireChairman, ControlCenterController.getSystemHealth);

export default router;
