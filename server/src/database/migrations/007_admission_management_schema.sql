-- =====================================================================
-- Migration 007: Comprehensive Online Admission & Student Enrollment Engine
-- Module 06: Campaigns, Multi-Step Applications, Verification, Eligibility,
--            Interviews, Merit Lists, Offers, Idempotent Enrollment & Audit
-- =====================================================================

-- 1. ADMISSION CAMPAIGNS
CREATE TABLE IF NOT EXISTS admission_campaigns (
    id SERIAL PRIMARY KEY,
    title VARCHAR(200) NOT NULL,
    code VARCHAR(50) UNIQUE NOT NULL,
    academic_year_id INT NOT NULL REFERENCES academic_years(id) ON DELETE RESTRICT,
    description TEXT,
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    extended_deadline DATE,
    status VARCHAR(50) DEFAULT 'draft', -- 'draft', 'scheduled', 'open', 'paused', 'closed', 'completed', 'archived'
    application_fee NUMERIC(10, 2) DEFAULT 500.00,
    admission_fee NUMERIC(10, 2) DEFAULT 5000.00,
    selection_method VARCHAR(50) DEFAULT 'merit', -- 'merit', 'entrance_test', 'interview', 'composite'
    requires_test BOOLEAN DEFAULT FALSE,
    requires_interview BOOLEAN DEFAULT FALSE,
    instructions TEXT,
    contact_email VARCHAR(255) DEFAULT 'admissions@intercollege.edu',
    contact_phone VARCHAR(50) DEFAULT '+91 40 2891 0022',
    is_published BOOLEAN DEFAULT FALSE,
    created_by UUID REFERENCES users(id),
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- Seed Default Annual Campaigns
INSERT INTO admission_campaigns (title, code, academic_year_id, description, start_date, end_date, status, is_published, application_fee, admission_fee, selection_method)
VALUES
('Intermediate 1st Year General Admissions 2026–2027', 'ADM-CAMP-2026-GEN', 1, 'Mainstream collegiate intake for MPC, BiPC, and MA streams.', '2026-05-01', '2026-07-31', 'open', TRUE, 500.00, 5000.00, 'merit'),
('Intermediate Sports & Cultural Quota Admissions 2026–2027', 'ADM-CAMP-2026-SPT', 1, 'Special quota admissions for state and national athletic medalists.', '2026-05-15', '2026-07-15', 'open', TRUE, 250.00, 5000.00, 'interview')
ON CONFLICT (code) DO NOTHING;

-- 2. CAMPAIGN SEAT ALLOCATIONS PER BRANCH & YEAR
CREATE TABLE IF NOT EXISTS admission_seat_allocations (
    id SERIAL PRIMARY KEY,
    campaign_id INT NOT NULL REFERENCES admission_campaigns(id) ON DELETE CASCADE,
    branch_id INT NOT NULL REFERENCES branches(id) ON DELETE CASCADE,
    year_id INT NOT NULL REFERENCES years(id) ON DELETE CASCADE,
    total_seats INT NOT NULL DEFAULT 60,
    filled_seats INT NOT NULL DEFAULT 0,
    min_eligibility_percentage NUMERIC(5, 2) DEFAULT 60.00,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(campaign_id, branch_id, year_id)
);

-- Seed Seat Allocations
INSERT INTO admission_seat_allocations (campaign_id, branch_id, year_id, total_seats, filled_seats, min_eligibility_percentage)
VALUES
(1, 1, 1, 120, 45, 60.00), -- MPC 1st Year: 120 seats
(1, 2, 1, 100, 38, 60.00), -- BiPC 1st Year: 100 seats
(1, 3, 1, 60, 22, 50.00)   -- MA 1st Year: 60 seats
ON CONFLICT (campaign_id, branch_id, year_id) DO NOTHING;

-- 3. EXTEND ADMISSION APPLICATIONS TABLE
ALTER TABLE admission_applications ADD COLUMN IF NOT EXISTS campaign_id INT REFERENCES admission_campaigns(id);
ALTER TABLE admission_applications ADD COLUMN IF NOT EXISTS first_preference_branch_id INT REFERENCES branches(id);
ALTER TABLE admission_applications ADD COLUMN IF NOT EXISTS second_preference_branch_id INT REFERENCES branches(id);
ALTER TABLE admission_applications ADD COLUMN IF NOT EXISTS third_preference_branch_id INT REFERENCES branches(id);
ALTER TABLE admission_applications ADD COLUMN IF NOT EXISTS nationality VARCHAR(100) DEFAULT 'Indian';
ALTER TABLE admission_applications ADD COLUMN IF NOT EXISTS state VARCHAR(100);
ALTER TABLE admission_applications ADD COLUMN IF NOT EXISTS district VARCHAR(100);
ALTER TABLE admission_applications ADD COLUMN IF NOT EXISTS pincode VARCHAR(20);
ALTER TABLE admission_applications ADD COLUMN IF NOT EXISTS current_address TEXT;
ALTER TABLE admission_applications ADD COLUMN IF NOT EXISTS guardian_name VARCHAR(100);
ALTER TABLE admission_applications ADD COLUMN IF NOT EXISTS guardian_phone VARCHAR(20);
ALTER TABLE admission_applications ADD COLUMN IF NOT EXISTS parent_email VARCHAR(255);
ALTER TABLE admission_applications ADD COLUMN IF NOT EXISTS parent_occupation VARCHAR(100);
ALTER TABLE admission_applications ADD COLUMN IF NOT EXISTS previous_institution VARCHAR(255);
ALTER TABLE admission_applications ADD COLUMN IF NOT EXISTS previous_board VARCHAR(100);
ALTER TABLE admission_applications ADD COLUMN IF NOT EXISTS previous_passing_year INT;
ALTER TABLE admission_applications ADD COLUMN IF NOT EXISTS previous_hall_ticket VARCHAR(100);
ALTER TABLE admission_applications ADD COLUMN IF NOT EXISTS previous_marks_obtained NUMERIC(7, 2);
ALTER TABLE admission_applications ADD COLUMN IF NOT EXISTS previous_max_marks NUMERIC(7, 2);
ALTER TABLE admission_applications ADD COLUMN IF NOT EXISTS previous_percentage NUMERIC(5, 2);
ALTER TABLE admission_applications ADD COLUMN IF NOT EXISTS hostel_required BOOLEAN DEFAULT FALSE;
ALTER TABLE admission_applications ADD COLUMN IF NOT EXISTS transport_required BOOLEAN DEFAULT FALSE;
ALTER TABLE admission_applications ADD COLUMN IF NOT EXISTS application_fee_paid BOOLEAN DEFAULT FALSE;
ALTER TABLE admission_applications ADD COLUMN IF NOT EXISTS application_fee_payment_id UUID REFERENCES payments(id);
ALTER TABLE admission_applications ADD COLUMN IF NOT EXISTS application_fee_amount NUMERIC(10, 2) DEFAULT 0.00;
ALTER TABLE admission_applications ADD COLUMN IF NOT EXISTS assigned_reviewer_id UUID REFERENCES users(id);
ALTER TABLE admission_applications ADD COLUMN IF NOT EXISTS eligibility_status VARCHAR(50) DEFAULT 'pending'; -- 'pending', 'eligible', 'ineligible', 'manual_review'
ALTER TABLE admission_applications ADD COLUMN IF NOT EXISTS eligibility_notes TEXT;
ALTER TABLE admission_applications ADD COLUMN IF NOT EXISTS merit_score NUMERIC(5, 2);
ALTER TABLE admission_applications ADD COLUMN IF NOT EXISTS merit_rank INT;
ALTER TABLE admission_applications ADD COLUMN IF NOT EXISTS allocated_branch_id INT REFERENCES branches(id);
ALTER TABLE admission_applications ADD COLUMN IF NOT EXISTS enrolled_student_id UUID REFERENCES student_profiles(id);
ALTER TABLE admission_applications ADD COLUMN IF NOT EXISTS enrolled_admission_number VARCHAR(100);
ALTER TABLE admission_applications ADD COLUMN IF NOT EXISTS enrolled_at TIMESTAMPTZ;

-- 4. ADMISSION DOCUMENT UPLOADS & VERIFICATION
CREATE TABLE IF NOT EXISTS admission_document_uploads (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    application_id UUID NOT NULL REFERENCES admission_applications(id) ON DELETE CASCADE,
    document_type VARCHAR(100) NOT NULL, -- 'student_photo', 'tenth_marks_memo', 'transfer_certificate', 'study_certificate', 'birth_certificate', 'identity_proof', 'caste_certificate', 'income_certificate'
    original_filename VARCHAR(255) NOT NULL,
    storage_path TEXT NOT NULL,
    file_size_kb INT,
    mime_type VARCHAR(100),
    verification_status VARCHAR(50) DEFAULT 'pending', -- 'pending', 'verified', 'rejected', 'replacement_requested'
    reviewed_by UUID REFERENCES users(id),
    rejection_reason TEXT,
    reviewed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 5. ADMISSION STATUS HISTORY (Immutable audit trail of transitions)
CREATE TABLE IF NOT EXISTS admission_status_history (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    application_id UUID NOT NULL REFERENCES admission_applications(id) ON DELETE CASCADE,
    previous_status VARCHAR(50),
    new_status VARCHAR(50) NOT NULL,
    changed_by UUID REFERENCES users(id),
    reason TEXT,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 6. ENTRANCE TESTS & INTERVIEWS
CREATE TABLE IF NOT EXISTS admission_interviews (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    application_id UUID NOT NULL REFERENCES admission_applications(id) ON DELETE CASCADE,
    campaign_id INT REFERENCES admission_campaigns(id),
    interview_date DATE NOT NULL,
    interview_time TIME NOT NULL,
    venue_or_link TEXT NOT NULL,
    interviewer_name VARCHAR(150),
    attendance_status VARCHAR(30) DEFAULT 'scheduled', -- 'scheduled', 'attended', 'absent', 'rescheduled', 'cancelled'
    score NUMERIC(5, 2),
    comments TEXT,
    recommendation VARCHAR(50), -- 'select', 'waitlist', 'reject'
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 7. ADMISSION OFFERS
CREATE TABLE IF NOT EXISTS admission_offers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    application_id UUID NOT NULL REFERENCES admission_applications(id) ON DELETE CASCADE,
    offer_number VARCHAR(100) UNIQUE NOT NULL,
    branch_id INT NOT NULL REFERENCES branches(id),
    academic_year_id INT NOT NULL REFERENCES academic_years(id),
    issue_date DATE NOT NULL DEFAULT CURRENT_DATE,
    expiry_date DATE NOT NULL,
    admission_fee_amount NUMERIC(10, 2) NOT NULL DEFAULT 5000.00,
    status VARCHAR(30) DEFAULT 'issued', -- 'draft', 'issued', 'accepted', 'declined', 'expired', 'withdrawn'
    conditions TEXT,
    response_date TIMESTAMPTZ,
    created_by UUID REFERENCES users(id),
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 8. OFFICIAL FINAL ADMISSION ENROLLMENTS
CREATE TABLE IF NOT EXISTS admission_enrollments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    application_id UUID UNIQUE NOT NULL REFERENCES admission_applications(id) ON DELETE RESTRICT,
    student_id UUID UNIQUE NOT NULL REFERENCES student_profiles(id) ON DELETE RESTRICT,
    admission_number VARCHAR(100) UNIQUE NOT NULL,
    academic_year_id INT NOT NULL REFERENCES academic_years(id),
    branch_id INT NOT NULL REFERENCES branches(id),
    year_id INT NOT NULL REFERENCES years(id),
    section_id INT REFERENCES sections(id),
    enrollment_date DATE NOT NULL DEFAULT CURRENT_DATE,
    parent_user_id UUID REFERENCES users(id),
    parent_linked BOOLEAN DEFAULT FALSE,
    fee_account_id UUID REFERENCES student_fee_accounts(id),
    enrolled_by UUID REFERENCES users(id),
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 9. AUDIT LOGS FOR ADMISSION OPERATIONS
CREATE TABLE IF NOT EXISTS admission_audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    entity_type VARCHAR(50) NOT NULL,
    entity_id VARCHAR(100) NOT NULL,
    action VARCHAR(50) NOT NULL,
    performed_by UUID REFERENCES users(id),
    details JSONB,
    ip_address VARCHAR(50),
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 10. QUERY INDEXES
CREATE INDEX IF NOT EXISTS idx_adm_app_campaign ON admission_applications(campaign_id);
CREATE INDEX IF NOT EXISTS idx_adm_app_status ON admission_applications(status);
CREATE INDEX IF NOT EXISTS idx_adm_app_number ON admission_applications(application_number);
CREATE INDEX IF NOT EXISTS idx_adm_app_email ON admission_applications(applicant_email);
CREATE INDEX IF NOT EXISTS idx_adm_app_phone ON admission_applications(applicant_phone);
CREATE INDEX IF NOT EXISTS idx_adm_doc_app ON admission_document_uploads(application_id);
CREATE INDEX IF NOT EXISTS idx_adm_offer_app ON admission_offers(application_id);
CREATE INDEX IF NOT EXISTS idx_adm_enroll_app ON admission_enrollments(application_id);
CREATE INDEX IF NOT EXISTS idx_adm_enroll_student ON admission_enrollments(student_id);
