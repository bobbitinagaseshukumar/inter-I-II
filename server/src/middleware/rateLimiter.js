import rateLimit from 'express-rate-limit';
import { ApiError } from '../utils/apiError.js';

/**
 * Rate Limiting Middleware.
 *
 * NOTE FOR MULTI-INSTANCE RENDER DEPLOYMENTS:
 * By default, express-rate-limit uses an in-memory store, which tracks rate limits per-instance.
 * When scaling to multiple Render instances or behind a round-robin load balancer, configure
 * a shared store such as `rate-limit-redis` with Redis/Upstash URI:
 *   const RedisStore = require('rate-limit-redis');
 *   store: new RedisStore({ sendCommand: (...args) => redisClient.sendCommand(args) })
 */

const standardRateLimitHandler = (req, res, next, options) => {
  const error = ApiError.tooManyRequests(
    options.message || 'Too many requests from this IP. Please try again later.',
    'RATE_LIMIT_EXCEEDED'
  );
  next(error);
};

// General API rate limiter (600 requests per 15 minutes window)
export const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 600,
  standardHeaders: true,
  legacyHeaders: false,
  message: 'Too many requests from this IP. Please try again after 15 minutes.',
  handler: standardRateLimitHandler,
});

// Health check rate limiter (120 requests per minute to prevent health spamming)
export const healthLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 120,
  standardHeaders: true,
  legacyHeaders: false,
  message: 'Too many health check requests. Please try again after 1 minute.',
  handler: standardRateLimitHandler,
});

// Authentication rate limiter (10 failed attempts per 15m; successful logins do not consume brute-force budget)
export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  skipSuccessfulRequests: true,
  standardHeaders: true,
  legacyHeaders: false,
  message: 'Too many authentication attempts from this IP. Please try again after 15 minutes.',
  handler: standardRateLimitHandler,
});

// Public Contact & Enquiry rate limiter (25 submissions per 15 minutes per IP)
export const contactEnquiryLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 25,
  standardHeaders: true,
  legacyHeaders: false,
  message: 'Too many enquiries submitted from this IP. Please wait a few minutes before submitting again.',
  handler: standardRateLimitHandler,
});

// Public Analytics batch telemetry limiter (180 requests per 1 minute per IP)
export const analyticsIngestLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 180,
  standardHeaders: true,
  legacyHeaders: false,
  message: 'Analytics ingestion rate limit exceeded.',
  handler: standardRateLimitHandler,
});

export default apiLimiter;
