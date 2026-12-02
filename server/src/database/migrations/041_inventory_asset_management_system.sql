-- =====================================================================
-- Migration 041: Complete College Inventory & Asset Management System
-- Reuses users, branches, departments, academic_years, faculty_profiles,
-- student_profiles, expense_vendors, expense_categories, expense_requests,
-- hostels, hostel_rooms, libraries, and notifications tables.
-- =====================================================================

INSERT INTO roles (name, display_name, description)
VALUES
  ('inventory_admin', 'Inventory & Asset Administrator', 'Asset register, stock movements, QR tracking, procurement orders, goods receipts & physical audits'),
  ('department_head', 'Head of Department', 'Departmental asset oversight, purchase approvals and equipment verification'),
  ('lab_staff', 'Laboratory Staff', 'Laboratory equipment, instruments, calibration and consumable stock issuance')
ON CONFLICT (name) DO NOTHING;

INSERT INTO expense_categories (institution_id, name, code, description, budget_group, requires_chairman_approval, allow_recurring, is_active)
VALUES (1, 'Inventory, IT & Asset Procurement', 'INV-ASSET', 'Computers, lab equipment, furniture, stationery, consumables, repairs and asset procurement', 'Assets & Infrastructure', TRUE, FALSE, TRUE)
ON CONFLICT (code) DO NOTHING;

-- 1. Categories & Subcategories (16 configurable defaults, editable)
CREATE TABLE IF NOT EXISTS inventory_categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code VARCHAR(40) UNIQUE NOT NULL,
  name VARCHAR(120) NOT NULL,
  asset_tracking_mode VARCHAR(30) NOT NULL DEFAULT 'individual_asset', -- 'individual_asset', 'stock_consumable', 'both'
  requires_serial_number BOOLEAN DEFAULT TRUE,
  requires_warranty BOOLEAN DEFAULT FALSE,
  requires_maintenance BOOLEAN DEFAULT FALSE,
  depreciation_rate_pct NUMERIC(5, 2) DEFAULT 10.00,
  description TEXT,
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

INSERT INTO inventory_categories (code, name, asset_tracking_mode, requires_serial_number, requires_warranty, requires_maintenance, depreciation_rate_pct)
VALUES
  ('INV-IT', 'Computers & IT Assets', 'individual_asset', TRUE, TRUE, TRUE, 25.00),
  ('INV-LAB', 'Laboratory Equipment', 'individual_asset', TRUE, TRUE, TRUE, 15.00),
  ('INV-FURN', 'Furniture & Fixtures', 'individual_asset', FALSE, FALSE, TRUE, 10.00),
  ('INV-PROJ', 'Projectors & Smart Displays', 'individual_asset', TRUE, TRUE, TRUE, 20.00),
  ('INV-NET', 'Networking & Servers', 'individual_asset', TRUE, TRUE, TRUE, 20.00),
  ('INV-PRINT', 'Printers & Scanners', 'individual_asset', TRUE, TRUE, TRUE, 20.00),
  ('INV-ELEC', 'Electrical Equipment', 'individual_asset', FALSE, TRUE, TRUE, 12.00),
  ('INV-SPORT', 'Sports Equipment', 'both', FALSE, FALSE, FALSE, 15.00),
  ('INV-HOSTEL', 'Hostel Equipment & Assets', 'both', FALSE, FALSE, TRUE, 10.00),
  ('INV-LIB', 'Library Physical Equipment', 'individual_asset', FALSE, TRUE, TRUE, 12.00),
  ('INV-STAT', 'Stationery & Office Supplies', 'stock_consumable', FALSE, FALSE, FALSE, 0.00),
  ('INV-CHEM', 'Lab Consumables & Chemicals', 'stock_consumable', FALSE, FALSE, FALSE, 0.00)
ON CONFLICT (code) DO NOTHING;

