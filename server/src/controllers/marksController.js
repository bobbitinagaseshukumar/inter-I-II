/**
 * Student Marks Entry & Academic Performance Controller
 * Module 03: REST API Handlers
 */

import {
  getAssessmentConfigs,
  createAssessmentConfig,
  getAssessmentSessions,
  getSessionDetails,
  saveBulkMarks,
  submitSessionForVerification,
  verifyAssessmentSession,
  approveAssessmentSession,
  publishSessionResults,
  submitCorrectionRequest,
  reviewCorrectionRequest,
  getCorrectionRequests,
  getStudentAcademicProfile,
  getParentStudentAcademicProfile,
  getOfficialReportCard,
  getAcademicAnalytics,
  generateMarksTemplate,
  validateAndParseMarksImport,
} from '../services/marks.service.js';
import { ApiResponse } from '../utils/apiResponse.js';
import { ApiError } from '../utils/apiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const marksController = {
  // 1. Assessment Configurations
  getConfigs: asyncHandler(async (req, res) => {
    const configs = await getAssessmentConfigs(req.query);
    return ApiResponse.success(res, configs, 'Assessment configurations retrieved successfully');
  }),

  createConfig: asyncHandler(async (req, res) => {
    const config = await createAssessmentConfig(req.body, req.user?.userId || 'admin-001');
    return ApiResponse.created(res, config, 'Assessment pattern configured successfully');
  }),

  // 2. Assessment Sessions
  getSessions: asyncHandler(async (req, res) => {
    const sessions = await getAssessmentSessions(req.query);
    return ApiResponse.success(res, sessions, 'Assessment sessions retrieved');
  }),

  getSessionDetails: asyncHandler(async (req, res) => {
    const { id } = req.params;
    const session = await getSessionDetails(id);
    return ApiResponse.success(res, session, 'Assessment session cohort & marks retrieved');
  }),

  // 3. Marks Recording & Workflow
  saveBulkMarks: asyncHandler(async (req, res) => {
    const { id } = req.params;
    const { studentMarks, isDraft = false } = req.body;
    if (!Array.isArray(studentMarks)) {
      throw ApiError.badRequest('studentMarks array is required');
    }
    const result = await saveBulkMarks(id, studentMarks, isDraft, req.user?.userId || 'fac-001');
    return ApiResponse.success(res, result, isDraft ? 'Draft marks saved' : 'Marks submitted successfully');
  }),

  submitSession: asyncHandler(async (req, res) => {
    const { id } = req.params;
    const result = await submitSessionForVerification(id, req.user?.userId || 'fac-001');
    return ApiResponse.success(res, result, 'Assessment submitted for administrative verification');
  }),

  verifySession: asyncHandler(async (req, res) => {
    const { id } = req.params;
    const { status, remarks } = req.body;
    const result = await verifyAssessmentSession(id, status, remarks, req.user?.userId || 'admin-001');
    return ApiResponse.success(res, result, `Assessment session marked as ${status}`);
  }),

  approveSession: asyncHandler(async (req, res) => {
    const { id } = req.params;
    const result = await approveAssessmentSession(id, req.user?.userId || 'principal-001');
    return ApiResponse.success(res, result, 'Assessment session approved by academic head');
  }),

  publishSession: asyncHandler(async (req, res) => {
    const { id } = req.params;
    const result = await publishSessionResults(id, req.user?.userId || 'principal-001');
    return ApiResponse.success(res, result, 'Results published and locked for student/parent view');
  }),

  // 4. Corrections
  submitCorrection: asyncHandler(async (req, res) => {
    const result = await submitCorrectionRequest(req.body, req.user?.userId || 'fac-001');
    return ApiResponse.created(res, result, 'Marks correction inquiry logged for review');
  }),

  getCorrections: asyncHandler(async (req, res) => {
    const corrections = await getCorrectionRequests(req.query);
    return ApiResponse.success(res, corrections, 'Marks correction inquiries retrieved');
  }),

  reviewCorrection: asyncHandler(async (req, res) => {
    const { id } = req.params;
    const { status, reviewRemarks } = req.body;
    const result = await reviewCorrectionRequest(id, status, reviewRemarks, req.user?.userId || 'admin-001');
    return ApiResponse.success(res, result, `Correction request marked as ${status}`);
  }),

  // 5. Student & Parent Published Academic Views
  getStudentProfile: asyncHandler(async (req, res) => {
    const { studentId } = req.params;
    const profile = await getStudentAcademicProfile(studentId);
    return ApiResponse.success(res, profile, 'Student academic transcript retrieved');
  }),

  getParentStudentProfile: asyncHandler(async (req, res) => {
    const { studentId } = req.params;
    const parentId = req.user?.userId || req.query.parent_id || 'par-901';
    const profile = await getParentStudentAcademicProfile(parentId, studentId);
    return ApiResponse.success(res, profile, 'Linked child academic transcript retrieved');
  }),

  getReportCard: asyncHandler(async (req, res) => {
    const { studentId } = req.params;
    const report = await getOfficialReportCard(studentId);
    return ApiResponse.success(res, report, 'Official academic report card generated');
  }),

  // 6. Analytics & Excel Import/Export
  getAnalytics: asyncHandler(async (req, res) => {
    const analytics = await getAcademicAnalytics(req.query);
    return ApiResponse.success(res, analytics, 'Collegiate academic performance analytics');
  }),

  getExcelTemplate: asyncHandler(async (req, res) => {
    const template = generateMarksTemplate(req.query.config_id);
    return ApiResponse.success(res, template, 'Marks import template metadata');
  }),

  validateExcelImport: asyncHandler(async (req, res) => {
    const { rows, config_id } = req.body;
    const result = validateAndParseMarksImport(rows, config_id);
    return ApiResponse.success(res, result, 'Spreadsheet validation completed');
  }),
};
