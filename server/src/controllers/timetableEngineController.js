import { TimetableEngineService } from '../services/timetableEngine.service.js';
import { ApiResponse } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const getWorkingSettings = asyncHandler(async (req, res) => {
  const settings = await TimetableEngineService.getWorkingSettings(req.query.academicYearId || 1);
  return ApiResponse.success(res, settings, 'College working settings retrieved successfully.');
});

export const updateWorkingSettings = asyncHandler(async (req, res) => {
  const updated = await TimetableEngineService.updateWorkingSettings(req.body);
  return ApiResponse.success(res, updated, 'College working settings updated successfully.');
});

export const getPeriods = asyncHandler(async (req, res) => {
  const periods = await TimetableEngineService.getPeriods(req.query.configId);
  return ApiResponse.success(res, periods, 'Timetable periods retrieved successfully.');
});

export const savePeriod = asyncHandler(async (req, res) => {
  const period = await TimetableEngineService.savePeriod(req.body);
  return ApiResponse.created(res, period, 'Period created successfully.');
});

export const bulkSavePeriods = asyncHandler(async (req, res) => {
  const { configId, periods } = req.body;
  const saved = await TimetableEngineService.bulkSavePeriods(configId, periods);
  return ApiResponse.success(res, saved, 'Periods updated successfully.');
});

export const getSections = asyncHandler(async (req, res) => {
  const sections = await TimetableEngineService.getAcademicSections();
  return ApiResponse.success(res, sections, 'Academic sections retrieved successfully.');
});

export const getSubjectRequirements = asyncHandler(async (req, res) => {
  const reqs = await TimetableEngineService.getSubjectRequirements(req.query.sectionId);
  return ApiResponse.success(res, reqs, 'Subject period requirements retrieved.');
});

export const saveSubjectRequirement = asyncHandler(async (req, res) => {
  const saved = await TimetableEngineService.saveSubjectRequirement(req.body);
  return ApiResponse.created(res, saved, 'Subject requirement saved successfully.');
});

export const generateTimetable = asyncHandler(async (req, res) => {
  const result = await TimetableEngineService.generateTimetable({
    ...req.body,
    requestedBy: req.user?.id || req.user?.userId,
  });
  return ApiResponse.success(res, result, 'Timetable generation process completed.');
});

export const getJobDetails = asyncHandler(async (req, res) => {
  const details = await TimetableEngineService.getGenerationJobDetails(req.params.id);
  return ApiResponse.success(res, details, 'Generation job details retrieved.');
});

export const moveOrSwapEntry = asyncHandler(async (req, res) => {
  const updated = await TimetableEngineService.moveOrSwapEntry({
    ...req.body,
    changedBy: req.user?.id || req.user?.userId,
  });
  return ApiResponse.success(res, updated, 'Schedule entry updated successfully.');
});

export const publishTimetable = asyncHandler(async (req, res) => {
  const published = await TimetableEngineService.publishTimetable(
    req.params.id,
    req.user?.id || req.user?.userId,
    req.body.notes
  );
  return ApiResponse.success(res, published, 'Timetable published successfully.');
});

export const getVersions = asyncHandler(async (req, res) => {
  const versions = await TimetableEngineService.getTimetableVersions(req.params.id);
  return ApiResponse.success(res, versions, 'Timetable versions retrieved.');
});

export const getScheduleEntries = asyncHandler(async (req, res) => {
  const entries = await TimetableEngineService.getScheduleEntries(req.query);
  return ApiResponse.success(res, entries, 'Schedule entries retrieved.');
});

export const getFacultySchedule = asyncHandler(async (req, res) => {
  const entries = await TimetableEngineService.getFacultySchedule(req.user?.id || req.user?.userId);
  return ApiResponse.success(res, entries, 'Faculty personal schedule retrieved.');
});

export const getStudentSchedule = asyncHandler(async (req, res) => {
  const entries = await TimetableEngineService.getStudentSchedule(req.user?.id || req.user?.userId);
  return ApiResponse.success(res, entries, 'Student personal schedule retrieved.');
});
