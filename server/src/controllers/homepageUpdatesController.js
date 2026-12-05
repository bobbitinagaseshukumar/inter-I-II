import { ApiResponse } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import {
  HomepageUpdateService,
  HomepageUpdatePlacementService,
  HomepagePublicationService,
  HomepageSourceEventListener,
  HomepageUpdateCacheService,
  HomepageUpdateAnalyticsService,
  HomepageUpdateSchedulingService,
} from '../services/homepageUpdates.service.js';

export class HomepageUpdatesController {
  // === PUBLIC ENDPOINTS (NO AUTH, SELECTIVE VERSIONED CACHING) ===
  static getPublicUpdates = asyncHandler(async (req, res) => {
    const versions = await HomepageUpdateCacheService.getCacheVersions();
    const data = await HomepageUpdateService.listPublicUpdates({
      category: req.query.category || null,
      limit: req.query.limit || null,
    });
    return HomepageUpdateCacheService.sendCachedPublicJson(req, res, {
      scope: 'updates',
      version: versions.updatesVersion,
      data,
      message: 'Published homepage updates retrieved',
      maxAge: 25,
      swr: 120,
    });
  });

  static getPublicUpdateDetail = asyncHandler(async (req, res) => {
    const versions = await HomepageUpdateCacheService.getCacheVersions();
    const data = await HomepageUpdateService.getPublicUpdateBySlugOrId(req.params.slugOrId);
    return HomepageUpdateCacheService.sendCachedPublicJson(req, res, {
      scope: `update-${data.id}`,
      version: versions.updatesVersion,
      data,
      message: 'Update detail retrieved',
      maxAge: 30,
      swr: 180,
    });
  });

  static getCacheVersions = asyncHandler(async (req, res) => {
    const versions = await HomepageUpdateCacheService.getCacheVersions();
    res.setHeader('Cache-Control', 'public, max-age=5, stale-while-revalidate=10');
    return ApiResponse.success(res, versions, 'Public content cache versions retrieved');
  });

  static recordImpression = asyncHandler(async (req, res) => {
    const sessionToken = req.body?.anonymousSessionId || req.headers['x-session-hash'] || 'anon';
    const data = await HomepageUpdateAnalyticsService.recordImpression(req.params.id, sessionToken);
    res.setHeader('Cache-Control', 'no-store');
    return ApiResponse.success(res, data, 'Impression recorded');
  });

  static recordClick = asyncHandler(async (req, res) => {
    const sessionToken = req.body?.anonymousSessionId || req.headers['x-session-hash'] || 'anon';
    const data = await HomepageUpdateAnalyticsService.recordClick(req.params.id, sessionToken);
    res.setHeader('Cache-Control', 'no-store');
    return ApiResponse.success(res, data, 'Click recorded');
  });

  // === ADMIN / CHAIRMAN ENDPOINTS ===
  static getOverview = asyncHandler(async (req, res) => {
    const data = await HomepageUpdateService.getOverview();
    return ApiResponse.success(res, data, 'Homepage updates overview retrieved');
  });

  static listAdminUpdates = asyncHandler(async (req, res) => {
    const data = await HomepageUpdateService.listAdminUpdates(req.query);
    return ApiResponse.success(res, data, 'Homepage updates listed');
  });

  static getUpdateById = asyncHandler(async (req, res) => {
    const data = await HomepageUpdateService.getUpdateById(req.params.id);
    return ApiResponse.success(res, data, 'Update details loaded');
  });

  static createUpdate = asyncHandler(async (req, res) => {
    const data = await HomepageUpdateService.createUpdate(req.body, req.user);
    return ApiResponse.created(res, data, 'Homepage update created');
  });

  static editUpdate = asyncHandler(async (req, res) => {
    const data = await HomepageUpdateService.updateUpdate(req.params.id, req.body, req.user);
    return ApiResponse.success(res, data, 'Homepage update edited');
  });

