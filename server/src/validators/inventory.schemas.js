import { z } from 'zod';

const optUuid = z.string().uuid().optional().nullable();
const optInt = z.coerce.number().int().positive().optional().nullable();

export const invCategorySchema = z.object({
  id: optUuid,
  code: z.string().trim().min(2).max(40),
  name: z.string().trim().min(2).max(120),
  asset_tracking_mode: z.enum(['individual_asset', 'stock_consumable', 'both']).default('individual_asset'),
  requires_serial_number: z.boolean().default(true),
  requires_warranty: z.boolean().default(false),
  requires_maintenance: z.boolean().default(false),
  depreciation_rate_pct: z.coerce.number().min(0).max(100).default(10),
});

export const invSubcategorySchema = z.object({
  category_id: z.string().uuid(),
  code: z.string().trim().min(2).max(40),
  name: z.string().trim().min(2).max(120),
  description: z.string().trim().max(500).optional().nullable(),
});

export const invLocationSchema = z.object({
  location_code: z.string().trim().min(2).max(50),
  location_name: z.string().trim().min(2).max(150),
  location_type: z.enum(['campus', 'building', 'floor', 'room', 'laboratory', 'classroom', 'office', 'library', 'hostel', 'store_room']).default('classroom'),
  branch_id: optInt,
  department_id: optInt,
  hostel_id: optUuid,
  library_id: optUuid,
  is_active: z.boolean().default(true),
});

export const invAssetSchema = z.object({
  id: optUuid,
  asset_code: z.string().trim().max(60).optional(),
  asset_name: z.string().trim().min(2).max(180),
  category_id: z.string().uuid(),
  subcategory_id: optUuid,
  brand: z.string().trim().max(100).optional().nullable(),
  model: z.string().trim().max(100).optional().nullable(),
  serial_number: z.string().trim().max(120).optional().nullable(),
  manufacturer: z.string().trim().max(120).optional().nullable(),
  specs_json: z.record(z.any()).optional().default({}),
  purchase_date: z.string().optional().nullable(),
  purchase_cost: z.coerce.number().min(0).default(0),
  vendor_id: optUuid,
  warranty_start_date: z.string().optional().nullable(),
  warranty_end_date: z.string().optional().nullable(),
  location_id: optUuid,
  hostel_room_id: optUuid,
  branch_id: optInt,
  department_id: optInt,
  notes: z.string().trim().max(500).optional().nullable(),
});

export const assignAssetSchema = z.object({
  asset_id: z.string().uuid(),
  assigned_to_user_id: optUuid,
  assigned_to_student_id: optUuid,
  department_id: optInt,
  location_id: optUuid,
  expected_return_date: z.string().optional().nullable(),
  condition_at_issue: z.string().trim().max(40).default('Good'),
});

export const returnAssetSchema = z.object({
  condition_at_return: z.string().trim().max(40).default('Good'),
  missing_accessories: z.string().trim().max(300).optional().nullable(),
  damage_remarks: z.string().trim().max(500).optional().nullable(),
  send_to_maintenance: z.boolean().optional().default(false),
});

export const transferAssetSchema = z.object({
  asset_id: z.string().uuid(),
  to_location_id: z.string().uuid(),
  to_department_id: optInt,
  reason: z.string().trim().min(2).max(500),
});

export const stockItemSchema = z.object({
  sku: z.string().trim().min(2).max(60),
  item_name: z.string().trim().min(2).max(180),
  category_id: optUuid,
  unit_of_measure: z.string().trim().max(30).default('Units'),
  initial_quantity: z.coerce.number().min(0).default(0),
  minimum_stock: z.coerce.number().min(0).default(5),
  reorder_level: z.coerce.number().min(0).default(10),
  location_id: optUuid,
  preferred_vendor_id: optUuid,
  unit_cost: z.coerce.number().min(0).default(0),
  is_consumable: z.boolean().default(true),
  is_hazardous: z.boolean().default(false),
});

export const stockMoveSchema = z.object({
  stock_item_id: z.string().uuid(),
  movement_type: z.enum(['receipt', 'issue', 'return', 'transfer', 'adjustment']),
  quantity: z.coerce.number().positive(),
  department_id: optInt,
  issued_to_user_id: optUuid,
  target_location_id: optUuid,
  item_condition: z.enum(['usable', 'consumed', 'damaged']).optional().default('usable'),
  remarks: z.string().trim().max(500).optional().nullable(),
});

