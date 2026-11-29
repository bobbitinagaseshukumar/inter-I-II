/**
 * Attendance Controller
 * Module 02: REST API Controllers for Student Attendance Management
 */

import {
  getActivePolicy,
  updatePolicy,
  getFacultyAssignedClasses,
  getEnrolledStudents,
  getAttendanceSession,
  submitAttendanceSession,
  getDailyAttendanceOverview,
  getStudentAttendanceProfile,
  getParentStudentAttendance,
  submitLeaveRequest,
  reviewLeaveRequest,
  getLeaveRequests,
  submitCorrectionRequest,
  reviewCorrectionRequest,
  getCorrectionRequests,
  recordLateArrival,
  recordEarlyDeparture,
  getShortageReport,
  generateAttendanceTemplate,
  validateAndParseAttendanceImport,
} from '../services/attendance.service.js';
import { ApiResponse } from '../utils/apiResponse.js';
import { ApiError } from '../utils/apiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const attendanceController = {
  // 1. Policy Management
  getPolicy: asyncHandler(async (req, res) => {
    const policy = await getActivePolicy(req.query.academic_year_id);
    return ApiResponse.success(res, policy, 'Attendance policy retrieved successfully');
  }),

  updatePolicy: asyncHandler(async (req, res) => {
    const policy = await updatePolicy(req.body, req.user?.userId);
    return ApiResponse.success(res, policy, 'Attendance policy updated successfully');
  }),

  // 2. Faculty Assigned Classes & Student Roster
  getFacultyClasses: asyncHandler(async (req, res) => {
    const facultyId = req.query.faculty_id || req.user?.userId || 'fac-001';
    const classes = await getFacultyAssignedClasses(facultyId);
    return ApiResponse.success(res, classes, 'Faculty assigned classes retrieved');
  }),

  getEnrolledStudents: asyncHandler(async (req, res) => {
    const { stream = 'MPC', academic_year = '1st Year', section = 'A' } = req.query;
    const students = await getEnrolledStudents(stream, academic_year, section);
    return ApiResponse.success(res, students, `Enrolled students for ${stream} ${academic_year} Section ${section}`);
  }),

  // 3. Attendance Session Lifecycle
  getSession: asyncHandler(async (req, res) => {
    const { id } = req.params;
    const session = await getAttendanceSession(id);
    return ApiResponse.success(res, session, 'Attendance session details retrieved');
  }),

  submitSession: asyncHandler(async (req, res) => {
    const { sessionData, studentRecords } = req.body;
    if (!sessionData || !studentRecords) {
      throw ApiError.badRequest('Both sessionData and studentRecords are required');
    }
    const result = await submitAttendanceSession(sessionData, studentRecords, req.user?.userId || 'fac-001');
    return ApiResponse.created(res, result, 'Attendance recorded and synchronized successfully');
  }),

  // 4. Daily Monitoring & Overview
  getDailyOverview: asyncHandler(async (req, res) => {
    const overview = await getDailyAttendanceOverview(req.query);
    return ApiResponse.success(res, overview, 'Daily period-wise attendance overview retrieved');
  }),

  // 5. Student & Parent Attendance Profiles
  getStudentProfile: asyncHandler(async (req, res) => {
    const { studentId } = req.params;
    const profile = await getStudentAttendanceProfile(studentId);
    return ApiResponse.success(res, profile, 'Student attendance profile retrieved');
  }),

  getParentAttendance: asyncHandler(async (req, res) => {
    const { studentId } = req.params;
    const parentId = req.user?.userId || req.query.parent_id || 'par-901';
    const profile = await getParentStudentAttendance(parentId, studentId);
    return ApiResponse.success(res, profile, 'Linked child attendance retrieved');
  }),

  // 6. Leave Requests Workflow
  submitLeave: asyncHandler(async (req, res) => {
    const studentId = req.body.student_id || req.user?.studentId || 'stu-101';
    const leave = await submitLeaveRequest(studentId, req.body);
    return ApiResponse.created(res, leave, 'Student leave request submitted for review');
  }),

  getLeaves: asyncHandler(async (req, res) => {
    const leaves = await getLeaveRequests(req.query);
    return ApiResponse.success(res, leaves, 'Leave requests retrieved');
  }),

  reviewLeave: asyncHandler(async (req, res) => {
    const { id } = req.params;
    const { status, reviewRemarks } = req.body;
    if (!status) throw ApiError.badRequest('Status is required for review');
    const updated = await reviewLeaveRequest(id, status, reviewRemarks, req.user?.userId || 'admin-001');
    return ApiResponse.success(res, updated, `Leave request marked as ${status}`);
  }),

  // 7. Attendance Corrections Workflow
  submitCorrection: asyncHandler(async (req, res) => {
    const studentId = req.body.student_id || req.user?.studentId || 'stu-105';
    const correction = await submitCorrectionRequest(studentId, req.body);
    return ApiResponse.created(res, correction, 'Attendance correction request submitted');
  }),

  getCorrections: asyncHandler(async (req, res) => {
    const corrections = await getCorrectionRequests(req.query);
    return ApiResponse.success(res, corrections, 'Correction requests retrieved');
  }),

  reviewCorrection: asyncHandler(async (req, res) => {
    const { id } = req.params;
    const { status, reviewRemarks } = req.body;
    if (!status) throw ApiError.badRequest('Status is required for review');
    const updated = await reviewCorrectionRequest(id, status, reviewRemarks, req.user?.userId || 'fac-001');
    return ApiResponse.success(res, updated, `Correction request marked as ${status}`);
  }),

  // 8. Late Arrivals & Early Departures
  recordLateArrival: asyncHandler(async (req, res) => {
    const late = await recordLateArrival(req.body, req.user?.userId || 'admin-001');
    return ApiResponse.created(res, late, 'Student late arrival recorded');
  }),

  recordEarlyDeparture: asyncHandler(async (req, res) => {
    const departure = await recordEarlyDeparture(req.body, req.user?.userId || 'admin-001');
    return ApiResponse.created(res, departure, 'Student early departure recorded');
  }),

  // 9. Shortage & Reports
  getShortageReport: asyncHandler(async (req, res) => {
    const report = await getShortageReport(req.query);
    return ApiResponse.success(res, report, 'Attendance shortage report generated');
  }),

  // 10. Excel Import / Export
  getExcelTemplate: asyncHandler(async (req, res) => {
    const template = generateAttendanceTemplate();
    return ApiResponse.success(res, template, 'Attendance Excel template metadata retrieved');
  }),

  validateExcelImport: asyncHandler(async (req, res) => {
    const { rows, sessionId } = req.body;
    const result = validateAndParseAttendanceImport(rows, sessionId);
    return ApiResponse.success(res, result, 'Attendance import validation completed');
  }),
};
