import { env } from '../config/env.js';
import { appConfig } from '../config/appConfig.js';
import { checkDatabaseHealth } from '../database/health.js';

export const healthService = {
  /**
   * Evaluates overall backend operational health.
   */
  getSystemHealth: async () => {
    const memory = process.memoryUsage();
    const dbHealth = await checkDatabaseHealth();

    const healthReport = {
      status: 'healthy',
      service: appConfig.displayName || 'College Management & Student Portal API',
      version: appConfig.version || '1.0.0',
      timestamp: new Date().toISOString(),
      uptimeSeconds: Math.floor(process.uptime()),
      environment: env.NODE_ENV,
      database: dbHealth,
      memory: {
        rssMb: Math.round(memory.rss / 1024 / 1024),
        heapUsedMb: Math.round(memory.heapUsed / 1024 / 1024),
        heapTotalMb: Math.round(memory.heapTotal / 1024 / 1024),
      },
    };

    return healthReport;
  },
};

export default healthService;