export const invVendorSchema = z.object({
  vendor_code: z.string().trim().max(50).optional(),
  vendor_name: z.string().trim().min(2).max(150),
  vendor_type: z.string().trim().max(60).default('Supplier'),
  contact_person: z.string().trim().max(120).optional().nullable(),
  phone: z.string().trim().max(40).optional().nullable(),
  email: z.string().trim().email().optional().nullable().or(z.literal('')),
  tax_gst_number: z.string().trim().max(50).optional().nullable(),
});

export const purchaseRequestSchema = z.object({
  department_id: optInt,
  branch_id: optInt,
  item_name: z.string().trim().min(2).max(180),
  category_id: optUuid,
  stock_item_id: optUuid,
  quantity: z.coerce.number().positive(),
  estimated_unit_cost: z.coerce.number().min(0),
  priority: z.enum(['low', 'normal', 'high', 'urgent']).default('normal'),
  preferred_vendor_id: optUuid,
  reason: z.string().trim().min(3).max(500),
});

export const purchaseDecisionSchema = z.object({
  decision: z.enum(['dept_approved', 'principal_approved', 'chairman_approved', 'approved', 'rejected', 'returned']),
  remarks: z.string().trim().max(500).optional().nullable(),
});

export const purchaseOrderSchema = z.object({
  purchase_request_id: optUuid,
  vendor_id: z.string().uuid(),
  expected_delivery_date: z.string().optional().nullable(),
  tax_amount: z.coerce.number().min(0).default(0),
  discount_amount: z.coerce.number().min(0).default(0),
  terms_conditions: z.string().trim().max(500).optional().nullable(),
  items: z.array(z.object({
    item_name: z.string().trim().min(2),
    stock_item_id: optUuid,
    category_id: optUuid,
    ordered_qty: z.coerce.number().positive(),
    unit_price: z.coerce.number().min(0),
  })).min(1),
});

export const goodsReceiptSchema = z.object({
  purchase_order_id: z.string().uuid(),
  delivery_reference: z.string().trim().min(2).max(100),
  po_item_id: optUuid,
  received_qty: z.coerce.number().positive(),
  accepted_qty: z.coerce.number().min(0),
  damaged_qty: z.coerce.number().min(0).default(0),
  remarks: z.string().trim().max(500).optional().nullable(),
});

export const invInvoiceSchema = z.object({
  vendor_id: z.string().uuid(),
  invoice_number: z.string().trim().min(2).max(80),
  purchase_order_id: optUuid,
  goods_receipt_id: optUuid,
  subtotal: z.coerce.number().nonnegative(),
  tax_amount: z.coerce.number().nonnegative().default(0),
  create_expense_request: z.boolean().optional().default(true),
});

export const invMaintSchema = z.object({
  asset_id: z.string().uuid(),
  request_type: z.enum(['maintenance', 'repair']).default('maintenance'),
  description: z.string().trim().min(3).max(1000),
  priority: z.enum(['low', 'normal', 'high', 'urgent']).default('normal'),
  estimated_cost: z.coerce.number().min(0).default(0),
  create_expense_request: z.boolean().optional().default(false),
});

export const invMaintCompleteSchema = z.object({
  status: z.enum(['approved', 'in_progress', 'completed', 'rejected']),
  actual_cost: z.coerce.number().min(0).optional(),
});

export const invDamageLostSchema = z.object({
  asset_id: z.string().uuid(),
  report_type: z.enum(['damaged', 'lost']),
  last_known_location: z.string().trim().max(150).optional().nullable(),
  description: z.string().trim().min(3).max(1000),
  repair_estimate: z.coerce.number().min(0).default(0),
});

export const invDisposalSchema = z.object({
  asset_id: z.string().uuid(),
  reason: z.string().trim().min(3).max(500),
  disposal_method: z.string().trim().max(50).default('Scrap / Auction'),
  scrap_value: z.coerce.number().min(0).default(0),
});

export const invDisposalDecisionSchema = z.object({
  status: z.enum(['approved', 'completed', 'rejected']),
});

export const invAuditSchema = z.object({
  audit_title: z.string().trim().min(3).max(150),
  location_id: optUuid,
  department_id: optInt,
});

export const invAuditScanSchema = z.object({
  asset_id: optUuid,
  qr_identifier: z.string().trim().max(100).optional(),
  found_location_id: optUuid,
  verification_status: z.enum(['verified', 'missing', 'damaged', 'location_mismatch']).default('verified'),
  remarks: z.string().trim().max(300).optional().nullable(),
});

export const invSettingsSchema = z.object({
  chairman_approval_threshold: z.coerce.number().min(0).optional(),
  principal_approval_threshold: z.coerce.number().min(0).optional(),
  allow_student_asset_borrowing: z.boolean().optional(),
  block_self_purchase_approval: z.boolean().optional(),
  warranty_alert_days: z.coerce.number().int().min(1).max(365).optional(),
});
