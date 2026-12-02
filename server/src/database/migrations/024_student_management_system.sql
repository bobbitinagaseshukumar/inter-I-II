-- =====================================================================
-- Migration 024: Complete Student Management System Schema Hardening
-- Reuses canonical student_profiles, student_enrollments, parent_profiles,
-- parent_student_links, student_documents, student_id_cards, student_status_history,
-- student_transfer_requests, student_transfer_history, student_progression_batches,
-- student_progression_records, student_import_jobs, student_audit_logs,
-- student_account_links, email_dispatch_logs, and college_settings.
-- =====================================================================

-- 1. Safely extend canonical student_profiles
ALTER TABLE student_profiles
    ALTER COLUMN user_id DROP NOT NULL,
    ADD COLUMN IF NOT EXISTS institution_id INT REFERENCES colleges(id) ON DELETE SET NULL DEFAULT 1,
    ADD COLUMN IF NOT EXISTS mother_tongue VARCHAR(80),
    ADD COLUMN IF NOT EXISTS personal_email VARCHAR(200),
    ADD COLUMN IF NOT EXISTS previous_qualification VARCHAR(150),
    ADD COLUMN IF NOT EXISTS previous_board VARCHAR(150),
    ADD COLUMN IF NOT EXISTS previous_passing_year INT,
    ADD COLUMN IF NOT EXISTS previous_percentage NUMERIC(5,2),
    ADD COLUMN IF NOT EXISTS is_deleted BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS archived_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS created_by UUID REFERENCES users(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS updated_by UUID REFERENCES users(id) ON DELETE SET NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uq_student_adm_no_inst
    ON student_profiles(COALESCE(institution_id, 1), UPPER(TRIM(admission_number)))
    WHERE is_deleted = FALSE;

CREATE INDEX IF NOT EXISTS idx_sp_status ON student_profiles(status, is_deleted);
CREATE INDEX IF NOT EXISTS idx_sp_phone ON student_profiles(primary_phone);
CREATE INDEX IF NOT EXISTS idx_sp_personal_email ON student_profiles(LOWER(personal_email));
CREATE INDEX IF NOT EXISTS idx_sp_college_email ON student_profiles(LOWER(college_email));
CREATE INDEX IF NOT EXISTS idx_sp_admission_date ON student_profiles(admission_date DESC);

-- 2. Safely extend canonical parent_profiles for deduplication & contact completeness
ALTER TABLE parent_profiles
    ALTER COLUMN user_id DROP NOT NULL,
    ADD COLUMN IF NOT EXISTS father_email VARCHAR(200),
    ADD COLUMN IF NOT EXISTS mother_email VARCHAR(200),
    ADD COLUMN IF NOT EXISTS guardian_email VARCHAR(200),
    ADD COLUMN IF NOT EXISTS guardian_address TEXT;

CREATE INDEX IF NOT EXISTS idx_pp_phones ON parent_profiles(father_phone, mother_phone, guardian_phone);
CREATE INDEX IF NOT EXISTS idx_pp_email ON parent_profiles(LOWER(email));

-- 3. Safely extend student_documents for private storage & review metadata
ALTER TABLE student_documents
    ADD COLUMN IF NOT EXISTS storage_bucket VARCHAR(120),
    ADD COLUMN IF NOT EXISTS storage_path TEXT,
    ADD COLUMN IF NOT EXISTS rejection_reason TEXT,
    ADD COLUMN IF NOT EXISTS verified_by UUID REFERENCES users(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS verified_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_sd_student_verif ON student_documents(student_id, verification_status);

-- 4. Safely extend student_status_history
ALTER TABLE student_status_history
    ADD COLUMN IF NOT EXISTS effective_date DATE DEFAULT CURRENT_DATE,
    ADD COLUMN IF NOT EXISTS remarks TEXT;

CREATE INDEX IF NOT EXISTS idx_ssh_student_date ON student_status_history(student_id, created_at DESC);

-- 5. Safely extend student_id_cards for branch/section/QR verification & replacement history
ALTER TABLE student_id_cards
    ADD COLUMN IF NOT EXISTS branch_id INT REFERENCES branches(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS section_id INT REFERENCES sections(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS issued_by UUID REFERENCES users(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS lost_reported_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS replaced_by_card_id INT,
    ADD COLUMN IF NOT EXISTS verification_hash VARCHAR(150);

CREATE INDEX IF NOT EXISTS idx_sic_qr_token ON student_id_cards(qr_code_token);
CREATE INDEX IF NOT EXISTS idx_sic_student_status ON student_id_cards(student_id, status);

-- 6. Safely extend college_settings for configurable Student ID Card template settings
ALTER TABLE college_settings
    ADD COLUMN IF NOT EXISTS id_card_config JSONB DEFAULT '{"headerBg":"#0f172a","accentColor":"#2563eb","validityMonths":12,"authorizedSignatoryLabel":"Principal / Chairman","showBloodGroup":true,"showEmergencyContact":true}'::jsonb;

-- 7. Student Custom Fields & Values (avoids dynamic DDL while keeping strict typed metadata)
CREATE TABLE IF NOT EXISTS student_custom_fields (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    institution_id INT REFERENCES colleges(id) ON DELETE SET NULL DEFAULT 1,
    field_key VARCHAR(100) NOT NULL,
    field_label VARCHAR(150) NOT NULL,
    description TEXT,
    field_type VARCHAR(30) NOT NULL DEFAULT 'text', -- text, number, date, dropdown, multiselect, boolean, file
    validation_rules JSONB DEFAULT '{}'::jsonb,
    default_value TEXT,
    options_json JSONB DEFAULT '[]'::jsonb,
    is_required BOOLEAN NOT NULL DEFAULT FALSE,
    is_visible BOOLEAN NOT NULL DEFAULT TRUE,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    display_order INT NOT NULL DEFAULT 0,
    created_by UUID REFERENCES users(id) ON DELETE SET NULL,
    updated_by UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_student_custom_field_key
    ON student_custom_fields(COALESCE(institution_id, 1), LOWER(field_key));

CREATE TABLE IF NOT EXISTS student_custom_field_values (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id UUID NOT NULL REFERENCES student_profiles(id) ON DELETE CASCADE,
    field_id UUID NOT NULL REFERENCES student_custom_fields(id) ON DELETE CASCADE,
    value_json JSONB DEFAULT '{}'::jsonb,
    updated_by UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_student_custom_val UNIQUE (student_id, field_id)
);

CREATE INDEX IF NOT EXISTS idx_scfv_student ON student_custom_field_values(student_id);

-- 8. Configurable Student Promotion Policy
CREATE TABLE IF NOT EXISTS student_promotion_policies (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    institution_id INT REFERENCES colleges(id) ON DELETE SET NULL DEFAULT 1,
    policy_name VARCHAR(150) NOT NULL DEFAULT 'Standard Intermediate Promotion Policy',
    min_attendance_percentage NUMERIC(5,2) NOT NULL DEFAULT 75.00,
    require_exam_pass BOOLEAN NOT NULL DEFAULT FALSE,
    require_no_pending_dues BOOLEAN NOT NULL DEFAULT FALSE,
    allow_manual_override BOOLEAN NOT NULL DEFAULT TRUE,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    updated_by UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_student_promo_policy_inst UNIQUE (institution_id)
);

INSERT INTO student_promotion_policies (institution_id) VALUES (1) ON CONFLICT (institution_id) DO NOTHING;

-- Attach touch triggers cleanly
DO $$
DECLARE
    tbl TEXT;
BEGIN
    FOREACH tbl IN ARRAY ARRAY[
        'student_custom_fields', 'student_custom_field_values', 'student_promotion_policies'
    ]
    LOOP
        EXECUTE format('DROP TRIGGER IF EXISTS trg_touch_%I ON %I', tbl, tbl);
        EXECUTE format('CREATE TRIGGER trg_touch_%I BEFORE UPDATE ON %I FOR EACH ROW EXECUTE FUNCTION touch_updated_at()', tbl, tbl);
    END LOOP;
END $$;
