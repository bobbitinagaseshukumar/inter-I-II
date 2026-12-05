import { ApiResponse } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { SeoService } from '../services/seo.service.js';
import { HomepageUpdateCacheService } from '../services/homepageUpdates.service.js';

export class SeoController {
  // === PUBLIC SEO METADATA & CRAWLER ENDPOINTS ===

  static getPublicSeoMeta = asyncHandler(async (req, res) => {
    const rawPath = req.query.path || '/';
    const requestOrigin = req.query.origin || `${req.protocol}://${req.get('host')}`;
    const [versions, meta] = await Promise.all([
      HomepageUpdateCacheService.getCacheVersions(),
      SeoService.resolvePublicPageMetadata(rawPath, requestOrigin),
    ]);

    if (meta.isPrivate) {
      res.setHeader('X-Robots-Tag', 'noindex, nofollow');
      res.setHeader('Cache-Control', 'no-store');
      return ApiResponse.success(res, meta, 'Private portal SEO metadata enforced');
    }

    return HomepageUpdateCacheService.sendCachedPublicJson(req, res, {
      scope: `seo-${meta.routePath}`,
      version: versions.combinedVersion,
      data: meta,
      message: 'Public page SEO metadata resolved',
      maxAge: 60,
      swr: 300,
    });
  });

  static getPublicSeoHtml = asyncHandler(async (req, res) => {
    const rawPath = req.query.path || '/';
    const requestOrigin = req.query.origin || `${req.protocol}://${req.get('host')}`;
    const html = await SeoService.renderCrawlerHtml(rawPath, requestOrigin);
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=60, stale-while-revalidate=300');
    return res.status(200).send(html);
  });

  static getSitemapXml = asyncHandler(async (req, res) => {
    const requestOrigin = req.query.origin || `${req.protocol}://${req.get('host')}`;
    const xml = await SeoService.generateSitemapXml(requestOrigin);
    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=120, stale-while-revalidate=600');
    return res.status(200).send(xml);
  });

  static getRobotsTxt = asyncHandler(async (req, res) => {
    const requestOrigin = req.query.origin || `${req.protocol}://${req.get('host')}`;
    const txt = await SeoService.generateRobotsTxt(requestOrigin);
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=120, stale-while-revalidate=600');
    return res.status(200).send(txt);
  });

  // === ADMIN SEO DASHBOARD & CONFIGURATION ENDPOINTS ===

  static getOverview = asyncHandler(async (req, res) => {
    const data = await SeoService.getOverview();
    return ApiResponse.success(res, data, 'SEO overview loaded');
  });

  static getGlobalSettings = asyncHandler(async (req, res) => {
    const data = await SeoService.getGlobalSettings();
    return ApiResponse.success(res, data, 'Global SEO settings loaded');
  });

  static updateGlobalSettings = asyncHandler(async (req, res) => {
    const data = await SeoService.updateGlobalSettings(req.body, req.user, req.ip);
    return ApiResponse.success(res, data, 'Global SEO settings saved');
  });

  static listPageSeo = asyncHandler(async (req, res) => {
    const data = await SeoService.listPageSeo({
      search: req.query.search || '',
      status: req.query.status || 'all',
    });
    return ApiResponse.success(res, data, 'Page SEO configurations listed');
  });

  static getPageSeoByRoute = asyncHandler(async (req, res) => {
    const data = await SeoService.getPageSeoByRoute(req.query.path || '/');
    return ApiResponse.success(res, data, 'Page SEO configuration loaded');
  });

  static upsertPageSeo = asyncHandler(async (req, res) => {
    const data = await SeoService.upsertPageSeo(req.body, req.user, req.ip);
    return ApiResponse.success(res, data, 'Page SEO metadata saved');
  });

  static previewMetadata = asyncHandler(async (req, res) => {
    const rawPath = req.query.path || req.body?.path || '/';
    const data = await SeoService.resolvePublicPageMetadata(rawPath, `${req.protocol}://${req.get('host')}`);
    return ApiResponse.success(res, data, 'Live SEO metadata preview generated');
  });

  static getSectionAndContentSeo = asyncHandler(async (req, res) => {
    const data = await SeoService.getSectionAndContentSeo();
    return ApiResponse.success(res, data, 'Section and content SEO loaded');
  });

  static updateEntitySeo = asyncHandler(async (req, res) => {
    const data = await SeoService.updateEntitySeo(req.body, req.user, req.ip);
    return ApiResponse.success(res, data, 'Content entity SEO metadata updated');
  });

  static listRedirects = asyncHandler(async (req, res) => {
    const data = await SeoService.listRedirects();
    return ApiResponse.success(res, data, 'Redirects loaded');
  });

  static createRedirect = asyncHandler(async (req, res) => {
    const data = await SeoService.createRedirect(req.body, req.user, req.ip);
    return ApiResponse.created(res, data, 'Redirect rule saved');
  });

  static updateRedirect = asyncHandler(async (req, res) => {
    const data = await SeoService.updateRedirect(req.params.id, req.body, req.user, req.ip);
    return ApiResponse.success(res, data, 'Redirect rule updated');
  });

  static deleteRedirect = asyncHandler(async (req, res) => {
    const data = await SeoService.deleteRedirect(req.params.id, req.user, req.ip);
    return ApiResponse.success(res, data, 'Redirect rule deleted');
  });

  static runAudit = asyncHandler(async (req, res) => {
    const data = await SeoService.runSeoAudit(req.user, req.ip);
    return ApiResponse.success(res, data, 'Technical SEO audit completed');
  });

  static listAuditRuns = asyncHandler(async (req, res) => {
    const data = await SeoService.listAuditRuns();
    return ApiResponse.success(res, data, 'SEO audit runs loaded');
  });

  static listRevisions = asyncHandler(async (req, res) => {
    const data = await SeoService.listRevisions({ limit: req.query.limit });
    return ApiResponse.success(res, data, 'SEO revision history loaded');
  });

  static restoreRevision = asyncHandler(async (req, res) => {
    const data = await SeoService.restoreRevision(req.params.id, req.user, req.ip);
    return ApiResponse.success(res, data, 'SEO revision restored');
  });

  static getSearchConsoleConnection = asyncHandler(async (req, res) => {
    const data = await SeoService.getSearchConsoleConnection();
    return ApiResponse.success(res, data, 'Search Console connection status loaded');
  });

  static updateSearchConsoleConnection = asyncHandler(async (req, res) => {
    const data = await SeoService.updateSearchConsoleConnection(req.body, req.user, req.ip);
    return ApiResponse.success(res, data, 'Search Console settings updated');
  });
}

export default SeoController;
