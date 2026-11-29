import { ApiResponse } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { healthService } from '../services/health.service.js';

/**
 * Health check controller.
 * GET /api/v1/health
 */
export const getHealth = asyncHandler(async (req, res) => {
  const healthData = await healthService.getSystemHealth();
  return ApiResponse.success(res, healthData, 'API is operational and healthy', 200);
});

export const healthController = {
  getHealth,
};

export default healthController;
