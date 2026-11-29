-- =====================================================================
-- Migration 006: Comprehensive College Fee Management & Online Payments
-- Module 05: Fee Structures, Accounts, Razorpay, Offline Verification,
--            Installments, Concessions, Receipts, Refunds & Audit System
-- =====================================================================

-- 1. CONFIGURABLE FEE HEADS
CREATE TABLE IF NOT EXISTS fee_heads (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    code VARCHAR(50) UNIQUE NOT NULL,
    description TEXT,
    default_amount NUMERIC(10, 2) NOT NULL DEFAULT 0.00,
    is_mandatory BOOLEAN DEFAULT TRUE,
    is_refundable BOOLEAN DEFAULT FALSE,
    payment_frequency VARCHAR(30) DEFAULT 'annual', -- 'annual', 'term', 'monthly', 'one_time'
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- Seed Standard Institutional Fee Heads
INSERT INTO fee_heads (name, code, description, default_amount, is_mandatory, is_refundable, payment_frequency) VALUES
('Tuition Fee', 'TUITION', 'Core academic instruction and classroom faculty curriculum delivery', 35000.00, TRUE, FALSE, 'annual'),
('Admission Fee', 'ADMISSION', 'One-time registration and institutional matriculation fee', 5000.00, TRUE, FALSE, 'one_time'),
('Laboratory Fee', 'LABORATORY', 'Practical science, computer, and experimental laboratory consumables', 8000.00, TRUE, FALSE, 'annual'),
('Library Fee', 'LIBRARY', 'Digital learning resources, textbooks, research journals, and study halls', 2500.00, TRUE, FALSE, 'annual'),
('Examination Fee', 'EXAMINATION', 'Semester evaluation, question paper packets, answer sheets, and grading', 3000.00, TRUE, FALSE, 'term'),
('Development Fee', 'DEVELOPMENT', 'Campus infrastructure upgrades, high-speed Wi-Fi, and classroom audiovisuals', 4000.00, TRUE, FALSE, 'annual'),
('Sports Fee', 'SPORTS', 'Athletic facilities, collegiate tournaments, gym, and fitness gear', 1500.00, TRUE, FALSE, 'annual'),
('Computer & IT Fee', 'COMPUTER', 'Online learning management system, software licenses, and IT lab terminals', 3000.00, TRUE, FALSE, 'annual'),
('Transport Fee', 'TRANSPORT', 'Optional air-conditioned campus transit fleet across metropolitan routes', 18000.00, FALSE, TRUE, 'annual'),
('Hostel & Dining Fee', 'HOSTEL', 'Optional residential accommodation, boarding, and mess facilities', 45000.00, FALSE, TRUE, 'annual'),
('Miscellaneous Fee', 'MISC', 'Identity cards, student diary, blazer badge, and student activities', 1500.00, TRUE, FALSE, 'annual')
ON CONFLICT (code) DO NOTHING;

-- 2. EXTEND FEE STRUCTURES (If already exists from initial schema)
ALTER TABLE fee_structures ADD COLUMN IF NOT EXISTS code VARCHAR(50);
ALTER TABLE fee_structures ADD COLUMN IF NOT EXISTS student_category VARCHAR(50) DEFAULT 'general';
ALTER TABLE fee_structures ADD COLUMN IF NOT EXISTS admission_type VARCHAR(50) DEFAULT 'all'; -- 'new', 'existing', 'all'
ALTER TABLE fee_structures ADD COLUMN IF NOT EXISTS installment_plan_type VARCHAR(50) DEFAULT 'standard_3';

-- 3. FEE STRUCTURE ITEMS (Linking structures to specific heads)
CREATE TABLE IF NOT EXISTS fee_structure_items (
    id SERIAL PRIMARY KEY,
    fee_structure_id INT NOT NULL REFERENCES fee_structures(id) ON DELETE CASCADE,
    fee_head_id INT NOT NULL REFERENCES fee_heads(id) ON DELETE RESTRICT,
    amount NUMERIC(10, 2) NOT NULL,
    is_optional BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(fee_structure_id, fee_head_id)
);

-- 4. EXTEND STUDENT FEE ACCOUNTS
ALTER TABLE student_fee_accounts ADD COLUMN IF NOT EXISTS concession_amount NUMERIC(10, 2) DEFAULT 0.00;
ALTER TABLE student_fee_accounts ADD COLUMN IF NOT EXISTS late_fee_applied NUMERIC(10, 2) DEFAULT 0.00;
ALTER TABLE student_fee_accounts ADD COLUMN IF NOT EXISTS credit_balance NUMERIC(10, 2) DEFAULT 0.00;
ALTER TABLE student_fee_accounts ADD COLUMN IF NOT EXISTS overdue_amount NUMERIC(10, 2) DEFAULT 0.00;
ALTER TABLE student_fee_accounts ADD COLUMN IF NOT EXISTS payment_status VARCHAR(50) DEFAULT 'unpaid';

-- 5. ITEMIZED STUDENT FEE CHARGES (Charges applied to student account)
CREATE TABLE IF NOT EXISTS student_fee_charges (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_fee_account_id UUID NOT NULL REFERENCES student_fee_accounts(id) ON DELETE CASCADE,
    fee_head_id INT NOT NULL REFERENCES fee_heads(id) ON DELETE RESTRICT,
    charge_amount NUMERIC(10, 2) NOT NULL,
    discount_amount NUMERIC(10, 2) DEFAULT 0.00,
    net_amount NUMERIC(10, 2) NOT NULL,
    paid_amount NUMERIC(10, 2) DEFAULT 0.00,
    balance_amount NUMERIC(10, 2) NOT NULL,
    is_optional BOOLEAN DEFAULT FALSE,
    is_opted_in BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 6. EXTEND FEE INSTALLMENTS
ALTER TABLE fee_installments ADD COLUMN IF NOT EXISTS installment_name VARCHAR(100);
ALTER TABLE fee_installments ADD COLUMN IF NOT EXISTS percentage NUMERIC(5, 2);
ALTER TABLE fee_installments ADD COLUMN IF NOT EXISTS grace_period_days INT DEFAULT 7;
ALTER TABLE fee_installments ADD COLUMN IF NOT EXISTS late_fee_amount NUMERIC(10, 2) DEFAULT 0.00;
ALTER TABLE fee_installments ADD COLUMN IF NOT EXISTS late_fee_applied BOOLEAN DEFAULT FALSE;
ALTER TABLE fee_installments ADD COLUMN IF NOT EXISTS balance_amount NUMERIC(10, 2) DEFAULT 0.00;
ALTER TABLE fee_installments ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP;

-- 7. SCHOLARSHIPS DEFINITION
CREATE TABLE IF NOT EXISTS scholarships (
    id SERIAL PRIMARY KEY,
    name VARCHAR(150) NOT NULL,
    code VARCHAR(50) UNIQUE NOT NULL,
    description TEXT,
    scholarship_type VARCHAR(50) DEFAULT 'merit', -- 'merit', 'need_based', 'government', 'staff_ward', 'sports', 'special_category'
    discount_mode VARCHAR(20) DEFAULT 'percentage', -- 'percentage', 'fixed_amount'
    discount_value NUMERIC(10, 2) NOT NULL,
    max_concession_amount NUMERIC(10, 2),
    applicable_fee_head_ids INT[],
    academic_year_id INT REFERENCES academic_years(id),
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- Seed Default Scholarships
INSERT INTO scholarships (name, code, description, scholarship_type, discount_mode, discount_value, max_concession_amount, is_active) VALUES
('Merit Academic Excellence Award', 'MERIT_90', 'Tuition waiver for students scoring >= 90% in matriculation', 'merit', 'percentage', 25.00, 15000.00, TRUE),
('Staff Ward Collegiate Benefit', 'STAFF_WARD', 'Educational assistance for children of college faculty & staff', 'staff_ward', 'percentage', 50.00, 25000.00, TRUE),
('State Social Welfare Scholarship', 'GOVT_WELFARE', 'Government reimbursement for eligible backward class candidates', 'government', 'fixed_amount', 20000.00, 20000.00, TRUE),
('Sports & Athletics Distinction', 'SPORTS_PRO', 'Concession for state and national collegiate medalists', 'sports', 'percentage', 30.00, 15000.00, TRUE)
ON CONFLICT (code) DO NOTHING;

-- 8. STUDENT CONCESSIONS & APPROVAL WORKFLOW
CREATE TABLE IF NOT EXISTS student_concessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id UUID NOT NULL REFERENCES student_profiles(id) ON DELETE RESTRICT,
    student_fee_account_id UUID NOT NULL REFERENCES student_fee_accounts(id) ON DELETE CASCADE,
    scholarship_id INT REFERENCES scholarships(id) ON DELETE SET NULL,
    concession_name VARCHAR(150) NOT NULL,
    concession_type VARCHAR(50) NOT NULL, -- 'scholarship', 'financial_aid', 'management_waiver', 'staff_child', 'custom'
    amount NUMERIC(10, 2) NOT NULL,
    reason TEXT NOT NULL,
    supporting_document_url TEXT,
    status VARCHAR(30) DEFAULT 'pending', -- 'pending', 'approved', 'rejected'
    requested_by UUID REFERENCES users(id),
    approved_by UUID REFERENCES users(id),
    approved_at TIMESTAMPTZ,
    rejection_reason TEXT,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 9. CONCESSION APPROVAL AUDIT LOGS
CREATE TABLE IF NOT EXISTS concession_approval_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    concession_id UUID NOT NULL REFERENCES student_concessions(id) ON DELETE CASCADE,
    action VARCHAR(30) NOT NULL, -- 'submitted', 'approved', 'rejected'
    actor_id UUID REFERENCES users(id),
    comments TEXT,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 10. EXTEND PAYMENT ORDERS
ALTER TABLE payment_orders ADD COLUMN IF NOT EXISTS installment_id INT REFERENCES fee_installments(id);
ALTER TABLE payment_orders ADD COLUMN IF NOT EXISTS notes JSONB;
ALTER TABLE payment_orders ADD COLUMN IF NOT EXISTS payment_channel VARCHAR(30) DEFAULT 'razorpay';
ALTER TABLE payment_orders ADD COLUMN IF NOT EXISTS idempotency_key VARCHAR(150) UNIQUE;

-- 11. EXTEND PAYMENTS (Offline & Detailed Online Fields)
ALTER TABLE payments ADD COLUMN IF NOT EXISTS payment_number VARCHAR(100) UNIQUE;
ALTER TABLE payments ADD COLUMN IF NOT EXISTS receipt_number VARCHAR(100) UNIQUE;
ALTER TABLE payments ADD COLUMN IF NOT EXISTS transaction_reference VARCHAR(150);
ALTER TABLE payments ADD COLUMN IF NOT EXISTS cheque_dd_number VARCHAR(100);
ALTER TABLE payments ADD COLUMN IF NOT EXISTS bank_name VARCHAR(150);
ALTER TABLE payments ADD COLUMN IF NOT EXISTS cheque_date DATE;
ALTER TABLE payments ADD COLUMN IF NOT EXISTS payment_method VARCHAR(50) DEFAULT 'razorpay_online'; -- 'razorpay_online', 'cash', 'upi', 'bank_transfer', 'cheque', 'demand_draft'
ALTER TABLE payments ADD COLUMN IF NOT EXISTS verification_status VARCHAR(30) DEFAULT 'verified'; -- 'verified', 'pending_verification', 'rejected', 'reversed'
ALTER TABLE payments ADD COLUMN IF NOT EXISTS verified_by UUID REFERENCES users(id);
ALTER TABLE payments ADD COLUMN IF NOT EXISTS verified_at TIMESTAMPTZ;
ALTER TABLE payments ADD COLUMN IF NOT EXISTS rejection_reason TEXT;
ALTER TABLE payments ADD COLUMN IF NOT EXISTS notes TEXT;

-- 12. PAYMENT ALLOCATIONS (Itemized Allocation of Payments to Installments)
CREATE TABLE IF NOT EXISTS payment_allocations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    payment_id UUID NOT NULL REFERENCES payments(id) ON DELETE CASCADE,
    fee_installment_id INT REFERENCES fee_installments(id) ON DELETE SET NULL,
    allocated_amount NUMERIC(10, 2) NOT NULL,
    late_fee_allocated NUMERIC(10, 2) DEFAULT 0.00,
    credit_balance_allocated NUMERIC(10, 2) DEFAULT 0.00,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 13. IMMUTABLE CHRONOLOGICAL FINANCIAL LEDGER
CREATE TABLE IF NOT EXISTS fee_ledger_entries (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_fee_account_id UUID NOT NULL REFERENCES student_fee_accounts(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES student_profiles(id) ON DELETE RESTRICT,
    entry_type VARCHAR(50) NOT NULL, -- 'fee_assigned', 'installment_created', 'payment_received', 'scholarship_applied', 'concession_applied', 'late_fee_applied', 'payment_allocated', 'credit_allocated', 'adjustment', 'refund_issued', 'payment_reversed'
    reference_id VARCHAR(100),
    reference_type VARCHAR(50),
    debit NUMERIC(10, 2) DEFAULT 0.00, -- Increases balance owed
    credit NUMERIC(10, 2) DEFAULT 0.00, -- Decreases balance owed
    running_balance NUMERIC(10, 2) NOT NULL,
    description TEXT NOT NULL,
    created_by UUID REFERENCES users(id),
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 14. OFFICIAL PAYMENT RECEIPTS
CREATE TABLE IF NOT EXISTS payment_receipts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    receipt_number VARCHAR(100) UNIQUE NOT NULL,
    payment_id UUID NOT NULL REFERENCES payments(id) ON DELETE RESTRICT,
    student_id UUID NOT NULL REFERENCES student_profiles(id) ON DELETE RESTRICT,
    academic_year_id INT REFERENCES academic_years(id),
    receipt_date TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    amount_paid NUMERIC(10, 2) NOT NULL,
    payment_method VARCHAR(50) NOT NULL,
    transaction_reference VARCHAR(150),
    snapshot_data JSONB NOT NULL,
    is_cancelled BOOLEAN DEFAULT FALSE,
    cancellation_reason TEXT,
    cancelled_by UUID REFERENCES users(id),
    cancelled_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 15. OFFLINE PAYMENT SUBMISSIONS & WORKFLOW
CREATE TABLE IF NOT EXISTS offline_payment_submissions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id UUID NOT NULL REFERENCES student_profiles(id) ON DELETE RESTRICT,
    student_fee_account_id UUID NOT NULL REFERENCES student_fee_accounts(id) ON DELETE CASCADE,
    installment_id INT REFERENCES fee_installments(id) ON DELETE SET NULL,
    amount NUMERIC(10, 2) NOT NULL,
    payment_method VARCHAR(50) NOT NULL, -- 'cash', 'upi', 'bank_transfer', 'cheque', 'demand_draft'
    reference_number VARCHAR(100),
    bank_name VARCHAR(150),
    cheque_date DATE,
    proof_document_url TEXT,
    submitted_by UUID NOT NULL REFERENCES users(id),
    status VARCHAR(30) DEFAULT 'pending_verification', -- 'pending_verification', 'verified', 'rejected'
    verified_by UUID REFERENCES users(id),
    verified_at TIMESTAMPTZ,
    rejection_reason TEXT,
    payment_id UUID REFERENCES payments(id),
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 16. REFUND REQUESTS & DISBURSEMENTS
CREATE TABLE IF NOT EXISTS refund_requests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    refund_number VARCHAR(100) UNIQUE NOT NULL,
    student_id UUID NOT NULL REFERENCES student_profiles(id) ON DELETE RESTRICT,
    payment_id UUID REFERENCES payments(id) ON DELETE RESTRICT,
    refund_type VARCHAR(50) NOT NULL, -- 'duplicate_payment', 'excess_payment', 'approved_fee_refund', 'admission_cancellation', 'other'
    requested_amount NUMERIC(10, 2) NOT NULL,
    approved_amount NUMERIC(10, 2),
    reason TEXT NOT NULL,
    status VARCHAR(30) DEFAULT 'pending', -- 'pending', 'approved', 'rejected', 'processed', 'failed'
    requested_by UUID REFERENCES users(id),
    approved_by UUID REFERENCES users(id),
    approved_at TIMESTAMPTZ,
    rejection_reason TEXT,
    razorpay_refund_id VARCHAR(100),
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 17. REFUND TRANSACTIONS
CREATE TABLE IF NOT EXISTS refund_transactions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    refund_request_id UUID NOT NULL REFERENCES refund_requests(id) ON DELETE CASCADE,
    amount NUMERIC(10, 2) NOT NULL,
    refund_channel VARCHAR(50) NOT NULL, -- 'razorpay_online', 'bank_transfer', 'cash', 'cheque'
    transaction_reference VARCHAR(150),
    status VARCHAR(30) DEFAULT 'completed',
    processed_by UUID REFERENCES users(id),
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 18. FEE ADJUSTMENTS & WAIVERS
CREATE TABLE IF NOT EXISTS fee_adjustments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_fee_account_id UUID NOT NULL REFERENCES student_fee_accounts(id) ON DELETE CASCADE,
    adjustment_type VARCHAR(50) NOT NULL, -- 'credit_balance_applied', 'late_fee_waiver', 'administrative_discount', 'write_off'
    amount NUMERIC(10, 2) NOT NULL,
    reason TEXT NOT NULL,
    approved_by UUID NOT NULL REFERENCES users(id),
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 19. IDEMPOTENT PAYMENT WEBHOOK EVENTS
CREATE TABLE IF NOT EXISTS payment_webhook_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    event_id VARCHAR(150) UNIQUE NOT NULL,
    event_type VARCHAR(100) NOT NULL,
    payload JSONB NOT NULL,
    signature_verified BOOLEAN DEFAULT FALSE,
    processed_status VARCHAR(30) DEFAULT 'processed', -- 'processed', 'duplicate', 'failed', 'ignored'
    error_message TEXT,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 20. FEE PAYMENT REMINDERS
CREATE TABLE IF NOT EXISTS fee_reminders (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id UUID NOT NULL REFERENCES student_profiles(id) ON DELETE CASCADE,
    installment_id INT REFERENCES fee_installments(id),
    reminder_type VARCHAR(50) NOT NULL, -- 'upcoming_due', 'due_today', 'overdue', 'offline_pending'
    channel VARCHAR(30) DEFAULT 'email', -- 'email', 'sms', 'notification'
    sent_to VARCHAR(255) NOT NULL,
    message_body TEXT NOT NULL,
    sent_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    status VARCHAR(30) DEFAULT 'sent'
);

-- 21. FINANCIAL AUDIT LOGS
CREATE TABLE IF NOT EXISTS fee_audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    entity_type VARCHAR(50) NOT NULL,
    entity_id VARCHAR(100) NOT NULL,
    action VARCHAR(50) NOT NULL,
    changed_by UUID REFERENCES users(id),
    previous_values JSONB,
    new_values JSONB,
    ip_address VARCHAR(50),
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 22. CONFIGURABLE LATE FEE POLICIES
CREATE TABLE IF NOT EXISTS fee_late_policies (
    id SERIAL PRIMARY KEY,
    academic_year_id INT REFERENCES academic_years(id),
    grace_period_days INT DEFAULT 7,
    penalty_type VARCHAR(30) DEFAULT 'fixed', -- 'fixed', 'percentage', 'daily_fixed'
    penalty_amount NUMERIC(10, 2) DEFAULT 200.00,
    max_penalty_amount NUMERIC(10, 2) DEFAULT 2000.00,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- Seed Default Policy
INSERT INTO fee_late_policies (grace_period_days, penalty_type, penalty_amount, max_penalty_amount, is_active)
VALUES (7, 'fixed', 250.00, 2500.00, TRUE);

-- 23. HIGH PERFORMANCE QUERY INDEXES
CREATE INDEX IF NOT EXISTS idx_fee_accounts_student ON student_fee_accounts(student_id);
CREATE INDEX IF NOT EXISTS idx_fee_accounts_status ON student_fee_accounts(status);
CREATE INDEX IF NOT EXISTS idx_fee_installments_account ON fee_installments(student_fee_account_id);
CREATE INDEX IF NOT EXISTS idx_fee_installments_due_date ON fee_installments(due_date);
CREATE INDEX IF NOT EXISTS idx_payments_student ON payments(student_id);
CREATE INDEX IF NOT EXISTS idx_payments_status ON payments(status);
CREATE INDEX IF NOT EXISTS idx_payments_razorpay ON payments(razorpay_payment_id);
CREATE INDEX IF NOT EXISTS idx_receipts_number ON payment_receipts(receipt_number);
CREATE INDEX IF NOT EXISTS idx_ledger_account ON fee_ledger_entries(student_fee_account_id);
CREATE INDEX IF NOT EXISTS idx_ledger_student ON fee_ledger_entries(student_id);
CREATE INDEX IF NOT EXISTS idx_offline_status ON offline_payment_submissions(status);
CREATE INDEX IF NOT EXISTS idx_refunds_status ON refund_requests(status);
CREATE INDEX IF NOT EXISTS idx_webhook_event ON payment_webhook_events(event_id);
