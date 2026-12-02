import { Router } from 'express';
import { z } from 'zod';
import { ROLES } from '../config/roles.js';
import { authenticateToken, authorizeRole, optionalAuth } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validate.js';
import { enforceIdempotency } from '../middleware/idempotency.js';
import { AdmissionV2Controller } from '../controllers/admission/admissionControllerV2.js';
import {
  campaignCreateSchema,
  campaignUpdateSchema,
  applicationSubmitSchema,
  documentUploadSchema,
  documentVerifySchema,
  applicationDecisionSchema,
  interviewCreateSchema,
  interviewUpdateSchema,
  enrollApplicationSchema,
  trackRequestOtpSchema,
  trackVerifyOtpSchema,
  admissionPaymentOrderSchema,
  admissionPaymentVerifySchema,
  admissionNumberSeqSchema,
  admissionSettingsSchema,
} from '../validators/admission.schemas.js';

const router = Router();
const wrapBody = (schema) => validateRequest(z.object({ body: schema }));

// Lightweight memory rate limiter for public OTP & apply routes
const rateHits = new Map();
function publicRateLimit(maxHits = 30, windowMs = 60_000) {
  return (req, res, next) => {
    const key = `${req.ip || 'local'}:${req.path}`;
    const now = Date.now();
    const list = (rateHits.get(key) || []).filter((t) => now - t < windowMs);
    if (list.length >= maxHits) {
      return res.status(429).json({ success: false, message: 'Too many requests. Please wait a moment before trying again.' });
    }
    list.push(now);
    rateHits.set(key, list);
    next();
  };
}

const requireChairman = [authenticateToken, authorizeRole(ROLES.CHAIRMAN, ROLES.SUPER_ADMIN)];
const requireExecutive = [authenticateToken, authorizeRole(ROLES.CHAIRMAN, ROLES.SUPER_ADMIN, ROLES.PRINCIPAL)];
const requireDocReviewer = [
  authenticateToken,
  authorizeRole(ROLES.CHAIRMAN, ROLES.SUPER_ADMIN, ROLES.PRINCIPAL, ROLES.ADMIN_STAFF, ROLES.FACULTY),
];
const requireTreasury = [
  authenticateToken,
  authorizeRole(ROLES.CHAIRMAN, ROLES.SUPER_ADMIN, ROLES.PRINCIPAL, ROLES.ACCOUNTANT),
];

// =====================================================================
// 1. PUBLIC ADMISSION PORTAL & TRACKING ENDPOINTS
// =====================================================================
router.get('/public', AdmissionV2Controller.getPublicAdmissions);
router.post('/apply', optionalAuth, publicRateLimit(25, 60_000), enforceIdempotency(), wrapBody(applicationSubmitSchema), AdmissionV2Controller.submitApplication);
router.post('/track/request-otp', publicRateLimit(10, 60_000), wrapBody(trackRequestOtpSchema), AdmissionV2Controller.requestTrackingOtp);
router.post('/track/verify-otp', publicRateLimit(15, 60_000), wrapBody(trackVerifyOtpSchema), AdmissionV2Controller.verifyTrackingOtp);
router.get('/track/status', AdmissionV2Controller.getTrackingStatus);

// =====================================================================
// 2. REFERENCE OPTIONS, DASHBOARD & CAMPAIGNS
// =====================================================================
router.get('/reference-options', ...requireExecutive, AdmissionV2Controller.getReferenceOptions);
router.get('/dashboard', ...requireExecutive, AdmissionV2Controller.getDashboard);
router.get('/seats', ...requireExecutive, AdmissionV2Controller.getSeatAvailability);

router.get('/campaigns', optionalAuth, AdmissionV2Controller.listCampaigns);
router.get('/campaigns/:id', optionalAuth, AdmissionV2Controller.getCampaignById);
router.post('/campaigns', ...requireExecutive, enforceIdempotency(), wrapBody(campaignCreateSchema), AdmissionV2Controller.createCampaign);
router.patch('/campaigns/:id', ...requireExecutive, wrapBody(campaignUpdateSchema), AdmissionV2Controller.updateCampaign);
router.post('/campaigns/:id/publish', ...requireExecutive, AdmissionV2Controller.publishCampaign);
router.post('/campaigns/:id/pause', ...requireExecutive, AdmissionV2Controller.pauseCampaign);
router.post('/campaigns/:id/close', ...requireExecutive, AdmissionV2Controller.closeCampaign);
router.post('/campaigns/:id/archive', ...requireChairman, AdmissionV2Controller.archiveCampaign);

