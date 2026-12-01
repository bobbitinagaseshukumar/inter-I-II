-- =====================================================================
-- Migration 019: Enterprise ERP Database Foundation Hardening
-- Safe, purely additive migration enhancing:
--   1. Institution master (colleges table linked with college_settings)
--   2. Student enrollment roll-number scoping & updated_at tracking
--   3. Object storage File Metadata registry (file_metadata)
--   4. API Idempotency registry (api_idempotency_keys)
--   5. Audit log correlation & PostgreSQL trigger-enforced immutability
--   6. Standardized updated_at auto-touch triggers & FK performance indexes
-- =====================================================================

-- 1. Normalized Institution Master Table (colleges)
CREATE TABLE IF NOT EXISTS colleges (
    id SERIAL PRIMARY KEY,
    code VARCHAR(50) UNIQUE NOT NULL,
    name VARCHAR(255) NOT NULL,
    short_name VARCHAR(100),
    board_affiliation VARCHAR(255) DEFAULT 'Board of Intermediate Education',
    email VARCHAR(255),
    phone VARCHAR(50),
    address TEXT,
    city VARCHAR(100),
    state VARCHAR(100),
    status VARCHAR(30) DEFAULT 'active',
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

INSERT INTO colleges (code, name, short_name, board_affiliation, email, phone, address)
SELECT
    COALESCE(code, '24018'),
    COALESCE(college_name, 'Apex Intermediate & Degree College'),
    COALESCE(college_name, 'Apex College'),
    COALESCE(accreditation_text, 'Board of Intermediate Education'),
    email,
    phone,
    address
FROM college_settings
LIMIT 1
ON CONFLICT (code) DO NOTHING;

ALTER TABLE academic_years
    ADD COLUMN IF NOT EXISTS college_id INT REFERENCES colleges(id) ON DELETE RESTRICT DEFAULT 1,
    ADD COLUMN IF NOT EXISTS description TEXT,
    ADD COLUMN IF NOT EXISTS archived_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP;

CREATE UNIQUE INDEX IF NOT EXISTS uq_academic_year_current_per_college
    ON academic_years(COALESCE(college_id, 1))
    WHERE is_current = TRUE;

-- 2. Historical Roll Number Integrity & Updated Timestamp on student_enrollments
ALTER TABLE student_enrollments
    ADD COLUMN IF NOT EXISTS roll_number VARCHAR(50),
    ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP;

UPDATE student_enrollments se
SET roll_number = sp.roll_number
FROM student_profiles sp
WHERE se.student_id = sp.id AND se.roll_number IS NULL AND sp.roll_number IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uq_enrollment_roll_per_scope
    ON student_enrollments(academic_year_id, branch_id, section_id, roll_number)
    WHERE roll_number IS NOT NULL AND status = 'active';

-- 3. Centralized Object Storage File Metadata Table
CREATE TABLE IF NOT EXISTS file_metadata (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    bucket_name VARCHAR(120) NOT NULL DEFAULT 'college-assets',
    storage_key VARCHAR(500) NOT NULL,
    public_url TEXT NOT NULL,
    original_filename VARCHAR(255) NOT NULL,
    mime_type VARCHAR(120) NOT NULL,
    file_size_bytes BIGINT NOT NULL DEFAULT 0,
    checksum_sha256 VARCHAR(64),
    domain VARCHAR(80) NOT NULL DEFAULT 'general',
    entity_type VARCHAR(80),
    entity_id VARCHAR(120),
    access_level VARCHAR(30) NOT NULL DEFAULT 'authenticated', -- 'public', 'authenticated', 'restricted'
    uploaded_by UUID REFERENCES users(id) ON DELETE SET NULL,
    is_deleted BOOLEAN DEFAULT FALSE,
    status VARCHAR(30) DEFAULT 'active',
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(bucket_name, storage_key)
);

CREATE INDEX IF NOT EXISTS idx_file_meta_entity ON file_metadata(domain, entity_type, entity_id);
CREATE INDEX IF NOT EXISTS idx_file_meta_uploader ON file_metadata(uploaded_by);

-- 4. Duplicate-Prevention API Idempotency Key Registry
CREATE TABLE IF NOT EXISTS api_idempotency_keys (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    idempotency_key VARCHAR(160) UNIQUE NOT NULL,
    user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    http_method VARCHAR(16) NOT NULL,
    endpoint VARCHAR(255) NOT NULL,
    request_hash VARCHAR(64) NOT NULL,
    response_status INT NOT NULL,
    response_body JSONB NOT NULL DEFAULT '{}'::jsonb,
    expires_at TIMESTAMPTZ NOT NULL DEFAULT (CURRENT_TIMESTAMP + INTERVAL '24 hours'),
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_idempotency_expiry ON api_idempotency_keys(expires_at);

-- 5. Audit Log Request Correlation & Module Columns + Immutability Protection
ALTER TABLE audit_logs
    ADD COLUMN IF NOT EXISTS actor_role VARCHAR(60),
    ADD COLUMN IF NOT EXISTS module VARCHAR(100),
    ADD COLUMN IF NOT EXISTS request_id VARCHAR(100);

ALTER TABLE admin_audit_logs
    ADD COLUMN IF NOT EXISTS module VARCHAR(100),
    ADD COLUMN IF NOT EXISTS request_id VARCHAR(100);

CREATE INDEX IF NOT EXISTS idx_audit_logs_request ON audit_logs(request_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_module ON audit_logs(module, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_admin_audit_request ON admin_audit_logs(request_id);

CREATE OR REPLACE FUNCTION prevent_audit_mutation()
RETURNS TRIGGER AS $$
BEGIN
    RAISE EXCEPTION 'Audit and financial ledger records (%) are append-only and immutable.', TG_TABLE_NAME
        USING ERRCODE = '42501';
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_immutable_audit_logs ON audit_logs;
CREATE TRIGGER trg_immutable_audit_logs
    BEFORE UPDATE OR DELETE ON audit_logs
    FOR EACH ROW EXECUTE FUNCTION prevent_audit_mutation();

DROP TRIGGER IF EXISTS trg_immutable_admin_audit_logs ON admin_audit_logs;
CREATE TRIGGER trg_immutable_admin_audit_logs
    BEFORE UPDATE OR DELETE ON admin_audit_logs
    FOR EACH ROW EXECUTE FUNCTION prevent_audit_mutation();

DROP TRIGGER IF EXISTS trg_immutable_fee_ledger ON fee_ledger_entries;
CREATE TRIGGER trg_immutable_fee_ledger
    BEFORE UPDATE OR DELETE ON fee_ledger_entries
    FOR EACH ROW EXECUTE FUNCTION prevent_audit_mutation();

-- 6. Automatic updated_at Trigger Function & Attachment on Core Master Tables
CREATE OR REPLACE FUNCTION touch_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DO $$
DECLARE
    tbl TEXT;
BEGIN
    FOREACH tbl IN ARRAY ARRAY[
        'colleges', 'academic_years', 'branches', 'sections',
        'student_profiles', 'student_enrollments', 'faculty_profiles',
        'accountant_profiles', 'college_settings', 'complaints',
        'file_metadata', 'examinations', 'student_fee_accounts'
    ]
    LOOP
        IF EXISTS (
            SELECT 1 FROM information_schema.columns
            WHERE table_schema = 'public' AND table_name = tbl AND column_name = 'updated_at'
        ) THEN
            EXECUTE format('DROP TRIGGER IF EXISTS trg_touch_%I ON %I', tbl, tbl);
            EXECUTE format('CREATE TRIGGER trg_touch_%I BEFORE UPDATE ON %I FOR EACH ROW EXECUTE FUNCTION touch_updated_at()', tbl, tbl);
        END IF;
    END LOOP;
END $$;

-- 7. High-Value Foreign Key & Query Optimization Indexes
CREATE INDEX IF NOT EXISTS idx_enroll_scope ON student_enrollments(academic_year_id, branch_id, section_id, status);
CREATE INDEX IF NOT EXISTS idx_att_rec_student_session ON attendance_records(student_id, session_id);
CREATE INDEX IF NOT EXISTS idx_payments_student_verif ON payments(student_id, verification_status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_fee_acc_student_year ON student_fee_accounts(student_id, academic_year_id, status);
CREATE INDEX IF NOT EXISTS idx_pubs_type_status ON college_publications(content_type, status, publish_at DESC);
CREATE INDEX IF NOT EXISTS idx_complaints_sub_status ON complaints(submitted_by, status, created_at DESC);

-- =====================================================================
-- SAFE ROLLBACK PLAN (Manual Emergency Revert Instructions - Non-Destructive)
-- DROP TRIGGER IF EXISTS trg_immutable_audit_logs ON audit_logs;
-- DROP TRIGGER IF EXISTS trg_immutable_admin_audit_logs ON admin_audit_logs;
-- DROP TRIGGER IF EXISTS trg_immutable_fee_ledger ON fee_ledger_entries;
-- DROP FUNCTION IF EXISTS prevent_audit_mutation();
-- DROP FUNCTION IF EXISTS touch_updated_at() CASCADE;
-- DROP TABLE IF EXISTS api_idempotency_keys;
-- DROP TABLE IF EXISTS file_metadata;
-- =====================================================================
