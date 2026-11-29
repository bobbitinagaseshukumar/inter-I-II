/**
 * Examination Management & Operations Controller
 * Module 04: REST API Handlers
 */

import {
  getExaminations,
  getExaminationById,
  createExamination,
  publishExamination,
  rescheduleExamination,
  addExaminationSubject,
  validateExaminationSchedule,
  registerStudentsForExamination,
  reviewStudentEligibility,
  getExaminationHalls,
  createExaminationHall,
  allocateHallsAndGenerateSeating,
  getSubjectSeatingPlan,
  generateHallTickets,
  getStudentHallTicket,
  verifyHallTicketToken,
  assignInvigilator,
  getFacultyExamDuties,
  submitExamAttendance,
  reportExamIncident,
  reviewExamIncident,
  getExamIncidents,
  getExamDashboardStats,
} from '../services/examination.service.js';
import { ApiResponse } from '../utils/apiResponse.js';
import { ApiError } from '../utils/apiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const examinationController = {
  // 1. Examination Planning
  getExaminations: asyncHandler(async (req, res) => {
    const exams = await getExaminations(req.query);
    return ApiResponse.success(res, exams, 'Examinations retrieved successfully');
  }),

  getExaminationById: asyncHandler(async (req, res) => {
    const { id } = req.params;
    const exam = await getExaminationById(id);
    return ApiResponse.success(res, exam, 'Examination details retrieved');
  }),

  createExamination: asyncHandler(async (req, res) => {
    const exam = await createExamination(req.body, req.user?.userId || 'admin-001');
    return ApiResponse.created(res, exam, 'Examination created successfully');
  }),

  publishExamination: asyncHandler(async (req, res) => {
    const { id } = req.params;
    const exam = await publishExamination(id, req.user?.userId || 'principal-001');
    return ApiResponse.success(res, exam, 'Examination officially published');
  }),

  rescheduleExamination: asyncHandler(async (req, res) => {
    const { id } = req.params;
    const { scheduleData, reason } = req.body;
    const result = await rescheduleExamination(id, scheduleData, reason, req.user?.userId || 'principal-001');
    return ApiResponse.success(res, result, 'Examination rescheduled with audit versioning');
  }),

  // 2. Examination Timetable & Conflict Validation
  addSubject: asyncHandler(async (req, res) => {
    const { id } = req.params;
    const subject = await addExaminationSubject(id, req.body);
    return ApiResponse.created(res, subject, 'Subject examination slot scheduled');
  }),

  validateSchedule: asyncHandler(async (req, res) => {
    const { id } = req.params;
    const validation = await validateExaminationSchedule(id);
    return ApiResponse.success(res, validation, 'Examination timetable conflict audit completed');
  }),

  // 3. Student Registration & Eligibility
  registerStudents: asyncHandler(async (req, res) => {
    const { id } = req.params;
    const result = await registerStudentsForExamination(id, req.body.students || []);
    return ApiResponse.created(res, result, 'Students registered and attendance eligibility checked');
  }),

  reviewEligibility: asyncHandler(async (req, res) => {
    const { id, studentId } = req.params;
    const { status, reason } = req.body;
    const result = await reviewStudentEligibility(id, studentId, status, reason, req.user?.userId || 'admin-001');
    return ApiResponse.success(res, result, 'Student eligibility status updated');
  }),

  // 4. Halls & Seating
  getHalls: asyncHandler(async (req, res) => {
    const halls = await getExaminationHalls();
    return ApiResponse.success(res, halls, 'Examination halls retrieved');
  }),

  createHall: asyncHandler(async (req, res) => {
    const hall = await createExaminationHall(req.body);
    return ApiResponse.created(res, hall, 'Examination hall registered');
  }),

  allocateHalls: asyncHandler(async (req, res) => {
    const { subjectExamId } = req.params;
    const { hallIds, method } = req.body;
    const result = await allocateHallsAndGenerateSeating(subjectExamId, hallIds, method);
    return ApiResponse.success(res, result, 'Automated hall allocation and seating generated');
  }),

  getSeatingPlan: asyncHandler(async (req, res) => {
    const { subjectExamId } = req.params;
    const seating = await getSubjectSeatingPlan(subjectExamId);
    return ApiResponse.success(res, seating, 'Subject examination seating plan retrieved');
  }),

  // 5. Hall Tickets
  generateHallTickets: asyncHandler(async (req, res) => {
    const { id } = req.params;
    const result = await generateHallTickets(id);
    return ApiResponse.created(res, result, 'Hall tickets generated for eligible candidates');
  }),

  getStudentHallTicket: asyncHandler(async (req, res) => {
    const { id, studentId } = req.params;
    const ticket = await getStudentHallTicket(id, studentId);
    return ApiResponse.success(res, ticket, 'Student official hall ticket retrieved');
  }),

  verifyHallTicket: asyncHandler(async (req, res) => {
    const { token } = req.params;
    const verification = await verifyHallTicketToken(token);
    return ApiResponse.success(res, verification, 'Hall ticket verification result');
  }),

  // 6. Invigilator Duties
  assignInvigilator: asyncHandler(async (req, res) => {
    const assignment = await assignInvigilator(req.body, req.user?.userId || 'admin-001');
    return ApiResponse.created(res, assignment, 'Invigilator duty allocated without conflicts');
  }),

  getFacultyDuties: asyncHandler(async (req, res) => {
    const facultyId = req.query.faculty_id || req.user?.userId || 'fac-001';
    const duties = await getFacultyExamDuties(facultyId);
    return ApiResponse.success(res, duties, 'Faculty examination duties retrieved');
  }),

  // 7. Exam Day Attendance & Incidents
  submitAttendance: asyncHandler(async (req, res) => {
    const { subjectExamId, hallAllocId, attendanceRecords } = req.body;
    const result = await submitExamAttendance(subjectExamId, hallAllocId, attendanceRecords, req.user?.userId || 'fac-001');
    return ApiResponse.success(res, result, 'Examination attendance recorded and locked');
  }),

  reportIncident: asyncHandler(async (req, res) => {
    const incident = await reportExamIncident(req.body, req.user?.userId || 'fac-001');
    return ApiResponse.created(res, incident, 'Examination incident logged for administrative review');
  }),

  getIncidents: asyncHandler(async (req, res) => {
    const incidents = await getExamIncidents(req.query);
    return ApiResponse.success(res, incidents, 'Examination incidents retrieved');
  }),

  reviewIncident: asyncHandler(async (req, res) => {
    const { id } = req.params;
    const { status, resolution } = req.body;
    const result = await reviewExamIncident(id, status, resolution, req.user?.userId || 'principal-001');
    return ApiResponse.success(res, result, 'Incident review adjudication saved');
  }),

  // 8. Dashboard Statistics
  getDashboardStats: asyncHandler(async (req, res) => {
    const stats = await getExamDashboardStats();
    return ApiResponse.success(res, stats, 'Examination operational dashboard metrics');
  }),
};
