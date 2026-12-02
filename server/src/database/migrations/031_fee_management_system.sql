-- =====================================================================
-- Migration 031: Complete Enterprise Fee Management & Student Payment System
-- Reuses & safely extends: fee_heads, fee_structures, fee_structure_items,
-- student_fee_accounts, student_fee_charges, fee_installments, fee_agreements,
-- fee_agreement_versions, scholarships, student_concessions, concession_approval_logs,
-- payment_orders, payments, payment_allocations, payment_receipts,
-- offline_payment_submissions, payment_webhook_events, cash_registers,
-- cash_deposit_records, financial_transactions, fee_ledger_entries,
-- refund_requests, refund_transactions, fee_adjustments, fee_reminders,
-- fee_audit_logs, fee_late_policies
-- =====================================================================

-- 1. Extend fee_heads (Fee Categories)
ALTER TABLE fee_heads
  ADD COLUMN IF NOT EXISTS institution_id INTEGER DEFAULT 1,
  ADD COLUMN IF NOT EXISTS applicable_branch_ids INT[] DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS applicable_year_ids INT[] DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS installments_allowed BOOLEAN DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS display_order INTEGER DEFAULT 0;

-- 2. Extend fee_structures (Branch / Academic Year / Section Fee Structures)
ALTER TABLE fee_structures
  ADD COLUMN IF NOT EXISTS institution_id INTEGER DEFAULT 1,
  ADD COLUMN IF NOT EXISTS section_id INTEGER REFERENCES sections(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS effective_date DATE DEFAULT CURRENT_DATE,
  ADD COLUMN IF NOT EXISTS due_dates_json JSONB DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS status VARCHAR(30) DEFAULT 'active', -- draft | active | archived
  ADD COLUMN IF NOT EXISTS copied_from_structure_id INTEGER REFERENCES fee_structures(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS approved_by UUID REFERENCES users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS approved_at TIMESTAMPTZ;

-- 3. Extend student_fee_accounts cleanly
ALTER TABLE student_fee_accounts
  ADD COLUMN IF NOT EXISTS fee_agreement_id UUID REFERENCES fee_agreements(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS admission_application_id UUID REFERENCES admission_applications(id) ON DELETE SET NULL;

-- 4. Extend fee_agreements (Student-Wise Negotiated Fee Agreements & Workflows)
ALTER TABLE fee_agreements
  ADD COLUMN IF NOT EXISTS agreement_number VARCHAR(80) UNIQUE,
  ADD COLUMN IF NOT EXISTS enrollment_id INTEGER REFERENCES student_enrollments(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS branch_id INTEGER REFERENCES branches(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS year_id INTEGER REFERENCES years(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS section_id INTEGER REFERENCES sections(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS admission_application_id UUID REFERENCES admission_applications(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS negotiated_admission_fee NUMERIC(12,2) DEFAULT 0.00,
  ADD COLUMN IF NOT EXISTS negotiated_tuition_fee NUMERIC(12,2) DEFAULT 0.00,
  ADD COLUMN IF NOT EXISTS other_agreed_charges NUMERIC(12,2) DEFAULT 0.00,
  ADD COLUMN IF NOT EXISTS scholarship_amount NUMERIC(12,2) DEFAULT 0.00,
  ADD COLUMN IF NOT EXISTS additional_charges NUMERIC(12,2) DEFAULT 0.00,
  ADD COLUMN IF NOT EXISTS initial_payment_amount NUMERIC(12,2) DEFAULT 0.00,
  ADD COLUMN IF NOT EXISTS allowed_payment_methods JSONB DEFAULT '["online","cash","upi","bank_transfer"]'::jsonb,
  ADD COLUMN IF NOT EXISTS discussion_date DATE DEFAULT CURRENT_DATE,
  ADD COLUMN IF NOT EXISTS agreement_valid_until DATE,
  ADD COLUMN IF NOT EXISTS parent_confirmed BOOLEAN DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS parent_confirmed_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS parent_confirmation_notes TEXT,
  ADD COLUMN IF NOT EXISTS supporting_doc_url TEXT,
  ADD COLUMN IF NOT EXISTS workflow_status VARCHAR(40) DEFAULT 'approved', -- draft | pending_approval | approved | shared_with_parent | accepted | active | completed | cancelled | superseded
  ADD COLUMN IF NOT EXISTS submitted_for_approval_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS approved_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS shared_with_parent_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS created_by UUID REFERENCES users(id) ON DELETE SET NULL;

-- 5. Fee Agreement Items (Category-wise Breakdown per Student Agreement)
CREATE TABLE IF NOT EXISTS fee_agreement_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  fee_agreement_id UUID NOT NULL REFERENCES fee_agreements(id) ON DELETE CASCADE,
  fee_head_id INTEGER REFERENCES fee_heads(id) ON DELETE SET NULL,
  category_name VARCHAR(120) NOT NULL,
  standard_amount NUMERIC(12,2) NOT NULL DEFAULT 0.00,
  agreed_amount NUMERIC(12,2) NOT NULL DEFAULT 0.00,
  concession_amount NUMERIC(12,2) NOT NULL DEFAULT 0.00,
  net_amount NUMERIC(12,2) NOT NULL DEFAULT 0.00,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_fee_agree_items_ag ON fee_agreement_items(fee_agreement_id);

-- 6. Extend cash_registers with full Closing, Counted Cash & Discrepancy Governance
ALTER TABLE cash_registers
  ADD COLUMN IF NOT EXISTS session_code VARCHAR(60) UNIQUE,
  ADD COLUMN IF NOT EXISTS opening_time TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  ADD COLUMN IF NOT EXISTS cash_handed_over NUMERIC(12,2) DEFAULT 0.00,
  ADD COLUMN IF NOT EXISTS expected_closing_cash NUMERIC(12,2) DEFAULT 0.00,
  ADD COLUMN IF NOT EXISTS actual_counted_cash NUMERIC(12,2),
  ADD COLUMN IF NOT EXISTS discrepancy_amount NUMERIC(12,2) DEFAULT 0.00,
  ADD COLUMN IF NOT EXISTS discrepancy_reason TEXT,
  ADD COLUMN IF NOT EXISTS discrepancy_flagged BOOLEAN DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS chairman_reviewed_by UUID REFERENCES users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS chairman_reviewed_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS chairman_review_notes TEXT;

-- 7. Physical Cash Collections (Strictly Distinct from Online Gateway Payments)
CREATE TABLE IF NOT EXISTS cash_collections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  collection_number VARCHAR(80) UNIQUE NOT NULL,
  cash_register_id UUID NOT NULL REFERENCES cash_registers(id) ON DELETE RESTRICT,
  payment_id UUID NOT NULL REFERENCES payments(id) ON DELETE RESTRICT,
  receipt_id UUID REFERENCES payment_receipts(id) ON DELETE SET NULL,
  student_id UUID NOT NULL REFERENCES student_profiles(id) ON DELETE RESTRICT,
  fee_agreement_id UUID REFERENCES fee_agreements(id) ON DELETE SET NULL,
  fee_head_id INTEGER REFERENCES fee_heads(id) ON DELETE SET NULL,
  installment_id INTEGER REFERENCES fee_installments(id) ON DELETE SET NULL,
  payer_name VARCHAR(150) NOT NULL,
  amount_received NUMERIC(12,2) NOT NULL CHECK (amount_received > 0),
  collection_time TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  received_by UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  remarks TEXT,
  supporting_doc_url TEXT,
  is_handed_over BOOLEAN DEFAULT FALSE,
  is_deposited BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_cash_coll_reg ON cash_collections(cash_register_id);
CREATE INDEX IF NOT EXISTS idx_cash_coll_stu ON cash_collections(student_id);

-- 8. Cash Handovers & Custody Movements (NEVER counted as student revenue!)
CREATE TABLE IF NOT EXISTS cash_movements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  movement_number VARCHAR(80) UNIQUE NOT NULL,
  movement_type VARCHAR(30) NOT NULL CHECK (movement_type IN ('HANDOVER', 'BANK_DEPOSIT', 'VAULT_TRANSFER')),
  cash_register_id UUID REFERENCES cash_registers(id) ON DELETE RESTRICT,
  accountant_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  recipient_id UUID REFERENCES users(id) ON DELETE SET NULL,
  recipient_name VARCHAR(150),
  amount NUMERIC(12,2) NOT NULL CHECK (amount > 0),
  cash_collection_ids JSONB DEFAULT '[]'::jsonb,
  receipt_references JSONB DEFAULT '[]'::jsonb,
  supporting_doc_url TEXT,
  remarks TEXT,
  confirmation_status VARCHAR(30) DEFAULT 'pending_confirmation' CHECK (confirmation_status IN ('pending_confirmation', 'confirmed', 'rejected')),
  confirmed_by UUID REFERENCES users(id) ON DELETE SET NULL,
  confirmed_at TIMESTAMPTZ,
  confirmation_notes TEXT,
  movement_date TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_cash_mov_acc ON cash_movements(accountant_id, confirmation_status);

-- Extend cash_deposit_records with explicit Chairman review & linked cash_collection_ids
ALTER TABLE cash_deposit_records
  ADD COLUMN IF NOT EXISTS deposit_code VARCHAR(80) UNIQUE,
  ADD COLUMN IF NOT EXISTS cash_movement_id UUID REFERENCES cash_movements(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS cash_collection_ids JSONB DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS verification_status VARCHAR(30) DEFAULT 'pending_verification', -- pending_verification | verified | rejected
  ADD COLUMN IF NOT EXISTS verified_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS verification_notes TEXT;

-- 9. Payment Verification Audit Trail
CREATE TABLE IF NOT EXISTS payment_verification_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  payment_id UUID REFERENCES payments(id) ON DELETE CASCADE,
  offline_submission_id UUID REFERENCES offline_payment_submissions(id) ON DELETE CASCADE,
  action VARCHAR(40) NOT NULL, -- SUBMITTED | VERIFIED | REJECTED | EVIDENCE_REQUESTED | WEBHOOK_CONFIRMED
  reviewer_id UUID REFERENCES users(id) ON DELETE SET NULL,
  remarks TEXT,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 10. Late Fee Charges History
CREATE TABLE IF NOT EXISTS late_fee_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_fee_account_id UUID NOT NULL REFERENCES student_fee_accounts(id) ON DELETE CASCADE,
  fee_installment_id INTEGER REFERENCES fee_installments(id) ON DELETE SET NULL,
  policy_id INTEGER REFERENCES fee_late_policies(id) ON DELETE SET NULL,
  late_fee_amount NUMERIC(12,2) NOT NULL CHECK (late_fee_amount > 0),
  calculation_basis TEXT NOT NULL,
  reason TEXT NOT NULL,
  status VARCHAR(30) DEFAULT 'applied' CHECK (status IN ('applied', 'paid', 'waived')),
  applied_by UUID REFERENCES users(id) ON DELETE SET NULL,
  waived_by UUID REFERENCES users(id) ON DELETE SET NULL,
  waived_at TIMESTAMPTZ,
  waiver_reason TEXT,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 11. Extend fee_installments & payment_receipts & payments
ALTER TABLE fee_installments
  ADD COLUMN IF NOT EXISTS fee_agreement_id UUID REFERENCES fee_agreements(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS is_initial_payment BOOLEAN DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS remarks TEXT;

ALTER TABLE payments
  ADD COLUMN IF NOT EXISTS fee_agreement_id UUID REFERENCES fee_agreements(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS received_by UUID REFERENCES users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS payer_name VARCHAR(150);

ALTER TABLE payment_receipts
  ADD COLUMN IF NOT EXISTS fee_agreement_id UUID REFERENCES fee_agreements(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS installment_id INTEGER REFERENCES fee_installments(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS fee_head_id INTEGER REFERENCES fee_heads(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS received_by UUID REFERENCES users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS is_duplicate_copy BOOLEAN DEFAULT FALSE;

-- 12. Institutional Fee Governance Settings
CREATE TABLE IF NOT EXISTS fee_settings (
  id INTEGER PRIMARY KEY DEFAULT 1,
  institution_id INTEGER NOT NULL DEFAULT 1,
  concession_chairman_approval_threshold NUMERIC(12,2) NOT NULL DEFAULT 5000.00,
  allow_principal_direct_agreement_approval BOOLEAN NOT NULL DEFAULT TRUE,
  allow_student_online_payment BOOLEAN NOT NULL DEFAULT TRUE,
  allow_advance_payment BOOLEAN NOT NULL DEFAULT TRUE,
  allow_multi_installment_allocation BOOLEAN NOT NULL DEFAULT TRUE,
  auto_flag_discrepancy BOOLEAN NOT NULL DEFAULT TRUE,
  reminder_cooldown_hours INTEGER NOT NULL DEFAULT 24,
  active_gateway_provider VARCHAR(40) NOT NULL DEFAULT 'razorpay',
  updated_by UUID REFERENCES users(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

INSERT INTO fee_settings (id, institution_id)
VALUES (1, 1)
ON CONFLICT (id) DO NOTHING;

-- Track existing cash_registers session_date uniqueness carefully without breaking history
CREATE INDEX IF NOT EXISTS idx_fee_agree_workflow ON fee_agreements(workflow_status, academic_year_id);
CREATE INDEX IF NOT EXISTS idx_late_fee_acc ON late_fee_records(student_fee_account_id, status);
CREATE INDEX IF NOT EXISTS idx_cash_dep_ver ON cash_deposit_records(verification_status);
