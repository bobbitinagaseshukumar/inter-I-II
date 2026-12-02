/**
 * Environment configuration and validation module.
 * Safely reads import.meta.env and provides normalized environment properties.
 */

const getEnvVar = (key, defaultValue = '') => {
  return import.meta.env[key] !== undefined ? import.meta.env[key] : defaultValue;
};

const isLocalDev = typeof window !== 'undefined' && ['localhost', '127.0.0.1'].includes(window.location.hostname) && import.meta.env.DEV;

export const env = {
  API_URL: isLocalDev ? getEnvVar('VITE_LOCAL_API_URL', 'http://localhost:5000/api/v1') : getEnvVar('VITE_API_URL', 'http://localhost:5000/api/v1'),
  APP_NAME: getEnvVar('VITE_APP_NAME', 'College Management System'),
  APP_VERSION: getEnvVar('VITE_APP_VERSION', '1.0.0'),
  ENABLE_DEV_TOOLS: getEnvVar('VITE_ENABLE_DEV_TOOLS', 'true') === 'true',
  MODE: import.meta.env.MODE || 'development',
  IS_DEV: import.meta.env.DEV,
  IS_PROD: import.meta.env.PROD,
};

// Validate critical variables in development mode
if (env.IS_DEV) {
  if (!env.API_URL) {
    console.warn('[Environment] Warning: VITE_API_URL is not set. Defaulting to http://localhost:5000/api/v1');
  }
}

export default env;
