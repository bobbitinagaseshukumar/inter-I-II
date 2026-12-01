import { ApiResponse } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { AcademicYearService } from '../services/academicYear.service.js';

const metaFromReq = (req) => ({ requestId: req.id, ipAddress: req.ip });

export class AcademicYearController {
  static getDashboard = asyncHandler(async (req, res) => {
    const data = await AcademicYearService.getDashboardSummary(req.query.year_id);
    return ApiResponse.success(res, data, 'Academic Year dashboard summary loaded');
  });

  static list = asyncHandler(async (req, res) => {
    const data = await AcademicYearService.listAcademicYears(req.query);
    return ApiResponse.success(res, data, 'Academic years retrieved');
  });

  static getCurrent = asyncHandler(async (req, res) => {
    const data = await AcademicYearService.getCurrentAcademicYear();
    return ApiResponse.success(res, data, 'Current academic year retrieved');
  });

  static compare = asyncHandler(async (req, res) => {
    const ids = String(req.query.ids || '').split(',').filter(Boolean);
    const data = await AcademicYearService.compareYears(ids);
    return ApiResponse.success(res, data, 'Academic year comparison computed');
  });

  static listArchives = asyncHandler(async (req, res) => {
    const data = await AcademicYearService.listArchives(req.query.search || '');
    return ApiResponse.success(res, data, 'Archived academic years retrieved');
  });

  static getOne = asyncHandler(async (req, res) => {
    const data = await AcademicYearService.getAcademicYearById(req.params.id);
    return ApiResponse.success(res, data, 'Academic year summary retrieved');
  });

  static create = asyncHandler(async (req, res) => {
    const data = await AcademicYearService.createAcademicYearFull(req.body, req.user, metaFromReq(req));
    return ApiResponse.created(res, data, `Academic year "${data.name}" created cleanly.`);
  });

  static update = asyncHandler(async (req, res) => {
    const data = await AcademicYearService.updateAcademicYear(req.params.id, req.body, req.user, metaFromReq(req));
    return ApiResponse.success(res, data, 'Academic year updated.');
  });

  static activate = asyncHandler(async (req, res) => {
    const data = await AcademicYearService.activateAcademicYear(
      req.params.id,
      { confirmSwitch: Boolean(req.body?.confirm_switch) },
      req.user,
      metaFromReq(req)
    );
    return ApiResponse.success(res, data, `Academic year "${data.name}" is now ACTIVE.`);
  });

  static archive = asyncHandler(async (req, res) => {
    const data = await AcademicYearService.archiveAcademicYear(req.params.id, req.user, metaFromReq(req));
    return ApiResponse.success(res, data, `Academic year "${data.name}" archived cleanly.`);
  });

  static restore = asyncHandler(async (req, res) => {
    const data = await AcademicYearService.restoreAcademicYear(req.params.id, req.user, metaFromReq(req));
    return ApiResponse.success(res, data, `Academic year "${data.name}" restored from archive.`);
  });

  // Settings (10 tabs)
  static getSettings = asyncHandler(async (req, res) => {
    const data = await AcademicYearService.getSettings(req.params.id);
    return ApiResponse.success(res, data, 'Academic year settings retrieved');
  });

  static updateSettings = asyncHandler(async (req, res) => {
    const data = await AcademicYearService.updateSettings(req.params.id, req.body, req.user, metaFromReq(req));
    return ApiResponse.success(res, data, 'Academic year settings saved cleanly.');
  });

  // Periods
  static listPeriods = asyncHandler(async (req, res) => {
    const data = await AcademicYearService.listPeriods(req.params.id);
    return ApiResponse.success(res, data, 'Academic periods loaded');
  });

  static createPeriod = asyncHandler(async (req, res) => {
    const data = await AcademicYearService.createPeriod(req.params.id, req.body, req.user, metaFromReq(req));
    return ApiResponse.created(res, data, 'Academic period added');
  });

  static updatePeriod = asyncHandler(async (req, res) => {
    const data = await AcademicYearService.updatePeriod(req.params.id, req.body);
    return ApiResponse.success(res, data, 'Academic period updated');
  });

