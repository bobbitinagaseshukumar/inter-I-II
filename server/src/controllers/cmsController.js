import { ApiResponse } from '../utils/apiResponse.js';
import { ApiError } from '../utils/apiError.js';
import { CmsService } from '../services/cms.service.js';
import { PublicationService } from '../services/publication.service.js';
import { HomepageUpdateCacheService } from '../services/homepageUpdates.service.js';

export class CmsController {
  // === PUBLIC ENDPOINTS (NO AUTH) ===
  static async getPublicBootstrap(req, res, next) {
    try {
      const [data, versions] = await Promise.all([
        CmsService.getPublicBootstrap(),
        HomepageUpdateCacheService.getCacheVersions(),
      ]);
      return HomepageUpdateCacheService.sendCachedPublicJson(req, res, {
        scope: 'bootstrap',
        version: versions.bootstrapVersion,
        data,
        message: 'Public website bootstrap loaded',
        maxAge: 30,
        swr: 120,
      });
    } catch (err) {
      next(err);
    }
  }

  static async getPublicPageBySlug(req, res, next) {
    try {
      const data = await CmsService.getPublicPageBySlug(req.params.slug);
      res.setHeader('Cache-Control', 'public, max-age=30, stale-while-revalidate=120');
      return ApiResponse.success(res, data, 'Published page loaded');
    } catch (err) {
      next(err);
    }
  }

  static async listPublicCirculars(req, res, next) {
    try {
      const data = await CmsService.getPublicCirculars({
        category: req.query.category,
        search: req.query.search,
      });
      res.setHeader('Cache-Control', 'public, max-age=30, stale-while-revalidate=120');
      return ApiResponse.success(res, data, 'Public circulars loaded');
    } catch (err) {
      next(err);
    }
  }

  static async listPublicFaqs(req, res, next) {
    try {
      const data = await CmsService.getPublicFaqs({
        category: req.query.category,
        search: req.query.search,
      });
      res.setHeader('Cache-Control', 'public, max-age=60, stale-while-revalidate=180');
      return ApiResponse.success(res, data, 'Public FAQs loaded');
    } catch (err) {
      next(err);
    }
  }

  static async listPublicBranches(req, res, next) {
    try {
      const data = await CmsService.listPublicBranches();
      return ApiResponse.success(res, data, 'Public branches loaded');
    } catch (err) {
      next(err);
    }
  }

  static async getPublicBranchBySlug(req, res, next) {
    try {
      const data = await CmsService.getPublicBranchBySlug(req.params.slug);
      return ApiResponse.success(res, data, 'Public branch details loaded');
    } catch (err) {
      next(err);
    }
  }

  static async listPublicFaculty(req, res, next) {
    try {
      const data = await CmsService.listPublicFaculty({
        departmentId: req.query.departmentId,
        branchId: req.query.branchId,
        search: req.query.search,
      });
      return ApiResponse.success(res, data, 'Public faculty directory loaded');
    } catch (err) {
      next(err);
    }
  }

  static async getPublicFacultyBySlug(req, res, next) {
    try {
      const data = await CmsService.getPublicFacultyBySlug(req.params.slug);
      return ApiResponse.success(res, data, 'Public faculty profile loaded');
    } catch (err) {
      next(err);
    }
  }

  static async getPublicAdmissionsInfo(req, res, next) {
    try {
      const data = await CmsService.getPublicAdmissionsInfo();
      return ApiResponse.success(res, data, 'Public admissions info loaded');
    } catch (err) {
      next(err);
    }
  }

  static async listPublicGallery(req, res, next) {
    try {
      const data = await CmsService.listPublicGalleryAlbums();
      return ApiResponse.success(res, data, 'Public gallery loaded');
    } catch (err) {
      next(err);
    }
  }

  static async getPublicGalleryAlbum(req, res, next) {
    try {
      const data = await CmsService.getPublicGalleryAlbumBySlug(req.params.slug);
      return ApiResponse.success(res, data, 'Public gallery album loaded');
    } catch (err) {
      next(err);
    }
  }

