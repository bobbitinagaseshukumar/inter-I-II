import { Router } from 'express';
import { PublicContentController } from '../controllers/publicContentController.js';
import { CmsController } from '../controllers/cmsController.js';
import { HomepageUpdatesController } from '../controllers/homepageUpdatesController.js';
import { SeoController } from '../controllers/seoController.js';
import { EnquiryController } from '../controllers/enquiryController.js';
import { AnalyticsController } from '../controllers/analyticsController.js';
import { validateRequest } from '../middleware/validate.js';
import { analyticsIngestLimiter, contactEnquiryLimiter } from '../middleware/rateLimiter.js';
import { publicContactEnquirySchema } from '../validators/cms.schemas.js';

const router = Router();

// Dynamic bundle, CMS bootstrap & versioned cache indicator
router.get('/homepage-bundle', PublicContentController.getHomepageBundle);
router.get('/bootstrap', CmsController.getPublicBootstrap);
router.get('/cache-version', HomepageUpdatesController.getCacheVersions);
router.get('/homepage-updates', HomepageUpdatesController.getPublicUpdates);
router.get('/homepage-updates/:slugOrId', HomepageUpdatesController.getPublicUpdateDetail);
router.post('/homepage-updates/:id/impression', HomepageUpdatesController.recordImpression);
router.post('/homepage-updates/:id/click', HomepageUpdatesController.recordClick);
router.get('/pages/:slug', CmsController.getPublicPageBySlug);
router.get('/circulars', CmsController.listPublicCirculars);
router.get('/faqs', CmsController.listPublicFaqs);

// Live Public Branches & Privacy-Safe Faculty Directory
router.get('/branches', CmsController.listPublicBranches);
router.get('/branches/:slug', CmsController.getPublicBranchBySlug);
router.get('/faculty', CmsController.listPublicFaculty);
router.get('/faculty/:slug', CmsController.getPublicFacultyBySlug);
router.get('/admissions-info', CmsController.getPublicAdmissionsInfo);

// Gallery Albums & Downloadable Public Documents
router.get('/gallery', CmsController.listPublicGallery);
router.get('/gallery/:slug', CmsController.getPublicGalleryAlbum);
router.get('/documents', CmsController.listPublicDocuments);
router.post('/documents/:slug/download', CmsController.recordDocumentDownload);

// Public Contact / Enquiry, Admission Lead, Campus Visit, Callback & Newsletter (rate limited)
router.get('/enquiries/config', EnquiryController.getPublicFormsConfig);
router.post('/enquiries/submit', contactEnquiryLimiter, EnquiryController.submitPublicEnquiry);
router.post('/contact', contactEnquiryLimiter, validateRequest(publicContactEnquirySchema), CmsController.submitContactEnquiry);
router.post('/newsletter/subscribe', contactEnquiryLimiter, CmsController.subscribeNewsletter);
router.post('/newsletter/unsubscribe', contactEnquiryLimiter, CmsController.unsubscribeNewsletter);

// SEO Metadata, Crawler HTML, Sitemap, Robots & Redirect Resolver
router.get('/seo-meta', SeoController.getPublicSeoMeta);
router.get('/seo-html', SeoController.getPublicSeoHtml);
router.get('/redirect-check', CmsController.resolveRedirect);
router.get('/sitemap.xml', SeoController.getSitemapXml);
router.get('/robots.txt', SeoController.getRobotsTxt);

// Specific content collections (Publications Engine)
router.get('/news', PublicContentController.listNews);
router.get('/notices', PublicContentController.listNotices);
router.get('/holidays', PublicContentController.listHolidays);
router.get('/events', PublicContentController.listEvents);
router.get('/achievements', PublicContentController.listAchievements);

// Public Analytics Privacy & Lightweight Event Collection (non-blocking, schema-validated, no PII)
router.get('/analytics/privacy', AnalyticsController.getPublicPrivacyConfig);
router.post('/analytics/events', analyticsIngestLimiter, AnalyticsController.ingestPublicEvents);

// Single publication lookup (Published only)
router.get('/publications/:slug', PublicContentController.getPublicationBySlug);

export default router;