  static deletePeriod = asyncHandler(async (req, res) => {
    const data = await AcademicYearService.deletePeriod(req.params.id);
    return ApiResponse.success(res, data, 'Academic period deleted');
  });

  // Year Branches & Sections
  static listBranches = asyncHandler(async (req, res) => {
    const data = await AcademicYearService.listYearBranches(req.params.id);
    return ApiResponse.success(res, data, 'Year branch configuration loaded');
  });

  static upsertBranch = asyncHandler(async (req, res) => {
    const data = await AcademicYearService.upsertYearBranch(req.params.id, req.body);
    return ApiResponse.success(res, data, 'Branch availability saved for academic year');
  });

  static listSections = asyncHandler(async (req, res) => {
    const data = await AcademicYearService.listYearSections(req.params.id);
    return ApiResponse.success(res, data, 'Year section configuration loaded');
  });

  static upsertSection = asyncHandler(async (req, res) => {
    const data = await AcademicYearService.upsertYearSection(req.params.id, req.body);
    return ApiResponse.success(res, data, 'Section mapping saved for academic year');
  });

  // Calendar Events & Holidays
  static listCalendar = asyncHandler(async (req, res) => {
    const data = await AcademicYearService.listCalendarEvents(req.params.id, req.query, req.user);
    return ApiResponse.success(res, data, 'Calendar events retrieved');
  });

  static createEvent = asyncHandler(async (req, res) => {
    const data = await AcademicYearService.createCalendarEvent(req.body, req.user, metaFromReq(req));
    return ApiResponse.created(res, data, 'Calendar event saved');
  });

  static updateEvent = asyncHandler(async (req, res) => {
    const data = await AcademicYearService.updateCalendarEvent(req.params.id, req.body);
    return ApiResponse.success(res, data, 'Calendar event updated');
  });

  static deleteEvent = asyncHandler(async (req, res) => {
    const data = await AcademicYearService.deleteCalendarEvent(req.params.id);
    return ApiResponse.success(res, data, 'Calendar event deleted');
  });

  static listHolidays = asyncHandler(async (req, res) => {
    const data = await AcademicYearService.listHolidays(req.query.academic_year_id || req.params.id);
    return ApiResponse.success(res, data, 'Holidays retrieved');
  });

  static createHoliday = asyncHandler(async (req, res) => {
    const data = await AcademicYearService.createHoliday(req.body, req.user, metaFromReq(req));
    return ApiResponse.created(res, data, 'Holiday added cleanly.');
  });

  static updateHoliday = asyncHandler(async (req, res) => {
    const data = await AcademicYearService.updateHoliday(req.params.id, req.body);
    return ApiResponse.success(res, data, 'Holiday updated cleanly.');
  });

  // Transitions
  static previewTransition = asyncHandler(async (req, res) => {
    const data = await AcademicYearService.previewTransition(
      req.body.source_academic_year_id,
      req.body.destination_academic_year_id
    );
    return ApiResponse.success(res, data, 'Transition preview prepared');
  });

  static executeTransition = asyncHandler(async (req, res) => {
    const data = await AcademicYearService.executeTransition(req.body, req.user, metaFromReq(req));
    return ApiResponse.created(res, data, 'Year transition executed with tracked tasks.');
  });

  static listTransitions = asyncHandler(async (req, res) => {
    const data = await AcademicYearService.listTransitionLogs();
    return ApiResponse.success(res, data, 'Transition history loaded');
  });

  static getTransition = asyncHandler(async (req, res) => {
    const data = await AcademicYearService.getTransitionById(req.params.id);
    return ApiResponse.success(res, data, 'Transition details loaded');
  });

  static finalizeTransition = asyncHandler(async (req, res) => {
    const data = await AcademicYearService.finalizeTransition(
      req.params.id,
      { archiveSourceYear: Boolean(req.body?.archive_source_year) },
      req.user,
      metaFromReq(req)
    );
    return ApiResponse.success(res, data, 'Academic year transition finalized.');
  });
}

export default AcademicYearController;
