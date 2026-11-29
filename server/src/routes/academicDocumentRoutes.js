import { Router } from 'express';
import {
  uploadAnswerSheet,
  getAnswerSheets,
  updateAnswerSheetStatus,
  getStudentAnswerSheets,
  deleteAnswerSheet,
  uploadQuestionPaper,
  getQuestionPapers,
  uploadLearningMaterial,
  getLearningMaterials,
  toggleBookmark,
  getAuditLogs,
  createHomework,
  getHomeworkList,
  getStudentHomework,
  submitHomework,
  getSubmissionsForEvaluation,
  evaluateSubmission,
} from '../controllers/academicDocumentsController.js';
import { authenticateToken, requireRole } from '../middleware/auth.js';

const router = Router();

// ==========================================
// 1. DIGITAL ANSWER SHEETS REPOSITORY
// ==========================================
router.post(
  '/answer-sheets',
  authenticateToken,
  requireRole('principal', 'chairman', 'faculty', 'superadmin'),
  uploadAnswerSheet
);

router.get(
  '/answer-sheets',
  authenticateToken,
  requireRole('principal', 'chairman', 'faculty', 'superadmin'),
  getAnswerSheets
);

router.patch(
  '/answer-sheets/:id/status',
  authenticateToken,
  requireRole('principal', 'chairman', 'faculty', 'superadmin'),
  updateAnswerSheetStatus
);

router.delete(
  '/answer-sheets/:id',
  authenticateToken,
  requireRole('principal', 'chairman', 'superadmin'),
  deleteAnswerSheet
);

router.get(
  '/answer-sheets/my-sheets',
  authenticateToken,
  requireRole('student'),
  getStudentAnswerSheets
);

// ==========================================
// 2. QUESTION PAPERS & MODEL SOLUTIONS
// ==========================================
router.post(
  '/question-papers',
  authenticateToken,
  requireRole('principal', 'chairman', 'faculty', 'superadmin'),
  uploadQuestionPaper
);

router.get(
  '/question-papers',
  authenticateToken,
  getQuestionPapers
);

// ==========================================
// 3. LEARNING MATERIALS & STUDY LIBRARY
// ==========================================
router.post(
  '/learning-materials',
  authenticateToken,
  requireRole('principal', 'chairman', 'faculty', 'superadmin'),
  uploadLearningMaterial
);

router.get(
  '/learning-materials',
  authenticateToken,
  getLearningMaterials
);

router.post(
  '/learning-materials/:id/bookmark',
  authenticateToken,
  toggleBookmark
);

// ==========================================
// 4. DOCUMENT AUDIT LOGS (ADMIN ONLY)
// ==========================================
router.get(
  '/audit-logs',
  authenticateToken,
  requireRole('principal', 'chairman', 'superadmin'),
  getAuditLogs
);

// ==========================================
// 5. FACULTY HOMEWORK & SUBMISSIONS
// ==========================================
router.post(
  '/homework',
  authenticateToken,
  requireRole('principal', 'chairman', 'faculty', 'superadmin'),
  createHomework
);

router.get(
  '/homework',
  authenticateToken,
  getHomeworkList
);

router.get(
  '/homework/my-homework',
  authenticateToken,
  requireRole('student'),
  getStudentHomework
);

router.post(
  '/homework/submissions',
  authenticateToken,
  requireRole('student'),
  submitHomework
);

router.get(
  '/homework/:id/submissions',
  authenticateToken,
  requireRole('principal', 'chairman', 'faculty', 'superadmin'),
  getSubmissionsForEvaluation
);

router.patch(
  '/homework/submissions/:id/evaluate',
  authenticateToken,
  requireRole('principal', 'chairman', 'faculty', 'superadmin'),
  evaluateSubmission
);

export default router;
