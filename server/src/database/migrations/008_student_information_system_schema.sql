-- =====================================================================
-- Migration 008: Comprehensive Student, Parent & Guardian Information System
-- Module 07: Student Master Records, Lifecycle Status, Identifiers,
--            Parent Verification, Transfers, Year Progression, Documents,
--            ID Cards, Certificates, Bulk Import & Auditing
-- =====================================================================

-- 1. EXTEND EXISTING STUDENT & PARENT PROFILES
ALTER TABLE student_profiles
    ADD COLUMN IF NOT EXISTS state VARCHAR(100) DEFAULT 'Telangana',
    ADD COLUMN IF NOT EXISTS district VARCHAR(100) DEFAULT 'Hyderabad',
    ADD COLUMN IF NOT EXISTS pin_code VARCHAR(20) DEFAULT '500001',
    ADD COLUMN IF NOT EXISTS profile_photo_url TEXT,
    ADD COLUMN IF NOT EXISTS college_email VARCHAR(255),
    ADD COLUMN IF NOT EXISTS admission_date DATE DEFAULT CURRENT_DATE,
    ADD COLUMN IF NOT EXISTS admission_category VARCHAR(50) DEFAULT 'Convenor / Merit',
    ADD COLUMN IF NOT EXISTS custom_fields JSONB DEFAULT '{}'::jsonb;

ALTER TABLE parent_profiles
    ADD COLUMN IF NOT EXISTS email VARCHAR(255),
    ADD COLUMN IF NOT EXISTS preferred_comm_channel VARCHAR(50) DEFAULT 'SMS',
    ADD COLUMN IF NOT EXISTS custom_fields JSONB DEFAULT '{}'::jsonb;

ALTER TABLE parent_student_links
    ADD COLUMN IF NOT EXISTS verification_status VARCHAR(50) DEFAULT 'verified', -- 'pending', 'verified', 'rejected', 'revoked'
    ADD COLUMN IF NOT EXISTS verified_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    ADD COLUMN IF NOT EXISTS verified_by UUID REFERENCES users(id),
    ADD COLUMN IF NOT EXISTS verification_notes TEXT;

-- 2. STUDENT IDENTIFIERS (Internal Approved References: Library, Lab, College ID)
CREATE TABLE IF NOT EXISTS student_identifiers (
    id SERIAL PRIMARY KEY,
    student_id UUID NOT NULL REFERENCES student_profiles(id) ON DELETE CASCADE,
    identifier_type VARCHAR(50) NOT NULL, -- 'college_id_card', 'library_card', 'lab_id', 'bus_pass', 'hostel_id'
    identifier_value VARCHAR(100) NOT NULL,
    issue_date DATE DEFAULT CURRENT_DATE,
    expiry_date DATE,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(identifier_type, identifier_value)
);

