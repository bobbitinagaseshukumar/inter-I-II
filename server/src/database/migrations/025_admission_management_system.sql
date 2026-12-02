-- =====================================================================
-- Migration 025: Complete Admission Management System Schema
-- Safely reconciles & extends canonical admission_campaigns,
-- admission_applications, admission_document_uploads,
-- admission_document_verification_history, admission_decision_history,
-- admission_status_history, admission_interviews, admission_enrollments,
-- admission_waitlist_entries, and admission_audit_logs.
-- Creates missing normalized configuration & tracking tables with proper
-- INT/UUID foreign keys referencing colleges, academic_years, branches,
-- sections, fee_structures, student_profiles, parent_profiles, and users.
-- =====================================================================

-- 1. Safely extend admission_campaigns (INT PK)
ALTER TABLE admission_campaigns
    ADD COLUMN IF NOT EXISTS institution_id INT REFERENCES colleges(id) ON DELETE SET NULL DEFAULT 1,
    ADD COLUMN IF NOT EXISTS campaign_name VARCHAR(200),
    ADD COLUMN IF NOT EXISTS opening_time TIME,
    ADD COLUMN IF NOT EXISTS closing_time TIME,
    ADD COLUMN IF NOT EXISTS office_address TEXT,
    ADD COLUMN IF NOT EXISTS banner_url TEXT,
    ADD COLUMN IF NOT EXISTS brochure_url TEXT,
    ADD COLUMN IF NOT EXISTS eligibility_document_url TEXT,
    ADD COLUMN IF NOT EXISTS terms_and_conditions TEXT,
    ADD COLUMN IF NOT EXISTS show_seats_publicly BOOLEAN NOT NULL DEFAULT TRUE,
    ADD COLUMN IF NOT EXISTS auto_create_student_account BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS payment_required BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS payment_deadline DATE,
    ADD COLUMN IF NOT EXISTS refund_policy TEXT,
    ADD COLUMN IF NOT EXISTS published_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS scheduled_publish_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS updated_by UUID REFERENCES users(id) ON DELETE SET NULL;

UPDATE admission_campaigns
SET
    institution_id = COALESCE(institution_id, 1),
    campaign_name = COALESCE(campaign_name, title),
    status = CASE
        WHEN archived_at IS NOT NULL OR UPPER(COALESCE(status, '')) = 'ARCHIVED' THEN 'ARCHIVED'
        WHEN is_published = TRUE OR LOWER(COALESCE(status, '')) IN ('published', 'open') THEN 'PUBLISHED'
        WHEN LOWER(COALESCE(status, '')) = 'scheduled' THEN 'SCHEDULED'
        WHEN LOWER(COALESCE(status, '')) = 'paused' THEN 'PAUSED'
        WHEN LOWER(COALESCE(status, '')) = 'closed' THEN 'CLOSED'
        ELSE 'DRAFT'
    END;

CREATE INDEX IF NOT EXISTS idx_adm_camp_ay ON admission_campaigns(academic_year_id);
CREATE INDEX IF NOT EXISTS idx_adm_camp_status ON admission_campaigns(status, is_published);

-- 2. Branch-specific Admission Configurations per Campaign
CREATE TABLE IF NOT EXISTS admission_branch_configurations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    campaign_id INT NOT NULL REFERENCES admission_campaigns(id) ON DELETE CASCADE,
    branch_id INT NOT NULL REFERENCES branches(id) ON DELETE CASCADE,
    admission_capacity INT NOT NULL DEFAULT 60 CHECK (admission_capacity >= 0),
    application_fee_id INT REFERENCES fee_structures(id) ON DELETE SET NULL,
    application_fee_amount NUMERIC(10,2),
    available_study_levels JSONB DEFAULT '[1, 2]'::jsonb,
    eligibility_rules JSONB DEFAULT '{}'::jsonb,
    instructions TEXT,
    is_available BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(campaign_id, branch_id)
);

CREATE INDEX IF NOT EXISTS idx_abc_campaign ON admission_branch_configurations(campaign_id, branch_id);