  static async listPublicDocuments(req, res, next) {
    try {
      const data = await CmsService.listPublicDocuments({
        category: req.query.category,
        academicYear: req.query.academicYear,
      });
      return ApiResponse.success(res, data, 'Public downloadable documents loaded');
    } catch (err) {
      next(err);
    }
  }

  static async recordDocumentDownload(req, res, next) {
    try {
      const data = await CmsService.recordPublicDocumentDownload(req.params.slug);
      return ApiResponse.success(res, data, 'Download recorded');
    } catch (err) {
      next(err);
    }
  }

  static async submitContactEnquiry(req, res, next) {
    try {
      const data = await CmsService.submitContactEnquiry(req.body, {
        ip: req.ip,
        userAgent: req.get('user-agent'),
      });
      return ApiResponse.created(res, data, 'Your enquiry has been submitted successfully.');
    } catch (err) {
      next(err);
    }
  }

  static async resolveRedirect(req, res, next) {
    try {
      const data = await CmsService.resolveRedirect(req.query.path);
      return ApiResponse.success(res, data, 'Redirect check complete');
    } catch (err) {
      next(err);
    }
  }

  static async getSitemapXml(req, res, next) {
    try {
      const baseUrl = req.query.origin || `${req.protocol}://${req.get('host')}`;
      const xml = await CmsService.generateSitemapXml(baseUrl);
      res.set('Content-Type', 'application/xml; charset=utf-8');
      return res.status(200).send(xml);
    } catch (err) {
      next(err);
    }
  }

  static async getRobotsTxt(req, res, next) {
    try {
      const baseUrl = req.query.origin || `${req.protocol}://${req.get('host')}`;
      const txt = await CmsService.generateRobotsTxt(baseUrl);
      res.set('Content-Type', 'text/plain; charset=utf-8');
      return res.status(200).send(txt);
    } catch (err) {
      next(err);
    }
  }

  // === ADMIN CMS ENDPOINTS (PROTECTED) ===
  static async getDashboardStats(req, res, next) {
    try {
      const data = await CmsService.getDashboardStats();
      return ApiResponse.success(res, data, 'CMS dashboard stats retrieved');
    } catch (err) {
      next(err);
    }
  }

  static async listPages(req, res, next) {
    try {
      const data = await CmsService.listPages(req.query);
      return ApiResponse.success(res, data, 'CMS pages listed');
    } catch (err) {
      next(err);
    }
  }

  static async getPageById(req, res, next) {
    try {
      const data = await CmsService.getPageById(req.params.id);
      return ApiResponse.success(res, data, 'CMS page retrieved');
    } catch (err) {
      next(err);
    }
  }

  static async createPage(req, res, next) {
    try {
      const data = await CmsService.createPage(req.body, req.user, req.ip);
      return ApiResponse.created(res, data, 'CMS page draft created');
    } catch (err) {
      next(err);
    }
  }

  static async updatePage(req, res, next) {
    try {
      const data = await CmsService.updatePage(req.params.id, req.body, req.user, req.ip);
      return ApiResponse.success(res, data, 'CMS page updated');
    } catch (err) {
      next(err);
    }
  }

  static async transitionPageStatus(req, res, next) {
    try {
      const data = await CmsService.transitionPageStatus(req.params.id, req.body, req.user, req.ip);
      return ApiResponse.success(res, data, `CMS page transitioned to ${data.status}`);
    } catch (err) {
      next(err);
    }
  }

  static async restorePageRevision(req, res, next) {
    try {
      const data = await CmsService.restorePageRevision(req.params.id, req.params.revisionId, req.user, req.ip);
      return ApiResponse.success(res, data, 'CMS page revision restored');
    } catch (err) {
      next(err);
    }
  }

  static async listPageTemplates(req, res, next) {
    try {
      return ApiResponse.success(res, CmsService.listPageTemplates(), 'Page templates loaded');
    } catch (err) {
      next(err);
    }
  }

