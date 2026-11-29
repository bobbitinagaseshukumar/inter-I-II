import { env } from '../config/env.js';

const LOG_LEVELS = {
  debug: 0,
  info: 1,
  warn: 2,
  error: 3,
};

const currentLevelPriority = LOG_LEVELS[env.LOG_LEVEL] ?? LOG_LEVELS.info;

// Blacklist of sensitive keys to redact from logs
const SENSITIVE_KEYS = new Set([
  'password',
  'password_hash',
  'passwordhash',
  'token',
  'accesstoken',
  'refreshtoken',
  'secret',
  'authorization',
  'cookie',
  'razorpay_signature',
  'razorpay_key_secret',
  'aadhaar',
  'aadhaar_number',
]);

/**
 * Recursively redacts sensitive keys from log metadata objects
 */
const sanitizeMeta = (obj, depth = 0) => {
  if (!obj || typeof obj !== 'object' || depth > 5) return obj;

  if (Array.isArray(obj)) {
    return obj.map((item) => sanitizeMeta(item, depth + 1));
  }

  const sanitized = {};
  for (const [key, value] of Object.entries(obj)) {
    const lowerKey = key.toLowerCase();
    if (SENSITIVE_KEYS.has(lowerKey)) {
      sanitized[key] = '[REDACTED]';
    } else if (typeof value === 'object' && value !== null) {
      sanitized[key] = sanitizeMeta(value, depth + 1);
    } else {
      sanitized[key] = value;
    }
  }
  return sanitized;
};

const formatOutput = (level, message, meta = {}, requestId = null) => {
  const timestamp = new Date().toISOString();
  const cleanMeta = sanitizeMeta(meta);

  if (env.isProduction) {
    // Structured JSON logging for cloud log collectors (e.g. Render / Datadog / CloudWatch)
    const logPayload = {
      timestamp,
      level,
      message,
      ...(requestId && { requestId }),
      ...(Object.keys(cleanMeta).length > 0 && { meta: cleanMeta }),
    };
    return JSON.stringify(logPayload);
  }

  // Colorized development format
  const reqTag = requestId ? ` [${requestId.slice(0, 8)}]` : '';
  const metaStr = Object.keys(cleanMeta).length > 0 ? ` ${JSON.stringify(cleanMeta)}` : '';
  return `[${timestamp}] [${level.toUpperCase()}]${reqTag} ${message}${metaStr}`;
};

export const logger = {
  debug: (message, meta = {}, requestId = null) => {
    if (currentLevelPriority <= LOG_LEVELS.debug) {
      console.debug(formatOutput('debug', message, meta, requestId));
    }
  },

  info: (message, meta = {}, requestId = null) => {
    if (currentLevelPriority <= LOG_LEVELS.info) {
      console.log(formatOutput('info', message, meta, requestId));
    }
  },

  warn: (message, meta = {}, requestId = null) => {
    if (currentLevelPriority <= LOG_LEVELS.warn) {
      console.warn(formatOutput('warn', message, meta, requestId));
    }
  },

  error: (message, meta = {}, requestId = null) => {
    if (currentLevelPriority <= LOG_LEVELS.error) {
      console.error(formatOutput('error', message, meta, requestId));
    }
  },
};

export default logger;