-- 3. Section-specific Admission Capacity Configurations per Campaign
CREATE TABLE IF NOT EXISTS admission_section_configurations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    campaign_id INT NOT NULL REFERENCES admission_campaigns(id) ON DELETE CASCADE,
    branch_configuration_id UUID REFERENCES admission_branch_configurations(id) ON DELETE CASCADE,
    section_id INT NOT NULL REFERENCES sections(id) ON DELETE CASCADE,
    admission_capacity INT NOT NULL DEFAULT 60 CHECK (admission_capacity >= 0),
    is_available BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(campaign_id, section_id)
);

CREATE INDEX IF NOT EXISTS idx_asc_campaign ON admission_section_configurations(campaign_id, section_id);

-- 4. Dynamic Application Form Fields per Campaign
CREATE TABLE IF NOT EXISTS admission_form_fields (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    campaign_id INT NOT NULL REFERENCES admission_campaigns(id) ON DELETE CASCADE,
    section_group VARCHAR(60) NOT NULL DEFAULT 'additional',
    field_name VARCHAR(150) NOT NULL,
    field_key VARCHAR(120) NOT NULL,
    field_type VARCHAR(40) NOT NULL DEFAULT 'text',
    field_description TEXT,
    is_required BOOLEAN NOT NULL DEFAULT FALSE,
    options JSONB DEFAULT '[]'::jsonb,
    validation_rules JSONB DEFAULT '{}'::jsonb,
    display_order INT NOT NULL DEFAULT 0,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(campaign_id, field_key)
);

-- 5. Required Documents Configuration per Campaign
CREATE TABLE IF NOT EXISTS admission_document_requirements (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    campaign_id INT NOT NULL REFERENCES admission_campaigns(id) ON DELETE CASCADE,
    document_key VARCHAR(100) NOT NULL,
    document_name VARCHAR(200) NOT NULL,
    description TEXT,
    is_required BOOLEAN NOT NULL DEFAULT TRUE,
    verification_required BOOLEAN NOT NULL DEFAULT TRUE,
    allowed_formats JSONB DEFAULT '["pdf","jpg","jpeg","png"]'::jsonb,
    maximum_file_size BIGINT NOT NULL DEFAULT 5242880,
    allow_multiple BOOLEAN NOT NULL DEFAULT FALSE,
    display_order INT NOT NULL DEFAULT 0,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(campaign_id, document_key)
);