  static async previewPageDraft(req, res, next) {
    try {
      const data = await CmsService.previewPageDraft(req.params.id);
      return ApiResponse.success(res, data, 'Draft & published page preview loaded');
    } catch (err) {
      next(err);
    }
  }

  static async duplicatePage(req, res, next) {
    try {
      const data = await CmsService.duplicatePage(req.params.id, req.user, req.ip);
      return ApiResponse.created(res, data, 'CMS page duplicated as draft');
    } catch (err) {
      next(err);
    }
  }

  static async reorderPageSections(req, res, next) {
    try {
      const data = await CmsService.reorderPageSections(req.params.id, req.body.ordered_section_ids, req.user, req.ip);
      return ApiResponse.success(res, data, 'Page sections reordered');
    } catch (err) {
      next(err);
    }
  }

  static async deletePage(req, res, next) {
    try {
      const data = await CmsService.deletePage(req.params.id, req.user, req.ip);
      return ApiResponse.success(res, data, 'CMS page deleted');
    } catch (err) {
      next(err);
    }
  }

  static async listHomepageSections(req, res, next) {
    try {
      const data = await CmsService.listHomepageSections();
      return ApiResponse.success(res, data, 'Homepage sections loaded');
    } catch (err) {
      next(err);
    }
  }

  static async createHomepageSection(req, res, next) {
    try {
      const data = await CmsService.createHomepageSection(req.body, req.user, req.ip);
      return ApiResponse.created(res, data, 'Homepage section created');
    } catch (err) {
      next(err);
    }
  }

  static async duplicateHomepageSection(req, res, next) {
    try {
      const data = await CmsService.duplicateHomepageSection(req.params.sectionKey, req.user, req.ip);
      return ApiResponse.created(res, data, 'Homepage section duplicated');
    } catch (err) {
      next(err);
    }
  }

  static async deleteHomepageSection(req, res, next) {
    try {
      const data = await CmsService.deleteHomepageSection(req.params.sectionKey, req.user, req.ip);
      return ApiResponse.success(res, data, 'Homepage section deleted');
    } catch (err) {
      next(err);
    }
  }

  static async updateHomepageSection(req, res, next) {
    try {
      const data = await CmsService.updateHomepageSection(req.params.sectionKey, req.body, req.user, req.ip);
      return ApiResponse.success(res, data, 'Homepage section updated');
    } catch (err) {
      next(err);
    }
  }

  static async reorderHomepageSections(req, res, next) {
    try {
      const data = await CmsService.reorderHomepageSections(req.body.ordered_keys, req.user, req.ip, Boolean(req.body.save_as_draft));
      return ApiResponse.success(res, data, 'Homepage sections reordered');
    } catch (err) {
      next(err);
    }
  }

  static async getHomepageDraft(req, res, next) {
    try {
      const data = await CmsService.getHomepageDraft();
      return ApiResponse.success(res, data, 'Homepage draft configuration loaded');
    } catch (err) {
      next(err);
    }
  }

  static async getHomepagePreview(req, res, next) {
    try {
      const data = await CmsService.getHomepagePreview();
      return ApiResponse.success(res, data, 'Homepage draft preview loaded');
    } catch (err) {
      next(err);
    }
  }

  static async saveHomepageDraft(req, res, next) {
    try {
      const data = await CmsService.saveHomepageDraft(req.body, req.user, req.ip);
      return ApiResponse.success(res, data, 'Homepage draft saved');
    } catch (err) {
      next(err);
    }
  }

  static async publishHomepage(req, res, next) {
    try {
      const data = await CmsService.publishHomepage(req.body || {}, req.user, req.ip);
      return ApiResponse.success(res, data, 'Homepage configuration published live');
    } catch (err) {
      next(err);
    }
  }

  static async discardHomepageDraft(req, res, next) {
    try {
      const data = await CmsService.discardHomepageDraft(req.user, req.ip);
      return ApiResponse.success(res, data, 'Unpublished homepage draft discarded');
    } catch (err) {
      next(err);
    }
  }

