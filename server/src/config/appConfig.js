import { env } from './env.js';

export const appConfig = {
  name: 'college-management-system',
  displayName: 'College Management & Student Portal System',
  version: '1.0.0',
  apiPrefix: env.API_PREFIX,
  port: env.PORT,
  environment: env.NODE_ENV,
  security: {
    bcryptRounds: 10,
    jwtExpiresIn: env.JWT_EXPIRES_IN,
    jwtRefreshExpiresIn: env.JWT_REFRESH_EXPIRES_IN,
  },
  rateLimits: {
    generalWindowMs: 15 * 60 * 1000,
    generalMax: 300,
    authMax: 10,
  },
};

export default appConfig;
