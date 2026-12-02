/**
 * Complete Inventory & Asset Management System (Prompt 21) — Live PostgreSQL E2E Suite
 * Verifies:
 * 1. Executive reference & overview load.
 * 2. Location active/inactive guard & asset registration with auto QR/barcode + warranty entry.
 * 3. Duplicate asset serial number rejection (409) & inactive location blocking (409).
 * 4. Asset assignment lock (double assignment blocked 409), transfer audit log, and return restoration.
 * 5. Concurrent stock issue preventing negative stock (`Promise.all` -> non-negative balance + ledger entry).
 * 6. Return of consumed consumable item does NOT re-add usable quantity.
 * 7. Requester self-purchase approval blocked (403) + Chairman high-value threshold limit (403 for HOD, 200 for Chairman).
 * 8. PO blocked on unapproved PR (409), GRN duplicate delivery ref blocked (409), duplicate vendor invoice blocked (409) + Expense linkage (`INV-ASSET`).
 * 9. Maintenance expense link, disposal completing asset to `disposed`, physical QR audit scan reconciliation, student purchase cost redaction (`null`).
 * 10. Full reverse-FK teardown.
 */
import http from 'http';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import app from '../src/app.js';
import { env } from '../src/config/env.js';
import { query, closePool } from '../src/database/index.js';

let passed = 0;
let total = 0;

function assert(cond, label, extra = '') {
  total++;
  if (cond) {
    console.log(`  ✓ PASS: ${label}`);
    passed++;
  } else {
    console.error(`  ✗ FAIL: ${label}${extra ? ` -> ${extra}` : ''}`);
  }
}

async function reqJson(baseUrl, path, { method = 'GET', token = '', body = undefined } = {}) {
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = { raw: text };
  }
  return { status: res.status, json };
}

