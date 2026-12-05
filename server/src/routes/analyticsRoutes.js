import { Router } from 'express';
import { ROLES } from '../config/roles.js';
import { authenticateToken, authorizeRole } from '../middleware/auth.js';
import { AnalyticsController } from '../controllers/analyticsController.js';

const router = Router();

const requireAnalyticsReader = [
  authenticateToken,
  authorizeRole(ROLES.CHAIRMAN, ROLES.SUPER_ADMIN, ROLES.PRINCIPAL, ROLES.ADMISSION_STAFF, ROLES.ADMIN_STAFF),
];

const requireChairmanAuthority = [
  authenticateToken,
  authorizeRole(ROLES.CHAIRMAN, ROLES.SUPER_ADMIN),
];

// Read Endpoints (RBAC Protected)
router.get('/overview', ...requireAnalyticsReader, AnalyticsController.getOverview);
router.get('/realtime', ...requireAnalyticsReader, AnalyticsController.getRealtime);
router.get('/pages', ...requireAnalyticsReader, AnalyticsController.getPages);
router.get('/sections', ...requireAnalyticsReader, AnalyticsController.getSections);
router.get('/navigation', ...requireAnalyticsReader, AnalyticsController.getNavigation);
router.get('/content', ...requireAnalyticsReader, AnalyticsController.getContent);
router.get('/conversions', ...requireAnalyticsReader, AnalyticsController.getConversions);
router.get('/acquisition', ...requireAnalyticsReader, AnalyticsController.getAcquisition);
router.get('/performance', ...requireAnalyticsReader, AnalyticsController.getPerformance);
router.get('/campaigns', ...requireAnalyticsReader, AnalyticsController.listCampaigns);
router.get('/preferences', ...requireAnalyticsReader, AnalyticsController.getDashboardConfig);
router.get('/reports', ...requireAnalyticsReader, AnalyticsController.listSavedReports);
router.get('/event-definitions', ...requireAnalyticsReader, AnalyticsController.listEventDefinitions);
router.get('/privacy', ...requireAnalyticsReader, AnalyticsController.getPrivacySettings);
router.get('/audit-logs', ...requireChairmanAuthority, AnalyticsController.listAuditLogs);
router.get('/export/csv', ...requireChairmanAuthority, AnalyticsController.exportCsv);

// Chairman Control & Configuration Mutations
router.post('/campaigns', ...requireChairmanAuthority, AnalyticsController.upsertCampaign);
router.delete('/campaigns/:id', ...requireChairmanAuthority, AnalyticsController.deleteCampaign);
router.put('/preferences', ...requireChairmanAuthority, AnalyticsController.saveDashboardConfig);
router.post('/reports', ...requireChairmanAuthority, AnalyticsController.saveReport);
router.delete('/reports/:id', ...requireChairmanAuthority, AnalyticsController.deleteSavedReport);
router.patch('/event-definitions/:id', ...requireChairmanAuthority, AnalyticsController.toggleEventDefinition);
router.patch('/privacy', ...requireChairmanAuthority, AnalyticsController.updatePrivacySettings);
router.post('/rollup', ...requireChairmanAuthority, AnalyticsController.runRollup);
router.post('/purge', ...requireChairmanAuthority, AnalyticsController.runPurge);

export default router;
