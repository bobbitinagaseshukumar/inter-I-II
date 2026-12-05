import { Router } from 'express';
import { CmsController } from '../controllers/cmsController.js';
import { authenticateToken, authorizeRole } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validate.js';
import { ROLES } from '../config/roles.js';
import {
  cmsPageCreateSchema,
  cmsPageUpdateSchema,
  cmsPageStatusSchema,
  cmsNavigationCreateSchema,
  cmsNavigationUpdateSchema,
  cmsBannerCreateSchema,
  cmsBannerUpdateSchema,
  cmsAlbumCreateSchema,
  cmsAlbumUpdateSchema,
  cmsDocumentCreateSchema,
  cmsDocumentUpdateSchema,
  cmsRedirectSchema,
  cmsEnquiryUpdateSchema,
  cmsHomepageSectionUpdateSchema,
  cmsHomepageSectionCreateSchema,
  cmsHomepageSectionReorderSchema,
  cmsHomepagePublishSchema,
  cmsNavigationReorderSchema,
  cmsPageSectionsReorderSchema,
} from '../validators/cms.schemas.js';

const router = Router();

const requireCmsAdmin = [
  authenticateToken,
  authorizeRole(ROLES.CHAIRMAN, ROLES.SUPER_ADMIN, ROLES.PRINCIPAL),
];

const requireChairmanAuthority = [
  authenticateToken,
  authorizeRole(ROLES.CHAIRMAN, ROLES.SUPER_ADMIN),
];

// Dashboard & Activity
router.get('/dashboard', ...requireCmsAdmin, CmsController.getDashboardStats);
router.get('/activity-logs', ...requireCmsAdmin, CmsController.listActivityLogs);

// Pages & Visual Page Builder + Approval + Revision Restore + Templates + Duplicate
router.get('/page-templates', ...requireCmsAdmin, CmsController.listPageTemplates);
router.get('/pages', ...requireCmsAdmin, CmsController.listPages);
router.get('/pages/:id/preview', ...requireCmsAdmin, CmsController.previewPageDraft);
router.get('/pages/:id', ...requireCmsAdmin, CmsController.getPageById);
router.post('/pages', ...requireCmsAdmin, validateRequest(cmsPageCreateSchema), CmsController.createPage);
router.post('/pages/:id/duplicate', ...requireCmsAdmin, CmsController.duplicatePage);
router.patch('/pages/:id/sections/reorder', ...requireCmsAdmin, validateRequest(cmsPageSectionsReorderSchema), CmsController.reorderPageSections);
router.patch('/pages/:id', ...requireCmsAdmin, validateRequest(cmsPageUpdateSchema), CmsController.updatePage);
router.patch('/pages/:id/status', ...requireCmsAdmin, validateRequest(cmsPageStatusSchema), CmsController.transitionPageStatus);
router.post('/pages/:id/revisions/:revisionId/restore', ...requireCmsAdmin, CmsController.restorePageRevision);
router.delete('/pages/:id', ...requireCmsAdmin, CmsController.deletePage);

// Homepage Sections & Draft/Preview/Publish/Version Control
router.get('/homepage/section-types', ...requireCmsAdmin, CmsController.listHomepageSectionTypes);
router.get('/homepage/sources', ...requireCmsAdmin, CmsController.getAdminSourceOptions);
router.get('/homepage-sections', ...requireCmsAdmin, CmsController.listHomepageSections);
router.post('/homepage-sections', ...requireChairmanAuthority, validateRequest(cmsHomepageSectionCreateSchema), CmsController.createHomepageSection);
router.patch('/homepage-sections/reorder', ...requireCmsAdmin, validateRequest(cmsHomepageSectionReorderSchema), CmsController.reorderHomepageSections);
router.post('/homepage-sections/:sectionKey/duplicate', ...requireChairmanAuthority, CmsController.duplicateHomepageSection);
router.get('/homepage-sections/:sectionKey/revisions', ...requireCmsAdmin, CmsController.listSectionRevisions);
router.post('/homepage-sections/:sectionKey/revisions/:revisionId/restore', ...requireChairmanAuthority, CmsController.restoreSectionRevision);
router.patch('/homepage-sections/:sectionKey', ...requireCmsAdmin, validateRequest(cmsHomepageSectionUpdateSchema), CmsController.updateHomepageSection);
router.delete('/homepage-sections/:sectionKey', ...requireChairmanAuthority, CmsController.deleteHomepageSection);

