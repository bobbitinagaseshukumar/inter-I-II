import { Router } from 'express';
import { timetableController } from '../controllers/timetableController.js';

const router = Router();

// Configuration Routes
router.get('/configs', timetableController.getConfigs);
router.post('/configs', timetableController.createConfig);
router.post('/configs/:id/publish', timetableController.publishTimetable);

// Period Routes
router.get('/periods', timetableController.getPeriods);
router.post('/periods', timetableController.createPeriod);

// Schedule Entries & Conflict Validation
router.get('/entries', timetableController.getScheduleEntries);
router.post('/entries', timetableController.createScheduleEntry);
router.post('/validate', timetableController.validateSchedule);

// Substitutions
router.get('/substitutions', timetableController.getSubstitutions);
router.post('/substitutions', timetableController.createSubstitution);

// Role-tailored personal schedules
router.get('/my/faculty', timetableController.getMyFacultySchedule);
router.get('/my/student', timetableController.getMyStudentSchedule);

export default router;
