import { ApiResponse } from '../utils/apiResponse.js';
import { db } from '../database/index.js';
import { env } from '../config/env.js';

export const getHealth = async (req, res, next) => {
  try {
    const dbHealth = await db.checkHealth();
    const memoryUsage = process.memoryUsage();

    const healthData = {
      status: 'healthy',
      service: 'College Management & Student Portal API',
      version: '1.0.0',
      timestamp: new Date().toISOString(),
      uptimeSeconds: Math.floor(process.uptime()),
      environment: env.NODE_ENV,
      database: dbHealth,
      memory: {
        rssMb: Math.round(memoryUsage.rss / 1024 / 1024),
        heapUsedMb: Math.round(memoryUsage.heapUsed / 1024 / 1024),
      },
    };

    return ApiResponse.success(res, healthData, 'API is operational and healthy', 200);
  } catch (error) {
    next(error);
  }
};
