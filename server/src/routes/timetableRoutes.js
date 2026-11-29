import { Router } from 'express';
import { timetableController } from '../controllers/timetableController.js';
import * as engineController from '../controllers/timetableEngineController.js';
import { authenticateToken, requireRole } from '../middleware/auth.js';

const router = Router();

// ==========================================
// 1. COLLEGE WORKING TIME & PERIOD BUILDER
// ==========================================
router.get('/working-settings', engineController.getWorkingSettings);
router.post(
  '/working-settings',
  authenticateToken,
  requireRole('principal', 'chairman', 'superadmin'),
  engineController.updateWorkingSettings
);

router.get('/periods', engineController.getPeriods);
router.post(
  '/periods',
  authenticateToken,
  requireRole('principal', 'chairman', 'superadmin'),
  engineController.savePeriod
);
router.post(
  '/periods/bulk',
  authenticateToken,
  requireRole('principal', 'chairman', 'superadmin'),
  engineController.bulkSavePeriods
);

// ==========================================
// 2. SECTIONS & SUBJECT REQUIREMENTS
// ==========================================
router.get('/sections', engineController.getSections);
router.get('/subject-requirements', engineController.getSubjectRequirements);
router.post(
  '/subject-requirements',
  authenticateToken,
  requireRole('principal', 'chairman', 'superadmin'),
  engineController.saveSubjectRequirement
);

// ==========================================
// 3. AUTOMATIC TIMETABLE GENERATOR & JOBS
// ==========================================
router.post(
  '/generate',
  authenticateToken,
  requireRole('principal', 'chairman', 'superadmin'),
  engineController.generateTimetable
);
router.get(
  '/generation-jobs/:id',
  authenticateToken,
  engineController.getJobDetails
);

// ==========================================
// 4. MANUAL TIMETABLE EDITOR & VALIDATION
// ==========================================
router.post(
  '/entries/move',
  authenticateToken,
  requireRole('principal', 'chairman', 'superadmin'),
  engineController.moveOrSwapEntry
);

// ==========================================
// 5. TIMETABLE PUBLICATION & VERSIONS
// ==========================================
router.post(
  '/configs/:id/publish',
  authenticateToken,
  requireRole('principal', 'chairman', 'superadmin'),
  engineController.publishTimetable
);
router.get(
  '/configs/:id/versions',
  authenticateToken,
  engineController.getVersions
);

// ==========================================
// 6. SCHEDULE ENTRIES & PERSONAL VIEWS
// ==========================================
router.get('/entries', engineController.getScheduleEntries);
router.get(
  '/my/faculty',
  authenticateToken,
  requireRole('faculty', 'principal', 'chairman', 'superadmin'),
  engineController.getFacultySchedule
);
router.get(
  '/my/student',
  authenticateToken,
  engineController.getStudentSchedule
);

// Backwards-compatible routes
router.get('/configs', timetableController.getConfigs);
router.post('/configs', authenticateToken, timetableController.createConfig);
router.post('/validate', timetableController.validateSchedule);
router.get('/substitutions', timetableController.getSubstitutions);
router.post('/substitutions', authenticateToken, timetableController.createSubstitution);

export default router;
