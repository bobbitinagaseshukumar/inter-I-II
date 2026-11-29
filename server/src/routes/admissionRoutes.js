/**
 * Online Admission & Student Enrollment REST API Routes
 * Module 06: Campaigns, Multi-Step Applications, Documents, Offers & Enrollment
 */

import { Router } from 'express';
import { admissionController } from '../controllers/admissionController.js';

const router = Router();

// Campaigns
router.get('/campaigns', admissionController.getCampaigns);
router.post('/campaigns', admissionController.createCampaign);
router.get('/campaigns/:id', admissionController.getCampaignById);
router.post('/campaigns/:id/publish', admissionController.publishCampaign);

// Applications
router.get('/applications', admissionController.getApplications);
router.post('/applications', admissionController.createDraft);
router.get('/applications/:id', admissionController.getApplicationById);
router.put('/applications/:id/draft', admissionController.updateDraft);
router.post('/applications/:id/submit', admissionController.submitApplication);
router.get('/track/:number', admissionController.getApplicationByNumber);

// Documents
router.post('/applications/:id/documents', admissionController.uploadDocument);
router.post('/documents/:documentId/verify', admissionController.verifyDocument);
router.post('/documents/:documentId/reject', admissionController.rejectDocument);

// Eligibility & Selection
router.post('/applications/:id/evaluate', admissionController.evaluateEligibility);
router.get('/merit-lists', admissionController.getMeritList);

// Offers & Enrollment
router.post('/applications/:id/offer', admissionController.issueOffer);
router.post('/offers/:offerId/accept', admissionController.acceptOffer);
router.post('/applications/:id/enroll', admissionController.enrollStudent);

// Dashboard & Reports
router.get('/dashboard', admissionController.getDashboardStats);
router.get('/reports/overview', admissionController.getDashboardStats);

export default router;
