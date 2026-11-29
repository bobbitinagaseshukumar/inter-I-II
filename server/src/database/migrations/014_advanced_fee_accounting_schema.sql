-- =====================================================================
-- Migration 013: Advanced College Fee Collection, Student-Wise Ledger,
--               Section-Wise Fees, Accountant Controls, Cash & Online
--               Payments, UTR Verification, Receipts & Financial Governance
-- =====================================================================

-- 1. ACCOUNTANT PROFILES & PERMISSIONS
CREATE TABLE IF NOT EXISTS accountant_profiles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
    employee_code VARCHAR(50) UNIQUE NOT NULL,
    counter_name VARCHAR(100) DEFAULT 'Main Fee Collection Counter 1',
    assigned_responsibilities JSONB DEFAULT '["cash_collection", "utr_verification", "receipt_generation", "cash_reconciliation"]'::jsonb,
    phone VARCHAR(20),
    status VARCHAR(20) DEFAULT 'active', -- 'active', 'inactive'
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS accountant_permissions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    accountant_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    permission_key VARCHAR(100) NOT NULL,
    is_granted BOOLEAN DEFAULT TRUE,
    granted_by UUID REFERENCES users(id),
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(accountant_id, permission_key)
);

CREATE TABLE IF NOT EXISTS accountant_activity_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    accountant_id UUID NOT NULL REFERENCES users(id),
    action VARCHAR(100) NOT NULL, -- 'CASH_COLLECTED', 'UTR_VERIFIED', 'UTR_REJECTED', 'RECEIPT_GENERATED', 'CASH_DEPOSIT_RECORDED', 'REGISTER_OPENED', 'REGISTER_CLOSED'
    target_type VARCHAR(50), -- 'payment', 'receipt', 'student', 'cash_register'
    target_id VARCHAR(100),
    amount NUMERIC(10, 2) DEFAULT 0.00,
    details JSONB DEFAULT '{}'::jsonb,
    ip_address VARCHAR(50),
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_acc_act_accountant ON accountant_activity_logs(accountant_id);
CREATE INDEX IF NOT EXISTS idx_acc_act_created ON accountant_activity_logs(created_at);

