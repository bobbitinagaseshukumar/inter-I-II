import { PortalDesignService } from '../services/portalDesign.service.js';
import { ApiResponse } from '../utils/apiResponse.js';

export const getPortalDesignSettings = async (req, res, next) => {
  try {
    const settings = await PortalDesignService.getSettings();
    return ApiResponse.success(res, settings, 'Portal design settings retrieved successfully');
  } catch (err) {
    next(err);
  }
};

export const updatePortalDesignSettings = async (req, res, next) => {
  try {
    const updated = await PortalDesignService.updateSettings(req.body);
    return ApiResponse.success(res, updated, 'Portal design settings saved and published successfully');
  } catch (err) {
    next(err);
  }
};

export const resetPortalDesignSettings = async (req, res, next) => {
  try {
    const reset = await PortalDesignService.resetSettings();
    return ApiResponse.success(res, reset, 'Portal design restored to default settings');
  } catch (err) {
    next(err);
  }
};
