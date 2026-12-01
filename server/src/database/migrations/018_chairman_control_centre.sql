-- =====================================================================
-- Migration 018: Complete Chairman Control Centre Schema Extensions
-- Adds missing operational columns safely and creates normalized tables
-- for Toppers, Media Library, Official Email Dispatch Logs,
-- Role Permissions Matrix, and Custom Module Builder.
-- =====================================================================

-- 1. Extend academic_years for full period configuration
ALTER TABLE academic_years
    ADD COLUMN IF NOT EXISTS admissions_start_date DATE,
    ADD COLUMN IF NOT EXISTS admissions_end_date DATE,
    ADD COLUMN IF NOT EXISTS exams_schedule_notes TEXT,
    ADD COLUMN IF NOT EXISTS fee_collection_notes TEXT,
    ADD COLUMN IF NOT EXISTS calendar_notes TEXT;

-- 2. Extend branches for website visibility & academic year association
ALTER TABLE branches
    ADD COLUMN IF NOT EXISTS academic_year_id INT REFERENCES academic_years(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS show_on_website BOOLEAN DEFAULT TRUE,
    ADD COLUMN IF NOT EXISTS coordinator_name VARCHAR(255);

-- 3. Extend sections for academic year, classroom & class teacher display
ALTER TABLE sections
    ADD COLUMN IF NOT EXISTS academic_year_id INT REFERENCES academic_years(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS classroom_id INT REFERENCES classrooms(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS class_teacher_name VARCHAR(255);

UPDATE sections SET academic_year_id = 2 WHERE academic_year_id IS NULL;

-- 4. Extend college_settings for complete website design & footer governance
ALTER TABLE college_settings
    ADD COLUMN IF NOT EXISTS primary_color VARCHAR(30) DEFAULT '#183B56',
    ADD COLUMN IF NOT EXISTS secondary_color VARCHAR(30) DEFAULT '#0F1E33',
    ADD COLUMN IF NOT EXISTS accent_color VARCHAR(30) DEFAULT '#2563EB',
    ADD COLUMN IF NOT EXISTS font_family VARCHAR(80) DEFAULT 'Inter',
    ADD COLUMN IF NOT EXISTS footer_text TEXT DEFAULT 'All institutional rights reserved.',
    ADD COLUMN IF NOT EXISTS accreditation_text VARCHAR(255) DEFAULT 'Affiliated with Board of Intermediate Education (Code: 24018) • ISO 9001:2015',
    ADD COLUMN IF NOT EXISTS estd_year VARCHAR(20) DEFAULT '1998',
    ADD COLUMN IF NOT EXISTS show_toppers_on_homepage BOOLEAN DEFAULT TRUE,
    ADD COLUMN IF NOT EXISTS hero_video_url TEXT;

-- 5. Extend admission_campaigns for prospectus upload & contact details
ALTER TABLE admission_campaigns
    ADD COLUMN IF NOT EXISTS prospectus_url TEXT,
    ADD COLUMN IF NOT EXISTS available_branches JSONB DEFAULT '[]'::jsonb,
    ADD COLUMN IF NOT EXISTS archived_at TIMESTAMPTZ;

-- 6. Extend complaints for role visibility, assignment & resolution tracking
ALTER TABLE complaints
    ADD COLUMN IF NOT EXISTS reporter_name VARCHAR(255),
    ADD COLUMN IF NOT EXISTS reporter_role VARCHAR(50) DEFAULT 'student',
    ADD COLUMN IF NOT EXISTS roll_number VARCHAR(50),
    ADD COLUMN IF NOT EXISTS assigned_to_name VARCHAR(255),
    ADD COLUMN IF NOT EXISTS internal_remarks TEXT,
    ADD COLUMN IF NOT EXISTS resolution_notes TEXT,
    ADD COLUMN IF NOT EXISTS resolved_at TIMESTAMPTZ;

-- 7. Dedicated Normalized Table: Academic Toppers & Website Publishing
CREATE TABLE IF NOT EXISTS academic_toppers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_name VARCHAR(255) NOT NULL,
    roll_number VARCHAR(50),
    branch_id INT REFERENCES branches(id) ON DELETE SET NULL,
    branch_name VARCHAR(150),
    section_id INT REFERENCES sections(id) ON DELETE SET NULL,
    section_name VARCHAR(50),
    academic_year_id INT REFERENCES academic_years(id) ON DELETE SET NULL,
    academic_year_name VARCHAR(80),
    exam_name VARCHAR(200) NOT NULL,
    marks_obtained NUMERIC(8, 2),
    max_marks NUMERIC(8, 2) DEFAULT 1000,
    percentage NUMERIC(5, 2),
    rank_position VARCHAR(50),
    description TEXT,
    photo_url TEXT,
    certificate_url TEXT,
    is_published BOOLEAN DEFAULT TRUE,
    is_archived BOOLEAN DEFAULT FALSE,
    created_by UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_toppers_published ON academic_toppers(is_published, is_archived);

-- 8. Central Website & College Media Library Assets
CREATE TABLE IF NOT EXISTS media_assets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title VARCHAR(255) NOT NULL,
    category VARCHAR(100) DEFAULT 'campus', -- 'campus', 'events', 'toppers', 'faculty', 'certificates', 'banners', 'pdfs', 'videos'
    file_type VARCHAR(50) DEFAULT 'image', -- 'image', 'pdf', 'video'
    mime_type VARCHAR(100),
    file_size_bytes BIGINT DEFAULT 0,
    url TEXT NOT NULL,
    alt_text VARCHAR(255),
    caption TEXT,
    gallery_group VARCHAR(100) DEFAULT 'General Gallery',
    is_published BOOLEAN DEFAULT TRUE,
    uploaded_by UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_media_category ON media_assets(category, is_published);

-- 9. Official Email Dispatch Logs (Real Brevo Sending & Retry Log)
CREATE TABLE IF NOT EXISTS email_dispatch_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    recipient_group VARCHAR(100) NOT NULL, -- 'students', 'parents', 'faculty', 'branch', 'section', 'individual'
    recipient_count INT NOT NULL DEFAULT 1,
    recipients_list JSONB DEFAULT '[]'::jsonb,
    subject VARCHAR(300) NOT NULL,
    body_html TEXT NOT NULL,
    attachment_url TEXT,
    attachment_name VARCHAR(255),
    status VARCHAR(50) DEFAULT 'sent', -- 'sent', 'simulated', 'failed'
    provider_message_id VARCHAR(255),
    error_message TEXT,
    sent_by UUID REFERENCES users(id) ON DELETE SET NULL,
    sent_by_name VARCHAR(255),
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 10. Dynamic Role & Module Permissions Matrix
CREATE TABLE IF NOT EXISTS role_permissions (
    id SERIAL PRIMARY KEY,
    role_name VARCHAR(50) NOT NULL,
    module_key VARCHAR(100) NOT NULL,
    module_label VARCHAR(150) NOT NULL,
    can_view BOOLEAN DEFAULT TRUE,
    can_create BOOLEAN DEFAULT FALSE,
    can_edit BOOLEAN DEFAULT FALSE,
    can_delete BOOLEAN DEFAULT FALSE,
    can_publish BOOLEAN DEFAULT FALSE,
    updated_by UUID REFERENCES users(id) ON DELETE SET NULL,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(role_name, module_key)
);

-- Seed baseline RBAC defaults (non-destructive)
INSERT INTO role_permissions (role_name, module_key, module_label, can_view, can_create, can_edit, can_delete, can_publish) VALUES
('chairman', 'all_governance', 'Full Chairman Control Centre', TRUE, TRUE, TRUE, TRUE, TRUE),
('principal', 'admissions', 'Admissions & Student Enrollment', TRUE, TRUE, TRUE, FALSE, TRUE),
('principal', 'academics', 'Academic Operations & Timetable', TRUE, TRUE, TRUE, FALSE, TRUE),
('principal', 'fees', 'Fee Publishing & Concessions', TRUE, TRUE, TRUE, FALSE, TRUE),
('principal', 'website_content', 'Circulars & Homepage Announcements', TRUE, TRUE, TRUE, FALSE, TRUE),
('accountant', 'cash_collection', 'Counter Cash & Receipt Issuance', TRUE, TRUE, FALSE, FALSE, FALSE),
('accountant', 'utr_verification', 'UTR / Offline Payment Proof Verification', TRUE, FALSE, TRUE, FALSE, FALSE),
('accountant', 'fee_categories', 'Fee Categories & Reports', TRUE, TRUE, TRUE, FALSE, FALSE),
('faculty', 'attendance', 'Classroom Attendance Entry', TRUE, TRUE, TRUE, FALSE, FALSE),
('faculty', 'marks', 'Marks & Grading Entry', TRUE, TRUE, TRUE, FALSE, FALSE),
('faculty', 'homework', 'Homework & Study Materials', TRUE, TRUE, TRUE, TRUE, TRUE)
ON CONFLICT (role_name, module_key) DO NOTHING;

-- 11. Chairman Custom Module & Dynamic Field Creator (Safe Metadata Schema)
CREATE TABLE IF NOT EXISTS custom_modules (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    slug VARCHAR(100) UNIQUE NOT NULL,
    name VARCHAR(150) NOT NULL,
    description TEXT,
    icon VARCHAR(50) DEFAULT 'Layers',
    nav_group VARCHAR(100) DEFAULT 'Custom Modules',
    allowed_roles TEXT[] DEFAULT ARRAY['chairman', 'principal'],
    is_active BOOLEAN DEFAULT TRUE,
    created_by UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS custom_module_fields (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    module_id UUID NOT NULL REFERENCES custom_modules(id) ON DELETE CASCADE,
    field_key VARCHAR(100) NOT NULL,
    field_label VARCHAR(150) NOT NULL,
    field_type VARCHAR(50) NOT NULL DEFAULT 'text', -- 'text', 'number', 'date', 'dropdown', 'textarea', 'file_url', 'boolean', 'branch', 'student'
    is_required BOOLEAN DEFAULT FALSE,
    options_json JSONB DEFAULT '[]'::jsonb,
    sort_order INT DEFAULT 0,
    UNIQUE(module_id, field_key)
);

CREATE TABLE IF NOT EXISTS custom_module_records (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    module_id UUID NOT NULL REFERENCES custom_modules(id) ON DELETE CASCADE,
    data_json JSONB NOT NULL DEFAULT '{}'::jsonb,
    status VARCHAR(50) DEFAULT 'active', -- 'active', 'archived'
    created_by UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_cmr_module ON custom_module_records(module_id, status);
