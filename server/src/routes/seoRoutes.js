import { Router } from 'express';
import { ROLES } from '../config/roles.js';
import { authenticateToken, authorizeRole } from '../middleware/auth.js';
import { SeoController } from '../controllers/seoController.js';

const router = Router();

const requireSeoViewer = [
  authenticateToken,
  authorizeRole(ROLES.CHAIRMAN, ROLES.SUPER_ADMIN, ROLES.PRINCIPAL),
];

const requireChairmanSeoAuthority = [
  authenticateToken,
  authorizeRole(ROLES.CHAIRMAN, ROLES.SUPER_ADMIN),
];

// Overview & Diagnostics (Chairman, Super Admin, Principal view; audit run allowed to admin team)
router.get('/overview', ...requireSeoViewer, SeoController.getOverview);
router.get('/preview', ...requireSeoViewer, SeoController.previewMetadata);
router.get('/audit/runs', ...requireSeoViewer, SeoController.listAuditRuns);
router.post('/audit/run', ...requireSeoViewer, SeoController.runAudit);
router.get('/history', ...requireSeoViewer, SeoController.listRevisions);

// Global SEO Settings (Chairman / Super Admin write)
router.get('/global', ...requireSeoViewer, SeoController.getGlobalSettings);
router.patch('/global', ...requireChairmanSeoAuthority, SeoController.updateGlobalSettings);

// Page & Section SEO (Principal can inspect/draft non-homepage content SEO; Chairman controls canonical/indexing/homepage)
router.get('/pages', ...requireSeoViewer, SeoController.listPageSeo);
router.get('/pages/lookup', ...requireSeoViewer, SeoController.getPageSeoByRoute);
router.put('/pages', ...requireChairmanSeoAuthority, SeoController.upsertPageSeo);

router.get('/content', ...requireSeoViewer, SeoController.getSectionAndContentSeo);
router.patch('/content', ...requireSeoViewer, SeoController.updateEntitySeo);

// Redirects (Chairman / Super Admin write)
router.get('/redirects', ...requireSeoViewer, SeoController.listRedirects);
router.post('/redirects', ...requireChairmanSeoAuthority, SeoController.createRedirect);
router.patch('/redirects/:id', ...requireChairmanSeoAuthority, SeoController.updateRedirect);
router.delete('/redirects/:id', ...requireChairmanSeoAuthority, SeoController.deleteRedirect);

// Sitemap & Robots inspection + Search Console
router.get('/sitemap-preview', ...requireSeoViewer, SeoController.getSitemapXml);
router.get('/robots-preview', ...requireSeoViewer, SeoController.getRobotsTxt);
router.get('/search-console', ...requireSeoViewer, SeoController.getSearchConsoleConnection);
router.patch('/search-console', ...requireChairmanSeoAuthority, SeoController.updateSearchConsoleConnection);

// Restore revisions (Chairman / Super Admin only)
router.post('/history/:id/restore', ...requireChairmanSeoAuthority, SeoController.restoreRevision);

export default router;