CREATE TABLE IF NOT EXISTS inventory_subcategories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id UUID NOT NULL REFERENCES inventory_categories(id) ON DELETE CASCADE,
  code VARCHAR(40) UNIQUE NOT NULL,
  name VARCHAR(120) NOT NULL,
  description TEXT,
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 2. Institutional Physical Locations (links cleanly with hostels, libraries, branches, departments)
CREATE TABLE IF NOT EXISTS inventory_locations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  location_code VARCHAR(50) UNIQUE NOT NULL,
  location_name VARCHAR(150) NOT NULL,
  location_type VARCHAR(40) NOT NULL DEFAULT 'classroom', -- 'campus', 'building', 'floor', 'room', 'laboratory', 'classroom', 'office', 'library', 'hostel', 'store_room'
  branch_id INT REFERENCES branches(id) ON DELETE SET NULL,
  department_id INT REFERENCES departments(id) ON DELETE SET NULL,
  hostel_id UUID REFERENCES hostels(id) ON DELETE SET NULL,
  library_id UUID REFERENCES libraries(id) ON DELETE SET NULL,
  building_name VARCHAR(100),
  floor_label VARCHAR(40),
  room_label VARCHAR(40),
  manager_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 3. Individual Asset Register & Immutable QR Identifiers
CREATE TABLE IF NOT EXISTS inventory_assets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  asset_code VARCHAR(60) UNIQUE NOT NULL,
  asset_name VARCHAR(180) NOT NULL,
  category_id UUID REFERENCES inventory_categories(id) ON DELETE RESTRICT,
  subcategory_id UUID REFERENCES inventory_subcategories(id) ON DELETE SET NULL,
  brand VARCHAR(100),
  model VARCHAR(100),
  serial_number VARCHAR(120) UNIQUE,
  manufacturer VARCHAR(120),
  specs_json JSONB DEFAULT '{}'::jsonb, -- IT CPU/RAM/OS, Lab calibration specs, without credentials
  purchase_date DATE DEFAULT CURRENT_DATE,
  purchase_cost NUMERIC(12, 2) DEFAULT 0.00,
  current_book_value NUMERIC(12, 2) DEFAULT 0.00,
  vendor_id UUID REFERENCES expense_vendors(id) ON DELETE SET NULL,
  purchase_order_id UUID,
  invoice_number VARCHAR(80),
  warranty_start_date DATE,
  warranty_end_date DATE,
  asset_condition VARCHAR(40) DEFAULT 'Good', -- 'Excellent', 'Good', 'Fair', 'Needs Repair', 'Damaged'
  location_id UUID REFERENCES inventory_locations(id) ON DELETE SET NULL,
  hostel_room_id UUID REFERENCES hostel_rooms(id) ON DELETE SET NULL,
  branch_id INT REFERENCES branches(id) ON DELETE SET NULL,
  department_id INT REFERENCES departments(id) ON DELETE SET NULL,
  assigned_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  status VARCHAR(30) NOT NULL DEFAULT 'available', -- 'available', 'assigned', 'in_use', 'under_maintenance', 'damaged', 'lost', 'retired', 'disposed'
  qr_identifier VARCHAR(100) UNIQUE NOT NULL,
  barcode_value VARCHAR(100) UNIQUE NOT NULL,
  photo_url TEXT,
  notes TEXT,
  created_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT chk_inv_asset_status CHECK (status IN ('available', 'assigned', 'in_use', 'under_maintenance', 'damaged', 'lost', 'retired', 'disposed'))
);

CREATE TABLE IF NOT EXISTS inventory_asset_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  asset_id UUID NOT NULL REFERENCES inventory_assets(id) ON DELETE CASCADE,
  doc_type VARCHAR(50) NOT NULL, -- 'invoice', 'warranty_certificate', 'manual', 'calibration_cert', 'other'
  file_url TEXT NOT NULL,
  uploaded_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS inventory_asset_assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  assignment_number VARCHAR(50) UNIQUE NOT NULL,
  asset_id UUID NOT NULL REFERENCES inventory_assets(id) ON DELETE RESTRICT,
  assigned_to_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  assigned_to_student_id UUID REFERENCES student_profiles(id) ON DELETE SET NULL,
  department_id INT REFERENCES departments(id) ON DELETE SET NULL,
  location_id UUID REFERENCES inventory_locations(id) ON DELETE SET NULL,
  assigned_date DATE NOT NULL DEFAULT CURRENT_DATE,
  expected_return_date DATE,
  returned_at TIMESTAMPTZ,
  condition_at_issue VARCHAR(40) DEFAULT 'Good',
  condition_at_return VARCHAR(40),
  missing_accessories TEXT,
  damage_remarks TEXT,
  status VARCHAR(30) NOT NULL DEFAULT 'active', -- 'active', 'returned', 'transferred', 'lost'
  issued_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_inv_active_asset_asgn ON inventory_asset_assignments(asset_id) WHERE status = 'active';