-- 3. STUDENT STATUS & LIFECYCLE HISTORY
CREATE TABLE IF NOT EXISTS student_status_history (
    id SERIAL PRIMARY KEY,
    student_id UUID NOT NULL REFERENCES student_profiles(id) ON DELETE CASCADE,
    previous_status VARCHAR(50),
    new_status VARCHAR(50) NOT NULL, -- 'Applicant', 'Admitted', 'Active', 'On Leave', 'Temporarily Suspended', 'Transferred', 'Withdrawn', 'Graduated', 'Archived'
    reason TEXT NOT NULL,
    changed_by UUID REFERENCES users(id),
    supporting_document_url TEXT,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 4. GUARDIAN VERIFICATION RECORDS
CREATE TABLE IF NOT EXISTS guardian_verification_records (
    id SERIAL PRIMARY KEY,
    relationship_id INT NOT NULL REFERENCES parent_student_links(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES student_profiles(id) ON DELETE CASCADE,
    parent_id UUID NOT NULL REFERENCES parent_profiles(id) ON DELETE CASCADE,
    action VARCHAR(50) NOT NULL, -- 'submitted', 'verified', 'rejected', 'revoked'
    method VARCHAR(50) DEFAULT 'admin_review', -- 'otp_verification', 'admin_review', 'document_match'
    verified_by UUID REFERENCES users(id),
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 5. STUDENT DOCUMENT REPOSITORY
CREATE TABLE IF NOT EXISTS student_documents (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id UUID NOT NULL REFERENCES student_profiles(id) ON DELETE CASCADE,
    document_category VARCHAR(50) NOT NULL, -- 'admission', 'previous_education', 'transfer_certificate', 'study_certificate', 'identity', 'photograph', 'scholarship', 'medical', 'other'
    document_title VARCHAR(200) NOT NULL,
    file_name VARCHAR(255) NOT NULL,
    file_url TEXT NOT NULL,
    mime_type VARCHAR(100) NOT NULL,
    file_size_bytes INT NOT NULL,
    is_restricted BOOLEAN DEFAULT FALSE, -- Restricted from student/parent view (internal admin only)
    verification_status VARCHAR(50) DEFAULT 'pending', -- 'pending', 'verified', 'rejected', 'archived'
    expiry_date DATE,
    notes TEXT,
    uploaded_by UUID REFERENCES users(id),
    uploaded_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 6. STUDENT DOCUMENT REVIEWS
CREATE TABLE IF NOT EXISTS student_document_reviews (
    id SERIAL PRIMARY KEY,
    document_id UUID NOT NULL REFERENCES student_documents(id) ON DELETE CASCADE,
    reviewer_id UUID REFERENCES users(id),
    action VARCHAR(50) NOT NULL, -- 'verified', 'rejected', 'requested_reupload', 'archived'
    review_notes TEXT,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 7. STUDENT TRANSFERS (Section, Branch, Progression, External)
CREATE TABLE IF NOT EXISTS student_transfer_requests (
    id SERIAL PRIMARY KEY,
    student_id UUID NOT NULL REFERENCES student_profiles(id) ON DELETE CASCADE,
    transfer_type VARCHAR(50) NOT NULL, -- 'section_transfer', 'branch_transfer', 'external_transfer', 'administrative_transfer'
    current_academic_year_id INT REFERENCES academic_years(id),
    current_branch_id INT REFERENCES branches(id),
    current_year_id INT REFERENCES years(id),
    current_section_id INT REFERENCES sections(id),
    target_branch_id INT REFERENCES branches(id),
    target_year_id INT REFERENCES years(id),
    target_section_id INT REFERENCES sections(id),
    target_institution VARCHAR(255),
    reason TEXT NOT NULL,
    supporting_document_url TEXT,
    status VARCHAR(50) DEFAULT 'pending', -- 'pending', 'approved', 'rejected', 'cancelled'
    reviewed_by UUID REFERENCES users(id),
    reviewed_at TIMESTAMPTZ,
    review_remarks TEXT,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 8. STUDENT TRANSFER HISTORY
CREATE TABLE IF NOT EXISTS student_transfer_history (
    id SERIAL PRIMARY KEY,
    transfer_request_id INT REFERENCES student_transfer_requests(id) ON DELETE SET NULL,
    student_id UUID NOT NULL REFERENCES student_profiles(id) ON DELETE CASCADE,
    transfer_type VARCHAR(50) NOT NULL,
    from_branch_id INT REFERENCES branches(id),
    to_branch_id INT REFERENCES branches(id),
    from_section_id INT REFERENCES sections(id),
    to_section_id INT REFERENCES sections(id),
    effective_date DATE DEFAULT CURRENT_DATE,
    approved_by UUID REFERENCES users(id),
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 9. YEAR PROGRESSION BATCHES & RECORDS
CREATE TABLE IF NOT EXISTS student_progression_batches (
    id SERIAL PRIMARY KEY,
    batch_code VARCHAR(50) UNIQUE NOT NULL,
    source_academic_year_id INT NOT NULL REFERENCES academic_years(id),
    target_academic_year_id INT NOT NULL REFERENCES academic_years(id),
    source_year_id INT NOT NULL REFERENCES years(id),
    target_year_id INT NOT NULL REFERENCES years(id),
    branch_id INT REFERENCES branches(id),
    total_candidates INT DEFAULT 0,
    promoted_count INT DEFAULT 0,
    detained_count INT DEFAULT 0,
    skipped_count INT DEFAULT 0,
    status VARCHAR(50) DEFAULT 'completed', -- 'preview', 'completed', 'reverted'
    executed_by UUID REFERENCES users(id),
    executed_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS student_progression_records (
    id SERIAL PRIMARY KEY,
    batch_id INT NOT NULL REFERENCES student_progression_batches(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES student_profiles(id) ON DELETE CASCADE,
    source_year_id INT NOT NULL REFERENCES years(id),
    target_year_id INT NOT NULL REFERENCES years(id),
    source_section_id INT REFERENCES sections(id),
    target_section_id INT REFERENCES sections(id),
    status VARCHAR(50) NOT NULL, -- 'promoted', 'detained', 'skipped'
    new_roll_number VARCHAR(50),
    remarks TEXT,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 10. STUDENT PROFILE CORRECTION REQUESTS (Self-Service)
CREATE TABLE IF NOT EXISTS student_profile_correction_requests (
    id SERIAL PRIMARY KEY,
    student_id UUID NOT NULL REFERENCES student_profiles(id) ON DELETE CASCADE,
    requested_by_user_id UUID REFERENCES users(id),
    requested_by_role VARCHAR(50) DEFAULT 'student', -- 'student', 'parent'
    field_name VARCHAR(100) NOT NULL, -- 'primary_phone', 'emergency_contact', 'present_address', 'permanent_address', 'profile_photo_url'
    current_value TEXT,
    requested_value TEXT NOT NULL,
    reason TEXT NOT NULL,
    supporting_document_url TEXT,
    status VARCHAR(50) DEFAULT 'pending_review', -- 'pending_review', 'approved', 'rejected'
    reviewed_by UUID REFERENCES users(id),
    reviewed_at TIMESTAMPTZ,
    review_notes TEXT,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 11. STUDENT ID CARDS & REPLACEMENT HISTORY
CREATE TABLE IF NOT EXISTS student_id_cards (
    id SERIAL PRIMARY KEY,
    student_id UUID NOT NULL REFERENCES student_profiles(id) ON DELETE CASCADE,
    card_number VARCHAR(50) UNIQUE NOT NULL,
    academic_year_id INT NOT NULL REFERENCES academic_years(id),
    issue_date DATE DEFAULT CURRENT_DATE,
    valid_until DATE NOT NULL,
    qr_code_token VARCHAR(100) UNIQUE NOT NULL,
    status VARCHAR(50) DEFAULT 'active', -- 'generated', 'issued', 'active', 'lost', 'replaced', 'expired'
    reprint_count INT DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS student_id_card_history (
    id SERIAL PRIMARY KEY,
    id_card_id INT NOT NULL REFERENCES student_id_cards(id) ON DELETE CASCADE,
    action VARCHAR(50) NOT NULL, -- 'generated', 'issued', 'marked_lost', 'replaced', 'reprinted'
    reason TEXT,
    performed_by UUID REFERENCES users(id),
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 12. CERTIFICATE TEMPLATES & ISSUED CERTIFICATES
CREATE TABLE IF NOT EXISTS student_certificate_templates (
    id SERIAL PRIMARY KEY,
    code VARCHAR(50) UNIQUE NOT NULL, -- 'BONAFIDE', 'STUDY', 'CHARACTER', 'COURSE_COMPLETION', 'TRANSFER'
    title VARCHAR(150) NOT NULL,
    header_text TEXT,
    body_template TEXT NOT NULL,
    footer_text TEXT,
    requires_approval BOOLEAN DEFAULT TRUE,
    is_active BOOLEAN DEFAULT TRUE
);

INSERT INTO student_certificate_templates (code, title, header_text, body_template, requires_approval)
VALUES
('BONAFIDE', 'Bonafide Certificate', 'GOVERNMENT JUNIOR COLLEGE', 'This is to certify that {STUDENT_NAME}, Admission No: {ADMISSION_NUMBER}, is a bonafide student of this institution studying Intermediate {YEAR_NAME} in {BRANCH_NAME} stream for the academic year {ACADEMIC_YEAR}.', FALSE),
('STUDY', 'Study & Conduct Certificate', 'GOVERNMENT JUNIOR COLLEGE', 'This is to certify that {STUDENT_NAME}, S/o or D/o {PARENT_NAME}, has studied Intermediate in our institution from {START_YEAR} to {END_YEAR}. During this period, their conduct and character have been found to be {CONDUCT}.', TRUE),
('CHARACTER', 'Character Certificate', 'GOVERNMENT JUNIOR COLLEGE', 'Certified that {STUDENT_NAME} has borne a good moral character and demonstrated disciplined conduct throughout their academic tenure.', FALSE),
('COURSE_COMPLETION', 'Course Completion Certificate', 'GOVERNMENT JUNIOR COLLEGE', 'Certified that {STUDENT_NAME} has successfully completed the two-year Intermediate Collegiate Program in {BRANCH_NAME} stream.', TRUE),
('TRANSFER', 'Transfer Certificate (TC)', 'GOVERNMENT JUNIOR COLLEGE', 'This Transfer Certificate is issued to {STUDENT_NAME} upon formal clearance of all collegiate dues and library materials.', TRUE)
ON CONFLICT (code) DO NOTHING;

CREATE TABLE IF NOT EXISTS student_certificates (
    id SERIAL PRIMARY KEY,
    certificate_number VARCHAR(50) UNIQUE NOT NULL,
    student_id UUID NOT NULL REFERENCES student_profiles(id) ON DELETE CASCADE,
    template_id INT REFERENCES student_certificate_templates(id),
    certificate_type VARCHAR(50) NOT NULL,
    academic_year_id INT REFERENCES academic_years(id),
    issue_date DATE DEFAULT CURRENT_DATE,
    signatory_name VARCHAR(100) DEFAULT 'Dr. K. S. Ramanujam',
    signatory_designation VARCHAR(100) DEFAULT 'Principal',
    verification_token VARCHAR(100) UNIQUE NOT NULL,
    status VARCHAR(50) DEFAULT 'approved', -- 'draft', 'pending_approval', 'approved', 'issued', 'revoked'
    issued_by UUID REFERENCES users(id),
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 13. STUDENT PORTAL ACCOUNT LINKS & ACCESS MANAGEMENT
CREATE TABLE IF NOT EXISTS student_account_links (
    id SERIAL PRIMARY KEY,
    student_id UUID UNIQUE NOT NULL REFERENCES student_profiles(id) ON DELETE CASCADE,
    user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    portal_access_status VARCHAR(50) DEFAULT 'active', -- 'active', 'suspended', 'pending_activation'
    suspended_reason TEXT,
    invitation_sent_at TIMESTAMPTZ,
    last_login_at TIMESTAMPTZ,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 14. BULK IMPORT JOBS & ROW ERRORS
CREATE TABLE IF NOT EXISTS student_import_jobs (
    id SERIAL PRIMARY KEY,
    job_code VARCHAR(50) UNIQUE NOT NULL,
    total_rows INT DEFAULT 0,
    valid_rows INT DEFAULT 0,
    invalid_rows INT DEFAULT 0,
    imported_rows INT DEFAULT 0,
    duplicate_rows INT DEFAULT 0,
    status VARCHAR(50) DEFAULT 'completed', -- 'preview', 'completed', 'failed'
    file_name VARCHAR(255),
    created_by UUID REFERENCES users(id),
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS student_import_errors (
    id SERIAL PRIMARY KEY,
    job_id INT NOT NULL REFERENCES student_import_jobs(id) ON DELETE CASCADE,
    row_number INT NOT NULL,
    admission_number VARCHAR(50),
    student_name VARCHAR(150),
    error_code VARCHAR(50) NOT NULL,
    error_message TEXT NOT NULL
);

-- 15. BULK UPDATE JOBS
CREATE TABLE IF NOT EXISTS student_bulk_update_jobs (
    id SERIAL PRIMARY KEY,
    job_code VARCHAR(50) UNIQUE NOT NULL,
    update_type VARCHAR(50) NOT NULL, -- 'section_assignment', 'status_change', 'roll_number_generation', 'year_progression'
    affected_count INT DEFAULT 0,
    payload JSONB,
    executed_by UUID REFERENCES users(id),
    executed_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 16. CENTRALIZED STUDENT AUDIT LOGS
CREATE TABLE IF NOT EXISTS student_audit_logs (
    id SERIAL PRIMARY KEY,
    actor_id UUID REFERENCES users(id),
    actor_role VARCHAR(50) DEFAULT 'admin',
    action VARCHAR(100) NOT NULL,
    student_id UUID REFERENCES student_profiles(id) ON DELETE CASCADE,
    previous_value JSONB,
    new_value JSONB,
    reason TEXT,
    ip_address VARCHAR(50),
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- INDEXES FOR MAXIMUM QUERY EFFICIENCY
CREATE INDEX IF NOT EXISTS idx_student_status_history_student ON student_status_history(student_id);
CREATE INDEX IF NOT EXISTS idx_student_documents_student ON student_documents(student_id);
CREATE INDEX IF NOT EXISTS idx_student_documents_category ON student_documents(document_category);
CREATE INDEX IF NOT EXISTS idx_student_transfers_student ON student_transfer_requests(student_id);
CREATE INDEX IF NOT EXISTS idx_student_corrections_student ON student_profile_correction_requests(student_id);
CREATE INDEX IF NOT EXISTS idx_student_id_cards_student ON student_id_cards(student_id);
CREATE INDEX IF NOT EXISTS idx_student_certificates_student ON student_certificates(student_id);
CREATE INDEX IF NOT EXISTS idx_student_audit_logs_student ON student_audit_logs(student_id);
CREATE INDEX IF NOT EXISTS idx_student_identifiers_student ON student_identifiers(student_id);
