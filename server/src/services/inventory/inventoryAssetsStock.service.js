import { query, withTransaction } from '../../database/index.js';
import { ApiError } from '../../utils/apiError.js';
import { ROLES } from '../../config/roles.js';

export async function logInventoryAuditTx(client, actorId, action, entityType, entityId, details = {}) {
  await client.query(
    `INSERT INTO inventory_activity_logs (actor_id, action, entity_type, entity_id, details)
     VALUES ($1, $2, $3, $4, $5::jsonb)`,
    [actorId || null, action, entityType, String(entityId || ''), JSON.stringify(details)]
  );
}

export async function dispatchInvNotificationTx(client, userId, title, message, actionUrl = '/dashboard/chairman/inventory/overview') {
  if (!userId) return;
  await client.query(
    `INSERT INTO notifications (user_id, title, message, notification_type, action_url)
     VALUES ($1, $2, $3, 'inventory', $4)`,
    [userId, title, message, actionUrl]
  );
}

export const InventoryAssetsStockService = {
  async getReferenceOptions() {
    const [catRes, subRes, locRes, venRes, brRes, depRes, hRmRes, libRes, setRes] = await Promise.all([
      query(`SELECT * FROM inventory_categories WHERE is_active = TRUE ORDER BY name ASC`),
      query(`SELECT s.*, c.name AS category_name FROM inventory_subcategories s JOIN inventory_categories c ON c.id = s.category_id WHERE s.is_active = TRUE ORDER BY s.name ASC`),
      query(`SELECT l.*, br.name AS branch_name, d.name AS department_name FROM inventory_locations l LEFT JOIN branches br ON br.id = l.branch_id LEFT JOIN departments d ON d.id = l.department_id ORDER BY l.location_code ASC`),
      query(`SELECT id, vendor_code, vendor_name, vendor_type, contact_person, phone, email, tax_gst_number, is_active FROM expense_vendors ORDER BY vendor_name ASC`),
      query(`SELECT id, code, name FROM branches WHERE COALESCE(is_deleted, FALSE) = FALSE AND is_active = TRUE ORDER BY name ASC`),
      query(`SELECT id, code, name FROM departments WHERE is_active = TRUE ORDER BY name ASC`),
      query(`SELECT r.id, r.room_number, h.hostel_name FROM hostel_rooms r JOIN hostels h ON h.id = r.hostel_id ORDER BY h.hostel_code ASC, r.room_number ASC`),
      query(`SELECT id, code, name FROM libraries WHERE is_active = TRUE ORDER BY code ASC`),
      query(`SELECT * FROM inventory_settings WHERE id = 1 LIMIT 1`),
    ]);

    return {
      categories: catRes.rows,
      subcategories: subRes.rows,
      locations: locRes.rows,
      vendors: venRes.rows,
      branches: brRes.rows,
      departments: depRes.rows,
      hostel_rooms: hRmRes.rows,
      libraries: libRes.rows,
      settings: setRes.rows[0] || null,
    };
  },

  async getOverview(filters = {}) {
    const branchId = filters.branchId ? Number(filters.branchId) : null;
    const deptId = filters.departmentId ? Number(filters.departmentId) : null;
    const catId = filters.categoryId || null;
    const statusFilter = filters.status || null;

    const [kpiRes, extraRes, deptDistRes, catDistRes, lowStockRes, recentTrfRes, recentMovRes] = await Promise.all([
      query(`
        SELECT
          (SELECT COUNT(*)::int FROM inventory_assets a WHERE a.status NOT IN ('disposed') AND ($1::int IS NULL OR a.branch_id = $1) AND ($2::int IS NULL OR a.department_id = $2) AND ($3::uuid IS NULL OR a.category_id = $3) AND ($4::text IS NULL OR a.status = $4)) AS total_assets,
          (SELECT COUNT(*)::int FROM inventory_categories WHERE is_active = TRUE) AS total_categories,
          (SELECT COUNT(*)::int FROM inventory_stock_items) AS stock_items_count,
          (SELECT COALESCE(SUM(current_quantity), 0)::numeric(12,2) FROM inventory_stock_items) AS total_stock_units,
          (SELECT COUNT(*)::int FROM inventory_stock_items WHERE current_quantity <= minimum_stock) AS low_stock_count,
          (SELECT COUNT(*)::int FROM inventory_stock_items WHERE current_quantity <= 0) AS out_of_stock_count,
          (SELECT COUNT(*)::int FROM inventory_assets a WHERE a.status IN ('available', 'assigned', 'in_use') AND ($1::int IS NULL OR a.branch_id = $1) AND ($2::int IS NULL OR a.department_id = $2) AND ($3::uuid IS NULL OR a.category_id = $3)) AS active_assets,
          (SELECT COUNT(*)::int FROM inventory_assets a WHERE a.status = 'available' AND ($1::int IS NULL OR a.branch_id = $1) AND ($2::int IS NULL OR a.department_id = $2) AND ($3::uuid IS NULL OR a.category_id = $3)) AS unallocated_assets,
          (SELECT COUNT(*)::int FROM inventory_assets a WHERE a.status = 'assigned' AND ($1::int IS NULL OR a.branch_id = $1) AND ($2::int IS NULL OR a.department_id = $2) AND ($3::uuid IS NULL OR a.category_id = $3)) AS assigned_assets,
          (SELECT COUNT(*)::int FROM inventory_assets a WHERE a.status = 'under_maintenance' AND ($1::int IS NULL OR a.branch_id = $1) AND ($2::int IS NULL OR a.department_id = $2) AND ($3::uuid IS NULL OR a.category_id = $3)) AS maintenance_assets,
          (SELECT COUNT(*)::int FROM inventory_assets a WHERE a.status = 'damaged' AND ($1::int IS NULL OR a.branch_id = $1) AND ($2::int IS NULL OR a.department_id = $2) AND ($3::uuid IS NULL OR a.category_id = $3)) AS damaged_assets,
          (SELECT COUNT(*)::int FROM inventory_assets a WHERE a.status = 'lost' AND ($1::int IS NULL OR a.branch_id = $1) AND ($2::int IS NULL OR a.department_id = $2) AND ($3::uuid IS NULL OR a.category_id = $3)) AS lost_assets,
          (SELECT COALESCE(SUM(a.purchase_cost), 0)::numeric(14,2) FROM inventory_assets a WHERE a.status <> 'disposed' AND ($1::int IS NULL OR a.branch_id = $1) AND ($2::int IS NULL OR a.department_id = $2) AND ($3::uuid IS NULL OR a.category_id = $3)) AS total_asset_value,
          (SELECT COALESCE(SUM(COALESCE(a.current_book_value, a.purchase_cost)), 0)::numeric(14,2) FROM inventory_assets a WHERE a.status <> 'disposed' AND ($1::int IS NULL OR a.branch_id = $1) AND ($2::int IS NULL OR a.department_id = $2) AND ($3::uuid IS NULL OR a.category_id = $3)) AS current_book_value,
          (SELECT COALESCE(SUM(current_quantity * unit_cost), 0)::numeric(14,2) FROM inventory_stock_items) AS total_stock_value,
          (SELECT COUNT(*)::int FROM inventory_purchase_requests WHERE status IN ('submitted', 'dept_approved', 'principal_approved')) AS pending_purchase_requests,
          (SELECT COUNT(*)::int FROM inventory_warranties WHERE warranty_end_date <= CURRENT_DATE + INTERVAL '60 days') AS warranty_alerts_count,
          (SELECT COUNT(*)::int FROM inventory_disposal_records WHERE status IN ('pending_approval', 'approved', 'completed')) AS disposal_count
      `, [branchId, deptId, catId, statusFilter]),
      query(`
        SELECT
          (SELECT COUNT(*)::int FROM inventory_purchase_orders WHERE status IN ('draft', 'approved', 'partially_received')) AS open_purchase_orders,
          (SELECT COUNT(*)::int FROM inventory_goods_receipts WHERE created_at >= DATE_TRUNC('month', CURRENT_DATE)) AS grn_this_month,
          (SELECT COUNT(*)::int FROM inventory_maintenance_records WHERE status IN ('open', 'reported', 'assigned')) AS pending_maintenance_requests,
          (SELECT COUNT(*)::int FROM inventory_maintenance_records WHERE status IN ('in_progress', 'assigned')) AS open_work_orders
      `),
      query(`
        SELECT COALESCE(d.name, 'Unassigned / Central Store') AS department_name, COUNT(a.id)::int AS assets_count,
               COALESCE(SUM(a.purchase_cost), 0)::numeric(14,2) AS dept_value
        FROM inventory_assets a
        LEFT JOIN departments d ON d.id = a.department_id
        WHERE a.status <> 'disposed'
          AND ($1::int IS NULL OR a.branch_id = $1)
          AND ($2::int IS NULL OR a.department_id = $2)
          AND ($3::uuid IS NULL OR a.category_id = $3)
        GROUP BY COALESCE(d.name, 'Unassigned / Central Store')
        ORDER BY assets_count DESC
      `, [branchId, deptId, catId]),
      query(`
        SELECT COALESCE(c.name, 'Uncategorized') AS category_name, COUNT(a.id)::int AS assets_count,
               COALESCE(SUM(a.purchase_cost), 0)::numeric(14,2) AS category_value
        FROM inventory_assets a
        LEFT JOIN inventory_categories c ON c.id = a.category_id
        WHERE a.status <> 'disposed'
          AND ($1::int IS NULL OR a.branch_id = $1)
          AND ($2::int IS NULL OR a.department_id = $2)
        GROUP BY COALESCE(c.name, 'Uncategorized')
        ORDER BY assets_count DESC LIMIT 10
      `, [branchId, deptId]),
      query(`SELECT * FROM inventory_stock_items WHERE current_quantity <= reorder_level ORDER BY current_quantity ASC LIMIT 12`),
      query(`
        SELECT t.id, t.transfer_number, t.created_at, a.asset_code, a.asset_name,
               lf.location_name AS from_location, lt.location_name AS to_location
        FROM inventory_asset_transfers t
        JOIN inventory_assets a ON a.id = t.asset_id
        LEFT JOIN inventory_locations lf ON lf.id = t.from_location_id
        LEFT JOIN inventory_locations lt ON lt.id = t.to_location_id
        ORDER BY t.created_at DESC LIMIT 8
      `),
      query(`
        SELECT m.id, m.movement_number, m.movement_type, m.quantity_change, m.balance_after, m.created_at,
               s.sku, s.item_name
        FROM inventory_stock_movements m
        JOIN inventory_stock_items s ON s.id = m.stock_item_id
        ORDER BY m.created_at DESC LIMIT 10
      `),
    ]);

    const kpis = { ...(kpiRes.rows[0] || {}), ...(extraRes.rows[0] || {}) };
    kpis.current_valuation = Number((Number(kpis.total_asset_value || 0) + Number(kpis.total_stock_value || 0)).toFixed(2));
    return {
      kpis,
      department_distribution: deptDistRes.rows,
      category_distribution: catDistRes.rows,
      low_stock_alerts: lowStockRes.rows,
      recent_transfers: recentTrfRes.rows,
      recent_stock_movements: recentMovRes.rows,
    };
  },

  async saveCategory(payload, actorId) {
    return withTransaction(async (client) => {
      const code = payload.code.toUpperCase();
      const res = await client.query(
        `INSERT INTO inventory_categories (code, name, asset_tracking_mode, requires_serial_number, requires_warranty, requires_maintenance, depreciation_rate_pct)
         VALUES ($1,$2,$3,$4,$5,$6,$7)
         ON CONFLICT (code) DO UPDATE SET name = EXCLUDED.name, depreciation_rate_pct = EXCLUDED.depreciation_rate_pct
         RETURNING *`,
        [code, payload.name, payload.asset_tracking_mode, payload.requires_serial_number, payload.requires_warranty, payload.requires_maintenance, payload.depreciation_rate_pct]
      );
      await logInventoryAuditTx(client, actorId, 'SAVE_INVENTORY_CATEGORY', 'inventory_category', res.rows[0].id, payload);
      return res.rows[0];
    });
  },

  async saveSubcategory(payload) {
    const res = await query(
      `INSERT INTO inventory_subcategories (category_id, code, name, description)
       VALUES ($1,$2,$3,$4) ON CONFLICT (code) DO UPDATE SET name = EXCLUDED.name RETURNING *`,
      [payload.category_id, payload.code.toUpperCase(), payload.name, payload.description || null]
    );
    return res.rows[0];
  },

  async saveLocation(payload, actorId) {
    return withTransaction(async (client) => {
      const res = await client.query(
        `INSERT INTO inventory_locations (location_code, location_name, location_type, branch_id, department_id, hostel_id, library_id, is_active)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
         ON CONFLICT (location_code) DO UPDATE SET location_name = EXCLUDED.location_name, is_active = EXCLUDED.is_active
         RETURNING *`,
        [payload.location_code.toUpperCase(), payload.location_name, payload.location_type, payload.branch_id || null, payload.department_id || null, payload.hostel_id || null, payload.library_id || null, payload.is_active]
      );
      await logInventoryAuditTx(client, actorId, 'SAVE_LOCATION', 'inventory_location', res.rows[0].id, payload);
      return res.rows[0];
    });
  },

  async listAssets(filters = {}, actor) {
    const params = [];
    const conds = ['1=1'];
    if (filters.status) {
      params.push(filters.status);
      conds.push(`a.status = $${params.length}`);
    }
    if (filters.categoryCode) {
      params.push(filters.categoryCode);
      conds.push(`c.code = $${params.length}`);
    }
    if (filters.categoryId) {
      params.push(filters.categoryId);
      conds.push(`a.category_id = $${params.length}`);
    }
    if (filters.branchId) {
      params.push(Number(filters.branchId));
      conds.push(`a.branch_id = $${params.length}`);
    }
    if (filters.departmentId) {
      params.push(Number(filters.departmentId));
      conds.push(`a.department_id = $${params.length}`);
    }
    if (filters.locationId) {
      params.push(filters.locationId);
      conds.push(`a.location_id = $${params.length}`);
    }
    if (filters.search) {
      params.push(`%${filters.search.trim()}%`);
      conds.push(`(a.asset_code ILIKE $${params.length} OR a.asset_name ILIKE $${params.length} OR COALESCE(a.serial_number,'') ILIKE $${params.length} OR COALESCE(a.brand,'') ILIKE $${params.length} OR a.qr_identifier ILIKE $${params.length})`);
    }
    if (filters.qr) {
      params.push(filters.qr);
      conds.push(`a.qr_identifier = $${params.length}`);
    }
    if (actor?.role === ROLES.STUDENT || filters.mineOnly === 'true') {
      params.push(actor.id);
      conds.push(`a.assigned_user_id = $${params.length}`);
    }
    const hideCost = actor?.role === ROLES.STUDENT;
    const res = await query(
      `SELECT a.id, a.asset_code, a.asset_name, a.category_id, a.brand, a.model, a.serial_number,
              a.asset_condition, a.status, a.qr_identifier, a.barcode_value, a.warranty_end_date,
              a.location_id, a.department_id, a.branch_id, a.hostel_room_id, a.assigned_user_id,
              ${hideCost ? 'NULL::numeric AS purchase_cost, NULL::numeric AS current_book_value, NULL::uuid AS vendor_id' : 'a.purchase_cost, a.current_book_value, a.vendor_id, v.vendor_name'},
              c.name AS category_name, c.code AS category_code,
              l.location_name, d.name AS department_name, b.name AS branch_name, u.email AS assigned_user_email
       FROM inventory_assets a
       LEFT JOIN inventory_categories c ON c.id = a.category_id
       LEFT JOIN inventory_locations l ON l.id = a.location_id
       LEFT JOIN departments d ON d.id = a.department_id
       LEFT JOIN branches b ON b.id = a.branch_id
       LEFT JOIN expense_vendors v ON v.id = a.vendor_id
       LEFT JOIN users u ON u.id = a.assigned_user_id
       WHERE ${conds.join(' AND ')}
       ORDER BY a.created_at DESC
       LIMIT 250`,
      params
    );
    return res.rows;
  },

  async saveAsset(payload, actorId) {
    return withTransaction(async (client) => {
      if (payload.serial_number) {
        const dup = await client.query(`SELECT id FROM inventory_assets WHERE UPPER(serial_number) = UPPER($1) AND ($2::uuid IS NULL OR id <> $2::uuid) LIMIT 1`, [payload.serial_number, payload.id || null]);
        if (dup.rows.length) throw new ApiError(409, `Duplicate serial number "${payload.serial_number}" already registered.`);
      }
      if (payload.location_id) {
        const loc = (await client.query(`SELECT is_active FROM inventory_locations WHERE id = $1`, [payload.location_id])).rows[0];
        if (!loc || !loc.is_active) throw new ApiError(409, 'Target asset location is inactive or missing.');
      }

      const suffix = `${Date.now().toString(36).toUpperCase()}-${Math.floor(100 + Math.random() * 899)}`;
      const assetCode = payload.asset_code || `AST-${suffix}`;
      const qrId = `QR-AST-${suffix}`;
      const barVal = `BC-AST-${suffix}`;

      const res = await client.query(
        `INSERT INTO inventory_assets (
           asset_code, asset_name, category_id, subcategory_id, brand, model, serial_number, manufacturer,
           specs_json, purchase_date, purchase_cost, current_book_value, vendor_id, warranty_start_date,
           warranty_end_date, location_id, hostel_room_id, branch_id, department_id, qr_identifier, barcode_value, notes, created_by
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb,COALESCE($10::date, CURRENT_DATE),$11,$11,$12,$13::date,$14::date,$15,$16,$17,$18,$19,$20,$21,$22)
         RETURNING *`,
        [
          assetCode, payload.asset_name, payload.category_id, payload.subcategory_id || null, payload.brand || null,
          payload.model || null, payload.serial_number || null, payload.manufacturer || null, JSON.stringify(payload.specs_json || {}),
          payload.purchase_date || null, payload.purchase_cost, payload.vendor_id || null, payload.warranty_start_date || null,
          payload.warranty_end_date || null, payload.location_id || null, payload.hostel_room_id || null, payload.branch_id || null,
          payload.department_id || null, qrId, barVal, payload.notes || null, actorId || null,
        ]
      );
      if (payload.warranty_start_date && payload.warranty_end_date) {
        await client.query(
          `INSERT INTO inventory_warranties (asset_id, provider_name, warranty_start_date, warranty_end_date)
           VALUES ($1,$2,$3::date,$4::date)`,
          [res.rows[0].id, payload.manufacturer || payload.brand || 'OEM Warranty', payload.warranty_start_date, payload.warranty_end_date]
        );
      }
      await logInventoryAuditTx(client, actorId, 'REGISTER_ASSET', 'inventory_asset', res.rows[0].id, { asset_code: assetCode, qr_identifier: qrId });
      return res.rows[0];
    });
  },

  async assignAsset(payload, actorId) {
    return withTransaction(async (client) => {
      const aRes = await client.query(`SELECT * FROM inventory_assets WHERE id = $1 FOR UPDATE`, [payload.asset_id]);
      if (!aRes.rows.length) throw new ApiError(404, 'Asset not found.');
      const asset = aRes.rows[0];
      if (!['available'].includes(asset.status)) {
        throw new ApiError(409, `Asset ${asset.asset_code} is currently "${asset.status}" and cannot be double-assigned.`);
      }
      if (payload.location_id) {
        const loc = (await client.query(`SELECT is_active FROM inventory_locations WHERE id = $1`, [payload.location_id])).rows[0];
        if (!loc || !loc.is_active) throw new ApiError(409, 'Destination location is inactive.');
      }

      const asgnNo = `ASG-${Date.now().toString(36).toUpperCase()}`;
      const ins = await client.query(
        `INSERT INTO inventory_asset_assignments (
           assignment_number, asset_id, assigned_to_user_id, assigned_to_student_id, department_id, location_id,
           expected_return_date, condition_at_issue, status, issued_by
         ) VALUES ($1,$2,$3,$4,$5,$6,$7::date,$8,'active',$9) RETURNING *`,
        [asgnNo, asset.id, payload.assigned_to_user_id || null, payload.assigned_to_student_id || null, payload.department_id || null, payload.location_id || null, payload.expected_return_date || null, payload.condition_at_issue, actorId || null]
      );
      await client.query(
        `UPDATE inventory_assets SET status = 'assigned', assigned_user_id = $2, department_id = COALESCE($3, department_id), location_id = COALESCE($4, location_id), updated_at = CURRENT_TIMESTAMP WHERE id = $1`,
        [asset.id, payload.assigned_to_user_id || null, payload.department_id || null, payload.location_id || null]
      );
      await dispatchInvNotificationTx(client, payload.assigned_to_user_id, `Asset Assigned: ${asset.asset_name}`, `Asset ${asset.asset_code} assigned (${asgnNo}).`);
      await logInventoryAuditTx(client, actorId, 'ASSIGN_ASSET', 'inventory_asset', asset.id, { asgnNo });
      return ins.rows[0];
    });
  },

  async returnAsset(asgnId, payload, actorId) {
    return withTransaction(async (client) => {
      const asgn = (await client.query(`SELECT * FROM inventory_asset_assignments WHERE id = $1 FOR UPDATE`, [asgnId])).rows[0];
      if (!asgn || asgn.status !== 'active') throw new ApiError(409, 'Active assignment not found.');
      const nextStatus = payload.send_to_maintenance ? 'under_maintenance' : 'available';
      const upd = await client.query(
        `UPDATE inventory_asset_assignments SET status = 'returned', returned_at = CURRENT_TIMESTAMP, condition_at_return = $2, missing_accessories = $3, damage_remarks = $4 WHERE id = $1 RETURNING *`,
        [asgnId, payload.condition_at_return, payload.missing_accessories || null, payload.damage_remarks || null]
      );
      await client.query(
        `UPDATE inventory_assets SET status = $2, asset_condition = $3, assigned_user_id = NULL, updated_at = CURRENT_TIMESTAMP WHERE id = $1`,
        [asgn.asset_id, nextStatus, payload.condition_at_return]
      );
      await logInventoryAuditTx(client, actorId, 'RETURN_ASSET', 'inventory_asset', asgn.asset_id, payload);
      return upd.rows[0];
    });
  },

  async transferAsset(payload, actorId) {
    return withTransaction(async (client) => {
      const asset = (await client.query(`SELECT * FROM inventory_assets WHERE id = $1 FOR UPDATE`, [payload.asset_id])).rows[0];
      if (!asset) throw new ApiError(404, 'Asset not found.');
      const loc = (await client.query(`SELECT is_active FROM inventory_locations WHERE id = $1`, [payload.to_location_id])).rows[0];
      if (!loc || !loc.is_active) throw new ApiError(409, 'Destination location is inactive.');

      const trfNo = `ITRF-${Date.now().toString(36).toUpperCase()}`;
      const ins = await client.query(
        `INSERT INTO inventory_asset_transfers (transfer_number, asset_id, from_location_id, to_location_id, from_department_id, to_department_id, reason, transferred_by)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
        [trfNo, asset.id, asset.location_id, payload.to_location_id, asset.department_id, payload.to_department_id || null, payload.reason, actorId || null]
      );
      await client.query(`UPDATE inventory_assets SET location_id = $2, department_id = COALESCE($3, department_id), updated_at = CURRENT_TIMESTAMP WHERE id = $1`, [asset.id, payload.to_location_id, payload.to_department_id || null]);
      await logInventoryAuditTx(client, actorId, 'TRANSFER_ASSET', 'inventory_asset', asset.id, { trfNo, to_location_id: payload.to_location_id });
      return ins.rows[0];
    });
  },

  async listStockItems() {
    const res = await query(`
      SELECT s.*, c.name AS category_name, l.location_name, v.vendor_name
      FROM inventory_stock_items s
      LEFT JOIN inventory_categories c ON c.id = s.category_id
      LEFT JOIN inventory_locations l ON l.id = s.location_id
      LEFT JOIN expense_vendors v ON v.id = s.preferred_vendor_id
      ORDER BY s.item_name ASC
    `);
    return res.rows;
  },

  async createStockItem(payload, actorId) {
    return withTransaction(async (client) => {
      const res = await client.query(
        `INSERT INTO inventory_stock_items (sku, item_name, category_id, unit_of_measure, current_quantity, minimum_stock, reorder_level, location_id, preferred_vendor_id, unit_cost, is_consumable, is_hazardous)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING *`,
        [payload.sku.toUpperCase(), payload.item_name, payload.category_id || null, payload.unit_of_measure, payload.initial_quantity, payload.minimum_stock, payload.reorder_level, payload.location_id || null, payload.preferred_vendor_id || null, payload.unit_cost, payload.is_consumable, payload.is_hazardous]
      );
      if (Number(payload.initial_quantity) > 0) {
        await client.query(
          `INSERT INTO inventory_stock_movements (movement_number, stock_item_id, movement_type, quantity_change, balance_after, location_id, remarks, performed_by)
           VALUES ($1,$2,'receipt',$3,$3,$4,'Opening stock balance',$5)`,
          [`MOV-${Date.now().toString(36).toUpperCase()}`, res.rows[0].id, payload.initial_quantity, payload.location_id || null, actorId || null]
        );
      }
      return res.rows[0];
    });
  },

  async moveStock(payload, actorId) {
    return withTransaction(async (client) => {
      const sRes = await client.query(`SELECT * FROM inventory_stock_items WHERE id = $1 FOR UPDATE`, [payload.stock_item_id]);
      if (!sRes.rows.length) throw new ApiError(404, 'Stock item not found.');
      const item = sRes.rows[0];
      const curQty = Number(item.current_quantity);
      const qty = Number(payload.quantity);

      let delta = 0;
      let moveType = payload.movement_type;
      if (payload.movement_type === 'receipt' || payload.movement_type === 'adjustment') {
        delta = qty;
      } else if (payload.movement_type === 'issue' || payload.movement_type === 'transfer') {
        if (curQty < qty) throw new ApiError(409, `Insufficient stock for ${item.sku} (${curQty} available < ${qty} requested). Negative stock blocked.`);
        delta = -qty;
        if (payload.movement_type === 'transfer') moveType = 'transfer_out';
      } else if (payload.movement_type === 'return') {
        // Never re-add consumed/damaged items back into usable stock!
        if (payload.item_condition === 'consumed' || payload.item_condition === 'damaged') {
          delta = 0;
          moveType = 'damaged_writeoff';
        } else {
          delta = qty;
        }
      }

      const nextQty = Number((curQty + delta).toFixed(2));
      const upd = await client.query(`UPDATE inventory_stock_items SET current_quantity = $2, updated_at = CURRENT_TIMESTAMP WHERE id = $1 RETURNING *`, [item.id, nextQty]);
      const mov = await client.query(
        `INSERT INTO inventory_stock_movements (movement_number, stock_item_id, movement_type, quantity_change, balance_after, location_id, target_location_id, department_id, issued_to_user_id, remarks, performed_by)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING *`,
        [`MOV-${Date.now().toString(36).toUpperCase()}-${Math.floor(10 + Math.random() * 89)}`, item.id, moveType, delta, nextQty, item.location_id, payload.target_location_id || null, payload.department_id || null, payload.issued_to_user_id || null, payload.remarks || null, actorId || null]
      );
      await logInventoryAuditTx(client, actorId, 'STOCK_MOVEMENT', 'inventory_stock_item', item.id, { moveType, delta, balance_after: nextQty });
      return { item: upd.rows[0], movement: mov.rows[0] };
    });
  },
};
