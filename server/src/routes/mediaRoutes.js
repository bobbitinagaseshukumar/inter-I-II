import { Router } from 'express';
import { z } from 'zod';
import { ROLES } from '../config/roles.js';
import { authenticateToken, authorizeRole } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validate.js';
import { MediaController } from '../controllers/mediaController.js';

const router = Router();

const requireMediaAdmin = [
  authenticateToken,
  authorizeRole(ROLES.CHAIRMAN, ROLES.SUPER_ADMIN, ROLES.PRINCIPAL),
];

const requireChairmanMediaAuthority = [
  authenticateToken,
  authorizeRole(ROLES.CHAIRMAN, ROLES.SUPER_ADMIN),
];

const optionalAuth = (req, res, next) => {
  if (req.headers.authorization || req.cookies?.accessToken) {
    return authenticateToken(req, res, () => next());
  }
  return next();
};

const replaceHomepageSchema = z.object({
  body: z.object({
    sectionKey: z.string().trim().min(1).max(80),
    entityId: z.string().max(120).optional().nullable(),
    fieldKey: z.string().trim().min(1).max(120).default('imageUrl'),
    mediaAssetId: z.string().uuid(),
    mediaVersionId: z.string().uuid().optional().nullable(),
    imageSettings: z.record(z.any()).optional().default({}),
    saveAsDraft: z.boolean().optional().default(true),
  }),
});

const transformSchema = z.object({
  body: z.object({
    transformation: z.record(z.any()),
    mode: z.enum(['new_version', 'replace_current', 'save_crop']).optional().default('new_version'),
    save_note: z.string().max(300).optional(),
  }),
});

// Public / Signed Media Serving (immutable cache for public variants, signed/authenticated for private)
router.get('/serve/*', optionalAuth, MediaController.serveFile);

// Media Overview, Storage & Settings
router.get('/overview', ...requireMediaAdmin, MediaController.getOverview);
router.get('/storage-usage', ...requireMediaAdmin, MediaController.getStorageUsage);
router.get('/settings', ...requireMediaAdmin, MediaController.getSettings);
router.patch('/settings', ...requireChairmanMediaAuthority, MediaController.updateSettings);

// Categories
router.get('/categories', ...requireMediaAdmin, MediaController.listCategories);
router.post('/categories', ...requireChairmanMediaAuthority, MediaController.createCategory);
router.delete('/categories/:id', ...requireChairmanMediaAuthority, MediaController.deleteCategory);

// Failed Uploads & Audit Histories
router.get('/failed-uploads', ...requireMediaAdmin, MediaController.listFailedUploads);
router.post('/failed-uploads/:jobId/cleanup', ...requireChairmanMediaAuthority, MediaController.cleanupFailedUpload);
router.get('/activity-logs', ...requireMediaAdmin, MediaController.listActivityLogs);
router.get('/replacement-history', ...requireMediaAdmin, MediaController.listReplacementHistory);

// Upload Pipeline & Homepage Media Integration
router.post('/upload-request', ...requireMediaAdmin, MediaController.createUploadRequest);
router.post('/upload', ...requireMediaAdmin, MediaController.uploadMedia);
router.post('/upload-raw', ...requireMediaAdmin, MediaController.uploadRawBinary);
router.post('/replace-homepage-image', ...requireChairmanMediaAuthority, validateRequest(replaceHomepageSchema), MediaController.replaceHomepageMedia);

// Library Search, Details, Non-Destructive Transform, Restore & Safe Delete
router.get('/', ...requireMediaAdmin, MediaController.listMedia);
router.get('/:id', ...requireMediaAdmin, MediaController.getMediaDetails);
router.patch('/:id', ...requireMediaAdmin, MediaController.updateMetadata);
router.post('/:id/preview-crop', ...requireMediaAdmin, MediaController.generateCropPreview);
router.post('/:id/transform', ...requireMediaAdmin, validateRequest(transformSchema), MediaController.transformMedia);
router.post('/:id/restore-version/:versionId', ...requireChairmanMediaAuthority, MediaController.restoreVersion);
router.delete('/:id', ...requireChairmanMediaAuthority, MediaController.deleteMedia);

export default router;
