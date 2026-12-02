-- =====================================================================
-- Migration 032: Complete Enterprise Expense Management & College Accounting System
-- Reuses & safely extends: users, departments, branches, academic_years,
-- faculty_profiles, faculty_salary_profiles, cash_registers,
-- college_expenses, financial_transactions, file_metadata, notifications
-- =====================================================================

-- 1. Extend canonical cash_registers with cash_expenses_paid cleanly
ALTER TABLE cash_registers
  ADD COLUMN IF NOT EXISTS cash_expenses_paid NUMERIC(12,2) NOT NULL DEFAULT 0.00;

-- 2. Configurable Expense Categories
CREATE TABLE IF NOT EXISTS expense_categories (
  id SERIAL PRIMARY KEY,
  institution_id INTEGER NOT NULL DEFAULT 1,
  name VARCHAR(120) NOT NULL,
  code VARCHAR(50) UNIQUE NOT NULL,
  description TEXT,
  budget_group VARCHAR(80) DEFAULT 'Operational',
  requires_chairman_approval BOOLEAN DEFAULT FALSE,
  allow_recurring BOOLEAN DEFAULT TRUE,
  is_salary_category BOOLEAN DEFAULT FALSE,
  is_active BOOLEAN DEFAULT TRUE,
  created_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

INSERT INTO expense_categories (name, code, budget_group, is_salary_category, allow_recurring) VALUES
('Electricity', 'ELECTRICITY', 'Utilities', FALSE, TRUE),
('Water', 'WATER', 'Utilities', FALSE, TRUE),
('Internet & Telecom', 'INTERNET', 'Utilities', FALSE, TRUE),
('Building Maintenance', 'BUILDING_MAINT', 'Maintenance', FALSE, TRUE),
('Classroom Maintenance', 'CLASSROOM_MAINT', 'Maintenance', FALSE, FALSE),
('Laboratory Equipment', 'LAB_EQUIPMENT', 'Academic Assets', FALSE, FALSE),
('Library Books', 'LIBRARY_BOOKS', 'Academic Assets', FALSE, FALSE),
('Stationery', 'STATIONERY', 'Office Supplies', FALSE, TRUE),
('Printing', 'PRINTING', 'Office Supplies', FALSE, FALSE),
('Examination Expenses', 'EXAM_EXPENSES', 'Academic Operations', FALSE, FALSE),
('Transportation', 'TRANSPORT', 'Logistics', FALSE, TRUE),
('Hostel Expenses', 'HOSTEL_EXP', 'Facilities', FALSE, TRUE),
('Cleaning Services', 'CLEANING', 'Operations', FALSE, TRUE),
('Security Services', 'SECURITY', 'Operations', FALSE, TRUE),
('Events and Functions', 'EVENTS', 'Campus Life', FALSE, FALSE),
('Staff Welfare', 'STAFF_WELFARE', 'HR', FALSE, FALSE),
('Salary and Payroll', 'SALARY', 'Payroll', TRUE, TRUE),
('Repairs', 'REPAIRS', 'Maintenance', FALSE, FALSE),
('Software and Technology', 'SOFTWARE_TECH', 'IT', FALSE, TRUE),
('Miscellaneous', 'MISC_EXP', 'Operational', FALSE, FALSE)
ON CONFLICT (code) DO NOTHING;

-- 3. Vendor & Supplier Master (Masked Bank Data, Duplicate Protection)
CREATE TABLE IF NOT EXISTS expense_vendors (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  vendor_code VARCHAR(50) UNIQUE NOT NULL,
  vendor_name VARCHAR(150) NOT NULL,
  vendor_type VARCHAR(60) DEFAULT 'Supplier', -- Supplier | Contractor | Utility | Service | Publisher
  business_name VARCHAR(180),
  contact_person VARCHAR(120),
  phone VARCHAR(40),
  email VARCHAR(150),
  address TEXT,
  tax_gst_number VARCHAR(50),
  bank_name VARCHAR(120),
  bank_account_masked VARCHAR(60),
  ifsc_code VARCHAR(30),
  payment_terms VARCHAR(100) DEFAULT 'Net 15 Days',
  supporting_doc_url TEXT,
  is_active BOOLEAN DEFAULT TRUE,
  created_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_exp_vendors_name ON expense_vendors(LOWER(vendor_name));

-- 4. Expense & Purchase Requests
CREATE TABLE IF NOT EXISTS expense_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  request_number VARCHAR(60) UNIQUE NOT NULL,
  title VARCHAR(200) NOT NULL,
  description TEXT,
  expense_type VARCHAR(40) NOT NULL DEFAULT 'one_time' CHECK (expense_type IN ('one_time','recurring','purchase','maintenance','reimbursement','emergency')),
  priority VARCHAR(30) NOT NULL DEFAULT 'normal' CHECK (priority IN ('normal','high','urgent','emergency')),
  category_id INTEGER REFERENCES expense_categories(id) ON DELETE RESTRICT,
  vendor_id UUID REFERENCES expense_vendors(id) ON DELETE SET NULL,
  academic_year_id INTEGER REFERENCES academic_years(id) ON DELETE SET NULL,
  branch_id INTEGER REFERENCES branches(id) ON DELETE SET NULL,
  department_id INTEGER REFERENCES departments(id) ON DELETE SET NULL,
  requested_by UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  faculty_id UUID REFERENCES faculty_profiles(id) ON DELETE SET NULL,
  expense_date DATE NOT NULL DEFAULT CURRENT_DATE,
  required_date DATE,
  estimated_amount NUMERIC(14,2) NOT NULL CHECK (estimated_amount > 0),
  approved_amount NUMERIC(14,2),
  paid_amount NUMERIC(14,2) NOT NULL DEFAULT 0.00,
  payment_preference VARCHAR(40) DEFAULT 'bank_transfer',
  supporting_doc_url TEXT,
  remarks TEXT,
  approval_status VARCHAR(40) NOT NULL DEFAULT 'pending_chairman' CHECK (approval_status IN ('draft','pending_principal','pending_chairman','approved','returned','rejected','cancelled')),
  payment_status VARCHAR(40) NOT NULL DEFAULT 'unpaid' CHECK (payment_status IN ('unpaid','partially_paid','paid','reversed')),
  approved_by UUID REFERENCES users(id) ON DELETE SET NULL,
  approved_at TIMESTAMPTZ,
  post_payment_review_required BOOLEAN DEFAULT FALSE,
  post_payment_reviewed_by UUID REFERENCES users(id) ON DELETE SET NULL,
  post_payment_reviewed_at TIMESTAMPTZ,
  is_emergency BOOLEAN DEFAULT FALSE,
  emergency_reason TEXT,
  recurring_template_id UUID,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_exp_req_status ON expense_requests(approval_status, payment_status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_exp_req_branch_dept ON expense_requests(branch_id, department_id);

-- 5. Purchase / Expense Request Line Items
CREATE TABLE IF NOT EXISTS expense_request_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  expense_request_id UUID NOT NULL REFERENCES expense_requests(id) ON DELETE CASCADE,
  item_name VARCHAR(150) NOT NULL,
  description TEXT,
  quantity NUMERIC(10,2) NOT NULL DEFAULT 1,
  unit VARCHAR(40) DEFAULT 'pcs',
  estimated_unit_price NUMERIC(12,2) NOT NULL DEFAULT 0,
  actual_unit_price NUMERIC(12,2),
  tax_amount NUMERIC(12,2) DEFAULT 0,
  total_amount NUMERIC(14,2) NOT NULL DEFAULT 0,
  goods_received BOOLEAN DEFAULT FALSE,
  received_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 6. Immutable Expense Approval History
CREATE TABLE IF NOT EXISTS expense_approval_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  expense_request_id UUID NOT NULL REFERENCES expense_requests(id) ON DELETE CASCADE,
  approver_id UUID REFERENCES users(id) ON DELETE SET NULL,
  decision VARCHAR(40) NOT NULL, -- SUBMITTED | APPROVED | REJECTED | RETURNED | DOCS_REQUESTED | POST_REVIEWED
  previous_status VARCHAR(40),
  new_status VARCHAR(40),
  remarks TEXT,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 7. Vendor Bills & Invoices (Duplicate Invoice Detection per Vendor)
CREATE TABLE IF NOT EXISTS vendor_invoices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_number VARCHAR(100) NOT NULL,
  vendor_id UUID NOT NULL REFERENCES expense_vendors(id) ON DELETE RESTRICT,
  expense_request_id UUID REFERENCES expense_requests(id) ON DELETE SET NULL,
  category_id INTEGER REFERENCES expense_categories(id) ON DELETE SET NULL,
  invoice_date DATE NOT NULL DEFAULT CURRENT_DATE,
  due_date DATE,
  invoice_amount NUMERIC(14,2) NOT NULL CHECK (invoice_amount > 0),
  tax_amount NUMERIC(12,2) DEFAULT 0,
  document_url TEXT,
  file_metadata_id UUID REFERENCES file_metadata(id) ON DELETE SET NULL,
  verification_status VARCHAR(30) DEFAULT 'pending' CHECK (verification_status IN ('pending','verified','flagged_duplicate','rejected')),
  uploaded_by UUID REFERENCES users(id) ON DELETE SET NULL,
  verified_by UUID REFERENCES users(id) ON DELETE SET NULL,
  verified_at TIMESTAMPTZ,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_vendor_invoice_num ON vendor_invoices(vendor_id, LOWER(invoice_number));

-- 8. Actual Expense Payments (Committed Disbursements Only!)
CREATE TABLE IF NOT EXISTS expense_payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  payment_number VARCHAR(80) UNIQUE NOT NULL,
  expense_request_id UUID NOT NULL REFERENCES expense_requests(id) ON DELETE RESTRICT,
  vendor_id UUID REFERENCES expense_vendors(id) ON DELETE SET NULL,
  vendor_invoice_id UUID REFERENCES vendor_invoices(id) ON DELETE SET NULL,
  cash_register_id UUID REFERENCES cash_registers(id) ON DELETE RESTRICT,
  payee_name VARCHAR(150) NOT NULL,
  amount NUMERIC(14,2) NOT NULL CHECK (amount > 0),
  payment_method VARCHAR(40) NOT NULL CHECK (payment_method IN ('cash','bank_transfer','upi','cheque','other')),
  payment_date DATE NOT NULL DEFAULT CURRENT_DATE,
  transaction_reference VARCHAR(150),
  bank_account_masked VARCHAR(60),
  proof_doc_url TEXT,
  status VARCHAR(30) NOT NULL DEFAULT 'paid' CHECK (status IN ('paid','reversed','reconciled')),
  reconciled_by UUID REFERENCES users(id) ON DELETE SET NULL,
  reconciled_at TIMESTAMPTZ,
  remarks TEXT,
  paid_by UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_exp_pay_req ON expense_payments(expense_request_id);

-- 9. Expense Vouchers (Generated Only from Actual Committed Payments)
CREATE TABLE IF NOT EXISTS expense_voucher_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  voucher_number VARCHAR(80) UNIQUE NOT NULL,
  expense_payment_id UUID UNIQUE NOT NULL REFERENCES expense_payments(id) ON DELETE RESTRICT,
  expense_request_id UUID NOT NULL REFERENCES expense_requests(id) ON DELETE RESTRICT,
  amount NUMERIC(14,2) NOT NULL,
  snapshot_data JSONB NOT NULL,
  issued_by UUID REFERENCES users(id) ON DELETE SET NULL,
  issued_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 10. Recurring Expense Templates
CREATE TABLE IF NOT EXISTS recurring_expense_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  template_name VARCHAR(150) NOT NULL,
  category_id INTEGER REFERENCES expense_categories(id) ON DELETE RESTRICT,
  vendor_id UUID REFERENCES expense_vendors(id) ON DELETE SET NULL,
  branch_id INTEGER REFERENCES branches(id) ON DELETE SET NULL,
  department_id INTEGER REFERENCES departments(id) ON DELETE SET NULL,
  expected_amount NUMERIC(14,2) NOT NULL CHECK (expected_amount > 0),
  frequency VARCHAR(30) NOT NULL DEFAULT 'monthly' CHECK (frequency IN ('weekly','monthly','quarterly','annual')),
  start_date DATE NOT NULL DEFAULT CURRENT_DATE,
  end_date DATE,
  next_due_date DATE NOT NULL DEFAULT CURRENT_DATE,
  last_generated_period VARCHAR(30),
  requires_approval BOOLEAN DEFAULT TRUE,
  is_active BOOLEAN DEFAULT TRUE,
  created_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 11. Departmental / Branch / Category Budgets
CREATE TABLE IF NOT EXISTS expense_budgets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  budget_name VARCHAR(150) NOT NULL,
  academic_year_id INTEGER REFERENCES academic_years(id) ON DELETE SET NULL,
  financial_year VARCHAR(20) DEFAULT '2026-27',
  branch_id INTEGER REFERENCES branches(id) ON DELETE SET NULL,
  department_id INTEGER REFERENCES departments(id) ON DELETE SET NULL,
  category_id INTEGER REFERENCES expense_categories(id) ON DELETE SET NULL,
  allocated_amount NUMERIC(14,2) NOT NULL CHECK (allocated_amount > 0),
  effective_date DATE NOT NULL DEFAULT CURRENT_DATE,
  end_date DATE,
  alert_threshold_pct_1 INTEGER DEFAULT 70,
  alert_threshold_pct_2 INTEGER DEFAULT 90,
  block_on_exceed BOOLEAN DEFAULT FALSE,
  status VARCHAR(30) DEFAULT 'active' CHECK (status IN ('draft','active','closed')),
  approved_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 12. Expense Reconciliation & Governance Settings & Activity Logs
CREATE TABLE IF NOT EXISTS expense_reconciliation_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  expense_payment_id UUID REFERENCES expense_payments(id) ON DELETE CASCADE,
  reconciliation_status VARCHAR(30) NOT NULL CHECK (reconciliation_status IN ('reconciled','discrepancy_flagged','correction_requested')),
  expected_amount NUMERIC(14,2),
  actual_amount NUMERIC(14,2),
  remarks TEXT,
  checked_by UUID REFERENCES users(id) ON DELETE SET NULL,
  chairman_reviewed_by UUID REFERENCES users(id) ON DELETE SET NULL,
  chairman_reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS expense_settings (
  id INTEGER PRIMARY KEY DEFAULT 1,
  institution_id INTEGER NOT NULL DEFAULT 1,
  principal_approval_limit NUMERIC(14,2) NOT NULL DEFAULT 10000.00,
  emergency_spending_limit NUMERIC(14,2) NOT NULL DEFAULT 25000.00,
  allow_accountant_self_approval BOOLEAN NOT NULL DEFAULT FALSE,
  block_expense_over_budget BOOLEAN NOT NULL DEFAULT FALSE,
  require_invoice_above_amount NUMERIC(14,2) NOT NULL DEFAULT 5000.00,
  budget_alert_pct_1 INTEGER NOT NULL DEFAULT 70,
  budget_alert_pct_2 INTEGER NOT NULL DEFAULT 90,
  updated_by UUID REFERENCES users(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);
INSERT INTO expense_settings (id, institution_id) VALUES (1, 1) ON CONFLICT (id) DO NOTHING;

CREATE TABLE IF NOT EXISTS expense_activity_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  entity_type VARCHAR(50) NOT NULL,
  entity_id VARCHAR(100) NOT NULL,
  action VARCHAR(60) NOT NULL,
  actor_id UUID REFERENCES users(id) ON DELETE SET NULL,
  previous_values JSONB,
  new_values JSONB,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- Extend canonical college_expenses safely
ALTER TABLE college_expenses
  ADD COLUMN IF NOT EXISTS expense_request_id UUID REFERENCES expense_requests(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS expense_payment_id UUID REFERENCES expense_payments(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS vendor_id UUID REFERENCES expense_vendors(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS branch_id INTEGER REFERENCES branches(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS department_id INTEGER REFERENCES departments(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS academic_year_id INTEGER REFERENCES academic_years(id) ON DELETE SET NULL;