CREATE TABLE IF NOT EXISTS inventory_asset_transfers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  transfer_number VARCHAR(50) UNIQUE NOT NULL,
  asset_id UUID NOT NULL REFERENCES inventory_assets(id) ON DELETE CASCADE,
  from_location_id UUID REFERENCES inventory_locations(id) ON DELETE SET NULL,
  to_location_id UUID NOT NULL REFERENCES inventory_locations(id) ON DELETE RESTRICT,
  from_department_id INT REFERENCES departments(id) ON DELETE SET NULL,
  to_department_id INT REFERENCES departments(id) ON DELETE SET NULL,
  reason TEXT,
  transferred_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 4. Quantity-Based Consumables & Stock Ledger (Strictly Non-Negative + Movement Audit)
CREATE TABLE IF NOT EXISTS inventory_stock_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sku VARCHAR(60) UNIQUE NOT NULL,
  item_name VARCHAR(180) NOT NULL,
  category_id UUID REFERENCES inventory_categories(id) ON DELETE SET NULL,
  unit_of_measure VARCHAR(30) NOT NULL DEFAULT 'Units', -- 'Units', 'Reams', 'Boxes', 'Liters', 'Kg', 'Packets'
  current_quantity NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (current_quantity >= 0),
  minimum_stock NUMERIC(12, 2) NOT NULL DEFAULT 5,
  reorder_level NUMERIC(12, 2) NOT NULL DEFAULT 10,
  location_id UUID REFERENCES inventory_locations(id) ON DELETE SET NULL,
  preferred_vendor_id UUID REFERENCES expense_vendors(id) ON DELETE SET NULL,
  unit_cost NUMERIC(12, 2) DEFAULT 0.00,
  is_consumable BOOLEAN DEFAULT TRUE,
  is_hazardous BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS inventory_stock_movements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  movement_number VARCHAR(50) UNIQUE NOT NULL,
  stock_item_id UUID NOT NULL REFERENCES inventory_stock_items(id) ON DELETE RESTRICT,
  movement_type VARCHAR(30) NOT NULL, -- 'receipt', 'issue', 'return', 'transfer_out', 'transfer_in', 'adjustment', 'damaged_writeoff'
  quantity_change NUMERIC(12, 2) NOT NULL,
  balance_after NUMERIC(12, 2) NOT NULL CHECK (balance_after >= 0),
  location_id UUID REFERENCES inventory_locations(id) ON DELETE SET NULL,
  target_location_id UUID REFERENCES inventory_locations(id) ON DELETE SET NULL,
  department_id INT REFERENCES departments(id) ON DELETE SET NULL,
  issued_to_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  reference_type VARCHAR(50),
  reference_id VARCHAR(100),
  remarks TEXT,
  performed_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 5. Purchase Requests, Orders, Goods Receipts & Vendor Invoices (integrated with expense_vendors & expense_requests)
