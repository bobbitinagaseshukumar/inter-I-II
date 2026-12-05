import dotenv from 'dotenv';
dotenv.config({ path: 'server/.env' });
dotenv.config();

const parseAllowedOrigins = () => {
  const raw = process.env.ALLOWED_ORIGINS || process.env.CORS_ORIGIN || process.env.FRONTEND_URL || 'http://localhost:5173';
  return raw.split(',').map((origin) => origin.trim()).filter(Boolean);
};

export const env = {
  NODE_ENV: process.env.NODE_ENV || 'development',
  PORT: parseInt(process.env.PORT, 10) || 5000,
  API_VERSION: process.env.API_VERSION || 'v1',
  API_PREFIX: process.env.API_PREFIX || `/api/${process.env.API_VERSION || 'v1'}`,
  FRONTEND_URL: process.env.FRONTEND_URL || 'http://localhost:5173',
  ALLOWED_ORIGINS: parseAllowedOrigins(),

  // Database (Supabase PostgreSQL)
  DATABASE_URL: process.env.DATABASE_URL || '',
  SUPABASE_URL: process.env.SUPABASE_URL || '',
  SUPABASE_ANON_KEY: process.env.SUPABASE_ANON_KEY || '',
  SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY || '',
  DB_POOL_MIN: parseInt(process.env.DB_POOL_MIN, 10) || 1,
  DB_POOL_MAX: parseInt(process.env.DB_POOL_MAX, 10) || 10,
  DB_CONNECTION_TIMEOUT: parseInt(process.env.DB_CONNECTION_TIMEOUT, 10) || 20000,
  DB_IDLE_TIMEOUT: parseInt(process.env.DB_IDLE_TIMEOUT, 10) || 30000,
  DB_SSL: process.env.DB_SSL ? process.env.DB_SSL === 'true' : true,

  // Authentication & Session
  JWT_SECRET: process.env.JWT_SECRET || 'dev_jwt_secret_key_minimum_32_characters_long_2026',
  JWT_REFRESH_SECRET: process.env.JWT_REFRESH_SECRET || 'dev_jwt_refresh_secret_minimum_32_characters_2026',
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || '1d',
  JWT_REFRESH_EXPIRES_IN: process.env.JWT_REFRESH_EXPIRES_IN || '7d',
  COOKIE_SECRET: process.env.COOKIE_SECRET || 'college_management_secure_cookie_secret_2026',
  FIREBASE_PROJECT_ID: process.env.FIREBASE_PROJECT_ID || 'inter-i-ii',

  // Integrations (Optional in initial foundation)
  RAZORPAY_KEY_ID: process.env.RAZORPAY_KEY_ID || '',
  RAZORPAY_KEY_SECRET: process.env.RAZORPAY_KEY_SECRET || '',
  BREVO_API_KEY: process.env.BREVO_API_KEY || '',
  BREVO_SMTP_KEY: process.env.BREVO_SMTP_KEY || '',
  BREVO_SENDER_EMAIL: process.env.BREVO_SENDER_EMAIL || 'admissions@apexcollege.edu.in',
  STORAGE_BUCKET: process.env.STORAGE_BUCKET || 'college-assets',

  // Observability & Logging
  LOG_LEVEL: process.env.LOG_LEVEL || (process.env.NODE_ENV === 'production' ? 'info' : 'debug'),

  // Environment checks
  isProduction: process.env.NODE_ENV === 'production',
  isDevelopment: process.env.NODE_ENV !== 'production',
  isTest: process.env.NODE_ENV === 'test',
};

/**
 * Validates critical environment configuration at server startup.
 * Fails fast with clear actionable error messages in production.
 */
export const validateEnv = () => {
  const warnings = [];
  const errors = [];

  if (env.isProduction) {
    if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
      errors.push('JWT_SECRET must be set and be at least 32 characters in production');
    }
    if (!process.env.JWT_REFRESH_SECRET || process.env.JWT_REFRESH_SECRET.length < 32) {
      warnings.push('JWT_REFRESH_SECRET should be explicitly configured (32+ chars) in production.');
    }
    if (!process.env.COOKIE_SECRET || process.env.COOKIE_SECRET.length < 16) {
      warnings.push('COOKIE_SECRET should be explicitly configured in production.');
    }
    if (!process.env.DATABASE_URL) {
      warnings.push('DATABASE_URL is not set in production. Database queries will fail.');
    }
    if (!process.env.FRONTEND_URL && !process.env.ALLOWED_ORIGINS) {
      warnings.push('FRONTEND_URL / ALLOWED_ORIGINS not set. Defaulting CORS to http://localhost:5173.');
    }
  } else {
    if (!env.DATABASE_URL) {
      warnings.push('DATABASE_URL not set. Running in standalone development mode (graceful fallback).');
    }
  }

  return { isValid: errors.length === 0, errors, warnings };
};

export default env;