  static async listHomepageVersions(req, res, next) {
    try {
      const data = await CmsService.listHomepageVersions();
      return ApiResponse.success(res, data, 'Homepage version history loaded');
    } catch (err) {
      next(err);
    }
  }

  static async restoreHomepageVersion(req, res, next) {
    try {
      const data = await CmsService.restoreHomepageVersion(req.params.id, { publishNow: Boolean(req.body?.publishNow) }, req.user, req.ip);
      return ApiResponse.success(res, data, 'Homepage version restored');
    } catch (err) {
      next(err);
    }
  }

  static async listHomepageRevisions(req, res, next) {
    try {
      const data = await CmsService.listHomepageRevisions(req.query.limit);
      return ApiResponse.success(res, data, 'Homepage content revision history loaded');
    } catch (err) {
      next(err);
    }
  }

  static async reorderNavigationItems(req, res, next) {
    try {
      const data = await CmsService.reorderNavigationItems(req.body.ordered_ids, req.user, req.ip);
      return ApiResponse.success(res, data, 'Navigation items reordered');
    } catch (err) {
      next(err);
    }
  }

  static async listNavigationItems(req, res, next) {
    try {
      const data = await CmsService.listNavigationItems();
      return ApiResponse.success(res, data, 'Navigation items loaded');
    } catch (err) {
      next(err);
    }
  }

  static async createNavigationItem(req, res, next) {
    try {
      const data = await CmsService.createNavigationItem(req.body, req.user, req.ip);
      return ApiResponse.created(res, data, 'Navigation item created');
    } catch (err) {
      next(err);
    }
  }

  static async updateNavigationItem(req, res, next) {
    try {
      const data = await CmsService.updateNavigationItem(req.params.id, req.body, req.user, req.ip);
      return ApiResponse.success(res, data, 'Navigation item updated');
    } catch (err) {
      next(err);
    }
  }

  static async deleteNavigationItem(req, res, next) {
    try {
      const data = await CmsService.deleteNavigationItem(req.params.id, req.user, req.ip);
      return ApiResponse.success(res, data, 'Navigation item deleted');
    } catch (err) {
      next(err);
    }
  }

  static async listBanners(req, res, next) {
    try {
      const data = await CmsService.listBanners();
      return ApiResponse.success(res, data, 'Banners loaded');
    } catch (err) {
      next(err);
    }
  }

  static async createBanner(req, res, next) {
    try {
      const data = await CmsService.createBanner(req.body, req.user, req.ip);
      return ApiResponse.created(res, data, 'Banner created');
    } catch (err) {
      next(err);
    }
  }

  static async updateBanner(req, res, next) {
    try {
      const data = await CmsService.updateBanner(req.params.id, req.body, req.user, req.ip);
      return ApiResponse.success(res, data, 'Banner updated');
    } catch (err) {
      next(err);
    }
  }

  static async deleteBanner(req, res, next) {
    try {
      const data = await CmsService.deleteBanner(req.params.id, req.user, req.ip);
      return ApiResponse.success(res, data, 'Banner deleted');
    } catch (err) {
      next(err);
    }
  }

  static async listAlbums(req, res, next) {
    try {
      const data = await CmsService.listAlbums();
      return ApiResponse.success(res, data, 'Gallery albums loaded');
    } catch (err) {
      next(err);
    }
  }

  static async createAlbum(req, res, next) {
    try {
      const data = await CmsService.createAlbum(req.body, req.user, req.ip);
      return ApiResponse.created(res, data, 'Gallery album created');
    } catch (err) {
      next(err);
    }
  }

  static async updateAlbum(req, res, next) {
    try {
      const data = await CmsService.updateAlbum(req.params.id, req.body, req.user, req.ip);
      return ApiResponse.success(res, data, 'Gallery album updated');
    } catch (err) {
      next(err);
    }
  }

  static async deleteAlbum(req, res, next) {
    try {
      const data = await CmsService.deleteAlbum(req.params.id, req.user, req.ip);
      return ApiResponse.success(res, data, 'Gallery album deleted');
    } catch (err) {
      next(err);
    }
  }

