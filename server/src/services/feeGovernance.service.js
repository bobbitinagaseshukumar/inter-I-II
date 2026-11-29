import { db } from '../database/index.js';
import { ApiError } from '../utils/apiError.js';
import { SuperadminService } from './superadmin.service.js';

export class FeeGovernanceService {
  /**
   * List all fee structures with branch, year and active version
   */
  static async listFeeStructures() {
    const [structuresRes, headsRes, versionsRes] = await Promise.all([
      db.query(`
        SELECT 
          fs.id, fs.name, fs.code, fs.academic_year_id, fs.branch_id, fs.year_id,
          fs.total_amount, fs.is_active, fs.installment_plan_type,
          b.name as branch_name, b.code as branch_code,
          y.name as year_name,
          ay.name as academic_year_name,
          (SELECT COUNT(*) FROM fee_structure_versions fsv WHERE fsv.fee_structure_id = fs.id) as version_count,
          (SELECT fsv.version_number FROM fee_structure_versions fsv WHERE fsv.fee_structure_id = fs.id AND fsv.status = 'published' ORDER BY fsv.version_number DESC LIMIT 1) as published_version
        FROM fee_structures fs
        LEFT JOIN branches b ON fs.branch_id = b.id
        LEFT JOIN years y ON fs.year_id = y.id
        LEFT JOIN academic_years ay ON fs.academic_year_id = ay.id
        ORDER BY fs.id ASC
      `),
      db.query(`SELECT * FROM fee_heads WHERE is_active = TRUE ORDER BY id ASC`),
      db.query(`
        SELECT fsv.*, u.email as creator_email
        FROM fee_structure_versions fsv
        LEFT JOIN users u ON fsv.created_by = u.id
        ORDER BY fsv.created_at DESC
        LIMIT 50
      `),
    ]);

    if (structuresRes.rows.length === 0) {
      await db.query(`
        INSERT INTO fee_structures (academic_year_id, branch_id, year_id, name, code, total_amount, description, installments_allowed, is_active)
        VALUES
        (1, 1, 1, 'MPC General Annual Fee Structure 2026–27', 'FS-MPC-Y1', 55000.00, 'Comprehensive annual tuition, laboratory, library and examination fee for MPC Stream.', 3, TRUE),
        (1, 2, 1, 'BiPC General Annual Fee Structure 2026–27', 'FS-BIPC-Y1', 58000.00, 'Annual academic instruction, biology dissection and chemistry lab consumables for BiPC Stream.', 3, TRUE),
        (1, 3, 1, 'MA / CEC General Annual Fee Structure 2026–27', 'FS-MA-Y1', 45000.00, 'Curriculum, computer accounting software lab and legal studies fee for MA Stream.', 3, TRUE)
        ON CONFLICT (academic_year_id, branch_id, year_id, name) DO NOTHING
      `);
      return FeeGovernanceService.listFeeStructures();
    }

    // Also get current items for each fee structure
    const itemsRes = await db.query(`
      SELECT fsi.*, fh.name as head_name, fh.code as head_code, fh.payment_frequency
      FROM fee_structure_items fsi
      JOIN fee_heads fh ON fsi.fee_head_id = fh.id
      ORDER BY fsi.fee_structure_id, fh.id
    `);

    const itemsByStructure = {};
    itemsRes.rows.forEach(item => {
      if (!itemsByStructure[item.fee_structure_id]) {
        itemsByStructure[item.fee_structure_id] = [];
      }
      itemsByStructure[item.fee_structure_id].push(item);
    });

    const structuresWithItems = structuresRes.rows.map(fs => ({
      ...fs,
      items: itemsByStructure[fs.id] || [],
    }));

    return {
      feeStructures: structuresWithItems,
      feeHeads: headsRes.rows,
      recentVersions: versionsRes.rows,
    };
  }

  /**
   * Get version history of a specific fee structure
   */
  static async getVersionHistory(feeStructureId) {
    const versionsRes = await db.query(
      `SELECT fsv.*, 
        u1.email as creator_email,
        u2.email as approver_email,
        u3.email as publisher_email
       FROM fee_structure_versions fsv
       LEFT JOIN users u1 ON fsv.created_by = u1.id
       LEFT JOIN users u2 ON fsv.approved_by = u2.id
       LEFT JOIN users u3 ON fsv.published_by = u3.id
       WHERE fsv.fee_structure_id = $1
       ORDER BY fsv.version_number DESC`,
      [feeStructureId]
    );

    const changeLogsRes = await db.query(
      `SELECT * FROM fee_structure_change_logs 
       WHERE fee_structure_id = $1 
       ORDER BY created_at DESC`,
      [feeStructureId]
    );

    return {
      versions: versionsRes.rows,
      changeLogs: changeLogsRes.rows,
    };
  }

