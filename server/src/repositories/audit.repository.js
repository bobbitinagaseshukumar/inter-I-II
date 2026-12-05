import crypto from 'crypto';
import { db } from '../database/index.js';
import { BaseRepository } from './base.repository.js';

/**
 * Centralized Append-Only Audit Repository
 * Writes immutable records carrying actor identity, role, action, module,
 * record ID, previous/new snapshots, IP/User-Agent, X-Request-Id correlation,
 * and SHA-256 tamper-evident hash-chaining across sequential audit_logs entries.
 */
class AuditRepositoryClass extends BaseRepository {
  constructor() {
    super('audit_logs', ['created_at', 'action', 'entity_type', 'module']);
  }

  async record({
    userId = null,
    actorName = 'System',
    actorRole = 'system',
    action,
    module = 'general',
    entityType = 'SYSTEM',
    entityId = null,
    previousValues = null,
    newValues = null,
    reason = null,
    ipAddress = null,
    userAgent = null,
    requestId = null,
    client = null,
  }) {
    const runner = this.resolveRunner(client);
    const safeEntityId = entityId !== null && entityId !== undefined ? String(entityId) : null;

    let prevHash = 'GENESIS';
    try {
      const lastRes = await runner.query(
        `SELECT entry_hash FROM audit_logs WHERE entry_hash IS NOT NULL ORDER BY created_at DESC LIMIT 1`
      );
      if (lastRes.rows[0]?.entry_hash) prevHash = lastRes.rows[0].entry_hash;
    } catch {
      prevHash = 'GENESIS';
    }
    const chainTs = new Date().toISOString();
    const entryHash = crypto
      .createHash('sha256')
      .update(`${prevHash}|${action}|${module}|${entityType}|${safeEntityId || ''}|${userId || ''}|${requestId || ''}|${chainTs}`)
      .digest('hex');

    const tasks = [
      runner
        .query(
          `INSERT INTO audit_logs (
             user_id, actor_role, module, request_id,
             action, entity_type, entity_id,
             ip_address, user_agent, old_values, new_values,
             previous_hash, entry_hash
           ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13) RETURNING id`,
          [
            userId || null,
            actorRole || 'system',
            module,
            requestId || null,
            action,
            entityType,
            safeEntityId,
            ipAddress || null,
            userAgent || null,
            previousValues ? JSON.stringify(previousValues) : null,
            newValues ? JSON.stringify(newValues) : null,
            prevHash,
            entryHash,
          ]
        )
        .catch(() => null),

      runner
        .query(
          `INSERT INTO admin_audit_logs (
             actor_id, actor_name, actor_role, module, request_id,
             action, entity_type, entity_id,
             previous_state, new_state, reason, ip_address
           ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING id`,
          [
            userId || null,
            actorName || 'System',
            actorRole || 'system',
            module,
            requestId || null,
            action,
            entityType,
            safeEntityId,
            previousValues ? JSON.stringify(previousValues) : null,
            newValues ? JSON.stringify(newValues) : null,
            reason || `${module}: ${action}`,
            ipAddress || null,
          ]
        )
        .catch(() => null),
    ];

    const [auditRes] = await Promise.all(tasks);
    return auditRes?.rows?.[0] || null;
  }

  async listRecent({ module = null, role = null, page = 1, limit = 30 } = {}) {
    const conds = ['1=1'];
    const params = [];
    if (module) {
      params.push(module);
      conds.push(`module = $${params.length}`);
    }
    if (role) {
      params.push(role);
      conds.push(`actor_role = $${params.length}`);
    }

    const offset = (Math.max(1, Number(page)) - 1) * Math.min(100, Math.max(1, Number(limit)));
    const safeLimit = Math.min(100, Math.max(1, Number(limit)));

    const res = await db.query(
      `SELECT id, actor_id, actor_name, actor_role, module, request_id,
              action, entity_type, entity_id, previous_state, new_state,
              reason, ip_address, created_at
       FROM admin_audit_logs
       WHERE ${conds.join(' AND ')}
       ORDER BY created_at DESC
       LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      [...params, safeLimit, offset]
    );
    return res.rows;
  }
}

export const AuditRepository = new AuditRepositoryClass();
export default AuditRepository;