  static async safeDeleteMediaAsset(req, res, next) {
    try {
      const data = await CmsService.safeDeleteMediaAsset(req.params.id, req.user, req.ip);
      return ApiResponse.success(res, data, 'Media asset deleted');
    } catch (err) {
      next(err);
    }
  }

  static async listDocuments(req, res, next) {
    try {
      const data = await CmsService.listDocuments();
      return ApiResponse.success(res, data, 'Public documents loaded');
    } catch (err) {
      next(err);
    }
  }

  static async createDocument(req, res, next) {
    try {
      const data = await CmsService.createDocument(req.body, req.user, req.ip);
      return ApiResponse.created(res, data, 'Document created');
    } catch (err) {
      next(err);
    }
  }

  static async updateDocument(req, res, next) {
    try {
      const data = await CmsService.updateDocument(req.params.id, req.body, req.user, req.ip);
      return ApiResponse.success(res, data, 'Document updated');
    } catch (err) {
      next(err);
    }
  }

  static async deleteDocument(req, res, next) {
    try {
      const data = await CmsService.deleteDocument(req.params.id, req.user, req.ip);
      return ApiResponse.success(res, data, 'Document deleted');
    } catch (err) {
      next(err);
    }
  }

  static async listBranchesForCms(req, res, next) {
    try {
      const data = await CmsService.listBranchesForCms();
      return ApiResponse.success(res, data, 'CMS branches list loaded');
    } catch (err) {
      next(err);
    }
  }

  static async updateBranchPublicSettings(req, res, next) {
    try {
      const data = await CmsService.updateBranchPublicSettings(req.params.id, req.body, req.user, req.ip);
      return ApiResponse.success(res, data, 'Branch public showcase updated');
    } catch (err) {
      next(err);
    }
  }

  static async listFacultyForCms(req, res, next) {
    try {
      const data = await CmsService.listFacultyForCms();
      return ApiResponse.success(res, data, 'CMS faculty visibility list loaded');
    } catch (err) {
      next(err);
    }
  }

  static async updateFacultyPublicSettings(req, res, next) {
    try {
      const data = await CmsService.updateFacultyPublicSettings(req.params.id, req.body, req.user, req.ip);
      return ApiResponse.success(res, data, 'Faculty public profile visibility updated');
    } catch (err) {
      next(err);
    }
  }

  static async getWebsiteSettings(req, res, next) {
    try {
      const data = await CmsService.getWebsiteSettings();
      return ApiResponse.success(res, data, 'Website settings loaded');
    } catch (err) {
      next(err);
    }
  }

  static async updateWebsiteSettings(req, res, next) {
    try {
      const data = await CmsService.updateWebsiteSettings(req.body, req.user, req.ip);
      return ApiResponse.success(res, data, 'Website settings updated');
    } catch (err) {
      next(err);
    }
  }

  static async listRedirects(req, res, next) {
    try {
      const data = await CmsService.listRedirects();
      return ApiResponse.success(res, data, 'SEO redirects loaded');
    } catch (err) {
      next(err);
    }
  }

  static async createRedirect(req, res, next) {
    try {
      const data = await CmsService.createRedirect(req.body, req.user, req.ip);
      return ApiResponse.created(res, data, 'SEO redirect saved');
    } catch (err) {
      next(err);
    }
  }

  static async deleteRedirect(req, res, next) {
    try {
      const data = await CmsService.deleteRedirect(req.params.id, req.user, req.ip);
      return ApiResponse.success(res, data, 'SEO redirect deleted');
    } catch (err) {
      next(err);
    }
  }

  static async listEnquiries(req, res, next) {
    try {
      const data = await CmsService.listEnquiries(req.query);
      return ApiResponse.success(res, data, 'Contact enquiries loaded');
    } catch (err) {
      next(err);
    }
  }

  static async updateEnquiry(req, res, next) {
    try {
      const data = await CmsService.updateEnquiry(req.params.id, req.body, req.user, req.ip);
      return ApiResponse.success(res, data, 'Contact enquiry updated');
    } catch (err) {
      next(err);
    }
  }

