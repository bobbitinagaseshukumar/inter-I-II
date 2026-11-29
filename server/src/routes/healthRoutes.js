import { Router } from 'express';
import { getHealth } from '../controllers/healthController.js';
import { healthLimiter } from '../middleware/rateLimiter.js';

const router = Router();

router.get('/', healthLimiter, getHealth);

export default router;
