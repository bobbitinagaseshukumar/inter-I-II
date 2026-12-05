import { ApiResponse } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { AnalyticsService } from '../services/analytics.service.js';

function pickDateFilters(q = {}) {
  return {
    preset: q.preset || 'last_30_days',
    dateFrom: q.dateFrom || null,
    dateTo: q.dateTo || null,
  };
}

export class AnalyticsController {
  // === PUBLIC ENDPOINTS ===
  static getPublicPrivacyConfig = asyncHandler(async (req, res) => {
    const data = await AnalyticsService.getPublicPrivacyConfig();
    res.setHeader('Cache-Control', 'public, max-age=30, stale-while-revalidate=60');
    return ApiResponse.success(res, data, 'Analytics privacy policy loaded');
  });

  static ingestPublicEvents = asyncHandler(async (req, res) => {
    const data = await AnalyticsService.ingestPublicEvents(req.body || {}, {
      userAgent: req.get('user-agent'),
      dnt: req.get('dnt'),
      headers: req.headers,
    });
    res.setHeader('Cache-Control', 'no-store');
    return ApiResponse.success(res, data, 'Telemetry processed');
  });

  // === ADMIN ANALYTICS ENDPOINTS ===
  static getOverview = asyncHandler(async (req, res) => {
    const data = await AnalyticsService.getOverview(pickDateFilters(req.query));
    return ApiResponse.success(res, data, 'Website analytics overview loaded');
  });

  static getRealtime = asyncHandler(async (req, res) => {
    const data = await AnalyticsService.getRealtimeActivity();
    return ApiResponse.success(res, data, 'Near-real-time visitor activity loaded');
  });

  static getPages = asyncHandler(async (req, res) => {
    const data = await AnalyticsService.getPageAnalytics(pickDateFilters(req.query));
    return ApiResponse.success(res, data, 'Page analytics loaded');
  });

  static getSections = asyncHandler(async (req, res) => {
    const data = await AnalyticsService.getHomepageSectionAnalytics(pickDateFilters(req.query));
    return ApiResponse.success(res, data, 'Homepage section analytics loaded');
  });

  static getNavigation = asyncHandler(async (req, res) => {
    const data = await AnalyticsService.getNavigationAnalytics(pickDateFilters(req.query));
    return ApiResponse.success(res, data, 'Navigation analytics loaded');
  });

  static getContent = asyncHandler(async (req, res) => {
    const data = await AnalyticsService.getContentAnalytics(pickDateFilters(req.query));
    return ApiResponse.success(res, data, 'Content & resource analytics loaded');
  });

  static getConversions = asyncHandler(async (req, res) => {
    const data = await AnalyticsService.getEnquiryConversionAnalytics(pickDateFilters(req.query));
    return ApiResponse.success(res, data, 'Enquiry & admission conversion analytics loaded');
  });

  static getAcquisition = asyncHandler(async (req, res) => {
    const data = await AnalyticsService.getAcquisitionAndTechAnalytics(pickDateFilters(req.query));
    return ApiResponse.success(res, data, 'Acquisition, device, geo & journey analytics loaded');
  });

  static getPerformance = asyncHandler(async (req, res) => {
    const data = await AnalyticsService.getPerformanceAndSeoAnalytics(pickDateFilters(req.query));
    return ApiResponse.success(res, data, 'Performance & SEO analytics loaded');
  });

  static listCampaigns = asyncHandler(async (req, res) => {
    const data = await AnalyticsService.listCampaignAnalytics(pickDateFilters(req.query));
    return ApiResponse.success(res, data, 'Campaign analytics loaded');
  });

  static upsertCampaign = asyncHandler(async (req, res) => {
    const data = await AnalyticsService.upsertCampaign(req.body || {}, req.user);
    return ApiResponse.success(res, data, 'Campaign saved cleanly');
  });

  static deleteCampaign = asyncHandler(async (req, res) => {
    const data = await AnalyticsService.deleteCampaign(req.params.id, req.user);
    return ApiResponse.success(res, data, 'Campaign deleted');
  });

  static getDashboardConfig = asyncHandler(async (req, res) => {
    const data = await AnalyticsService.getDashboardPreferences(req.user?.id || req.user?.userId);
    return ApiResponse.success(res, data, 'Analytics dashboard preferences loaded');
  });

  static saveDashboardConfig = asyncHandler(async (req, res) => {
    const data = await AnalyticsService.saveDashboardPreferences(req.user?.id || req.user?.userId, req.body || {}, req.user);
    return ApiResponse.success(res, data, 'Analytics dashboard preferences saved');
  });

  static listSavedReports = asyncHandler(async (req, res) => {
    const data = await AnalyticsService.listSavedReports();
    return ApiResponse.success(res, data, 'Saved reports loaded');
  });

  static saveReport = asyncHandler(async (req, res) => {
    const data = await AnalyticsService.saveReport(req.body || {}, req.user);
    return ApiResponse.created(res, data, 'Report saved cleanly');
  });

  static deleteSavedReport = asyncHandler(async (req, res) => {
    const data = await AnalyticsService.deleteSavedReport(req.params.id, req.user);
    return ApiResponse.success(res, data, 'Saved report deleted');
  });

  static listEventDefinitions = asyncHandler(async (req, res) => {
    const data = await AnalyticsService.listEventDefinitions();
    return ApiResponse.success(res, data, 'Event definitions loaded');
  });

  static toggleEventDefinition = asyncHandler(async (req, res) => {
    const data = await AnalyticsService.toggleEventDefinition(req.params.id, req.body?.is_enabled, req.user);
    return ApiResponse.success(res, data, 'Event definition updated');
  });

  static getPrivacySettings = asyncHandler(async (req, res) => {
    const data = await AnalyticsService.getPrivacySettings();
    return ApiResponse.success(res, data, 'Privacy & tracking settings loaded');
  });

  static updatePrivacySettings = asyncHandler(async (req, res) => {
    const data = await AnalyticsService.updatePrivacySettings(req.body || {}, req.user);
    return ApiResponse.success(res, data, 'Privacy & tracking settings updated');
  });

  static runRollup = asyncHandler(async (req, res) => {
    const data = await AnalyticsService.runDailyRollup(req.user);
    return ApiResponse.success(res, data, 'Daily rollup executed');
  });

  static runPurge = asyncHandler(async (req, res) => {
    const data = await AnalyticsService.runRetentionPurge(req.user);
    return ApiResponse.success(res, data, 'Data retention purge completed');
  });

  static listAuditLogs = asyncHandler(async (req, res) => {
    const data = await AnalyticsService.listAuditLogs(req.query.limit);
    return ApiResponse.success(res, data, 'Analytics audit logs loaded');
  });

  static exportCsv = asyncHandler(async (req, res) => {
    const scope = req.query.scope || 'pages';
    const csv = await AnalyticsService.exportCsvReport(pickDateFilters(req.query), scope, req.user);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="website-analytics-${scope}-${new Date().toISOString().slice(0, 10)}.csv"`);
    res.setHeader('Cache-Control', 'no-store');
    return res.status(200).send(csv);
  });
}

export default AnalyticsController;