CREATE TABLE IF NOT EXISTS inventory_purchase_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  request_number VARCHAR(50) UNIQUE NOT NULL,
  department_id INT REFERENCES departments(id) ON DELETE SET NULL,
  branch_id INT REFERENCES branches(id) ON DELETE SET NULL,
  item_name VARCHAR(180) NOT NULL,
  category_id UUID REFERENCES inventory_categories(id) ON DELETE SET NULL,
  stock_item_id UUID REFERENCES inventory_stock_items(id) ON DELETE SET NULL,
  quantity NUMERIC(12, 2) NOT NULL CHECK (quantity > 0),
  estimated_unit_cost NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
  estimated_total NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
  priority VARCHAR(20) DEFAULT 'normal', -- 'low', 'normal', 'high', 'urgent'
  required_date DATE,
  preferred_vendor_id UUID REFERENCES expense_vendors(id) ON DELETE SET NULL,
  reason TEXT NOT NULL,
  status VARCHAR(30) NOT NULL DEFAULT 'submitted', -- 'submitted', 'dept_approved', 'principal_approved', 'chairman_approved', 'approved', 'rejected', 'returned', 'po_created'
  requested_by UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  approved_by UUID REFERENCES users(id) ON DELETE SET NULL,
  approval_notes TEXT,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS inventory_purchase_approvals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  purchase_request_id UUID NOT NULL REFERENCES inventory_purchase_requests(id) ON DELETE CASCADE,
  action VARCHAR(30) NOT NULL,
  remarks TEXT,
  actor_id UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS inventory_purchase_orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  po_number VARCHAR(50) UNIQUE NOT NULL,
  purchase_request_id UUID REFERENCES inventory_purchase_requests(id) ON DELETE SET NULL,
  vendor_id UUID NOT NULL REFERENCES expense_vendors(id) ON DELETE RESTRICT,
  expected_delivery_date DATE,
  subtotal NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
  tax_amount NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
  discount_amount NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
  total_amount NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
  terms_conditions TEXT,
  status VARCHAR(30) NOT NULL DEFAULT 'approved', -- 'draft', 'awaiting_approval', 'approved', 'sent_to_vendor', 'partially_received', 'fully_received', 'cancelled', 'closed'
  created_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS inventory_purchase_order_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  purchase_order_id UUID NOT NULL REFERENCES inventory_purchase_orders(id) ON DELETE CASCADE,
  item_name VARCHAR(180) NOT NULL,
  stock_item_id UUID REFERENCES inventory_stock_items(id) ON DELETE SET NULL,
  category_id UUID REFERENCES inventory_categories(id) ON DELETE SET NULL,
  ordered_qty NUMERIC(12, 2) NOT NULL CHECK (ordered_qty > 0),
  received_qty NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (received_qty >= 0),
  unit_price NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
  line_total NUMERIC(14, 2) NOT NULL DEFAULT 0.00
);

CREATE TABLE IF NOT EXISTS inventory_goods_receipts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  grn_number VARCHAR(50) UNIQUE NOT NULL,
  purchase_order_id UUID NOT NULL REFERENCES inventory_purchase_orders(id) ON DELETE RESTRICT,
  vendor_id UUID NOT NULL REFERENCES expense_vendors(id) ON DELETE RESTRICT,
  delivery_reference VARCHAR(100) UNIQUE NOT NULL,
  delivery_date DATE NOT NULL DEFAULT CURRENT_DATE,
  received_qty NUMERIC(12, 2) NOT NULL DEFAULT 0,
  accepted_qty NUMERIC(12, 2) NOT NULL DEFAULT 0,
  damaged_qty NUMERIC(12, 2) NOT NULL DEFAULT 0,
  remarks TEXT,
  received_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS inventory_invoice_links (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  vendor_id UUID NOT NULL REFERENCES expense_vendors(id) ON DELETE RESTRICT,
  invoice_number VARCHAR(80) NOT NULL,
  purchase_order_id UUID REFERENCES inventory_purchase_orders(id) ON DELETE SET NULL,
  goods_receipt_id UUID REFERENCES inventory_goods_receipts(id) ON DELETE SET NULL,
  expense_request_id UUID REFERENCES expense_requests(id) ON DELETE SET NULL,
  invoice_date DATE NOT NULL DEFAULT CURRENT_DATE,
  subtotal NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
  tax_amount NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
  total_amount NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
  verification_status VARCHAR(30) DEFAULT 'pending', -- 'pending', 'verified', 'rejected'
  verified_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(vendor_id, invoice_number)
);

