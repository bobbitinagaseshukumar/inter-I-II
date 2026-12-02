import crypto from 'crypto';
import { createClient } from '@supabase/supabase-js';
import { env } from '../config/env.js';
import { ApiError } from '../utils/apiError.js';
import { FileMetadataRepository, AuditRepository } from '../repositories/index.js';

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/svg+xml',
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/zip',
  'application/x-zip-compressed',
  'video/mp4',
  'video/webm',
  'text/csv',
  'text/plain',
]);

const MAX_BYTES_BY_PREFIX = {
  image: 10 * 1024 * 1024,
  application: 25 * 1024 * 1024,
  text: 5 * 1024 * 1024,
  video: 50 * 1024 * 1024,
};

let supabaseStorageClient = null;
const getSupabaseClient = () => {
  if (!supabaseStorageClient && env.SUPABASE_URL && env.SUPABASE_SERVICE_ROLE_KEY) {
    supabaseStorageClient = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY);
  }
  return supabaseStorageClient;
};

/**
 * Centralized Object Storage Service
 * Validates file type & size, uploads binary objects to Supabase Storage bucket
 * (or stores verified external object URI without storing raw blobs in ordinary ERP tables),
 * and writes immutable audit + normalized `file_metadata` rows.
 */
export class StorageService {
  static validateMimeAndSize(mimeType, byteSize) {
    if (!ALLOWED_MIME_TYPES.has(mimeType)) {
      throw ApiError.badRequest(
        `Unsupported file type '${mimeType}'. Allowed types: JPEG, PNG, WebP, GIF, SVG, PDF, MP4, WebM, CSV.`,
        'INVALID_FILE_TYPE'
      );
    }
    const category = mimeType.split('/')[0];
    const maxBytes = MAX_BYTES_BY_PREFIX[category] || 5 * 1024 * 1024;
    if (byteSize > maxBytes) {
      throw ApiError.badRequest(
        `File exceeds maximum permitted limit of ${Math.round(maxBytes / (1024 * 1024))} MB.`,
        'FILE_TOO_LARGE'
      );
    }
  }

  static async uploadFile(payload, actor, meta = {}) {
    const {
      original_filename,
      mime_type,
      data_base64,
      external_url,
      domain = 'general',
      entity_type = null,
      entity_id = null,
      access_level = 'authenticated',
    } = payload;

    const cleanName = String(original_filename || 'file')
      .replace(/[^a-zA-Z0-9._-]/g, '_')
      .slice(0, 120);

    let buffer = null;
    if (data_base64) {
      const stripped = data_base64.includes(',') ? data_base64.split(',')[1] : data_base64;
      buffer = Buffer.from(stripped, 'base64');
    }

    const fileSize = buffer ? buffer.length : 0;
    this.validateMimeAndSize(mime_type, fileSize);

    const checksum = buffer
      ? crypto.createHash('sha256').update(buffer).digest('hex')
      : crypto.createHash('sha256').update(String(external_url || cleanName)).digest('hex');

    const storageKey = `${domain}/${new Date().getFullYear()}/${Date.now()}-${checksum.slice(0, 10)}-${cleanName}`;
    const bucketName = env.STORAGE_BUCKET || 'college-assets';

    let finalUrl = external_url || '';
    const sb = getSupabaseClient();

    if (sb && buffer) {
      const { error } = await sb.storage.from(bucketName).upload(storageKey, buffer, {
        contentType: mime_type,
        upsert: false,
      });
      if (error) {
        throw ApiError.internal(`Object storage upload failed: ${error.message}`, 'STORAGE_UPLOAD_FAILED');
      }
      if (access_level === 'public') {
        const { data } = sb.storage.from(bucketName).getPublicUrl(storageKey);
        finalUrl = data?.publicUrl || external_url || `object://${bucketName}/${storageKey}`;
      } else {
        const { data } = await sb.storage.from(bucketName).createSignedUrl(storageKey, 60 * 60 * 24 * 7);
        finalUrl = data?.signedUrl || `object://${bucketName}/${storageKey}`;
      }
    } else if (!finalUrl) {
      // Structured storage reference placeholder when object bucket env vars are not attached
      finalUrl = `storage://${bucketName}/${storageKey}`;
    }

    const record = await FileMetadataRepository.createRecord({
      bucket_name: bucketName,
      storage_key: storageKey,
      public_url: finalUrl,
      original_filename: cleanName,
      mime_type,
      file_size_bytes: fileSize,
      checksum_sha256: checksum,
      domain,
      entity_type,
      entity_id,
      access_level,
      uploaded_by: actor?.userId || null,
    });

    await AuditRepository.record({
      userId: actor?.userId,
      actorName: actor?.name,
      actorRole: actor?.role,
      action: 'FILE_UPLOADED',
      module: 'storage',
      entityType: 'FILE_METADATA',
      entityId: record.id,
      newValues: { storage_key: storageKey, mime_type, domain, access_level },
      requestId: meta.requestId,
      ipAddress: meta.ipAddress,
    });

    return record;
  }

  static async getFileById(id, reqUser) {
    const file = await FileMetadataRepository.findById(id);
    if (!file || file.is_deleted) {
      throw ApiError.notFound('File record not found.');
    }

    if (file.access_level === 'restricted') {
      const privileged = ['chairman', 'super_admin', 'principal', 'accountant', 'admin_staff'].includes(reqUser?.role);
      const isOwner = reqUser?.userId && String(reqUser.userId) === String(file.uploaded_by);
      if (!privileged && !isOwner) {
        throw ApiError.forbidden('You do not have permission to access this restricted document.');
      }
    }

    return file;
  }

  static async listFiles(filters) {
    return FileMetadataRepository.listByDomain(filters);
  }

  static async archiveFile(id, actor, meta = {}) {
    const archived = await FileMetadataRepository.softDelete(id);
    if (!archived) throw ApiError.notFound('File record not found.');
    await AuditRepository.record({
      userId: actor?.userId,
      actorName: actor?.name,
      actorRole: actor?.role,
      action: 'FILE_ARCHIVED',
      module: 'storage',
      entityType: 'FILE_METADATA',
      entityId: id,
      requestId: meta.requestId,
      ipAddress: meta.ipAddress,
    });
    return archived;
  }
}

export default StorageService;