  /**
   * Create a new draft/pending version with updated fee heads and diff
   */
  static async createNewVersion({ feeStructureId, title, items = [], changeSummary, effectiveFrom, adminUser }) {
    if (!items || items.length === 0) {
      throw ApiError.badRequest('At least one fee head item is required');
    }

    const fsRes = await db.query(`SELECT * FROM fee_structures WHERE id = $1`, [feeStructureId]);
    if (fsRes.rows.length === 0) throw ApiError.notFound('Fee structure not found');
    const fs = fsRes.rows[0];

    // Get latest version number
    const maxVerRes = await db.query(
      `SELECT COALESCE(MAX(version_number), 0) as max_ver FROM fee_structure_versions WHERE fee_structure_id = $1`,
      [feeStructureId]
    );
    const nextVer = parseInt(maxVerRes.rows[0].max_ver, 10) + 1;

    // Calculate new total
    const totalAmount = items.reduce((sum, item) => sum + (parseFloat(item.amount) || 0), 0);

    // Calculate diff against current structure items
    const currentItemsRes = await db.query(
      `SELECT fsi.fee_head_id, fsi.amount, fh.name as head_name 
       FROM fee_structure_items fsi 
       JOIN fee_heads fh ON fsi.fee_head_id = fh.id 
       WHERE fsi.fee_structure_id = $1`,
      [feeStructureId]
    );
    const oldItemsMap = {};
    currentItemsRes.rows.forEach(it => { oldItemsMap[it.fee_head_id] = parseFloat(it.amount); });

    const diff = {
      previousTotal: parseFloat(fs.total_amount),
      newTotal: totalAmount,
      changes: items.map(it => ({
        fee_head_id: it.fee_head_id,
        head_name: it.head_name || `Head #${it.fee_head_id}`,
        old_amount: oldItemsMap[it.fee_head_id] || 0,
        new_amount: parseFloat(it.amount),
        diff: parseFloat(it.amount) - (oldItemsMap[it.fee_head_id] || 0),
      })),
    };

    // Insert version
    const newVersionRes = await db.query(
      `INSERT INTO fee_structure_versions 
       (fee_structure_id, version_number, title, academic_year_id, branch_id, year_id, total_amount, status, effective_from, change_summary, created_by, item_breakdown)
       VALUES ($1, $2, $3, $4, $5, $6, $7, 'pending_approval', $8, $9, $10, $11)
       RETURNING *`,
      [
        feeStructureId,
        nextVer,
        title || `Fee Revision v${nextVer} for ${fs.name}`,
        fs.academic_year_id,
        fs.branch_id,
        fs.year_id,
        totalAmount,
        effectiveFrom || new Date().toISOString().split('T')[0],
        changeSummary || `Version ${nextVer} proposed by ${adminUser.name || adminUser.email}`,
        adminUser.id,
        JSON.stringify(items),
      ]
    );
    const newVersion = newVersionRes.rows[0];

    // Insert change log
    await db.query(
      `INSERT INTO fee_structure_change_logs 
       (fee_structure_id, version_id, changed_by, changed_by_name, previous_total, new_total, diff_details, reason)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [
        feeStructureId,
        newVersion.id,
        adminUser.id,
        adminUser.name || 'Admin',
        parseFloat(fs.total_amount),
        totalAmount,
        JSON.stringify(diff),
        changeSummary || `Fee revision v${nextVer}`,
      ]
    );

    // Create approval request
    await db.query(
      `INSERT INTO fee_structure_approval_requests
       (version_id, fee_structure_id, requested_by, requested_by_name, reviewer_role, status)
       VALUES ($1, $2, $3, $4, 'principal', 'pending')`,
      [newVersion.id, feeStructureId, adminUser.id, adminUser.name || 'Admin']
    );

    await SuperadminService.logAdminAudit({
      actorId: adminUser.id,
      actorName: adminUser.name || 'Admin',
      actorRole: adminUser.role || 'principal',
      action: 'CREATE_FEE_VERSION',
      entityType: 'fee_structures',
      entityId: feeStructureId,
      previousState: { total: fs.total_amount },
      newState: { versionId: newVersion.id, version: nextVer, total: totalAmount },
      reason: changeSummary || 'Proposed new fee structure revision',
    });

    return {
      message: `Fee structure version v${nextVer} created and submitted for approval`,
      version: newVersion,
      diff,
    };
  }

  /**
   * Approve a pending fee structure version
   */
  static async approveFeeVersion({ versionId, adminUser, comments }) {
    const verRes = await db.query(`SELECT * FROM fee_structure_versions WHERE id = $1`, [versionId]);
    if (verRes.rows.length === 0) throw ApiError.notFound('Version not found');
    const ver = verRes.rows[0];

    await db.query(
      `UPDATE fee_structure_versions 
       SET status = 'approved', approved_by = $1, approved_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
       WHERE id = $2`,
      [adminUser.id, versionId]
    );

    await db.query(
      `UPDATE fee_structure_approval_requests 
       SET status = 'approved', reviewer_id = $1, review_comments = $2, reviewed_at = CURRENT_TIMESTAMP 
       WHERE version_id = $3`,
      [adminUser.id, comments || 'Approved by Institutional Leadership', versionId]
    );

    await SuperadminService.logAdminAudit({
      actorId: adminUser.id,
      actorName: adminUser.name || 'Admin',
      actorRole: adminUser.role || 'principal',
      action: 'APPROVE_FEE_VERSION',
      entityType: 'fee_structure_versions',
      entityId: versionId,
      previousState: { status: ver.status },
      newState: { status: 'approved' },
      reason: comments || 'Fee version officially approved',
    });

    return { message: 'Fee structure version approved', status: 'approved' };
  }

  /**
   * Publish an approved fee structure version
   * FINANCIAL IMMUTABILITY: Modifies fee structure template for prospective students.
   * Does NOT alter historical payments or receipts.
   */
  static async publishFeeVersion({ versionId, adminUser }) {
    const verRes = await db.query(`SELECT * FROM fee_structure_versions WHERE id = $1`, [versionId]);
    if (verRes.rows.length === 0) throw ApiError.notFound('Version not found');
    const ver = verRes.rows[0];

    // 1. Supersede previous published versions for this fee structure
    await db.query(
      `UPDATE fee_structure_versions 
       SET status = 'superseded', updated_at = CURRENT_TIMESTAMP 
       WHERE fee_structure_id = $1 AND status = 'published'`,
      [ver.fee_structure_id]
    );

    // 2. Mark this version as published
    await db.query(
      `UPDATE fee_structure_versions 
       SET status = 'published', published_by = $1, published_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP 
       WHERE id = $2`,
      [adminUser.id, versionId]
    );

    // 3. Update the active fee_structures table total amount
    await db.query(
      `UPDATE fee_structures 
       SET total_amount = $1, updated_at = CURRENT_TIMESTAMP 
       WHERE id = $2`,
      [ver.total_amount, ver.fee_structure_id]
    );

    // 4. Update fee_structure_items to reflect the new breakdown
    if (Array.isArray(ver.item_breakdown) && ver.item_breakdown.length > 0) {
      await db.query(`DELETE FROM fee_structure_items WHERE fee_structure_id = $1`, [ver.fee_structure_id]);
      for (const item of ver.item_breakdown) {
        await db.query(
          `INSERT INTO fee_structure_items (fee_structure_id, fee_head_id, amount, is_optional)
           VALUES ($1, $2, $3, $4)
           ON CONFLICT (fee_structure_id, fee_head_id) DO UPDATE SET amount = EXCLUDED.amount`,
          [ver.fee_structure_id, item.fee_head_id, parseFloat(item.amount), Boolean(item.is_optional)]
        );
      }
    }

    await SuperadminService.logAdminAudit({
      actorId: adminUser.id,
      actorName: adminUser.name || 'Admin',
      actorRole: adminUser.role || 'chairman',
      action: 'PUBLISH_FEE_VERSION',
      entityType: 'fee_structures',
      entityId: ver.fee_structure_id,
      previousState: { publishedVersion: 'previous' },
      newState: { publishedVersion: ver.version_number, total: ver.total_amount },
      reason: `Published version v${ver.version_number} to active student intake portal`,
    });

    return {
      message: `Fee structure version v${ver.version_number} successfully published to active college operations. Existing payment ledger remains untouched.`,
      publishedVersion: ver.version_number,
      totalAmount: ver.total_amount,
    };
  }
}
