/**
 * Student Marks REST API Routes
 * Module 03: Marks Entry & Academic Performance
 */

import { Router } from 'express';
import { marksController } from '../controllers/marksController.js';

const router = Router();

// Configurations
router.get('/configs', marksController.getConfigs);
router.post('/configs', marksController.createConfig);

// Sessions
router.get('/sessions', marksController.getSessions);
router.get('/sessions/:id', marksController.getSessionDetails);
router.post('/sessions/:id/bulk', marksController.saveBulkMarks);
router.post('/sessions/:id/submit', marksController.submitSession);
router.post('/sessions/:id/verify', marksController.verifySession);
router.post('/sessions/:id/approve', marksController.approveSession);
router.post('/sessions/:id/publish', marksController.publishSession);

// Corrections
router.post('/corrections', marksController.submitCorrection);
router.get('/corrections', marksController.getCorrections);
router.patch('/corrections/:id/review', marksController.reviewCorrection);

// Transcripts & Report Cards
router.get('/student/:studentId', marksController.getStudentProfile);
router.get('/parent/:studentId', marksController.getParentStudentProfile);
router.get('/report-cards/:studentId', marksController.getReportCard);

// Analytics & Excel
router.get('/analytics/overview', marksController.getAnalytics);
router.get('/excel/template', marksController.getExcelTemplate);
router.post('/excel/validate', marksController.validateExcelImport);

export default router;