  static publishUpdate = asyncHandler(async (req, res) => {
    const data = await HomepagePublicationService.transitionStatus(
      req.params.id,
      {
        status: 'published',
        expiresAt: req.body?.expires_at || null,
        sendNotifications: Boolean(req.body?.send_notifications),
      },
      req.user
    );
    return ApiResponse.success(res, data, 'Homepage update published live');
  });

  static scheduleUpdate = asyncHandler(async (req, res) => {
    const data = await HomepagePublicationService.transitionStatus(
      req.params.id,
      {
        status: 'scheduled',
        scheduledAt: req.body?.scheduled_at,
        expiresAt: req.body?.expires_at || null,
      },
      req.user
    );
    return ApiResponse.success(res, data, 'Homepage update scheduled');
  });

  static unpublishUpdate = asyncHandler(async (req, res) => {
    const data = await HomepagePublicationService.transitionStatus(req.params.id, { status: 'draft' }, req.user);
    return ApiResponse.success(res, data, 'Homepage update moved to draft');
  });

  static archiveUpdate = asyncHandler(async (req, res) => {
    const permanent = req.query.permanent === 'true';
    const data = await HomepageUpdateService.deleteOrArchiveUpdate(req.params.id, { permanent }, req.user);
    return ApiResponse.success(res, data, permanent ? 'Update permanently deleted' : 'Update archived');
  });

  static restoreUpdate = asyncHandler(async (req, res) => {
    const data = await HomepagePublicationService.transitionStatus(req.params.id, { status: 'draft' }, req.user);
    return ApiResponse.success(res, data, 'Archived update restored to draft');
  });

  static togglePin = asyncHandler(async (req, res) => {
    const pinned = req.body?.is_pinned !== undefined ? Boolean(req.body.is_pinned) : true;
    const data = await HomepageUpdateService.updateUpdate(req.params.id, { is_pinned: pinned }, req.user);
    return ApiResponse.success(res, data, pinned ? 'Update pinned' : 'Update unpinned');
  });

  static toggleFeature = asyncHandler(async (req, res) => {
    const featured = req.body?.is_featured !== undefined ? Boolean(req.body.is_featured) : true;
    const data = await HomepageUpdateService.updateUpdate(req.params.id, { is_featured: featured }, req.user);
    return ApiResponse.success(res, data, featured ? 'Update featured' : 'Removed from featured');
  });

  static reorderUpdates = asyncHandler(async (req, res) => {
    const data = await HomepageUpdateService.reorderUpdates(req.body?.orderedIds || [], req.user);
    return ApiResponse.success(res, data, 'Homepage updates reordered');
  });

  static getSettings = asyncHandler(async (req, res) => {
    const data = await HomepageUpdatePlacementService.getSettings();
    return ApiResponse.success(res, data, 'Ticker & placement settings loaded');
  });

  static updateSettings = asyncHandler(async (req, res) => {
    const data = await HomepageUpdatePlacementService.updateSettings(req.body, req.user);
    return ApiResponse.success(res, data, 'Ticker & placement configuration saved and cache updated');
  });

  static listHistory = asyncHandler(async (req, res) => {
    const data = await HomepageUpdateService.listHistory({
      updateId: req.query.updateId || null,
      limit: req.query.limit || 100,
    });
    return ApiResponse.success(res, data, 'Update history loaded');
  });

  static getAnalytics = asyncHandler(async (req, res) => {
    const data = await HomepageUpdateAnalyticsService.getAnalyticsSummary();
    return ApiResponse.success(res, data, 'Privacy-preserving update analytics retrieved');
  });

  static syncSourceModules = asyncHandler(async (req, res) => {
    const data = await HomepageSourceEventListener.syncAllEligibleSources(req.user);
    return ApiResponse.success(res, data, 'Eligible source module records synchronized idempotently');
  });

  static processScheduled = asyncHandler(async (req, res) => {
    const data = await HomepageUpdateSchedulingService.runDueTransitions({ throttle: false });
    return ApiResponse.success(res, data, 'Scheduled transitions executed');
  });
}

export default HomepageUpdatesController;
