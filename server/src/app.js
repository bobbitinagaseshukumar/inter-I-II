import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import { env } from './config/env.js';
import { corsOptions } from './config/cors.js';
import { requestLogger } from './middleware/requestLogger.js';
import { notFound } from './middleware/notFound.js';
import { errorHandler } from './middleware/errorHandler.js';
import { apiLimiter } from './middleware/rateLimiter.js';
import apiV1Routes from './routes/index.js';

const app = express();

// Security HTTP headers
app.use(
  helmet({
    contentSecurityPolicy: env.isProduction ? undefined : false,
    crossOriginEmbedderPolicy: false,
  })
);

// Cross-Origin Resource Sharing
app.use(cors(corsOptions));

// Request body compression
app.use(compression());

// Body parsing with safe size bounds
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true, limit: '2mb' }));
app.use(cookieParser(env.COOKIE_SECRET));

// HTTP Request logging
if (env.NODE_ENV !== 'test') {
  app.use(requestLogger);
}

// Rate limiting
app.use(env.API_PREFIX, apiLimiter);

// Root health redirect
app.get('/', (req, res) => {
  res.redirect(`${env.API_PREFIX}/health`);
});

// Mount Versioned API Routes
app.use(env.API_PREFIX, apiV1Routes);

// Catch 404
app.use(notFound);

// Centralized error handling
app.use(errorHandler);

export default app;
