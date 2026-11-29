/**
 * Student, Parent & Guardian Management REST Routes
 * Module 07
 */

import { Router } from 'express';
import { StudentController } from '../controllers/studentController.js';

const router = Router();

// Reports & Audit Logs (must be declared before :studentId to avoid collision)
router.get('/reports', StudentController.getStudentReports);
router.get('/audit-logs', StudentController.getAuditLogs);

// Bulk Operations
router.post('/import/preview', StudentController.previewBulkImport);
router.post('/import/execute', StudentController.executeBulkImport);
router.post('/bulk-update/execute', StudentController.executeBulkUpdate);

// Progression Engine
router.post('/progression/preview', StudentController.previewProgression);
router.post('/progression/execute', StudentController.executeProgression);

// Transfers Registry & Review
router.get('/transfers', StudentController.getTransferRequests);
router.post('/transfers/:requestId/review', StudentController.reviewTransferRequest);
router.post('/transfers/:requestId/approve', (req, res, next) => {
  req.body.action = 'approved';
  return StudentController.reviewTransferRequest(req, res, next);
});
router.post('/transfers/:requestId/reject', (req, res, next) => {
  req.body.action = 'rejected';
  return StudentController.reviewTransferRequest(req, res, next);
});

// Self-Service Correction Requests
router.get('/correction-requests', StudentController.getCorrectionRequests);
router.post('/correction-requests/:requestId/review', StudentController.reviewCorrectionRequest);
router.post('/correction-requests/:requestId/approve', (req, res, next) => {
  req.body.action = 'approved';
  return StudentController.reviewCorrectionRequest(req, res, next);
});
router.post('/correction-requests/:requestId/reject', (req, res, next) => {
  req.body.action = 'rejected';
  return StudentController.reviewCorrectionRequest(req, res, next);
});

// ID Cards & Certificates verification
router.get('/id-cards/verify-qr/:token', StudentController.verifyIdCardQr);
router.post('/id-cards/:cardId/status', StudentController.updateIdCardStatus);
router.post('/documents/:documentId/verify', StudentController.verifyDocument);

// Guardians / Parents Endpoints
router.get('/guardians', StudentController.getGuardians);
router.post('/guardians', StudentController.createGuardian);
router.get('/guardians/:guardianId', StudentController.getGuardianById);
router.post('/guardians/relationships/:relationshipId/verify', StudentController.verifyParentRelationship);
router.post('/guardians/relationships/:relationshipId/revoke', (req, res, next) => {
  req.body.action = 'revoked';
  return StudentController.verifyParentRelationship(req, res, next);
});

// Student Master Records
router.get('/', StudentController.getStudents);
router.post('/', StudentController.createStudent);
router.get('/:studentId', StudentController.getStudentById);
router.put('/:studentId', StudentController.updateStudent);
router.get('/:studentId/full-profile', StudentController.getStudentFullProfile);
router.get('/:studentId/history', StudentController.getStudentStatusHistory);
router.post('/:studentId/status', StudentController.updateStudentStatus);

// Student Specific Sub-resources
router.post('/:studentId/guardians', StudentController.linkParentToStudent);
router.get('/:studentId/documents', StudentController.getStudentDocuments);
router.post('/:studentId/documents', StudentController.uploadDocument);
router.post('/:studentId/transfers', StudentController.submitTransferRequest);
router.post('/:studentId/correction-requests', StudentController.submitCorrectionRequest);
router.get('/:studentId/id-card', (req, res, next) => {
  // Returns student's id card
  return StudentController.getStudentFullProfile(req, res, next);
});
router.post('/:studentId/id-card', StudentController.generateIdCard);
router.get('/:studentId/certificates', (req, res, next) => {
  return StudentController.getStudentFullProfile(req, res, next);
});
router.post('/:studentId/certificates', StudentController.issueCertificate);
router.post('/:studentId/portal-access', StudentController.updatePortalAccess);

export default router;