// =====================================================================
// 3. GOVERNANCE SETTINGS & ADMISSION NUMBER SEQUENCES
// =====================================================================
router.post('/number-sequences', ...requireChairman, wrapBody(admissionNumberSeqSchema), AdmissionV2Controller.upsertNumberSequence);
router.put('/settings', ...requireChairman, wrapBody(admissionSettingsSchema), AdmissionV2Controller.updateSettings);

// =====================================================================
// 4. APPLICATIONS, VERIFICATION, INTERVIEWS & DECISIONS
// =====================================================================
router.get('/applications', ...requireDocReviewer, AdmissionV2Controller.listApplications);
router.post('/applications', optionalAuth, enforceIdempotency(), wrapBody(applicationSubmitSchema), AdmissionV2Controller.submitApplication);
router.get('/applications/:id', authenticateToken, AdmissionV2Controller.getApplicationDetail);

router.post('/applications/:id/submit', optionalAuth, enforceIdempotency(), wrapBody(applicationSubmitSchema), AdmissionV2Controller.submitApplication);
router.post('/applications/:id/shortlist', ...requireExecutive, wrapBody(applicationDecisionSchema), AdmissionV2Controller.applyDecision('SHORTLIST'));
router.post('/applications/:id/approve', ...requireExecutive, enforceIdempotency(), wrapBody(applicationDecisionSchema), AdmissionV2Controller.applyDecision('APPROVE'));
router.post('/applications/:id/reject', ...requireExecutive, wrapBody(applicationDecisionSchema), AdmissionV2Controller.applyDecision('REJECT'));
router.post('/applications/:id/request-correction', ...requireDocReviewer, wrapBody(applicationDecisionSchema), AdmissionV2Controller.applyDecision('REQUEST_CORRECTION'));
router.post('/applications/:id/waitlist', ...requireExecutive, wrapBody(applicationDecisionSchema), AdmissionV2Controller.applyDecision('WAITLIST'));

// Documents (Public/Student upload allowed on application ID + Staff review)
router.post('/applications/:id/documents', optionalAuth, wrapBody(documentUploadSchema), AdmissionV2Controller.uploadDocument);
router.get('/documents/:docId/download', ...requireDocReviewer, AdmissionV2Controller.getSignedDocumentDownload);
router.post('/documents/:docId/verify', ...requireDocReviewer, wrapBody(documentVerifySchema), AdmissionV2Controller.verifyDocument);
router.post('/documents/:docId/reject', ...requireDocReviewer, wrapBody(documentVerifySchema), AdmissionV2Controller.verifyDocument);

// Interviews
router.get('/interviews', ...requireDocReviewer, AdmissionV2Controller.listInterviews);
router.post('/applications/:id/interview', ...requireExecutive, wrapBody(interviewCreateSchema), AdmissionV2Controller.scheduleInterview);
router.patch('/interviews/:id', ...requireDocReviewer, wrapBody(interviewUpdateSchema), AdmissionV2Controller.updateInterview);

// =====================================================================
// 5. ATOMIC STUDENT ENROLLMENT
// =====================================================================
router.get('/enrollments', ...requireExecutive, AdmissionV2Controller.listEnrollments);
router.post('/applications/:id/enroll', ...requireExecutive, enforceIdempotency(), wrapBody(enrollApplicationSchema), AdmissionV2Controller.enrollStudent);

// =====================================================================
// 6. PAYMENTS, NOTIFICATIONS & REPORTS
// =====================================================================
router.get('/payments', ...requireTreasury, AdmissionV2Controller.listPayments);
router.post('/payments/create-order', optionalAuth, enforceIdempotency(), wrapBody(admissionPaymentOrderSchema), AdmissionV2Controller.createPaymentOrder);
router.post('/payments/verify', optionalAuth, enforceIdempotency(), wrapBody(admissionPaymentVerifySchema), AdmissionV2Controller.verifyPayment);

router.get('/notifications', ...requireExecutive, AdmissionV2Controller.listNotifications);
router.post('/notifications/:id/retry', ...requireExecutive, AdmissionV2Controller.retryNotification);

router.get('/reports', ...requireTreasury, AdmissionV2Controller.getReports);

export default router;