-- 2. PRINCIPAL-CONTROLLED ADMISSION FEE AGREEMENTS & VERSIONS
CREATE TABLE IF NOT EXISTS fee_agreements (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id UUID NOT NULL REFERENCES student_profiles(id) ON DELETE CASCADE,
    academic_year_id INT REFERENCES academic_years(id),
    standard_fee_structure_id INT REFERENCES fee_structures(id),
    original_fee_amount NUMERIC(10, 2) NOT NULL,
    concession_amount NUMERIC(10, 2) DEFAULT 0.00,
    concession_reason TEXT,
    final_agreed_amount NUMERIC(10, 2) NOT NULL,
    installments JSONB DEFAULT '[]'::jsonb, -- Array of { name, amount, due_date }
    special_terms TEXT,
    approved_by UUID REFERENCES users(id),
    parent_email VARCHAR(255),
    parent_phone VARCHAR(50),
    status VARCHAR(50) DEFAULT 'active', -- 'active', 'superseded', 'cancelled'
    version INT DEFAULT 1,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_fee_agree_student ON fee_agreements(student_id);

CREATE TABLE IF NOT EXISTS fee_agreement_versions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    fee_agreement_id UUID NOT NULL REFERENCES fee_agreements(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES student_profiles(id),
    version_number INT NOT NULL,
    previous_amount NUMERIC(10, 2) NOT NULL,
    new_amount NUMERIC(10, 2) NOT NULL,
    concession_amount NUMERIC(10, 2) DEFAULT 0.00,
    change_reason TEXT NOT NULL,
    installments JSONB DEFAULT '[]'::jsonb,
    changed_by UUID REFERENCES users(id),
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_fee_agree_ver_agreement ON fee_agreement_versions(fee_agreement_id);

-- 3. SECTION-WISE DYNAMIC FEE CREATION & ASSIGNMENT
CREATE TABLE IF NOT EXISTS fee_section_assignments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    fee_head_id INT NOT NULL REFERENCES fee_heads(id) ON DELETE RESTRICT,
    academic_year_id INT REFERENCES academic_years(id),
    branch_id INT REFERENCES branches(id),
    year_id INT,
    section_id INT REFERENCES sections(id),
    amount_per_student NUMERIC(10, 2) NOT NULL,
    due_date DATE,
    is_mandatory BOOLEAN DEFAULT TRUE,
    is_refundable BOOLEAN DEFAULT FALSE,
    eligible_student_count INT DEFAULT 0,
    total_expected_amount NUMERIC(10, 2) DEFAULT 0.00,
    remarks TEXT,
    created_by UUID REFERENCES users(id),
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_sec_assign_section ON fee_section_assignments(section_id);
CREATE INDEX IF NOT EXISTS idx_sec_assign_head ON fee_section_assignments(fee_head_id);

-- Ensure student_fee_charges can uniquely match fee_head_id per account to avoid duplicate charges on retry
ALTER TABLE student_fee_charges ADD COLUMN IF NOT EXISTS fee_section_assignment_id UUID REFERENCES fee_section_assignments(id) ON DELETE SET NULL;
ALTER TABLE student_fee_charges ADD COLUMN IF NOT EXISTS due_date DATE;

-- 4. CASH REGISTERS, PHYSICAL CASH MANAGEMENT & DEPOSITS
CREATE TABLE IF NOT EXISTS cash_registers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    register_name VARCHAR(100) DEFAULT 'Main Fee Counter Register',
    accountant_id UUID REFERENCES users(id),
    opening_balance NUMERIC(10, 2) DEFAULT 0.00,
    cash_collected NUMERIC(10, 2) DEFAULT 0.00,
    cash_deposited NUMERIC(10, 2) DEFAULT 0.00,
    cash_refunded NUMERIC(10, 2) DEFAULT 0.00,
    closing_balance NUMERIC(10, 2) DEFAULT 0.00,
    session_date DATE NOT NULL DEFAULT CURRENT_DATE,
    status VARCHAR(50) DEFAULT 'open', -- 'open', 'closed', 'reconciled'
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    closed_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_cash_reg_session ON cash_registers(session_date, status);

CREATE TABLE IF NOT EXISTS cash_deposit_records (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    cash_register_id UUID REFERENCES cash_registers(id),
    accountant_id UUID NOT NULL REFERENCES users(id),
    bank_name VARCHAR(150) NOT NULL,
    bank_account_number VARCHAR(100),
    deposit_slip_number VARCHAR(100),
    amount NUMERIC(10, 2) NOT NULL,
    deposit_date DATE NOT NULL DEFAULT CURRENT_DATE,
    deposit_slip_url TEXT,
    verified_by UUID REFERENCES users(id),
    reconciliation_status VARCHAR(50) DEFAULT 'completed',
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS college_expenses (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    expense_title VARCHAR(255) NOT NULL,
    category VARCHAR(100) NOT NULL,
    amount NUMERIC(10, 2) NOT NULL,
    payment_mode VARCHAR(50) DEFAULT 'cash', -- 'cash', 'bank_transfer'
    voucher_number VARCHAR(100),
    spent_by UUID REFERENCES users(id),
    approved_by UUID REFERENCES users(id),
    receipt_doc_url TEXT,
    expense_date DATE NOT NULL DEFAULT CURRENT_DATE,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 5. CENTRALIZED ACCOUNTING LEDGER / FINANCIAL TRANSACTIONS
CREATE TABLE IF NOT EXISTS financial_transactions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    transaction_number VARCHAR(100) UNIQUE NOT NULL,
    transaction_type VARCHAR(50) NOT NULL, -- 'STUDENT_FEE_COLLECTION', 'CASH_COLLECTION', 'BANK_COLLECTION', 'UPI_COLLECTION', 'COLLEGE_EXPENSE', 'CASH_DEPOSIT', 'BANK_TRANSFER', 'REFUND', 'ADJUSTMENT'
    amount NUMERIC(10, 2) NOT NULL,
    account_debited VARCHAR(100) NOT NULL, -- 'CASH_IN_HAND', 'BANK_ACCOUNT', 'STUDENT_RECEIVABLES'
    account_credited VARCHAR(100) NOT NULL, -- 'FEE_INCOME', 'CASH_IN_HAND', etc.
    reference_id VARCHAR(100),
    student_id UUID REFERENCES student_profiles(id),
    actor_id UUID REFERENCES users(id),
    description TEXT,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_fin_tx_type ON financial_transactions(transaction_type);
CREATE INDEX IF NOT EXISTS idx_fin_tx_created ON financial_transactions(created_at);

-- 6. EXTEND OFFLINE PAYMENT SUBMISSIONS (UTR & PROOF)
ALTER TABLE offline_payment_submissions ADD COLUMN IF NOT EXISTS payer_name VARCHAR(150);
ALTER TABLE offline_payment_submissions ADD COLUMN IF NOT EXISTS payer_phone VARCHAR(50);
ALTER TABLE offline_payment_submissions ADD COLUMN IF NOT EXISTS fee_head_id INT REFERENCES fee_heads(id);
ALTER TABLE offline_payment_submissions ADD COLUMN IF NOT EXISTS notes TEXT;
ALTER TABLE offline_payment_submissions ADD COLUMN IF NOT EXISTS proof_image_url TEXT;
ALTER TABLE offline_payment_submissions ADD COLUMN IF NOT EXISTS proof_pdf_url TEXT;
ALTER TABLE offline_payment_submissions ADD COLUMN IF NOT EXISTS document_name VARCHAR(255);
ALTER TABLE offline_payment_submissions ADD COLUMN IF NOT EXISTS is_resubmitted BOOLEAN DEFAULT FALSE;

-- 7. CONFIGURABLE CUSTOM FINANCIAL FIELDS FOR ACCOUNTANT
CREATE TABLE IF NOT EXISTS financial_custom_field_definitions (
    id SERIAL PRIMARY KEY,
    field_key VARCHAR(100) UNIQUE NOT NULL,
    field_label VARCHAR(150) NOT NULL,
    field_type VARCHAR(50) DEFAULT 'text', -- 'text', 'number', 'date', 'select'
    is_required BOOLEAN DEFAULT FALSE,
    options JSONB DEFAULT '[]'::jsonb,
    is_active BOOLEAN DEFAULT TRUE,
    created_by UUID REFERENCES users(id),
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS financial_custom_field_values (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    entity_type VARCHAR(50) NOT NULL, -- 'payment', 'cash_collection', 'deposit'
    entity_id UUID NOT NULL,
    field_key VARCHAR(100) NOT NULL,
    field_value TEXT,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(entity_type, entity_id, field_key)
);

-- Seed initial standard custom field definitions
INSERT INTO financial_custom_field_definitions (field_key, field_label, field_type, is_required) VALUES
('bank_branch', 'Bank Branch Location', 'text', FALSE),
('cheque_clearance_date', 'Cheque Clearance Date', 'date', FALSE),
('collection_counter_code', 'Collection Counter ID', 'text', FALSE),
('internal_audit_remarks', 'Internal Audit Remarks', 'text', FALSE)
ON CONFLICT (field_key) DO NOTHING;

-- 8. FEE NOTIFICATION & RECEIPT EMAIL DELIVERY LOGS
CREATE TABLE IF NOT EXISTS fee_email_delivery_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    recipient_email VARCHAR(255) NOT NULL,
    student_id UUID REFERENCES student_profiles(id) ON DELETE SET NULL,
    receipt_number VARCHAR(100),
    subject VARCHAR(255) NOT NULL,
    status VARCHAR(50) DEFAULT 'delivered',
    payload_preview JSONB,
    sent_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_fee_email_recip ON fee_email_delivery_logs(recipient_email);
CREATE INDEX IF NOT EXISTS idx_fee_email_receipt ON fee_email_delivery_logs(receipt_number);
