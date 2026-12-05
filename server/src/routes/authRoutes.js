import { Router } from 'express';
import {
  login,
  googleLogin,
  verifyMfa,
  forgotPassword,
  resetPassword,
  changePassword,
  verifyEmail,
  resendVerification,
  logout,
  getMe,
} from '../controllers/authController.js';
import { authenticateToken } from '../middleware/auth.js';
import { authLimiter } from '../middleware/rateLimiter.js';
import { SystemAdminController } from '../controllers/systemAdminController.js';

const router = Router();

// Public auth endpoints
router.post('/login', authLimiter, login);
router.post('/google', authLimiter, googleLogin);
router.post('/verify-mfa', authLimiter, verifyMfa);
router.post('/forgot-password', authLimiter, forgotPassword);
router.post('/reset-password', authLimiter, resetPassword);
router.post('/verify-email', authLimiter, verifyEmail);
router.post('/resend-verification', authLimiter, resendVerification);
router.get('/invitations/:token', SystemAdminController.validateInvitationPublic);
router.post('/invitations/:token/accept', authLimiter, SystemAdminController.acceptInvitationPublic);

// Authenticated endpoints
router.post('/logout', authenticateToken, logout);
router.post('/change-password', authenticateToken, changePassword);
router.get('/me', authenticateToken, getMe);

export default router;