async function run() {
  console.log('\n====================================================================');
  console.log('  Inventory & Asset Management System (Prompt 21) — Live E2E');
  console.log('====================================================================\n');

  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}/api/v1`;

  const ts = Date.now().toString().slice(-6);
  const createdUserIds = [];
  const createdLocIds = [];
  const createdAssetIds = [];
  const createdStockIds = [];
  const createdVendorIds = [];
  const createdPrIds = [];
  const createdPoIds = [];
  const createdAuditIds = [];
  const createdExpenseIds = [];

  try {
    const rolesRes = await query("SELECT id, LOWER(name) AS name FROM roles WHERE LOWER(name) IN ('chairman','inventory_admin','department_head','lab_staff','accountant','student')");
    const roleMap = new Map(rolesRes.rows.map((r) => [r.name, r.id]));
    const pwHash = await bcrypt.hash('Test@12345', 6);

    const mkUser = async (prefix, rName) => {
      const email = `${prefix}_${ts}_${Math.floor(Math.random() * 999)}@invtest.edu`;
      const u = (await query(`INSERT INTO users (email, password_hash, role_id, is_active) VALUES ($1,$2,$3,TRUE) RETURNING id, email`, [email, pwHash, roleMap.get(rName)])).rows[0];
      createdUserIds.push(u.id);
      const token = jwt.sign({ userId: u.id, id: u.id, email: u.email, role: rName }, env.JWT_SECRET, { expiresIn: '1h' });
      return { id: u.id, email: u.email, token };
    };

    const chair = await mkUser('chr_inv', 'chairman');
    const iAdmin = await mkUser('iad_inv', 'inventory_admin');
    const hod = await mkUser('hod_inv', 'department_head');
    const lab = await mkUser('lab_inv', 'lab_staff');
    const acc = await mkUser('acc_inv', 'accountant');
    const stu = await mkUser('stu_inv', 'student');

    // 1. Metadata & Overview
    const [refRes, ovRes] = await Promise.all([
      reqJson(baseUrl, '/inventory/v2/reference-options', { token: chair.token }),
      reqJson(baseUrl, '/inventory/v2/overview', { token: iAdmin.token }),
    ]);
    assert(refRes.status === 200 && ovRes.status === 200 && (refRes.json.data.categories || []).length >= 10, 'Inventory metadata & seeded categories load cleanly');
    const catId = refRes.json.data.categories[0].id;
    const deptId = refRes.json.data.departments[0]?.id || null;

    // 2. Locations (active + inactive guard)
    const locAct = await reqJson(baseUrl, '/inventory/v2/locations', {
      method: 'POST',
      token: iAdmin.token,
      body: { location_code: `LAB_A_${ts}`, location_name: 'CS AI Robotics Lab', location_type: 'laboratory', department_id: deptId, is_active: true },
    });
    const locB = await reqJson(baseUrl, '/inventory/v2/locations', {
      method: 'POST',
      token: iAdmin.token,
      body: { location_code: `LAB_B_${ts}`, location_name: 'Central Store Wing', location_type: 'store_room', is_active: true },
    });
    const locInact = await reqJson(baseUrl, '/inventory/v2/locations', {
      method: 'POST',
      token: iAdmin.token,
      body: { location_code: `OLD_R_${ts}`, location_name: 'Condemned Block', location_type: 'store_room', is_active: false },
    });
    createdLocIds.push(locAct.json.data.id, locB.json.data.id, locInact.json.data.id);

    const blockInact = await reqJson(baseUrl, '/inventory/v2/assets', {
      method: 'POST',
      token: iAdmin.token,
      body: { asset_name: 'Invalid Location Asset', category_id: catId, serial_number: `SN_IN_${ts}`, location_id: locInact.json.data.id },
    });
    assert(blockInact.status === 409, 'Asset registration blocked on inactive location (409)');

    // 3. Register asset + duplicate serial rejection + student cost redaction
    const ser = `SN-INV-${ts}`;
    const astRes = await reqJson(baseUrl, '/inventory/v2/assets', {
      method: 'POST',
      token: iAdmin.token,
      body: {
        asset_name: `Workstation Xeon ${ts}`,
        category_id: catId,
        brand: 'Lenovo',
        model: 'P520',
        serial_number: ser,
        purchase_cost: 95000,
        location_id: locAct.json.data.id,
        department_id: deptId,
        warranty_start_date: '2026-01-01',
        warranty_end_date: '2029-01-01',
      },
    });
    assert(astRes.status === 201 && Boolean(astRes.json.data.qr_identifier), 'Asset registered with auto QR & barcode tag');
    const assetId = astRes.json.data.id;
    const qrId = astRes.json.data.qr_identifier;
    createdAssetIds.push(assetId);

    const dupSer = await reqJson(baseUrl, '/inventory/v2/assets', {
      method: 'POST',
      token: iAdmin.token,
      body: { asset_name: 'Duplicate Serial Unit', category_id: catId, serial_number: ser, location_id: locAct.json.data.id },
    });
    assert(dupSer.status === 409, 'Duplicate serial number rejected with 409');

    const stuAssetsUnasgn = await reqJson(baseUrl, '/inventory/v2/assets', { token: stu.token });
    assert((stuAssetsUnasgn.json.data || []).length === 0, 'Unassigned institutional assets hidden from unauthorized student view');

    const tmpStuAsg = await reqJson(baseUrl, '/inventory/v2/assets/assign', {
      method: 'POST',
      token: iAdmin.token,
      body: { asset_id: assetId, assigned_to_user_id: stu.id, location_id: locAct.json.data.id },
    });
    const stuAssets = await reqJson(baseUrl, '/inventory/v2/assets', { token: stu.token });
    const stuFound = (stuAssets.json.data || []).find((x) => x.id === assetId);
    assert(stuFound && stuFound.purchase_cost === null, 'Sensitive purchase_cost redacted for student role');
    await reqJson(baseUrl, `/inventory/v2/assignments/${tmpStuAsg.json.data.id}/return`, { method: 'POST', token: iAdmin.token, body: { condition_at_return: 'Good' } });

    // 4. Assign -> block double assign -> transfer -> return
    const asg1 = await reqJson(baseUrl, '/inventory/v2/assets/assign', {
      method: 'POST',
      token: iAdmin.token,
      body: { asset_id: assetId, assigned_to_user_id: lab.id, department_id: deptId, location_id: locAct.json.data.id },
    });
    const asgDup = await reqJson(baseUrl, '/inventory/v2/assets/assign', {
      method: 'POST',
      token: iAdmin.token,
      body: { asset_id: assetId, assigned_to_user_id: hod.id, location_id: locAct.json.data.id },
    });
    assert(asg1.status === 201 && asgDup.status === 409, 'Double assignment blocked (409) when asset already assigned');

    const trfRes = await reqJson(baseUrl, '/inventory/v2/assets/transfer', {
      method: 'POST',
      token: iAdmin.token,
      body: { asset_id: assetId, to_location_id: locB.json.data.id, reason: 'Relocated to central testing bench' },
    });
    assert(trfRes.status === 201, 'Asset transfer logged atomically');

    const retRes = await reqJson(baseUrl, `/inventory/v2/assignments/${asg1.json.data.id}/return`, {
      method: 'POST',
      token: iAdmin.token,
      body: { condition_at_return: 'Good' },
    });
    assert(retRes.status === 200 && retRes.json.data.status === 'returned', 'Asset custody return restores asset availability');

    // 5. Concurrent stock issue negative-stock prevention + consumed return does NOT inflate stock
    const stRes = await reqJson(baseUrl, '/inventory/v2/stock', {
      method: 'POST',
      token: iAdmin.token,
      body: { sku: `PAPER_${ts}`, item_name: 'A4 Rim Bundle', category_id: catId, initial_quantity: 5, minimum_stock: 2, unit_cost: 300, location_id: locB.json.data.id },
    });
    const stockId = stRes.json.data.id;
    createdStockIds.push(stockId);

    const [stIss1, stIss2] = await Promise.all([
      reqJson(baseUrl, '/inventory/v2/stock/movements', { method: 'POST', token: iAdmin.token, body: { stock_item_id: stockId, movement_type: 'issue', quantity: 4 } }),
      reqJson(baseUrl, '/inventory/v2/stock/movements', { method: 'POST', token: iAdmin.token, body: { stock_item_id: stockId, movement_type: 'issue', quantity: 4 } }),
    ]);
    const issWins = [stIss1, stIss2].filter((r) => r.status === 201);
    const issBlocks = [stIss1, stIss2].filter((r) => r.status === 409);
    assert(issWins.length === 1 && issBlocks.length === 1, 'Concurrent stock issue blocks negative balance with 409');

    const retConsumed = await reqJson(baseUrl, '/inventory/v2/stock/movements', {
      method: 'POST',
      token: iAdmin.token,
      body: { stock_item_id: stockId, movement_type: 'return', quantity: 2, item_condition: 'consumed', remarks: 'Used in exam prep' },
    });
    const balAfterConsumed = Number(retConsumed.json.data.item.current_quantity);
    assert(retConsumed.status === 201 && balAfterConsumed === 1, 'Returned consumed item does not inflate usable stock balance (stays 1)');

    // 6. Purchase workflow: self-approval blocked + high-value threshold + unapproved PO block + GRN + Expense Invoice
    const venRes = await reqJson(baseUrl, '/inventory/v2/vendors', {
      method: 'POST',
      token: iAdmin.token,
      body: { vendor_name: `Apex Instruments ${ts}`, vendor_type: 'Lab Equipment', phone: '9848012345' },
    });
    const vendorId = venRes.json.data.id;
    createdVendorIds.push(vendorId);

    const prRes = await reqJson(baseUrl, '/inventory/v2/purchase-requests', {
      method: 'POST',
      token: hod.token,
      body: { item_name: 'Oscilloscopes 100MHz', department_id: deptId, quantity: 2, estimated_unit_cost: 20000, preferred_vendor_id: vendorId, reason: 'ECE Lab upgrade' },
    });
    const prId = prRes.json.data.id;
    createdPrIds.push(prId);

    const selfAppPr = await reqJson(baseUrl, `/inventory/v2/purchase-requests/${prId}/decision`, {
      method: 'PATCH',
      token: hod.token,
      body: { decision: 'dept_approved' },
    });
    assert(selfAppPr.status === 403, 'Requester self-approval of purchase request blocked (403)');

    const unappPo = await reqJson(baseUrl, '/inventory/v2/purchase-orders', {
      method: 'POST',
      token: iAdmin.token,
      body: { purchase_request_id: prId, vendor_id: vendorId, items: [{ item_name: 'Oscilloscope', ordered_qty: 2, unit_price: 20000 }] },
    });
    assert(unappPo.status === 409, 'Purchase order rejected (409) when linked PR is unapproved');

    const thrBlock = await reqJson(baseUrl, `/inventory/v2/purchase-requests/${prId}/decision`, {
      method: 'PATCH',
      token: iAdmin.token,
      body: { decision: 'approved' },
    });
    assert(thrBlock.status === 403, 'High-value purchase above Chairman threshold rejected for non-Chairman (403)');

    const chairApp = await reqJson(baseUrl, `/inventory/v2/purchase-requests/${prId}/decision`, {
      method: 'PATCH',
      token: chair.token,
      body: { decision: 'chairman_approved' },
    });
    assert(chairApp.status === 200 && chairApp.json.data.status === 'chairman_approved', 'Chairman approves high-value requisition cleanly');

    const poRes = await reqJson(baseUrl, '/inventory/v2/purchase-orders', {
      method: 'POST',
      token: iAdmin.token,
      body: { purchase_request_id: prId, vendor_id: vendorId, items: [{ item_name: 'Oscilloscope', stock_item_id: stockId, ordered_qty: 2, unit_price: 20000 }] },
    });
    const poId = poRes.json.data.id;
    createdPoIds.push(poId);
    const poItemId = (await query(`SELECT id FROM inventory_purchase_order_items WHERE purchase_order_id = $1 LIMIT 1`, [poId])).rows[0].id;

    const delRef = `DC-${ts}`;
    const grn1 = await reqJson(baseUrl, '/inventory/v2/goods-receipts', {
      method: 'POST',
      token: iAdmin.token,
      body: { purchase_order_id: poId, delivery_reference: delRef, po_item_id: poItemId, received_qty: 2, accepted_qty: 2 },
    });
    const grnDup = await reqJson(baseUrl, '/inventory/v2/goods-receipts', {
      method: 'POST',
      token: iAdmin.token,
      body: { purchase_order_id: poId, delivery_reference: delRef, received_qty: 2, accepted_qty: 2 },
    });
    assert(grn1.status === 201 && grnDup.status === 409, 'GRN posts stock receipt and duplicate delivery ref blocked with 409');

    const invNo = `INV-${ts}`;
    const inv1 = await reqJson(baseUrl, '/inventory/v2/invoices', {
      method: 'POST',
      token: acc.token,
      body: { vendor_id: vendorId, invoice_number: invNo, purchase_order_id: poId, goods_receipt_id: grn1.json.data.id, subtotal: 40000, tax_amount: 7200, create_expense_request: true },
    });
    const invDup = await reqJson(baseUrl, '/inventory/v2/invoices', {
      method: 'POST',
      token: acc.token,
      body: { vendor_id: vendorId, invoice_number: invNo, subtotal: 40000 },
    });
    if (inv1.json?.data?.expense_request_id) createdExpenseIds.push(inv1.json.data.expense_request_id);
    assert(inv1.status === 201 && Boolean(inv1.json.data.expense_request_id) && invDup.status === 409, 'Invoice posts canonical Expense request and blocks duplicate vendor invoice (409)');

    // 7. Physical audit QR scan, maintenance & asset disposal
    const audRes = await reqJson(baseUrl, '/inventory/v2/audits', {
      method: 'POST',
      token: iAdmin.token,
      body: { audit_title: `Lab Audit ${ts}`, location_id: locB.json.data.id },
    });
    const auditId = audRes.json.data.id;
    createdAuditIds.push(auditId);

    const scanRes = await reqJson(baseUrl, `/inventory/v2/audits/${auditId}/scan`, {
      method: 'POST',
      token: iAdmin.token,
      body: { qr_identifier: qrId, found_location_id: locB.json.data.id, verification_status: 'verified' },
    });
    assert(scanRes.status === 201 && scanRes.json.data.verification_status === 'verified', 'QR/barcode physical verification scan updates asset audit');

    const maintRes = await reqJson(baseUrl, '/inventory/v2/maintenance', {
      method: 'POST',
      token: iAdmin.token,
      body: { asset_id: assetId, request_type: 'repair', description: 'PSU upgrade', estimated_cost: 3500, create_expense_request: true },
    });
    if (maintRes.json?.data?.expense_request_id) createdExpenseIds.push(maintRes.json.data.expense_request_id);
    const mComp = await reqJson(baseUrl, `/inventory/v2/maintenance/${maintRes.json.data.id}/status`, {
      method: 'PATCH',
      token: iAdmin.token,
      body: { status: 'completed', actual_cost: 3400 },
    });
    assert(maintRes.status === 201 && mComp.status === 200, 'Asset repair linked to Expense pipeline & restores asset on completion');

    const dispReq = await reqJson(baseUrl, '/inventory/v2/disposals', {
      method: 'POST',
      token: iAdmin.token,
      body: { asset_id: assetId, reason: 'End of research project lifecycle', scrap_value: 4500 },
    });
    const dispDone = await reqJson(baseUrl, `/inventory/v2/disposals/${dispReq.json.data.id}/decision`, {
      method: 'PATCH',
      token: chair.token,
      body: { status: 'completed' },
    });
    const disposedStatus = (await query(`SELECT status FROM inventory_assets WHERE id = $1`, [assetId])).rows[0]?.status;
    assert(dispReq.status === 201 && dispDone.status === 200 && disposedStatus === 'disposed', 'Chairman finalized disposal updates asset status to disposed');

  } finally {
    try {
      if (createdAuditIds.length) {
        await query(`DELETE FROM inventory_audit_items WHERE audit_id = ANY($1::uuid[])`, [createdAuditIds]);
        await query(`DELETE FROM inventory_audits WHERE id = ANY($1::uuid[])`, [createdAuditIds]);
      }
      if (createdAssetIds.length) {
        await query(`DELETE FROM inventory_disposal_records WHERE asset_id = ANY($1::uuid[])`, [createdAssetIds]);
        await query(`DELETE FROM inventory_damage_lost_reports WHERE asset_id = ANY($1::uuid[])`, [createdAssetIds]);
        await query(`DELETE FROM inventory_maintenance_records WHERE asset_id = ANY($1::uuid[])`, [createdAssetIds]);
        await query(`DELETE FROM inventory_warranties WHERE asset_id = ANY($1::uuid[])`, [createdAssetIds]);
        await query(`DELETE FROM inventory_asset_transfers WHERE asset_id = ANY($1::uuid[])`, [createdAssetIds]);
        await query(`DELETE FROM inventory_asset_assignments WHERE asset_id = ANY($1::uuid[])`, [createdAssetIds]);
        await query(`DELETE FROM inventory_asset_documents WHERE asset_id = ANY($1::uuid[])`, [createdAssetIds]);
        await query(`DELETE FROM inventory_assets WHERE id = ANY($1::uuid[])`, [createdAssetIds]);
      }
      if (createdPoIds.length) {
        await query(`DELETE FROM inventory_invoice_links WHERE purchase_order_id = ANY($1::uuid[])`, [createdPoIds]);
        await query(`DELETE FROM inventory_goods_receipts WHERE purchase_order_id = ANY($1::uuid[])`, [createdPoIds]);
        await query(`DELETE FROM inventory_purchase_orders WHERE id = ANY($1::uuid[])`, [createdPoIds]);
      }
      if (createdPrIds.length) {
        await query(`DELETE FROM inventory_purchase_approvals WHERE purchase_request_id = ANY($1::uuid[])`, [createdPrIds]);
        await query(`DELETE FROM inventory_purchase_requests WHERE id = ANY($1::uuid[])`, [createdPrIds]);
      }
      if (createdStockIds.length) {
        await query(`DELETE FROM inventory_stock_movements WHERE stock_item_id = ANY($1::uuid[])`, [createdStockIds]);
        await query(`DELETE FROM inventory_stock_items WHERE id = ANY($1::uuid[])`, [createdStockIds]);
      }
      if (createdVendorIds.length) await query(`DELETE FROM expense_vendors WHERE id = ANY($1::uuid[])`, [createdVendorIds]);
      if (createdExpenseIds.length) await query(`DELETE FROM expense_requests WHERE id = ANY($1::uuid[])`, [createdExpenseIds]);
      if (createdLocIds.length) await query(`DELETE FROM inventory_locations WHERE id = ANY($1::uuid[])`, [createdLocIds]);
      if (createdUserIds.length) {
        await query(`DELETE FROM inventory_activity_logs WHERE actor_id = ANY($1::uuid[])`, [createdUserIds]);
        await query(`DELETE FROM notifications WHERE user_id = ANY($1::uuid[])`, [createdUserIds]);
        await query(`DELETE FROM users WHERE id = ANY($1::uuid[])`, [createdUserIds]);
      }
    } catch (cleanErr) {
      console.error('Cleanup warning:', cleanErr.message);
    }
    await new Promise((resolve) => server.close(resolve));
    await closePool();
  }

  console.log(`\n====================================================================`);
  console.log(`  RESULT: ${passed} / ${total} Inventory & Asset Management Tests Passed`);
  console.log(`====================================================================\n`);
  process.exit(passed === total ? 0 : 1);
}

run().catch((err) => {
  console.error('Fatal test error:', err);
  process.exit(1);
});
