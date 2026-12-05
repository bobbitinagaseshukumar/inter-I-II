import { db } from '../database/index.js';
import { BaseRepository } from './base.repository.js';

/**
 * Object Storage File Metadata Repository
 * Ensures binary files stay in external object storage while PostgreSQL tracks
 * validated references, SHA-256 checksums, access levels, and soft deletion.
 */
class FileMetadataRepositoryClass extends BaseRepository {
  constructor() {
    super('file_metadata', ['created_at', 'original_filename', 'file_size_bytes']);
  }

  async createRecord(data, client = null) {
    const runner = this.resolveRunner(client);
    const res = await runner.query(
      `INSERT INTO file_metadata (
         bucket_name, storage_key, public_url, original_filename, mime_type,
         file_size_bytes, checksum_sha256, domain, entity_type, entity_id,
         access_level, uploaded_by, signature_verified, scan_status, data_classification
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)
       RETURNING *`,
      [
        data.bucket_name,
        data.storage_key,
        data.public_url,
        data.original_filename,
        data.mime_type,
        data.file_size_bytes || 0,
        data.checksum_sha256 || null,
        data.domain || 'general',
        data.entity_type || null,
        data.entity_id ? String(data.entity_id) : null,
        data.access_level || 'authenticated',
        data.uploaded_by || null,
        Boolean(data.signature_verified),
        data.scan_status || 'not_scanned',
        data.data_classification || 'confidential',
      ]
    );
    return res.rows[0];
  }

  async listByDomain({ domain = null, entityType = null, entityId = null, actor = null, page = 1, limit = 30 } = {}) {
    const conds = ['is_deleted = FALSE'];
    const params = [];
    const actorRole = String(actor?.role || '').toLowerCase();
    const isPrivileged = ['chairman', 'super_admin', 'principal', 'admin_staff', 'accountant'].includes(actorRole);

    if (actor && !isPrivileged) {
      params.push(actor.id || actor.userId || null);
      conds.push(`(access_level = 'public' OR uploaded_by = $${params.length})`);
    }
    if (domain) {
      params.push(domain);
      conds.push(`domain = $${params.length}`);
    }
    if (entityType) {
      params.push(entityType);
      conds.push(`entity_type = $${params.length}`);
    }
    if (entityId) {
      params.push(String(entityId));
      conds.push(`entity_id = $${params.length}`);
    }

    return this.paginate({
      whereSql: conds.join(' AND '),
      params,
      page,
      limit,
      sortBy: 'created_at',
      sortOrder: 'DESC',
    });
  }

  async softDelete(id, client = null) {
    const runner = this.resolveRunner(client);
    const res = await runner.query(
      `UPDATE file_metadata
       SET is_deleted = TRUE, status = 'archived', updated_at = CURRENT_TIMESTAMP
       WHERE id = $1 RETURNING *`,
      [id]
    );
    return res.rows[0] || null;
  }
}

export const FileMetadataRepository = new FileMetadataRepositoryClass();
export default FileMetadataRepository;
