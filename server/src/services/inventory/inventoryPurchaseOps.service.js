import { query, withTransaction } from '../../database/index.js';
import { ApiError } from '../../utils/apiError.js';
import { ROLES } from '../../config/roles.js';
import { dispatchInvNotificationTx, logInventoryAuditTx } from './inventoryAssetsStock.service.js';

export const InventoryPurchaseOpsService = {
  async saveVendor(payload, actorId) {
    const code = payload.vendor_code || `VND-${String(Date.now()).slice(-6)}`;
    const res = await query(
      `INSERT INTO expense_vendors (vendor_code, vendor_name, vendor_type, contact_person, phone, email, tax_gst_number, created_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
      [code.toUpperCase(), payload.vendor_name, payload.vendor_type, payload.contact_person || null, payload.phone || null, payload.email || null, payload.tax_gst_number || null, actorId || null]
    );
    return res.rows[0];
  },

  async listPurchaseRequests() {
    const res = await query(`
      SELECT pr.*, d.name AS department_name, u.email AS requester_email, v.vendor_name
      FROM inventory_purchase_requests pr
      LEFT JOIN departments d ON d.id = pr.department_id
      JOIN users u ON u.id = pr.requested_by
      LEFT JOIN expense_vendors v ON v.id = pr.preferred_vendor_id
      ORDER BY pr.created_at DESC
      LIMIT 200
    `);
    return res.rows;
  },

  async submitPurchaseRequest(payload, actorId) {
    return withTransaction(async (client) => {
      const reqNo = `PRQ-${Date.now().toString(36).toUpperCase()}-${Math.floor(10 + Math.random() * 89)}`;
      const total = Number((Number(payload.quantity) * Number(payload.estimated_unit_cost)).toFixed(2));
      const ins = await client.query(
        `INSERT INTO inventory_purchase_requests (
           request_number, department_id, branch_id, item_name, category_id, stock_item_id,
           quantity, estimated_unit_cost, estimated_total, priority, preferred_vendor_id, reason, requested_by
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13) RETURNING *`,
        [reqNo, payload.department_id || null, payload.branch_id || null, payload.item_name, payload.category_id || null, payload.stock_item_id || null, payload.quantity, payload.estimated_unit_cost, total, payload.priority, payload.preferred_vendor_id || null, payload.reason, actorId]
      );
      await logInventoryAuditTx(client, actorId, 'SUBMIT_PURCHASE_REQUEST', 'inventory_purchase_request', ins.rows[0].id, { reqNo, total });
      return ins.rows[0];
    });
  },

  async decidePurchaseRequest(reqId, payload, actor) {
    return withTransaction(async (client) => {
      const pr = (await client.query(`SELECT * FROM inventory_purchase_requests WHERE id = $1 FOR UPDATE`, [reqId])).rows[0];
      if (!pr) throw new ApiError(404, 'Purchase request not found.');

      const settings = (await client.query(`SELECT * FROM inventory_settings WHERE id = 1`)).rows[0] || { block_self_purchase_approval: true, chairman_approval_threshold: 25000 };
      if (settings.block_self_purchase_approval && pr.requested_by === actor.id && !['rejected', 'returned'].includes(payload.decision)) {
        throw new ApiError(403, 'Requesters cannot approve their own purchase request.');
      }

      if (['approved', 'chairman_approved'].includes(payload.decision) && Number(pr.estimated_total) >= Number(settings.chairman_approval_threshold) && ![ROLES.CHAIRMAN, ROLES.SUPER_ADMIN].includes(actor.role)) {
        throw new ApiError(403, `Requests >= ₹${settings.chairman_approval_threshold} require Chairman approval.`);
      }

      const upd = await client.query(
        `UPDATE inventory_purchase_requests SET status = $2, approved_by = $3, approval_notes = COALESCE($4, approval_notes), updated_at = CURRENT_TIMESTAMP WHERE id = $1 RETURNING *`,
        [reqId, payload.decision, actor.id, payload.remarks || null]
      );
      await client.query(`INSERT INTO inventory_purchase_approvals (purchase_request_id, action, remarks, actor_id) VALUES ($1,$2,$3,$4)`, [reqId, payload.decision, payload.remarks || null, actor.id]);
      await dispatchInvNotificationTx(client, pr.requested_by, `Purchase Request ${payload.decision.toUpperCase()}`, `Request ${pr.request_number} updated to ${payload.decision}.`);
      return upd.rows[0];
    });
  },

  async listPurchaseOrders() {
    const res = await query(`
      SELECT po.*, v.vendor_name, pr.request_number,
             COALESCE((SELECT json_agg(row_to_json(i)) FROM inventory_purchase_order_items i WHERE i.purchase_order_id = po.id), '[]'::json) AS items
      FROM inventory_purchase_orders po
      JOIN expense_vendors v ON v.id = po.vendor_id
      LEFT JOIN inventory_purchase_requests pr ON pr.id = po.purchase_request_id
      ORDER BY po.created_at DESC
    `);
    return res.rows;
  },

  async createPurchaseOrder(payload, actorId) {
    return withTransaction(async (client) => {
      if (payload.purchase_request_id) {
        const pr = (await client.query(`SELECT status FROM inventory_purchase_requests WHERE id = $1 FOR UPDATE`, [payload.purchase_request_id])).rows[0];
        if (!pr) throw new ApiError(404, 'Linked purchase request not found.');
        if (!['approved', 'principal_approved', 'chairman_approved'].includes(pr.status)) {
          throw new ApiError(409, 'Cannot generate purchase order from an unapproved purchase request.');
        }
        await client.query(`UPDATE inventory_purchase_requests SET status = 'po_created' WHERE id = $1`, [payload.purchase_request_id]);
      }

      let subtotal = 0;
      for (const item of payload.items) subtotal += Number(item.ordered_qty) * Number(item.unit_price);
      const totalAmount = Number((subtotal + Number(payload.tax_amount || 0) - Number(payload.discount_amount || 0)).toFixed(2));
      const poNo = `IPO-${Date.now().toString(36).toUpperCase()}-${Math.floor(10 + Math.random() * 89)}`;

      const po = (await client.query(
        `INSERT INTO inventory_purchase_orders (po_number, purchase_request_id, vendor_id, expected_delivery_date, subtotal, tax_amount, discount_amount, total_amount, terms_conditions, status, created_by)
         VALUES ($1,$2,$3,$4::date,$5,$6,$7,$8,$9,'approved',$10) RETURNING *`,
        [poNo, payload.purchase_request_id || null, payload.vendor_id, payload.expected_delivery_date || null, subtotal, payload.tax_amount, payload.discount_amount, totalAmount, payload.terms_conditions || null, actorId || null]
      )).rows[0];

      for (const item of payload.items) {
        await client.query(
          `INSERT INTO inventory_purchase_order_items (purchase_order_id, item_name, stock_item_id, category_id, ordered_qty, unit_price, line_total)
           VALUES ($1,$2,$3,$4,$5,$6,$7)`,
          [po.id, item.item_name, item.stock_item_id || null, item.category_id || null, item.ordered_qty, item.unit_price, Number(item.ordered_qty) * Number(item.unit_price)]
        );
      }
      return po;
    });
  },

  async recordGoodsReceipt(payload, actorId) {
    return withTransaction(async (client) => {
      const receivedQty = Number(payload.received_qty || 0);
      const acceptedQty = Number(payload.accepted_qty || 0);
      const damagedQty = Number(payload.damaged_qty || 0);
      if (acceptedQty + damagedQty > receivedQty) {
        throw new ApiError(400, 'Accepted + damaged quantity cannot exceed received quantity.');
      }

      const dupGrn = await client.query(`SELECT id FROM inventory_goods_receipts WHERE delivery_reference = $1 LIMIT 1`, [payload.delivery_reference]);
      if (dupGrn.rows.length) throw new ApiError(409, `Duplicate delivery reference "${payload.delivery_reference}" already posted.`);

      const po = (await client.query(`SELECT * FROM inventory_purchase_orders WHERE id = $1 FOR UPDATE`, [payload.purchase_order_id])).rows[0];
      if (!po) throw new ApiError(404, 'Purchase order not found.');

      if (payload.po_item_id) {
        const poItem = (await client.query(`SELECT * FROM inventory_purchase_order_items WHERE id = $1 AND purchase_order_id = $2 FOR UPDATE`, [payload.po_item_id, po.id])).rows[0];
        if (!poItem) throw new ApiError(404, 'Linked purchase order line item not found.');
        const outstanding = Number(poItem.ordered_qty || 0) - Number(poItem.received_qty || 0);
        if (acceptedQty > outstanding) {
          throw new ApiError(409, `Accepted quantity (${acceptedQty}) exceeds outstanding PO quantity (${outstanding}).`, 'OVER_RECEIPT_BLOCKED');
        }
      }

      const grnNo = `GRN-${Date.now().toString(36).toUpperCase()}-${Math.floor(10 + Math.random() * 89)}`;
      const grn = (await client.query(
        `INSERT INTO inventory_goods_receipts (grn_number, purchase_order_id, vendor_id, delivery_reference, received_qty, accepted_qty, damaged_qty, remarks, received_by)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *`,
        [grnNo, po.id, po.vendor_id, payload.delivery_reference, receivedQty, acceptedQty, damagedQty, payload.remarks || null, actorId || null]
      )).rows[0];

      // Update PO item & stock balance atomically inside transaction
      if (payload.po_item_id) {
        const itm = (await client.query(`UPDATE inventory_purchase_order_items SET received_qty = received_qty + $2 WHERE id = $1 RETURNING *`, [payload.po_item_id, acceptedQty])).rows[0];
        if (itm?.stock_item_id && acceptedQty > 0) {
          const st = (await client.query(`UPDATE inventory_stock_items SET current_quantity = current_quantity + $2, updated_at = CURRENT_TIMESTAMP WHERE id = $1 RETURNING *`, [itm.stock_item_id, acceptedQty])).rows[0];
          await client.query(
            `INSERT INTO inventory_stock_movements (movement_number, stock_item_id, movement_type, quantity_change, balance_after, location_id, reference_type, reference_id, remarks, performed_by)
             VALUES ($1,$2,'receipt',$3,$4,$5,'GRN',$6,$7,$8)`,
            [`MOV-${Date.now().toString(36).toUpperCase()}`, st.id, acceptedQty, st.current_quantity, st.location_id, grn.id, `GRN ${grnNo}`, actorId || null]
          );
        }
      }

      const itemsSummary = (await client.query(`SELECT SUM(ordered_qty)::numeric AS ord, SUM(received_qty)::numeric AS rec FROM inventory_purchase_order_items WHERE purchase_order_id = $1`, [po.id])).rows[0];
      const nextPoStatus = Number(itemsSummary.rec) >= Number(itemsSummary.ord) ? 'fully_received' : 'partially_received';
      await client.query(`UPDATE inventory_purchase_orders SET status = $2, updated_at = CURRENT_TIMESTAMP WHERE id = $1`, [po.id, nextPoStatus]);
      await logInventoryAuditTx(client, actorId, 'GOODS_RECEIPT', 'inventory_goods_receipt', grn.id, { grnNo, poStatus: nextPoStatus });
      return grn;
    });
  },

  async listInvoices() {
    const res = await query(`
      SELECT l.*, v.vendor_name, po.po_number, er.request_number AS expense_request_number, er.payment_status
      FROM inventory_invoice_links l
      JOIN expense_vendors v ON v.id = l.vendor_id
      LEFT JOIN inventory_purchase_orders po ON po.id = l.purchase_order_id
      LEFT JOIN expense_requests er ON er.id = l.expense_request_id
      ORDER BY l.created_at DESC
    `);
    return res.rows;
  },

  async postInvoice(payload, actorId) {
    return withTransaction(async (client) => {
      const dup = await client.query(`SELECT id FROM inventory_invoice_links WHERE vendor_id = $1 AND invoice_number = $2`, [payload.vendor_id, payload.invoice_number]);
      if (dup.rows.length) throw new ApiError(409, `Duplicate invoice "${payload.invoice_number}" already posted for this vendor.`);

      const total = Number((Number(payload.subtotal) + Number(payload.tax_amount || 0)).toFixed(2));
      let expReqId = null;
      if (payload.create_expense_request && total > 0) {
        const expCatId = (await client.query(`SELECT id FROM expense_categories WHERE code = 'INV-ASSET' LIMIT 1`)).rows[0]?.id;
        if (expCatId) {
          const reqNo = `EXP-INV-${Date.now().toString(36).toUpperCase()}`;
          const er = await client.query(
            `INSERT INTO expense_requests (request_number, title, description, expense_type, category_id, vendor_id, requested_by, estimated_amount, approval_status, payment_status)
             VALUES ($1,$2,$3,'purchase',$4,$5,$6,$7,'pending_principal','unpaid') RETURNING id`,
            [reqNo, `Inventory Invoice ${payload.invoice_number}`, `PO Invoice linked via Inventory Management`, expCatId, payload.vendor_id, actorId, total]
          );
          expReqId = er.rows[0].id;
        }
      }

      const ins = await client.query(
        `INSERT INTO inventory_invoice_links (vendor_id, invoice_number, purchase_order_id, goods_receipt_id, expense_request_id, subtotal, tax_amount, total_amount)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
        [payload.vendor_id, payload.invoice_number, payload.purchase_order_id || null, payload.goods_receipt_id || null, expReqId, payload.subtotal, payload.tax_amount, total]
      );
      return ins.rows[0];
    });
  },

  async listMaintenanceAndOps() {
    const [mRes, dlRes, dispRes, audRes, warRes, movRes] = await Promise.all([
      query(`SELECT m.*, a.asset_code, a.asset_name, er.request_number AS expense_request_number FROM inventory_maintenance_records m JOIN inventory_assets a ON a.id = m.asset_id LEFT JOIN expense_requests er ON er.id = m.expense_request_id ORDER BY m.created_at DESC LIMIT 120`),
      query(`SELECT d.*, a.asset_code, a.asset_name FROM inventory_damage_lost_reports d JOIN inventory_assets a ON a.id = d.asset_id ORDER BY d.created_at DESC LIMIT 100`),
      query(`SELECT dr.*, a.asset_code, a.asset_name FROM inventory_disposal_records dr JOIN inventory_assets a ON a.id = dr.asset_id ORDER BY dr.created_at DESC LIMIT 100`),
      query(`SELECT au.*, l.location_name FROM inventory_audits au LEFT JOIN inventory_locations l ON l.id = au.location_id ORDER BY au.created_at DESC LIMIT 60`),
      query(`SELECT w.*, a.asset_code, a.asset_name, (w.warranty_end_date - CURRENT_DATE)::int AS days_left FROM inventory_warranties w JOIN inventory_assets a ON a.id = w.asset_id ORDER BY w.warranty_end_date ASC LIMIT 120`),
      query(`SELECT m.*, s.sku, s.item_name FROM inventory_stock_movements m JOIN inventory_stock_items s ON s.id = m.stock_item_id ORDER BY m.created_at DESC LIMIT 150`),
    ]);
    return { maintenance: mRes.rows, damage_lost: dlRes.rows, disposals: dispRes.rows, audits: audRes.rows, warranties: warRes.rows, stock_movements: movRes.rows };
  },

  async createMaintenance(payload, actorId) {
    return withTransaction(async (client) => {
      let expReqId = null;
      if (payload.create_expense_request && Number(payload.estimated_cost || 0) > 0) {
        const expCatId = (await client.query(`SELECT id FROM expense_categories WHERE code = 'INV-ASSET' LIMIT 1`)).rows[0]?.id;
        if (expCatId) {
          const er = await client.query(
            `INSERT INTO expense_requests (request_number, title, description, expense_type, category_id, requested_by, estimated_amount, approval_status, payment_status)
             VALUES ($1,$2,$3,'maintenance',$4,$5,$6,'pending_principal','unpaid') RETURNING id`,
            [`EXP-IMN-${Date.now().toString(36).toUpperCase()}`, `Asset ${payload.request_type}`, payload.description, expCatId, actorId, payload.estimated_cost]
          );
          expReqId = er.rows[0].id;
        }
      }
      const tkt = `IMNT-${Date.now().toString(36).toUpperCase()}`;
      const ins = await client.query(
        `INSERT INTO inventory_maintenance_records (ticket_number, asset_id, request_type, description, priority, estimated_cost, expense_request_id, reported_by)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
        [tkt, payload.asset_id, payload.request_type, payload.description, payload.priority, payload.estimated_cost, expReqId, actorId || null]
      );
      await client.query(`UPDATE inventory_assets SET status = 'under_maintenance', updated_at = CURRENT_TIMESTAMP WHERE id = $1`, [payload.asset_id]);
      return ins.rows[0];
    });
  },

  async completeMaintenance(id, payload) {
    return withTransaction(async (client) => {
      const upd = await client.query(
        `UPDATE inventory_maintenance_records SET status = $2, actual_cost = COALESCE($3, actual_cost), updated_at = CURRENT_TIMESTAMP WHERE id = $1 RETURNING *`,
        [id, payload.status, payload.actual_cost ?? null]
      );
      if (!upd.rows.length) throw new ApiError(404, 'Maintenance record not found.');
      if (payload.status === 'completed') {
        await client.query(`UPDATE inventory_assets SET status = 'available', updated_at = CURRENT_TIMESTAMP WHERE id = $1 AND status = 'under_maintenance'`, [upd.rows[0].asset_id]);
      }
      return upd.rows[0];
    });
  },

  async reportDamageOrLost(payload, actorId) {
    return withTransaction(async (client) => {
      const repNo = `DLR-${Date.now().toString(36).toUpperCase()}`;
      const ins = await client.query(
        `INSERT INTO inventory_damage_lost_reports (report_number, asset_id, report_type, last_known_location, description, repair_estimate, reported_by)
         VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
        [repNo, payload.asset_id, payload.report_type, payload.last_known_location || null, payload.description, payload.repair_estimate, actorId || null]
      );
      await client.query(`UPDATE inventory_assets SET status = $2, updated_at = CURRENT_TIMESTAMP WHERE id = $1`, [payload.asset_id, payload.report_type]);
      return ins.rows[0];
    });
  },

  async requestDisposal(payload, actorId) {
    const dispNo = `DSP-${Date.now().toString(36).toUpperCase()}`;
    const res = await query(
      `INSERT INTO inventory_disposal_records (disposal_number, asset_id, reason, disposal_method, scrap_value, requested_by)
       VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`,
      [dispNo, payload.asset_id, payload.reason, payload.disposal_method, payload.scrap_value, actorId || null]
    );
    return res.rows[0];
  },

  async decideDisposal(id, payload, actorId) {
    return withTransaction(async (client) => {
      const upd = await client.query(
        `UPDATE inventory_disposal_records SET status = $2::varchar, approved_by = $3, disposal_date = CASE WHEN $2::text = 'completed' THEN CURRENT_DATE ELSE disposal_date END WHERE id = $1 RETURNING *`,
        [id, payload.status, actorId || null]
      );
      if (!upd.rows.length) throw new ApiError(404, 'Disposal record not found.');
      if (payload.status === 'completed') {
        await client.query(`UPDATE inventory_assets SET status = 'disposed', updated_at = CURRENT_TIMESTAMP WHERE id = $1`, [upd.rows[0].asset_id]);
      }
      return upd.rows[0];
    });
  },

  async startAudit(payload, actorId) {
    const code = `IAUD-${String(Date.now()).slice(-6)}`;
    const cnt = (await query(`SELECT COUNT(*)::int AS c FROM inventory_assets WHERE status <> 'disposed' AND ($1::uuid IS NULL OR location_id = $1::uuid)`, [payload.location_id || null])).rows[0].c;
    const res = await query(
      `INSERT INTO inventory_audits (audit_code, audit_title, location_id, department_id, auditor_user_id, expected_count)
       VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`,
      [code, payload.audit_title, payload.location_id || null, payload.department_id || null, actorId || null, cnt]
    );
    return res.rows[0];
  },

  async scanAuditItem(auditId, payload) {
    return withTransaction(async (client) => {
      let assetId = payload.asset_id;
      if (!assetId && payload.qr_identifier) {
        assetId = (await client.query(`SELECT id FROM inventory_assets WHERE qr_identifier = $1 OR barcode_value = $1 LIMIT 1`, [payload.qr_identifier])).rows[0]?.id;
      }
      if (!assetId) throw new ApiError(404, 'Asset not found for QR/barcode.');
      const a = (await client.query(`SELECT location_id FROM inventory_assets WHERE id = $1`, [assetId])).rows[0];
      const ins = await client.query(
        `INSERT INTO inventory_audit_items (audit_id, asset_id, expected_location_id, found_location_id, verification_status, remarks)
         VALUES ($1,$2,$3,$4,$5,$6) ON CONFLICT (audit_id, asset_id) DO UPDATE SET verification_status = EXCLUDED.verification_status RETURNING *`,
        [auditId, assetId, a.location_id, payload.found_location_id || null, payload.verification_status, payload.remarks || null]
      );
      await client.query(
        `UPDATE inventory_audits SET found_count = (SELECT COUNT(*)::int FROM inventory_audit_items WHERE audit_id = $1 AND verification_status = 'verified'),
         discrepancy_count = (SELECT COUNT(*)::int FROM inventory_audit_items WHERE audit_id = $1 AND verification_status <> 'verified') WHERE id = $1`,
        [auditId]
      );
      return ins.rows[0];
    });
  },

  async updateSettings(payload, actorId) {
    const res = await query(
      `UPDATE inventory_settings
       SET chairman_approval_threshold = COALESCE($1, chairman_approval_threshold),
           principal_approval_threshold = COALESCE($2, principal_approval_threshold),
           allow_student_asset_borrowing = COALESCE($3, allow_student_asset_borrowing),
           block_self_purchase_approval = COALESCE($4, block_self_purchase_approval),
           warranty_alert_days = COALESCE($5, warranty_alert_days),
           updated_by = $6, updated_at = CURRENT_TIMESTAMP
       WHERE id = 1 RETURNING *`,
      [payload.chairman_approval_threshold, payload.principal_approval_threshold, payload.allow_student_asset_borrowing, payload.block_self_purchase_approval, payload.warranty_alert_days, actorId || null]
    );
    return res.rows[0];
  },

  async listActivityLogs() {
    const res = await query(`SELECT al.*, u.email AS actor_email FROM inventory_activity_logs al LEFT JOIN users u ON u.id = al.actor_id ORDER BY al.created_at DESC LIMIT 150`);
    return res.rows;
  },
};
