import { Router } from 'express';
import { getPublicSettings } from '../controllers/settingsController.js';
import {
  getPortalDesignSettings,
  updatePortalDesignSettings,
  resetPortalDesignSettings,
} from '../controllers/portalDesignController.js';
import { authenticateToken, requireRole } from '../middleware/auth.js';

const router = Router();

// Public college information
router.get('/public', getPublicSettings);

// Public 3D Login Portal Design & Branding
router.get('/portal-design', getPortalDesignSettings);

// Admin-controlled Login Experience & Portal Design
router.put(
  '/portal-design',
  authenticateToken,
  requireRole('principal', 'chairman', 'superadmin'),
  updatePortalDesignSettings
);

router.post(
  '/portal-design/reset',
  authenticateToken,
  requireRole('principal', 'chairman', 'superadmin'),
  resetPortalDesignSettings
);

export default router;
