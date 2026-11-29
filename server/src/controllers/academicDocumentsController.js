import { AcademicDocumentsService } from '../services/academicDocuments.service.js';
import { HomeworkService } from '../services/homework.service.js';
import { ApiResponse } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

// Answer Sheets
export const uploadAnswerSheet = asyncHandler(async (req, res) => {
  const result = await AcademicDocumentsService.uploadAnswerSheet(req.body, req.user?.id || req.user?.userId);
  return ApiResponse.created(res, result, 'Answer sheet uploaded successfully.');
});

export const getAnswerSheets = asyncHandler(async (req, res) => {
  const result = await AcademicDocumentsService.getAnswerSheets(req.query);
  return ApiResponse.success(res, result, 'Answer sheets retrieved.');
});

export const updateAnswerSheetStatus = asyncHandler(async (req, res) => {
  const result = await AcademicDocumentsService.updateAnswerSheetStatus({
    sheetId: req.params.id,
    status: req.body.status,
    comments: req.body.comments,
    reviewerUserId: req.user?.id || req.user?.userId,
  });
  return ApiResponse.success(res, result, 'Answer sheet review updated.');
});

export const getStudentAnswerSheets = asyncHandler(async (req, res) => {
  const result = await AcademicDocumentsService.getStudentAnswerSheets(req.user?.id || req.user?.userId);
  return ApiResponse.success(res, result, 'Personal answer sheets retrieved.');
});

export const deleteAnswerSheet = asyncHandler(async (req, res) => {
  const result = await AcademicDocumentsService.deleteAnswerSheet({
    sheetId: req.params.id,
    reason: req.body.reason,
    deletedByUserId: req.user?.id || req.user?.userId,
  });
  return ApiResponse.success(res, result, 'Answer sheet removed and archived.');
});

// Question Papers
export const uploadQuestionPaper = asyncHandler(async (req, res) => {
  const result = await AcademicDocumentsService.uploadQuestionPaper(req.body, req.user?.id || req.user?.userId);
  return ApiResponse.created(res, result, 'Question paper uploaded successfully.');
});

export const getQuestionPapers = asyncHandler(async (req, res) => {
  const role = req.user?.role || 'student';
  const result = await AcademicDocumentsService.getQuestionPapers(req.query, role);
  return ApiResponse.success(res, result, 'Question papers retrieved.');
});

// Study Materials
export const uploadLearningMaterial = asyncHandler(async (req, res) => {
  const result = await AcademicDocumentsService.uploadLearningMaterial(req.body, req.user?.id || req.user?.userId);
  return ApiResponse.created(res, result, 'Study material uploaded successfully.');
});

export const getLearningMaterials = asyncHandler(async (req, res) => {
  const studentUserId = req.user?.role === 'student' ? (req.user?.id || req.user?.userId) : null;
  const result = await AcademicDocumentsService.getLearningMaterials(req.query, studentUserId);
  return ApiResponse.success(res, result, 'Study materials retrieved.');
});

export const toggleBookmark = asyncHandler(async (req, res) => {
  const result = await AcademicDocumentsService.toggleBookmark(req.params.id, req.user?.id || req.user?.userId);
  return ApiResponse.success(res, result, result.message);
});

export const getAuditLogs = asyncHandler(async (req, res) => {
  const result = await AcademicDocumentsService.getDocumentAuditLogs(req.query.limit || 50);
  return ApiResponse.success(res, result, 'Document audit logs retrieved.');
});

// Homework
export const createHomework = asyncHandler(async (req, res) => {
  const result = await HomeworkService.createHomework(req.body, req.user?.id || req.user?.userId);
  return ApiResponse.created(res, result, 'Homework created and published.');
});

export const getHomeworkList = asyncHandler(async (req, res) => {
  const facultyUserId = req.user?.role === 'faculty' ? (req.user?.id || req.user?.userId) : null;
  const result = await HomeworkService.getHomeworkList({ ...req.query, facultyUserId });
  return ApiResponse.success(res, result, 'Homework list retrieved.');
});

export const getStudentHomework = asyncHandler(async (req, res) => {
  const result = await HomeworkService.getStudentHomework(req.user?.id || req.user?.userId);
  return ApiResponse.success(res, result, 'Student homework assignments retrieved.');
});

export const submitHomework = asyncHandler(async (req, res) => {
  const result = await HomeworkService.submitHomework({
    ...req.body,
    studentUserId: req.user?.id || req.user?.userId,
  });
  return ApiResponse.created(res, result, 'Homework submitted successfully.');
});

export const getSubmissionsForEvaluation = asyncHandler(async (req, res) => {
  const result = await HomeworkService.getSubmissionsForEvaluation(req.params.id);
  return ApiResponse.success(res, result, 'Submissions retrieved for evaluation.');
});

export const evaluateSubmission = asyncHandler(async (req, res) => {
  const result = await HomeworkService.evaluateSubmission({
    ...req.body,
    submissionId: req.params.id,
    evaluatorUserId: req.user?.id || req.user?.userId,
  });
  return ApiResponse.success(res, result, 'Submission evaluated successfully.');
});