-- 6. Safely extend admission_applications (UUID PK)
ALTER TABLE admission_applications
    ADD COLUMN IF NOT EXISTS institution_id INT REFERENCES colleges(id) ON DELETE SET NULL DEFAULT 1,
    ADD COLUMN IF NOT EXISTS preferred_section_id INT REFERENCES sections(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS allocated_section_id INT REFERENCES sections(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS admission_category VARCHAR(60) DEFAULT 'General',
    ADD COLUMN IF NOT EXISTS previous_class VARCHAR(100) DEFAULT '10th / SSC',
    ADD COLUMN IF NOT EXISTS verification_status VARCHAR(40) DEFAULT 'PENDING',
    ADD COLUMN IF NOT EXISTS payment_status VARCHAR(40) DEFAULT 'UNPAID',
    ADD COLUMN IF NOT EXISTS payment_method VARCHAR(60),
    ADD COLUMN IF NOT EXISTS payment_reference VARCHAR(120),
    ADD COLUMN IF NOT EXISTS receipt_number VARCHAR(100),
    ADD COLUMN IF NOT EXISTS payment_date TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS submitted_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS reviewed_by UUID REFERENCES users(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS reviewed_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS approved_by UUID REFERENCES users(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS approved_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS rejection_reason TEXT,
    ADD COLUMN IF NOT EXISTS correction_instructions TEXT,
    ADD COLUMN IF NOT EXISTS photo_url TEXT,
    ADD COLUMN IF NOT EXISTS scholarship_percentage NUMERIC(5,2) DEFAULT 0,
    ADD COLUMN IF NOT EXISTS internal_remarks TEXT,
    ADD COLUMN IF NOT EXISTS tracking_otp_hash VARCHAR(200),
    ADD COLUMN IF NOT EXISTS tracking_otp_expires_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS is_archived BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS archived_at TIMESTAMPTZ;

ALTER TABLE admission_applications
    ALTER COLUMN applicant_email DROP NOT NULL,
    ALTER COLUMN tenth_school_name DROP NOT NULL,
    ALTER COLUMN tenth_board DROP NOT NULL,
    ALTER COLUMN tenth_gpa_or_marks DROP NOT NULL,
    ALTER COLUMN permanent_address DROP NOT NULL;

CREATE INDEX IF NOT EXISTS idx_adm_app_number ON admission_applications(application_number);
CREATE INDEX IF NOT EXISTS idx_adm_app_campaign ON admission_applications(campaign_id);
CREATE INDEX IF NOT EXISTS idx_adm_app_status ON admission_applications(status);
CREATE INDEX IF NOT EXISTS idx_adm_app_branch ON admission_applications(COALESCE(allocated_branch_id, first_preference_branch_id, target_branch_id));
CREATE INDEX IF NOT EXISTS idx_adm_app_submitted ON admission_applications(submitted_at DESC NULLS LAST, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_adm_app_ay_status ON admission_applications(academic_year_id, status) WHERE is_archived = FALSE;

-- 7. Dynamic Application Custom Field Values
CREATE TABLE IF NOT EXISTS admission_custom_field_values (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    application_id UUID NOT NULL REFERENCES admission_applications(id) ON DELETE CASCADE,
    form_field_id UUID NOT NULL REFERENCES admission_form_fields(id) ON DELETE CASCADE,
    value JSONB,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(application_id, form_field_id)
);

-- 8. Safely extend admission_document_uploads for storage references & verification workflow
ALTER TABLE admission_document_uploads
    ADD COLUMN IF NOT EXISTS document_requirement_id UUID REFERENCES admission_document_requirements(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS storage_bucket VARCHAR(120) DEFAULT 'erp-private',
    ADD COLUMN IF NOT EXISTS file_size_bytes BIGINT,
    ADD COLUMN IF NOT EXISTS uploaded_by UUID REFERENCES users(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_adu_app ON admission_document_uploads(application_id);
CREATE INDEX IF NOT EXISTS idx_adu_status ON admission_document_uploads(verification_status);

-- 9. Safely extend admission_interviews & admission_enrollments
ALTER TABLE admission_interviews
    ADD COLUMN IF NOT EXISTS location TEXT,
    ADD COLUMN IF NOT EXISTS interviewer_id UUID REFERENCES users(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS interview_status VARCHAR(30) DEFAULT 'SCHEDULED',
    ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP;

ALTER TABLE admission_enrollments
    ADD COLUMN IF NOT EXISTS approved_by UUID REFERENCES users(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS parent_profile_id UUID REFERENCES parent_profiles(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS enrollment_status VARCHAR(30) DEFAULT 'ENROLLED';

CREATE UNIQUE INDEX IF NOT EXISTS uq_adm_enroll_app ON admission_enrollments(application_id);
CREATE INDEX IF NOT EXISTS idx_adm_enroll_student ON admission_enrollments(student_id);
CREATE INDEX IF NOT EXISTS idx_adm_enroll_ay ON admission_enrollments(academic_year_id);

-- 10. Admission Number Sequences (Concurrency-safe transaction counter)
CREATE TABLE IF NOT EXISTS admission_number_sequences (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    institution_id INT NOT NULL REFERENCES colleges(id) ON DELETE CASCADE DEFAULT 1,
    academic_year_id INT NOT NULL REFERENCES academic_years(id) ON DELETE CASCADE,
    prefix VARCHAR(50) NOT NULL DEFAULT 'ADM',
    separator VARCHAR(10) NOT NULL DEFAULT '-',
    include_year BOOLEAN NOT NULL DEFAULT TRUE,
    next_number BIGINT NOT NULL DEFAULT 1 CHECK (next_number >= 1),
    number_padding INT NOT NULL DEFAULT 4 CHECK (number_padding BETWEEN 2 AND 8),
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(institution_id, academic_year_id)
);

INSERT INTO admission_number_sequences (institution_id, academic_year_id, prefix, next_number, number_padding)
SELECT 1, ay.id, 'ADM', 1, 4
FROM academic_years ay
ON CONFLICT (institution_id, academic_year_id) DO NOTHING;

-- 11. Admission Notifications Queue & Delivery Log
CREATE TABLE IF NOT EXISTS admission_notifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    application_id UUID REFERENCES admission_applications(id) ON DELETE CASCADE,
    recipient_email VARCHAR(255) NOT NULL,
    notification_type VARCHAR(60) NOT NULL,
    subject VARCHAR(255),
    body_preview TEXT,
    delivery_status VARCHAR(30) NOT NULL DEFAULT 'PENDING',
    provider_message_id VARCHAR(255),
    sent_at TIMESTAMPTZ,
    retry_count INT NOT NULL DEFAULT 0,
    failure_reason TEXT,
    triggered_by UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_adm_notif_app ON admission_notifications(application_id);
CREATE INDEX IF NOT EXISTS idx_adm_notif_status ON admission_notifications(delivery_status, created_at DESC);

-- 12. Global Admission Governance Settings
CREATE TABLE IF NOT EXISTS admission_settings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    institution_id INT UNIQUE NOT NULL REFERENCES colleges(id) ON DELETE CASCADE DEFAULT 1,
    allow_public_applications BOOLEAN NOT NULL DEFAULT TRUE,
    require_mandatory_docs_before_approve BOOLEAN NOT NULL DEFAULT TRUE,
    require_fee_before_enrollment BOOLEAN NOT NULL DEFAULT FALSE,
    allow_duplicate_phone_applications BOOLEAN NOT NULL DEFAULT FALSE,
    auto_assign_roll_on_enroll BOOLEAN NOT NULL DEFAULT TRUE,
    default_application_fee NUMERIC(10,2) NOT NULL DEFAULT 500,
    email_templates JSONB DEFAULT '{
      "submitted": "Your application {{applicationNumber}} has been received successfully.",
      "approved": "Congratulations! Your admission for {{branch}} ({{academicYear}}) has been approved.",
      "enrolled": "Welcome to campus! Your Admission Number is {{admissionNumber}}.",
      "correction": "Correction requested on your application {{applicationNumber}}: {{reason}}",
      "rejected": "Update regarding application {{applicationNumber}}: {{reason}}"
    }'::jsonb,
    updated_by UUID REFERENCES users(id) ON DELETE SET NULL,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

INSERT INTO admission_settings (institution_id) VALUES (1) ON CONFLICT (institution_id) DO NOTHING;

-- 13. Reuse touch_updated_at trigger where helpful
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'touch_updated_at') THEN
    DROP TRIGGER IF EXISTS trg_adm_branch_cfg_upd ON admission_branch_configurations;
    CREATE TRIGGER trg_adm_branch_cfg_upd BEFORE UPDATE ON admission_branch_configurations FOR EACH ROW EXECUTE FUNCTION touch_updated_at();

    DROP TRIGGER IF EXISTS trg_adm_sec_cfg_upd ON admission_section_configurations;
    CREATE TRIGGER trg_adm_sec_cfg_upd BEFORE UPDATE ON admission_section_configurations FOR EACH ROW EXECUTE FUNCTION touch_updated_at();

    DROP TRIGGER IF EXISTS trg_adm_form_fld_upd ON admission_form_fields;
    CREATE TRIGGER trg_adm_form_fld_upd BEFORE UPDATE ON admission_form_fields FOR EACH ROW EXECUTE FUNCTION touch_updated_at();

    DROP TRIGGER IF EXISTS trg_adm_doc_req_upd ON admission_document_requirements;
    CREATE TRIGGER trg_adm_doc_req_upd BEFORE UPDATE ON admission_document_requirements FOR EACH ROW EXECUTE FUNCTION touch_updated_at();

    DROP TRIGGER IF EXISTS trg_adm_cfv_upd ON admission_custom_field_values;
    CREATE TRIGGER trg_adm_cfv_upd BEFORE UPDATE ON admission_custom_field_values FOR EACH ROW EXECUTE FUNCTION touch_updated_at();

    DROP TRIGGER IF EXISTS trg_adm_settings_upd ON admission_settings;
    CREATE TRIGGER trg_adm_settings_upd BEFORE UPDATE ON admission_settings FOR EACH ROW EXECUTE FUNCTION touch_updated_at();
  END IF;
END $$;