  static async listActivityLogs(req, res, next) {
    try {
      const data = await CmsService.listActivityLogs(req.query.limit);
      return ApiResponse.success(res, data, 'CMS activity logs loaded');
    } catch (err) {
      next(err);
    }
  }

  static async getPublicationSecurely(req, res, next) {
    try {
      const data = await PublicationService.getPublicationByIdOrSlug(req.params.slug);
      if (!data || String(data.status).toLowerCase() !== 'published') {
        throw ApiError.notFound('Publication not found');
      }
      return ApiResponse.success(res, data, 'Publication retrieved');
    } catch (err) {
      next(err);
    }
  }

  // === EXPANDED HOMEPAGE SECTION BUILDER, SOURCES, FAQS, NEWSLETTER ===
  static async listHomepageSectionTypes(req, res, next) {
    try {
      const data = await CmsService.listHomepageSectionTypes();
      return ApiResponse.success(res, data, 'Homepage section types loaded');
    } catch (err) {
      next(err);
    }
  }

  static async listSectionRevisions(req, res, next) {
    try {
      const data = await CmsService.listSectionRevisions(req.params.sectionKey);
      return ApiResponse.success(res, data, 'Section revisions loaded');
    } catch (err) {
      next(err);
    }
  }

  static async restoreSectionRevision(req, res, next) {
    try {
      const data = await CmsService.restoreSectionRevision(req.params.sectionKey, req.params.revisionId, req.user, req.ip);
      return ApiResponse.success(res, data, 'Section revision restored in draft');
    } catch (err) {
      next(err);
    }
  }

  static async getAdminSourceOptions(req, res, next) {
    try {
      const data = await CmsService.getAdminSourceOptions();
      return ApiResponse.success(res, data, 'Homepage source module options loaded');
    } catch (err) {
      next(err);
    }
  }

  static async listAdminFaqs(req, res, next) {
    try {
      const data = await CmsService.listAdminFaqs();
      return ApiResponse.success(res, data, 'FAQs loaded');
    } catch (err) {
      next(err);
    }
  }

  static async upsertFaq(req, res, next) {
    try {
      const data = await CmsService.upsertFaq(req.body, req.user, req.ip);
      return ApiResponse.success(res, data, 'FAQ saved');
    } catch (err) {
      next(err);
    }
  }

  static async deleteFaq(req, res, next) {
    try {
      const data = await CmsService.deleteFaq(req.params.id, req.user, req.ip);
      return ApiResponse.success(res, data, 'FAQ deleted');
    } catch (err) {
      next(err);
    }
  }

  static async subscribeNewsletter(req, res, next) {
    try {
      const data = await CmsService.subscribeNewsletter(req.body || {}, req.ip);
      return ApiResponse.created(res, data, data.message || 'Subscribed cleanly');
    } catch (err) {
      next(err);
    }
  }

  static async unsubscribeNewsletter(req, res, next) {
    try {
      const data = await CmsService.unsubscribeNewsletter(req.body || {});
      return ApiResponse.success(res, data, 'Unsubscribed cleanly');
    } catch (err) {
      next(err);
    }
  }

  static async listNewsletterSubscribers(req, res, next) {
    try {
      const data = await CmsService.listNewsletterSubscribers();
      return ApiResponse.success(res, data, 'Newsletter subscribers loaded');
    } catch (err) {
      next(err);
    }
  }

  static async deleteNewsletterSubscriber(req, res, next) {
    try {
      const data = await CmsService.deleteNewsletterSubscriber(req.params.id, req.user, req.ip);
      return ApiResponse.success(res, data, 'Subscriber deleted');
    } catch (err) {
      next(err);
    }
  }

  static async moderateReviewStatus(req, res, next) {
    try {
      const data = await CmsService.moderateReviewStatus(req.params.id, req.body?.status, req.user, req.ip);
      return ApiResponse.success(res, data, 'Review moderation status updated');
    } catch (err) {
      next(err);
    }
  }
}
