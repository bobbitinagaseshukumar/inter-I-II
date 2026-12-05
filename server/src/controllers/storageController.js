import { ApiResponse } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { StorageService } from '../services/storage.service.js';

export class StorageController {
  static upload = asyncHandler(async (req, res) => {
    const record = await StorageService.uploadFile(req.body, req.user, {
      requestId: req.id,
      ipAddress: req.ip,
    });
    return ApiResponse.created(res, record, 'File stored and metadata registered cleanly.');
  });

  static list = asyncHandler(async (req, res) => {
    const result = await StorageService.listFiles({
      domain: req.query.domain,
      entityType: req.query.entity_type,
      entityId: req.query.entity_id,
      actor: req.user,
      page: req.query.page,
      limit: req.query.limit,
    });
    return ApiResponse.success(res, result, 'File metadata records retrieved.');
  });

  static getOne = asyncHandler(async (req, res) => {
    const file = await StorageService.getFileById(req.params.id, req.user, {
      requestId: req.id,
      ipAddress: req.ip,
    });
    return ApiResponse.success(res, file, 'File metadata retrieved.');
  });

  static archive = asyncHandler(async (req, res) => {
    const file = await StorageService.archiveFile(req.params.id, req.user, {
      requestId: req.id,
      ipAddress: req.ip,
    });
    return ApiResponse.success(res, file, 'File archived cleanly.');
  });
}

export default StorageController;
