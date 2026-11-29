/**
 * Attendance REST API Routes
 * Module 02: Student Attendance Management
 */

import { Router } from 'express';
import { attendanceController } from '../controllers/attendanceController.js';

const router = Router();

// Policies
router.get('/policy', attendanceController.getPolicy);
router.put('/policy', attendanceController.updatePolicy);

// Faculty & Student Roster
router.get('/faculty/classes', attendanceController.getFacultyClasses);
router.get('/students/enrolled', attendanceController.getEnrolledStudents);

// Sessions
router.post('/sessions', attendanceController.submitSession);
router.get('/sessions/:id', attendanceController.getSession);

// Daily Overview (Period-wise & Class-wise)
router.get('/daily-overview', attendanceController.getDailyOverview);

// Student & Parent Views
router.get('/student/:studentId', attendanceController.getStudentProfile);
router.get('/parent/:studentId', attendanceController.getParentAttendance);

// Leaves Workflow
router.post('/leaves', attendanceController.submitLeave);
router.get('/leaves', attendanceController.getLeaves);
router.patch('/leaves/:id/review', attendanceController.reviewLeave);

// Corrections Workflow
router.post('/corrections', attendanceController.submitCorrection);
router.get('/corrections', attendanceController.getCorrections);
router.patch('/corrections/:id/review', attendanceController.reviewCorrection);

// Late Arrivals & Early Departures
router.post('/late-arrival', attendanceController.recordLateArrival);
router.post('/early-departure', attendanceController.recordEarlyDeparture);

// Reports
router.get('/reports/shortage', attendanceController.getShortageReport);

// Excel Import / Export
router.get('/excel/template', attendanceController.getExcelTemplate);
router.post('/excel/validate', attendanceController.validateExcelImport);

export default router;
