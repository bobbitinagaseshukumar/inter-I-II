import { ApiResponse } from '../utils/apiResponse.js';
import { PublicationService } from '../services/publication.service.js';
import { HomepageUpdateCacheService } from '../services/homepageUpdates.service.js';

export class PublicContentController {
  /**
   * Complete unified bundle for dynamic college homepage
   */
  static async getHomepageBundle(req, res, next) {
    try {
      const [data, versions] = await Promise.all([
        PublicationService.getPublicHomepageBundle(),
        HomepageUpdateCacheService.getCacheVersions(),
      ]);
      return HomepageUpdateCacheService.sendCachedPublicJson(req, res, {
        scope: 'bundle',
        version: versions.combinedVersion,
        data,
        message: 'Homepage content retrieved',
        maxAge: 30,
        swr: 120,
      });
    } catch (err) {
      next(err);
    }
  }

  /**
   * Public list of news articles
   */
  static async listNews(req, res, next) {
    try {
      const data = await PublicationService.listPublications({
        contentType: 'news',
        status: 'published',
        page: req.query.page,
        limit: req.query.limit || 10,
        search: req.query.search,
      });
      return ApiResponse.success(res, data, 'News articles retrieved');
    } catch (err) {
      next(err);
    }
  }

  /**
   * Public list of circulars / notices
   */
  static async listNotices(req, res, next) {
    try {
      const data = await PublicationService.listPublications({
        contentType: 'notice',
        status: 'published',
        page: req.query.page,
        limit: req.query.limit || 15,
        search: req.query.search,
      });
      return ApiResponse.success(res, data, 'Official notices retrieved');
    } catch (err) {
      next(err);
    }
  }

  /**
   * Public list of upcoming holidays
   */
  static async listHolidays(req, res, next) {
    try {
      const data = await PublicationService.listPublications({
        contentType: 'holiday',
        status: 'published',
        limit: req.query.limit || 20,
      });
      return ApiResponse.success(res, data, 'Holidays retrieved');
    } catch (err) {
      next(err);
    }
  }

  /**
   * Public list of upcoming events
   */
  static async listEvents(req, res, next) {
    try {
      const data = await PublicationService.listPublications({
        contentType: 'event',
        status: 'published',
        limit: req.query.limit || 10,
      });
      return ApiResponse.success(res, data, 'Events retrieved');
    } catch (err) {
      next(err);
    }
  }

  /**
   * Public list of achievements
   */
  static async listAchievements(req, res, next) {
    try {
      const data = await PublicationService.listPublications({
        contentType: 'achievement',
        status: 'published',
        limit: req.query.limit || 10,
      });
      return ApiResponse.success(res, data, 'Achievements retrieved');
    } catch (err) {
      next(err);
    }
  }

  /**
   * Public publication by slug (STRICT: published only)
   */
  static async getPublicationBySlug(req, res, next) {
    try {
      const data = await PublicationService.getPublicationByIdOrSlug(req.params.slug);
      if (!data || String(data.status || '').toLowerCase() !== 'published') {
        const err = new Error('Publication not found');
        err.statusCode = 404;
        throw err;
      }
      return ApiResponse.success(res, data, 'Publication retrieved');
    } catch (err) {
      next(err);
    }
  }
}
