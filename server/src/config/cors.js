import { env } from './env.js';

export const corsOptions = {
  origin: (origin, callback) => {
    // Allow non-browser requests (e.g. mobile apps, curl, server-to-server)
    if (!origin) return callback(null, true);

    if (env.isDevelopment) {
      // In development, accept localhost and configured origins
      return callback(null, true);
    }

    // In production, strictly match against allowed origins whitelist
    const isAllowed = env.ALLOWED_ORIGINS.some((allowed) => {
      if (allowed === '*' || allowed === origin) return true;
      // Support subdomain wildcards (e.g., https://*.vercel.app)
      if (allowed.startsWith('*.')) {
        const rootDomain = allowed.slice(2);
        return origin.endsWith(rootDomain);
      }
      return false;
    });

    if (isAllowed) {
      callback(null, true);
    } else {
      callback(new Error(`CORS blocked: Origin '${origin}' is not authorized.`));
    }
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'X-Request-Id', 'If-None-Match', 'X-Session-Hash'],
  exposedHeaders: ['X-Request-Id', 'Set-Cookie', 'ETag', 'X-Content-Version'],
  maxAge: 86400, // Preflight result cached for 24 hours
};

export default corsOptions;
