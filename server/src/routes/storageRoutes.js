import { Router } from 'express';
import { StorageController } from '../controllers/storageController.js';
import { authenticateToken, authorizeRole } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validate.js';
import { fileUploadSchema } from '../validators/erp.schemas.js';
import { ROLES } from '../config/roles.js';

const router = Router();

router.get('/', authenticateToken, StorageController.list);
router.post('/upload', authenticateToken, validateRequest(fileUploadSchema), StorageController.upload);
router.get('/:id', authenticateToken, StorageController.getOne);
router.delete(
  '/:id',
  authenticateToken,
  authorizeRole(ROLES.CHAIRMAN, ROLES.SUPER_ADMIN, ROLES.PRINCIPAL),
  StorageController.archive
);

export default router;
