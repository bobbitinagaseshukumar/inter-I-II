import { env } from './env.js';

export const securityConfig = {
  // Body parser size bounds to prevent DoS attacks
  bodyLimits: {
    json: '2mb',
    urlencoded: '2mb',
  },

  // Helmet Security Headers policy
  helmetOptions: {
    contentSecurityPolicy: env.isProduction
      ? {
          directives: {
            defaultSrc: ["'self'"],
            scriptSrc: ["'self'"],
            styleSrc: ["'self'", "'unsafe-inline'"],
            imgSrc: ["'self'", 'data:', 'https:'],
            connectSrc: ["'self'", ...env.ALLOWED_ORIGINS],
            fontSrc: ["'self'", 'https:'],
            objectSrc: ["'none'"],
            mediaSrc: ["'self'", 'https:', 'data:'],
            frameSrc: ["'none'"],
          },
        }
      : false,
    crossOriginEmbedderPolicy: false,
    crossOriginResourcePolicy: { policy: 'cross-origin' },
    dnsPrefetchControl: { allow: false },
    frameguard: { action: 'deny' },
    hidePoweredBy: true,
    hsts: env.isProduction
      ? { maxAge: 31536000, includeSubDomains: true, preload: true }
      : false,
    ieNoOpen: true,
    noSniff: true,
    xssFilter: true,
  },

  // Password & token hashing settings
  bcryptRounds: 10,
};

export default securityConfig;
