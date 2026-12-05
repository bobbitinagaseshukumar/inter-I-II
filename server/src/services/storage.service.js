import crypto from 'crypto';
import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';
import { createClient } from '@supabase/supabase-js';
import { env } from '../config/env.js';
import { db } from '../database/index.js';
import { ApiError } from '../utils/apiError.js';
import { FileMetadataRepository, AuditRepository } from '../repositories/index.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DEFAULT_MEDIA_STORAGE_DIR = path.resolve(__dirname, '../../storage/media');

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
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

const ALLOWED_EXTENSIONS = new Set([
  '.jpg', '.jpeg', '.png', '.webp', '.gif', '.pdf', '.doc', '.docx',
  '.ppt', '.pptx', '.xls', '.xlsx', '.zip', '.mp4', '.webm', '.csv', '.txt',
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
 * Validates binary magic-byte signatures so forged browser MIME headers
 * (e.g., executable PE/ELF or HTML script disguised as image/jpeg) are rejected.
 */
function verifyBufferMagicBytes(buffer, mimeType) {
  if (!buffer || buffer.length < 4) {
    if (mimeType.startsWith('text/')) return true;
    return false;
  }
  const hex4 = buffer.subarray(0, 4).toString('hex').toLowerCase();
  const ascii4 = buffer.subarray(0, 4).toString('ascii');

  if (mimeType === 'image/png') return hex4 === '89504e47';
  if (mimeType === 'image/jpeg') return hex4.startsWith('ffd8ff');
  if (mimeType === 'image/gif') return ascii4 === 'GIF8';
  if (mimeType === 'image/webp') return ascii4 === 'RIFF' && buffer.subarray(8, 12).toString('ascii') === 'WEBP';
  if (mimeType === 'image/avif') {
    const ftyp = buffer.subarray(4, 12).toString('ascii');
    return ftyp.startsWith('ftypavif') || ftyp.startsWith('ftypavis') || ftyp.startsWith('ftypmif1');
  }
  if (mimeType === 'application/pdf') return buffer.subarray(0, 5).toString('ascii') === '%PDF-';
  if (
    mimeType.includes('zip') ||
    mimeType.includes('openxmlformats')
  ) {
    return hex4 === '504b0304' || hex4 === '504b0506' || hex4 === '504b0708';
  }
  if (mimeType === 'application/msword' || mimeType === 'application/vnd.ms-excel' || mimeType === 'application/vnd.ms-powerpoint') {
    return hex4 === 'd0cf11e0';
  }
  if (mimeType === 'video/mp4') return buffer.subarray(4, 8).toString('ascii') === 'ftyp';
  if (mimeType === 'video/webm') return hex4 === '1a45dfa3';
  if (mimeType.startsWith('text/')) {
    const sample = buffer.subarray(0, 512).toString('utf8').toLowerCase();
    return !sample.includes('<script') && !buffer.includes(0);
  }
  return false;
}

/**
 * Centralized Hardened Object Storage Service
 * Enforces extension + MIME allowlists, binary magic-byte inspection, randomized storage keys,
 * private storage for non-public domains, short-lived signed download URLs, and access auditing.
 */
export class StorageService {
  static validateMimeAndSize(mimeType, byteSize, originalFilename = '') {
    if (!ALLOWED_MIME_TYPES.has(mimeType)) {
      throw ApiError.badRequest(
        `Unsupported file type '${mimeType}'. Potentially dangerous formats (such as SVG or executables) are blocked.`,
        'INVALID_FILE_TYPE'
      );
    }
    if (originalFilename) {
      const ext = path.extname(String(originalFilename)).toLowerCase();
      if (ext && !ALLOWED_EXTENSIONS.has(ext)) {
        throw ApiError.badRequest(`Disallowed file extension '${ext}'.`, 'INVALID_FILE_EXTENSION');
      }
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
      access_level = 'restricted',
      data_classification = null,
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
    this.validateMimeAndSize(mime_type, fileSize, cleanName);

    let signatureVerified = false;
    if (buffer) {
      signatureVerified = verifyBufferMagicBytes(buffer, mime_type);
      if (!signatureVerified) {
        throw ApiError.badRequest(
          'Binary file signature does not match declared content type.',
          'FILE_SIGNATURE_MISMATCH'
        );
      }
    }

    const checksum = buffer
      ? crypto.createHash('sha256').update(buffer).digest('hex')
      : crypto.createHash('sha256').update(String(external_url || cleanName)).digest('hex');

    const randomNonce = crypto.randomBytes(8).toString('hex');
    const storageKey = `${domain}/${new Date().getFullYear()}/${Date.now()}-${randomNonce}-${checksum.slice(0, 10)}-${cleanName}`;
    const bucketName = env.STORAGE_BUCKET || 'college-assets';

    // Never assign public URLs automatically to non-public domains
    const normalizedAccess = domain === 'public_cms' && access_level === 'public' ? 'public' : (access_level === 'public' ? 'authenticated' : access_level);
    const classification = data_classification || (normalizedAccess === 'public' ? 'public' : 'confidential');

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
      if (normalizedAccess === 'public') {
        const { data } = sb.storage.from(bucketName).getPublicUrl(storageKey);
        finalUrl = data?.publicUrl || external_url || `object://${bucketName}/${storageKey}`;
      } else {
        // Short-lived 300-second signed URL per security policy
        const { data } = sb.storage.from(bucketName).createSignedUrl(storageKey, 300);
        finalUrl = data?.signedUrl || `private-object://${bucketName}/${storageKey}`;
      }
    } else if (!finalUrl) {
      finalUrl = `private-storage://${bucketName}/${storageKey}`;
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
      access_level: normalizedAccess,
      uploaded_by: actor?.userId || actor?.id || null,
      signature_verified: signatureVerified,
      scan_status: buffer ? 'clean_signature' : 'malware_scanner_unconfigured',
      data_classification: classification,
    });

    await AuditRepository.record({
      userId: actor?.userId || actor?.id,
      actorName: actor?.name || actor?.email,
      actorRole: actor?.role,
      action: 'FILE_UPLOADED',
      module: 'storage',
      entityType: 'FILE_METADATA',
      entityId: record.id,
      newValues: { storage_key: storageKey, mime_type, domain, access_level: normalizedAccess, signatureVerified },
      requestId: meta.requestId,
      ipAddress: meta.ipAddress,
    });

    return record;
  }

  static async getFileById(id, reqUser, meta = {}) {
    const file = await FileMetadataRepository.findById(id);
    if (!file || file.is_deleted) {
      throw ApiError.notFound('File record not found.');
    }

    const role = String(reqUser?.role || '').toLowerCase();
    const userId = reqUser?.userId || reqUser?.id;
    const isPrivileged = ['chairman', 'super_admin', 'principal', 'accountant', 'admin_staff'].includes(role);
    const isOwner = userId && String(userId) === String(file.uploaded_by);

    let allowed = file.access_level === 'public' || isPrivileged || isOwner;
    if (file.access_level === 'restricted' && !isPrivileged && !isOwner) {
      allowed = false;
    }

    await db.query(
      `INSERT INTO data_access_events (user_id, actor_role, action, resource_type, resource_id, classification, result, request_id, ip_address, scope_info)
       VALUES ($1,$2,'FILE_ACCESS','file_metadata',$3,$4,$5,$6,$7,$8)`,
      [
        userId || null,
        role || 'unknown',
        String(file.id),
        file.data_classification || 'confidential',
        allowed ? 'allowed' : 'denied',
        meta.requestId || null,
        meta.ipAddress || null,
        JSON.stringify({ domain: file.domain, access_level: file.access_level }),
      ]
    ).catch(() => {});

    if (!allowed) {
      throw ApiError.forbidden('You do not have permission to access this protected document.', 'DOCUMENT_ACCESS_DENIED');
    }

    // Issue fresh short-lived signed URL (300s) when external bucket is configured
    const sb = getSupabaseClient();
    if (sb && file.access_level !== 'public' && file.storage_key) {
      const { data } = await sb.storage.from(file.bucket_name).createSignedUrl(file.storage_key, 300);
      if (data?.signedUrl) {
        return { ...file, signed_download_url: data.signedUrl, expires_in_seconds: 300 };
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
      userId: actor?.userId || actor?.id,
      actorName: actor?.name || actor?.email,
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

  // =========================================================================
  // WEBSITE MEDIA OBJECT STORAGE ADAPTER (NO SUPABASE STORAGE USED)
  // =========================================================================

  static getMediaStorageRoot() {
    return process.env.MEDIA_STORAGE_DIR
      ? path.resolve(process.env.MEDIA_STORAGE_DIR)
      : DEFAULT_MEDIA_STORAGE_DIR;
  }

  static getStorageEnvironmentInfo() {
    const s3Configured = Boolean(process.env.S3_BUCKET && process.env.S3_ACCESS_KEY_ID && process.env.S3_SECRET_ACCESS_KEY);
    const persistentDiskMounted = Boolean(process.env.MEDIA_STORAGE_DIR);
    return {
      provider: s3Configured ? 's3_compatible' : persistentDiskMounted ? 'persistent_disk' : 'local_disk',
      bucket: env.STORAGE_BUCKET || 'college-assets',
      storageRoot: this.getMediaStorageRoot(),
      permanentInProduction: s3Configured || persistentDiskMounted,
      deploymentRequirement: s3Configured || persistentDiskMounted
        ? 'Persistent storage path/bucket configured.'
        : 'Render container disk is ephemeral across deploys. Mount a Render Persistent Disk (MEDIA_STORAGE_DIR) or configure S3-compatible bucket env vars for permanent retention in production.',
    };
  }

  static resolveSafeStoragePath(storageKey) {
    const root = this.getMediaStorageRoot();
    const cleaned = String(storageKey || '').replace(/^\/+/, '').replace(/\\/g, '/');
    if (!cleaned || cleaned.includes('..')) {
      throw ApiError.badRequest('Invalid storage key', 'INVALID_STORAGE_KEY');
    }
    const resolved = path.resolve(root, cleaned);
    if (!resolved.startsWith(root)) {
      throw ApiError.badRequest('Path traversal blocked', 'INVALID_STORAGE_KEY');
    }
    return resolved;
  }

  static async writeMediaObject(storageKey, buffer) {
    const fullPath = this.resolveSafeStoragePath(storageKey);
    await fs.mkdir(path.dirname(fullPath), { recursive: true });
    await fs.writeFile(fullPath, buffer);
    return { storageKey, byteSize: buffer.length };
  }

  static async readMediaObject(storageKey) {
    const fullPath = this.resolveSafeStoragePath(storageKey);
    try {
      return await fs.readFile(fullPath);
    } catch {
      return null;
    }
  }

  static async mediaObjectExists(storageKey) {
    if (!storageKey) return false;
    try {
      const fullPath = this.resolveSafeStoragePath(storageKey);
      const st = await fs.stat(fullPath);
      return st.isFile() && st.size > 0;
    } catch {
      return false;
    }
  }

  static async deleteMediaObject(storageKey) {
    if (!storageKey) return false;
    try {
      const fullPath = this.resolveSafeStoragePath(storageKey);
      await fs.unlink(fullPath);
      return true;
    } catch {
      return false;
    }
  }

  static verifyImageMagicBytes(buffer, mimeType) {
    return verifyBufferMagicBytes(buffer, mimeType);
  }

  static sanitizeSvgBuffer(buffer) {
    const raw = buffer.toString('utf8');
    if (!/<svg[\s>]/i.test(raw)) {
      throw ApiError.badRequest('Invalid SVG markup: missing <svg> root element.', 'INVALID_SVG_CONTENT');
    }
    if (/<\s*(script|foreignObject|iframe|object|embed|applet|meta|link|base)\b/i.test(raw)) {
      throw ApiError.badRequest('SVG contains disallowed active/executable tags.', 'UNSAFE_SVG_BLOCKED');
    }
    if (/\son[a-z]+\s*=/i.test(raw) || /(?:javascript|vbscript|data\s*:\s*text\/html):/i.test(raw)) {
      throw ApiError.badRequest('SVG contains disallowed inline handlers or script URIs.', 'UNSAFE_SVG_BLOCKED');
    }
    return Buffer.from(raw.replace(/<\?xml-stylesheet[\s\S]*?\?>/gi, '').trim(), 'utf8');
  }

  static signPrivateMediaUrl(storageKey, ttlSeconds = 300) {
    const exp = Math.floor(Date.now() / 1000) + ttlSeconds;
    const sig = crypto
      .createHmac('sha256', env.JWT_SECRET)
      .update(`${storageKey}:${exp}`)
      .digest('hex');
    return `/api/v1/media/serve/${encodeURIComponent(storageKey)}?exp=${exp}&sig=${sig}`;
  }

  static verifySignedMediaUrl(storageKey, exp, sig) {
    const expNum = Number(exp);
    if (!expNum || !sig || expNum < Math.floor(Date.now() / 1000)) return false;
    const expected = crypto
      .createHmac('sha256', env.JWT_SECRET)
      .update(`${storageKey}:${expNum}`)
      .digest('hex');
    try {
      return crypto.timingSafeEqual(Buffer.from(String(sig)), Buffer.from(expected));
    } catch {
      return false;
    }
  }
}

export default StorageService;
