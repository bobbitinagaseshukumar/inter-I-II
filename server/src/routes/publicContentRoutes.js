import { Router } from 'express';
import { PublicContentController } from '../controllers/publicContentController.js';

const router = Router();

// Dynamic bundle for College Homepage
router.get('/homepage-bundle', PublicContentController.getHomepageBundle);

// Specific content collections
router.get('/news', PublicContentController.listNews);
router.get('/notices', PublicContentController.listNotices);
router.get('/holidays', PublicContentController.listHolidays);
router.get('/events', PublicContentController.listEvents);
router.get('/achievements', PublicContentController.listAchievements);

// Single publication lookup
router.get('/publications/:slug', PublicContentController.getPublicationBySlug);

export default router;
