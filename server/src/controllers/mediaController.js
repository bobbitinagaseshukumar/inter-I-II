import { ApiResponse } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { MediaLibraryService } from '../services/mediaLibrary.service.js';

export class MediaController {
  static serveFile = asyncHandler(async (req, res) => {
    const storageKey = req.params[0] || req.params.key || '';
    const { buffer, contentType, isPublic } = await MediaLibraryService.serveMediaObject(storageKey, {
      exp: req.query.exp,
      sig: req.query.sig,
      user: req.user || null,
    });
    res.setHeader('Content-Type', contentType);
    if (isPublic) {
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    } else {
      res.setHeader('Cache-Control', 'private, no-store, max-age=0');
    }
    return res.status(200).send(buffer);
  });

  static getOverview = asyncHandler(async (req, res) => {
    const data = await MediaLibraryService.getOverview();
    return ApiResponse.success(res, data, 'Media library overview loaded');
  });

  static getStorageUsage = asyncHandler(async (req, res) => {
    const data = await MediaLibraryService.getStorageUsage();
    return ApiResponse.success(res, data, 'Media storage usage retrieved');
  });

  static getSettings = asyncHandler(async (req, res) => {
    const data = await MediaLibraryService.getSettings();
    return ApiResponse.success(res, data, 'Media settings retrieved');
  });

  static updateSettings = asyncHandler(async (req, res) => {
    const data = await MediaLibraryService.updateSettings(req.body, req.user);
    return ApiResponse.success(res, data, 'Media settings updated');
  });

  static listCategories = asyncHandler(async (req, res) => {
    const data = await MediaLibraryService.listCategories();
    return ApiResponse.success(res, data, 'Media categories retrieved');
  });

  static createCategory = asyncHandler(async (req, res) => {
    const data = await MediaLibraryService.createCategory(req.body, req.user);
    return ApiResponse.created(res, data, 'Media category created');
  });

  static deleteCategory = asyncHandler(async (req, res) => {
    const data = await MediaLibraryService.deleteCategory(req.params.id, req.user);
    return ApiResponse.success(res, data, 'Media category deleted');
  });

  static createUploadRequest = asyncHandler(async (req, res) => {
    const data = await MediaLibraryService.createUploadRequest(req.body, req.user);
    return ApiResponse.success(res, data, 'Upload request validated');
  });

  static uploadMedia = asyncHandler(async (req, res) => {
    const data = await MediaLibraryService.uploadMedia(req.body, req.user);
    return ApiResponse.created(res, data, 'Image validated, processed with variants, and stored');
  });

  static uploadRawBinary = asyncHandler(async (req, res) => {
    const buffer = Buffer.isBuffer(req.body) ? req.body : Buffer.from([]);
    const data = await MediaLibraryService.uploadMedia(
      {
        buffer,
        original_filename: req.headers['x-file-name'] || 'upload.png',
        mime_type: req.headers['content-type']?.split(';')[0] || 'image/png',
        title: req.headers['x-media-title'] ? decodeURIComponent(String(req.headers['x-media-title'])) : undefined,
        alt_text: req.headers['x-media-alt'] ? decodeURIComponent(String(req.headers['x-media-alt'])) : undefined,
        category: req.headers['x-media-category'] ? decodeURIComponent(String(req.headers['x-media-category'])) : 'Hero & Banners',
        access_scope: req.headers['x-media-scope'] === 'private' ? 'private' : 'public',
        allow_duplicate: req.headers['x-allow-duplicate'] === 'true',
      },
      req.user
    );
    return ApiResponse.created(res, data, 'Binary image uploaded and variants generated');
  });

  static listMedia = asyncHandler(async (req, res) => {
    const data = await MediaLibraryService.listMedia(req.query);
    return ApiResponse.success(res, data, 'Media assets retrieved');
  });

  static getMediaDetails = asyncHandler(async (req, res) => {
    const data = await MediaLibraryService.getMediaDetails(req.params.id);
    return ApiResponse.success(res, data, 'Media details loaded');
  });

  static updateMetadata = asyncHandler(async (req, res) => {
    const data = await MediaLibraryService.updateMediaMetadata(req.params.id, req.body, req.user);
    return ApiResponse.success(res, data, 'Media metadata updated');
  });

  static generateCropPreview = asyncHandler(async (req, res) => {
    const data = await MediaLibraryService.generateCropPreview(req.params.id, req.body?.transformation || req.body);
    return ApiResponse.success(res, data, 'Crop preview generated');
  });

  static transformMedia = asyncHandler(async (req, res) => {
    const data = await MediaLibraryService.transformMediaAsset(
      req.params.id,
      {
        transformation: req.body?.transformation || {},
        mode: req.body?.mode || 'new_version',
        save_note: req.body?.save_note || '',
      },
      req.user
    );
    return ApiResponse.success(res, data, 'Image transformed and new responsive variants generated');
  });

  static restoreVersion = asyncHandler(async (req, res) => {
    const data = await MediaLibraryService.restoreVersion(req.params.id, req.params.versionId, req.user);
    return ApiResponse.success(res, data, 'Media version restored');
  });

  static deleteMedia = asyncHandler(async (req, res) => {
    const data = await MediaLibraryService.safeDeleteMedia(
      req.params.id,
      {
        force: req.query.force === 'true' || Boolean(req.body?.force),
        replacementMediaId: req.body?.replacementMediaId || null,
      },
      req.user
    );
    return ApiResponse.success(res, data, 'Media asset deleted safely');
  });

  static replaceHomepageMedia = asyncHandler(async (req, res) => {
    const data = await MediaLibraryService.replaceHomepageMedia(req.body, req.user);
    return ApiResponse.success(res, data, 'Homepage image updated cleanly');
  });

  static listFailedUploads = asyncHandler(async (req, res) => {
    const data = await MediaLibraryService.listFailedUploads();
    return ApiResponse.success(res, data, 'Failed media uploads loaded');
  });

  static cleanupFailedUpload = asyncHandler(async (req, res) => {
    const data = await MediaLibraryService.cleanupFailedUpload(req.params.jobId, req.user);
    return ApiResponse.success(res, data, 'Failed upload record cleaned up');
  });

  static listActivityLogs = asyncHandler(async (req, res) => {
    const data = await MediaLibraryService.listActivityLogs(req.query.limit);
    return ApiResponse.success(res, data, 'Media activity logs retrieved');
  });

  static listReplacementHistory = asyncHandler(async (req, res) => {
    const data = await MediaLibraryService.listReplacementHistory(req.query.limit);
    return ApiResponse.success(res, data, 'Image replacement history retrieved');
  });
}

export default MediaController;
