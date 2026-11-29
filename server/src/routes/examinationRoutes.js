/**
 * Examination Management & Operations REST API Routes
 * Module 04: Examination Planning, Scheduling, Seating & Exam-Day Operations
 */

import { Router } from 'express';
import { examinationController } from '../controllers/examinationController.js';

const router = Router();

// Dashboard Stats
router.get('/dashboard/stats', examinationController.getDashboardStats);

// Examinations CRUD & Lifecycle
router.get('/', examinationController.getExaminations);
router.post('/', examinationController.createExamination);
router.get('/:id', examinationController.getExaminationById);
router.post('/:id/publish', examinationController.publishExamination);
router.post('/:id/reschedule', examinationController.rescheduleExamination);

// Subject Scheduling & Conflicts
router.post('/:id/subjects', examinationController.addSubject);
router.get('/:id/validate-schedule', examinationController.validateSchedule);

// Student Registration & Eligibility
router.post('/:id/register-students', examinationController.registerStudents);
router.patch('/:id/students/:studentId/eligibility', examinationController.reviewEligibility);

// Halls & Seating
router.get('/halls/list', examinationController.getHalls);
router.post('/halls', examinationController.createHall);
router.post('/subjects/:subjectExamId/allocate-halls', examinationController.allocateHalls);
router.get('/subjects/:subjectExamId/seating', examinationController.getSeatingPlan);

// Hall Tickets & Verification
router.post('/:id/hall-tickets/generate', examinationController.generateHallTickets);
router.get('/:id/students/:studentId/hall-ticket', examinationController.getStudentHallTicket);
router.get('/verify/:token', examinationController.verifyHallTicket);

// Invigilator Duties
router.post('/invigilators', examinationController.assignInvigilator);
router.get('/faculty/duties', examinationController.getFacultyDuties);

// Exam Day Operations & Attendance
router.post('/attendance', examinationController.submitAttendance);

// Incidents & Malpractice
router.post('/incidents', examinationController.reportIncident);
router.get('/incidents/list', examinationController.getIncidents);
router.patch('/incidents/:id/review', examinationController.reviewIncident);

export default router;
