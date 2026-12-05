import { Router } from 'express';
import { z } from 'zod';
import { ROLES } from '../config/roles.js';
import { authenticateToken, authorizeRole } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validate.js';
import { HomepageUpdatesController } from '../controllers/homepageUpdatesController.js';

const router = Router();

const requireUpdatesAdmin = [
  authenticateToken,
  authorizeRole(ROLES.CHAIRMAN, ROLES.SUPER_ADMIN, ROLES.PRINCIPAL),
];

const requireChairmanUpdatesAuthority = [
  authenticateToken,
  authorizeRole(ROLES.CHAIRMAN, ROLES.SUPER_ADMIN),
];

const createSchema = z.object({
  body: z.object({
    title: z.string().trim().min(2).max(280),
    short_description: z.string().max(1000).optional().nullable(),
    content: z.string().max(15000).optional().nullable(),
    category: z.string().trim().min(1).max(80).default('General News'),
    priority: z.enum(['Normal', 'Important', 'Urgent', 'Emergency']).default('Normal'),
    media_asset_id: z.string().uuid().optional().nullable(),
    image_url: z.string().max(1000).optional().nullable(),
    destination_type: z.enum(['modal', 'internal', 'external', 'document', 'login']).optional().default('modal'),
    destination: z.string().max(1000).optional().nullable(),
    action_button_text: z.string().max(80).optional().nullable(),
    attachment_url: z.string().max(1000).optional().nullable(),
    audience_type: z.enum(['public', 'students_parents', 'internal']).optional().default('public'),
    publication_status: z.enum(['draft', 'scheduled', 'published', 'expired', 'archived']).optional().default('draft'),
    is_featured: z.boolean().optional().default(false),
    is_pinned: z.boolean().optional().default(false),
    is_visible: z.boolean().optional().default(true),
    display_order: z.coerce.number().int().min(0).optional().default(0),
    scheduled_at: z.string().optional().nullable(),
    expires_at: z.string().optional().nullable(),
    send_notifications: z.boolean().optional().default(false),
  }),
});

router.get('/overview', ...requireUpdatesAdmin, HomepageUpdatesController.getOverview);
router.get('/settings', ...requireUpdatesAdmin, HomepageUpdatesController.getSettings);
router.patch('/settings', ...requireChairmanUpdatesAuthority, HomepageUpdatesController.updateSettings);
router.get('/history', ...requireUpdatesAdmin, HomepageUpdatesController.listHistory);
router.get('/analytics', ...requireUpdatesAdmin, HomepageUpdatesController.getAnalytics);
router.post('/sync-sources', ...requireUpdatesAdmin, HomepageUpdatesController.syncSourceModules);
router.post('/process-scheduled', ...requireUpdatesAdmin, HomepageUpdatesController.processScheduled);
router.patch('/reorder', ...requireChairmanUpdatesAuthority, HomepageUpdatesController.reorderUpdates);

router.get('/', ...requireUpdatesAdmin, HomepageUpdatesController.listAdminUpdates);
router.post('/', ...requireUpdatesAdmin, validateRequest(createSchema), HomepageUpdatesController.createUpdate);
router.get('/:id', ...requireUpdatesAdmin, HomepageUpdatesController.getUpdateById);
router.patch('/:id', ...requireUpdatesAdmin, HomepageUpdatesController.editUpdate);
router.post('/:id/publish', ...requireChairmanUpdatesAuthority, HomepageUpdatesController.publishUpdate);
router.post('/:id/schedule', ...requireUpdatesAdmin, HomepageUpdatesController.scheduleUpdate);
router.post('/:id/unpublish', ...requireChairmanUpdatesAuthority, HomepageUpdatesController.unpublishUpdate);
router.post('/:id/restore', ...requireChairmanUpdatesAuthority, HomepageUpdatesController.restoreUpdate);
router.patch('/:id/pin', ...requireChairmanUpdatesAuthority, HomepageUpdatesController.togglePin);
router.patch('/:id/feature', ...requireChairmanUpdatesAuthority, HomepageUpdatesController.toggleFeature);
router.delete('/:id', ...requireChairmanUpdatesAuthority, HomepageUpdatesController.archiveUpdate);

export default router;
