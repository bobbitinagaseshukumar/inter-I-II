import { db } from '../database/index.js';

/**
 * Base Repository enforcing parameterized queries, selective projection,
 * whitelisted server-side sorting, pagination, and soft-archival semantics.
 */
export class BaseRepository {
  constructor(tableName, allowedSortColumns = ['created_at', 'id']) {
    this.tableName = tableName;
    this.allowedSortColumns = new Set(allowedSortColumns);
  }

  resolveRunner(client = null) {
    return client || db;
  }

  buildSortClause(sortBy = 'created_at', sortOrder = 'DESC', fallback = 'created_at DESC') {
    const col = this.allowedSortColumns.has(sortBy) ? sortBy : null;
    if (!col) return fallback;
    const dir = String(sortOrder).toUpperCase() === 'ASC' ? 'ASC' : 'DESC';
    return `${col} ${dir}`;
  }

  async paginate({
    columns = '*',
    whereSql = '1=1',
    params = [],
    page = 1,
    limit = 25,
    sortBy = 'created_at',
    sortOrder = 'DESC',
    client = null,
  } = {}) {
    const runner = this.resolveRunner(client);
    const safePage = Math.max(1, parseInt(page, 10) || 1);
    const safeLimit = Math.min(200, Math.max(1, parseInt(limit, 10) || 25));
    const offset = (safePage - 1) * safeLimit;
    const orderSql = this.buildSortClause(sortBy, sortOrder);

    const [rowsRes, countRes] = await Promise.all([
      runner.query(
        `SELECT ${columns} FROM ${this.tableName} WHERE ${whereSql} ORDER BY ${orderSql} LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
        [...params, safeLimit, offset]
      ),
      runner.query(
        `SELECT COUNT(*)::int AS total FROM ${this.tableName} WHERE ${whereSql}`,
        params
      ),
    ]);

    const total = countRes.rows[0]?.total || 0;
    return {
      rows: rowsRes.rows,
      pagination: {
        page: safePage,
        limit: safeLimit,
        total,
        totalPages: Math.max(1, Math.ceil(total / safeLimit)),
      },
    };
  }

  async findById(id, columns = '*', client = null) {
    const runner = this.resolveRunner(client);
    const res = await runner.query(
      `SELECT ${columns} FROM ${this.tableName} WHERE id = $1 LIMIT 1`,
      [id]
    );
    return res.rows[0] || null;
  }

  async softArchive(id, client = null) {
    const runner = this.resolveRunner(client);
    const res = await runner.query(
      `UPDATE ${this.tableName}
       SET status = 'archived', is_active = FALSE, updated_at = CURRENT_TIMESTAMP
       WHERE id = $1 RETURNING *`,
      [id]
    );
    return res.rows[0] || null;
  }
}

export default BaseRepository;