// Public FAQs, Reviews Moderation & Newsletter Subscribers (Chairman Protected)
router.get('/faqs', ...requireCmsAdmin, CmsController.listAdminFaqs);
router.post('/faqs', ...requireCmsAdmin, CmsController.upsertFaq);
router.delete('/faqs/:id', ...requireChairmanAuthority, CmsController.deleteFaq);
router.get('/newsletter/subscribers', ...requireChairmanAuthority, CmsController.listNewsletterSubscribers);
router.delete('/newsletter/subscribers/:id', ...requireChairmanAuthority, CmsController.deleteNewsletterSubscriber);
router.patch('/reviews/:id/status', ...requireChairmanAuthority, CmsController.moderateReviewStatus);

router.get('/homepage/draft', ...requireCmsAdmin, CmsController.getHomepageDraft);
router.get('/homepage/preview', ...requireCmsAdmin, CmsController.getHomepagePreview);
router.post('/homepage/draft', ...requireCmsAdmin, CmsController.saveHomepageDraft);
router.post('/homepage/publish', ...requireChairmanAuthority, validateRequest(cmsHomepagePublishSchema), CmsController.publishHomepage);
router.post('/homepage/discard-draft', ...requireChairmanAuthority, CmsController.discardHomepageDraft);
router.get('/homepage/versions', ...requireCmsAdmin, CmsController.listHomepageVersions);
router.post('/homepage/versions/:id/restore', ...requireChairmanAuthority, CmsController.restoreHomepageVersion);
router.get('/homepage/revisions', ...requireCmsAdmin, CmsController.listHomepageRevisions);

// Navigation Menus
router.get('/navigation', ...requireCmsAdmin, CmsController.listNavigationItems);
router.post('/navigation', ...requireCmsAdmin, validateRequest(cmsNavigationCreateSchema), CmsController.createNavigationItem);
router.patch('/navigation/reorder', ...requireCmsAdmin, validateRequest(cmsNavigationReorderSchema), CmsController.reorderNavigationItems);
router.patch('/navigation/:id', ...requireCmsAdmin, validateRequest(cmsNavigationUpdateSchema), CmsController.updateNavigationItem);
router.delete('/navigation/:id', ...requireChairmanAuthority, CmsController.deleteNavigationItem);

// Banners
router.get('/banners', ...requireCmsAdmin, CmsController.listBanners);
router.post('/banners', ...requireCmsAdmin, validateRequest(cmsBannerCreateSchema), CmsController.createBanner);
router.patch('/banners/:id', ...requireCmsAdmin, validateRequest(cmsBannerUpdateSchema), CmsController.updateBanner);
router.delete('/banners/:id', ...requireCmsAdmin, CmsController.deleteBanner);

// Gallery Albums & Safe Media Deletion
router.get('/albums', ...requireCmsAdmin, CmsController.listAlbums);
router.post('/albums', ...requireCmsAdmin, validateRequest(cmsAlbumCreateSchema), CmsController.createAlbum);
router.patch('/albums/:id', ...requireCmsAdmin, validateRequest(cmsAlbumUpdateSchema), CmsController.updateAlbum);
router.delete('/albums/:id', ...requireCmsAdmin, CmsController.deleteAlbum);
router.delete('/media/:id/safe', ...requireCmsAdmin, CmsController.safeDeleteMediaAsset);

// Downloadable Public Documents
router.get('/documents', ...requireCmsAdmin, CmsController.listDocuments);
router.post('/documents', ...requireCmsAdmin, validateRequest(cmsDocumentCreateSchema), CmsController.createDocument);
router.patch('/documents/:id', ...requireCmsAdmin, validateRequest(cmsDocumentUpdateSchema), CmsController.updateDocument);
router.delete('/documents/:id', ...requireCmsAdmin, CmsController.deleteDocument);

// Branches & Faculty Public Visibility Governance
router.get('/branches', ...requireCmsAdmin, CmsController.listBranchesForCms);
router.patch('/branches/:id/public', ...requireCmsAdmin, CmsController.updateBranchPublicSettings);
router.get('/faculty', ...requireCmsAdmin, CmsController.listFacultyForCms);
router.patch('/faculty/:id/public', ...requireCmsAdmin, CmsController.updateFacultyPublicSettings);

// SEO, Footer, Theme Settings & Redirects
router.get('/settings', ...requireCmsAdmin, CmsController.getWebsiteSettings);
router.patch('/settings', ...requireCmsAdmin, CmsController.updateWebsiteSettings);
router.get('/redirects', ...requireCmsAdmin, CmsController.listRedirects);
router.post('/redirects', ...requireCmsAdmin, validateRequest(cmsRedirectSchema), CmsController.createRedirect);
router.delete('/redirects/:id', ...requireCmsAdmin, CmsController.deleteRedirect);

// Contact Enquiries Inbox
router.get('/enquiries', ...requireCmsAdmin, CmsController.listEnquiries);
router.patch('/enquiries/:id', ...requireCmsAdmin, validateRequest(cmsEnquiryUpdateSchema), CmsController.updateEnquiry);

export default router;
