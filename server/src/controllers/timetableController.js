import { timetableService, detectTimetableConflicts } from '../services/timetable.service.js';
import { ApiResponse } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ApiError } from '../utils/apiError.js';

export const timetableController = {
  // Configs
  getConfigs: asyncHandler(async (req, res) => {
    const configs = await timetableService.getConfigs();
    return res.status(200).json(ApiResponse.success('Timetable configurations fetched', configs));
  }),

  createConfig: asyncHandler(async (req, res) => {
    const { academic_year_id, name, effective_from, effective_to } = req.body;
    if (!academic_year_id || !name || !effective_from || !effective_to) {
      throw ApiError.badRequest('Missing mandatory timetable configuration fields.');
    }
    const config = await timetableService.createConfig(req.body, req.user?.userId);
    return res.status(201).json(ApiResponse.created('Timetable configuration created successfully', config));
  }),

  // Periods
  getPeriods: asyncHandler(async (req, res) => {
    const { configId } = req.query;
    const periods = await timetableService.getPeriods(configId);
    return res.status(200).json(ApiResponse.success('Timetable periods retrieved', periods));
  }),

  createPeriod: asyncHandler(async (req, res) => {
    const { timetable_config_id, period_number, period_name, start_time, end_time } = req.body;
    if (!timetable_config_id || !period_number || !period_name || !start_time || !end_time) {
      throw ApiError.badRequest('Missing period definitions.');
    }
    const period = await timetableService.createPeriod(req.body);
    return res.status(201).json(ApiResponse.created('Period slot registered successfully', period));
  }),

  // Schedule Entries
  getScheduleEntries: asyncHandler(async (req, res) => {
    const entries = await timetableService.getScheduleEntries(req.query);
    return res.status(200).json(ApiResponse.success('Timetable entries fetched', entries));
  }),

  createScheduleEntry: asyncHandler(async (req, res) => {
    const entry = await timetableService.createScheduleEntry(req.body, req.user?.userId);
    return res.status(201).json(ApiResponse.created('Class schedule entry allocated without conflicts', entry));
  }),

  // Conflict Validation Endpoint
  validateSchedule: asyncHandler(async (req, res) => {
    const entries = await timetableService.getScheduleEntries();
    const result = detectTimetableConflicts(req.body, entries);
    return res.status(200).json(ApiResponse.success('Conflict analysis complete', result));
  }),

  // Publish
  publishTimetable: asyncHandler(async (req, res) => {
    const { id } = req.params;
    const result = await timetableService.publishTimetable(id, req.user?.userId);
    return res.status(200).json(ApiResponse.success(result.message, result.config));
  }),

  // Substitutions
  createSubstitution: asyncHandler(async (req, res) => {
    const { schedule_entry_id, substitute_faculty_id, effective_date, reason } = req.body;
    if (!schedule_entry_id || !substitute_faculty_id || !effective_date || !reason) {
      throw ApiError.badRequest('Missing mandatory substitution parameters.');
    }
    const record = await timetableService.createSubstitution(req.body, req.user?.userId);
    return res.status(201).json(ApiResponse.created('Faculty substitution confirmed and saved', record));
  }),

  getSubstitutions: asyncHandler(async (req, res) => {
    const records = await timetableService.getSubstitutions(req.query.date);
    return res.status(200).json(ApiResponse.success('Substitutions retrieved', records));
  }),

  // Faculty specific schedule
  getMyFacultySchedule: asyncHandler(async (req, res) => {
    // Uses logged in faculty profile id or default fac-102
    const facultyId = req.user?.userId || 'fac-102';
    const entries = await timetableService.getScheduleEntries({ facultyId });
    return res.status(200).json(ApiResponse.success('Faculty personal schedule retrieved', entries));
  }),

  // Student specific schedule
  getMyStudentSchedule: asyncHandler(async (req, res) => {
    // Defaults to 1st Yr MPC Sec A for demonstration
    const entries = await timetableService.getScheduleEntries({ branchId: 1, sectionId: 1 });
    return res.status(200).json(ApiResponse.success('Student enrolled section schedule retrieved', entries));
  }),
};
