import express from 'express';
import cors from 'cors';
import compression from 'compression';
import cookieParser from 'cookie-parser';

import { env } from './config/env.js';
import { corsOptions } from './config/cors.js';
import { securityConfig } from './config/security.js';
import { securityHeaders } from './middleware/securityHeaders.js';
import { requestId } from './middleware/requestId.js';
import { requestLogger } from './middleware/requestLogger.js';
import { apiLimiter } from './middleware/rateLimiter.js';
import { notFound } from './middleware/notFound.js';
import { errorHandler } from './middleware/errorHandler.js';
import apiV1Routes from './routes/index.js';
import { CmsController } from './controllers/cmsController.js';
import { HomepageUpdateSchedulingService } from './services/homepageUpdates.service.js';

const app = express();

// Trust upstream reverse proxy (Render / Vercel / Cloudflare) so rate limits key on real client IP
app.set('trust proxy', 1);

// 1. Security Headers (Helmet)
app.use(securityHeaders);

// 2. CORS (Cross-Origin Resource Sharing)
app.use(cors(corsOptions));

// 3. Request ID injection (X-Request-Id)
app.use(requestId);

// 4. Request Logging with Request ID correlation
app.use(requestLogger);

// 5. Response compression
app.use(compression());

// 6. Body parsing with dedicated media upload limits + strict global bounds
app.use(`${env.API_PREFIX}/media/upload`, express.json({ limit: '22mb' }));
app.use(`${env.API_PREFIX}/media/upload-raw`, express.raw({ type: ['image/*', 'application/octet-stream'], limit: '16mb' }));
app.use(express.json({ limit: securityConfig.bodyLimits.json }));
app.use(express.urlencoded({ extended: true, limit: securityConfig.bodyLimits.urlencoded }));

// 7. Signed Cookie parsing
app.use(cookieParser(env.COOKIE_SECRET));

// 8. Enforce private, no-store on all sensitive/authenticated endpoints
const PRIVATE_PATH_PREFIXES = [
  `${env.API_PREFIX}/auth`,
  `${env.API_PREFIX}/attendance`,
  `${env.API_PREFIX}/students`,
  `${env.API_PREFIX}/guardians`,
  `${env.API_PREFIX}/portal`,
  `${env.API_PREFIX}/marks`,
  `${env.API_PREFIX}/examinations`,
  `${env.API_PREFIX}/fees`,
  `${env.API_PREFIX}/payments`,
  `${env.API_PREFIX}/admin`,
  `${env.API_PREFIX}/security`,
  `${env.API_PREFIX}/admin-control`,
  `${env.API_PREFIX}/chairman-control`,
  `${env.API_PREFIX}/homepage-updates`,
  `${env.API_PREFIX}/cms`,
  `${env.API_PREFIX}/seo`,
  `${env.API_PREFIX}/enquiries`,
  `${env.API_PREFIX}/analytics`,
];
app.use(env.API_PREFIX, (req, res, next) => {
  const fullPath = `${req.baseUrl}${req.path}`;
  const isPrivateMedia =
    fullPath.startsWith(`${env.API_PREFIX}/media`) && !fullPath.startsWith(`${env.API_PREFIX}/media/serve/`);
  if (isPrivateMedia || PRIVATE_PATH_PREFIXES.some((p) => fullPath.startsWith(p))) {
    res.setHeader('Cache-Control', 'private, no-store, no-cache, must-revalidate, proxy-revalidate');
    res.setHeader('Pragma', 'no-cache');
  }
  next();
});

// Start scheduled homepage update lifecycle worker (safe idempotent timer)
if (process.env.NODE_ENV !== 'test') {
  HomepageUpdateSchedulingService.startScheduler(60_000);
}

// 9. General API Rate Limiter
app.use(env.API_PREFIX, apiLimiter);

// 9. Root SEO & health routes
app.get('/sitemap.xml', CmsController.getSitemapXml);
app.get('/robots.txt', CmsController.getRobotsTxt);
app.get('/', (req, res) => {
  res.redirect(`${env.API_PREFIX}/health`);
});

// 10. Mount Versioned REST API Routes (/api/v1)
app.use(env.API_PREFIX, apiV1Routes);

// 11. Catch-all 404 Handler
app.use(notFound);

// 12. Centralized Error Handler
app.use(errorHandler);

export default app;