-- 6. Warranties, Maintenance, Repairs, Damage, Loss, Disposal & Physical Audits
CREATE TABLE IF NOT EXISTS inventory_warranties (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  asset_id UUID NOT NULL REFERENCES inventory_assets(id) ON DELETE CASCADE,
  provider_name VARCHAR(150) NOT NULL,
  warranty_start_date DATE NOT NULL,
  warranty_end_date DATE NOT NULL,
  terms TEXT,
  service_contact VARCHAR(100),
  document_url TEXT,
  status VARCHAR(30) DEFAULT 'active',
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS inventory_maintenance_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_number VARCHAR(50) UNIQUE NOT NULL,
  asset_id UUID NOT NULL REFERENCES inventory_assets(id) ON DELETE CASCADE,
  request_type VARCHAR(30) DEFAULT 'maintenance', -- 'maintenance', 'repair'
  description TEXT NOT NULL,
  priority VARCHAR(20) DEFAULT 'normal',
  service_provider VARCHAR(150),
  estimated_cost NUMERIC(12, 2) DEFAULT 0.00,
  actual_cost NUMERIC(12, 2) DEFAULT 0.00,
  status VARCHAR(30) DEFAULT 'reported', -- 'reported', 'awaiting_approval', 'approved', 'in_progress', 'completed', 'rejected'
  expense_request_id UUID REFERENCES expense_requests(id) ON DELETE SET NULL,
  reported_by UUID REFERENCES users(id) ON DELETE SET NULL,
  approved_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS inventory_damage_lost_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  report_number VARCHAR(50) UNIQUE NOT NULL,
  asset_id UUID NOT NULL REFERENCES inventory_assets(id) ON DELETE CASCADE,
  report_type VARCHAR(20) NOT NULL, -- 'damaged', 'lost'
  incident_date DATE NOT NULL DEFAULT CURRENT_DATE,
  last_known_location VARCHAR(150),
  description TEXT NOT NULL,
  repair_estimate NUMERIC(12, 2) DEFAULT 0.00,
  resolution_status VARCHAR(30) DEFAULT 'under_investigation', -- 'under_investigation', 'repair', 'recovered', 'confirmed_lost', 'dispose', 'closed'
  is_restricted BOOLEAN DEFAULT TRUE,
  reported_by UUID REFERENCES users(id) ON DELETE SET NULL,
  reviewed_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS inventory_disposal_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  disposal_number VARCHAR(50) UNIQUE NOT NULL,
  asset_id UUID NOT NULL REFERENCES inventory_assets(id) ON DELETE RESTRICT,
  reason TEXT NOT NULL,
  disposal_method VARCHAR(50) DEFAULT 'Scrap / Auction', -- 'Scrap / Auction', 'Recycle', 'Donate', 'Write-Off'
  scrap_value NUMERIC(12, 2) DEFAULT 0.00,
  status VARCHAR(30) DEFAULT 'pending_approval', -- 'pending_approval', 'approved', 'completed', 'rejected'
  requested_by UUID REFERENCES users(id) ON DELETE SET NULL,
  approved_by UUID REFERENCES users(id) ON DELETE SET NULL,
  disposal_date DATE,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS inventory_audits (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  audit_code VARCHAR(50) UNIQUE NOT NULL,
  audit_title VARCHAR(150) NOT NULL,
  location_id UUID REFERENCES inventory_locations(id) ON DELETE SET NULL,
  department_id INT REFERENCES departments(id) ON DELETE SET NULL,
  auditor_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  expected_count INT DEFAULT 0,
  found_count INT DEFAULT 0,
  discrepancy_count INT DEFAULT 0,
  status VARCHAR(30) DEFAULT 'in_progress', -- 'in_progress', 'completed', 'reconciled'
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  completed_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS inventory_audit_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  audit_id UUID NOT NULL REFERENCES inventory_audits(id) ON DELETE CASCADE,
  asset_id UUID NOT NULL REFERENCES inventory_assets(id) ON DELETE CASCADE,
  expected_location_id UUID REFERENCES inventory_locations(id) ON DELETE SET NULL,
  found_location_id UUID REFERENCES inventory_locations(id) ON DELETE SET NULL,
  verification_status VARCHAR(30) DEFAULT 'verified', -- 'verified', 'missing', 'damaged', 'location_mismatch'
  remarks TEXT,
  scanned_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(audit_id, asset_id)
);

-- 7. Settings & Immutable Inventory Audit History
CREATE TABLE IF NOT EXISTS inventory_settings (
  id INT PRIMARY KEY DEFAULT 1,
  chairman_approval_threshold NUMERIC(14, 2) DEFAULT 25000.00,
  principal_approval_threshold NUMERIC(14, 2) DEFAULT 5000.00,
  allow_student_asset_borrowing BOOLEAN DEFAULT FALSE,
  block_self_purchase_approval BOOLEAN DEFAULT TRUE,
  warranty_alert_days INT DEFAULT 60,
  updated_by UUID REFERENCES users(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

INSERT INTO inventory_settings (id) VALUES (1) ON CONFLICT (id) DO NOTHING;

CREATE TABLE IF NOT EXISTS inventory_activity_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id UUID REFERENCES users(id) ON DELETE SET NULL,
  action VARCHAR(100) NOT NULL,
  entity_type VARCHAR(60) NOT NULL,
  entity_id VARCHAR(100),
  details JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_inv_audit_created ON inventory_activity_logs(created_at DESC);
