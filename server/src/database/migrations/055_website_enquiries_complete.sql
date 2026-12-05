-- =====================================================================
-- Migration 055: Complete Website Enquiry, Contact Form, Admission Lead,
-- Campus Visit, Callback, Assignment, Follow-Up, Notes, Email Responses
-- & Versioned Dynamic Form Builder System (Prompt 7)
-- Extends website_contact_enquiries and reuses communication_email_templates,
-- email_dispatch_logs, notifications, scheduled_jobs, admission_applications.
-- =====================================================================

-- 1. Extend existing website_contact_enquiries cleanly (zero parallel table duplication)
ALTER TABLE website_contact_enquiries
    ADD COLUMN IF NOT EXISTS source_page VARCHAR(255) DEFAULT '/contact',
    ADD COLUMN IF NOT EXISTS source_form_id UUID,
    ADD COLUMN IF NOT EXISTS form_version_id UUID,
    ADD COLUMN IF NOT EXISTS source_module VARCHAR(80) NOT NULL DEFAULT 'website_contact',
    ADD COLUMN IF NOT EXISTS parent_guardian_name VARCHAR(200),
    ADD COLUMN IF NOT EXISTS current_qualification VARCHAR(160),
    ADD COLUMN IF NOT EXISTS preferred_contact_method VARCHAR(40) DEFAULT 'email',
    ADD COLUMN IF NOT EXISTS preferred_visit_date DATE,
    ADD COLUMN IF NOT EXISTS preferred_time_range VARCHAR(80),
    ADD COLUMN IF NOT EXISTS visitor_count INT DEFAULT 1,
    ADD COLUMN IF NOT EXISTS visitor_type VARCHAR(60),
    ADD COLUMN IF NOT EXISTS preferred_callback_time VARCHAR(80),
    ADD COLUMN IF NOT EXISTS custom_fields_json JSONB NOT NULL DEFAULT '{}'::jsonb,
    ADD COLUMN IF NOT EXISTS consent_given BOOLEAN NOT NULL DEFAULT TRUE,
    ADD COLUMN IF NOT EXISTS consent_timestamp TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    ADD COLUMN IF NOT EXISTS attachment_url TEXT,
    ADD COLUMN IF NOT EXISTS resolved_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS closed_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS converted_application_id UUID REFERENCES admission_applications(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS is_spam BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS submitted_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP;

CREATE INDEX IF NOT EXISTS idx_wce_status_created ON website_contact_enquiries(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_wce_type_status ON website_contact_enquiries(enquiry_type, status);
CREATE INDEX IF NOT EXISTS idx_wce_assigned_status ON website_contact_enquiries(assigned_to, status);
CREATE INDEX IF NOT EXISTS idx_wce_email ON website_contact_enquiries(LOWER(email));

-- 2. Enquiry Categories
CREATE TABLE IF NOT EXISTS website_enquiry_categories (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    category_key VARCHAR(60) NOT NULL UNIQUE,
    name VARCHAR(120) NOT NULL,
    description TEXT,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    display_order INT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

INSERT INTO website_enquiry_categories (category_key, name, description, display_order)
VALUES
    ('general', 'General Enquiry', 'General campus information, administration & helpdesk queries', 1),
    ('admission', 'Admission Enquiry', 'Prospective student enquiries regarding Intermediate admissions & streams', 2),
    ('academic', 'Academic Program Enquiry', 'Questions about MPC, BiPC, CEC streams, faculty & syllabus', 3),
    ('fee', 'Fee & Scholarship Enquiry', 'Fee schedule, installment options, and scholarship eligibility', 4),
    ('facilities', 'College Facilities', 'Laboratories, library, classrooms, transport, and campus amenities', 5),
    ('parent', 'Parent Enquiry', 'Questions raised by parents or guardians regarding student welfare', 6),
    ('visit', 'Campus Visit Request', 'Scheduled guided tour and parent counseling visits', 7),
    ('callback', 'Callback Request', 'Requests for administrative phone callback at preferred slot', 8),
    ('other', 'Other Enquiry', 'Miscellaneous institutional enquiries', 9)
ON CONFLICT (category_key) DO NOTHING;

-- 3. Dynamic Versioned Enquiry Form Builder Tables
CREATE TABLE IF NOT EXISTS website_enquiry_forms (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    form_name VARCHAR(160) NOT NULL,
    form_key VARCHAR(80) NOT NULL UNIQUE,
    form_type VARCHAR(40) NOT NULL DEFAULT 'contact', -- 'contact' | 'admission' | 'visit' | 'callback' | 'custom'
    description TEXT,
    configuration JSONB NOT NULL DEFAULT '{}'::jsonb,
    publication_status VARCHAR(30) NOT NULL DEFAULT 'published', -- 'draft' | 'published' | 'archived'
    active_version INT NOT NULL DEFAULT 1,
    is_system BOOLEAN NOT NULL DEFAULT FALSE,
    created_by UUID REFERENCES users(id) ON DELETE SET NULL,
    updated_by UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS website_enquiry_form_versions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    form_id UUID NOT NULL REFERENCES website_enquiry_forms(id) ON DELETE CASCADE,
    version_number INT NOT NULL,
    schema_json JSONB NOT NULL DEFAULT '[]'::jsonb,
    published_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    created_by UUID REFERENCES users(id) ON DELETE SET NULL,
    UNIQUE(form_id, version_number)
);

-- Seed 4 standard public forms & initial v1 snapshots idempotently
WITH inserted_forms AS (
    INSERT INTO website_enquiry_forms (form_name, form_key, form_type, description, configuration, publication_status, active_version, is_system)
    VALUES
        ('General Contact Form', 'contact_form', 'contact', 'Primary website contact form with category, attachment, and consent.', '{"submitLabel":"Submit Enquiry","enableAttachment":true}'::jsonb, 'published', 1, TRUE),
        ('Admission Lead Enquiry Form', 'admission_enquiry', 'admission', 'Connected admission enquiry capturing stream, academic year, and guardian details.', '{"submitLabel":"Submit Admission Enquiry","showPrograms":true}'::jsonb, 'published', 1, TRUE),
        ('Campus Visit Request Form', 'campus_visit', 'visit', 'Pending-review guided campus visit booking form.', '{"submitLabel":"Request Campus Visit"}'::jsonb, 'published', 1, TRUE),
        ('Callback Request Form', 'callback_request', 'callback', 'Compact phone callback request form.', '{"submitLabel":"Request Callback"}'::jsonb, 'published', 1, TRUE)
    ON CONFLICT (form_key) DO NOTHING
    RETURNING id, form_key, form_type
)
INSERT INTO website_enquiry_form_versions (form_id, version_number, schema_json)
SELECT
    id,
    1,
    CASE form_key
        WHEN 'contact_form' THEN '[{"key":"full_name","label":"Full Name","type":"text","required":true},{"key":"email","label":"Email Address","type":"email","required":true},{"key":"phone","label":"Mobile Number","type":"phone","required":true},{"key":"enquiry_type","label":"Enquiry Category","type":"select","required":true},{"key":"subject","label":"Subject","type":"text","required":true},{"key":"message","label":"Message","type":"textarea","required":true},{"key":"consent","label":"Consent Checkbox","type":"consent","required":true}]'::jsonb
        WHEN 'admission_enquiry' THEN '[{"key":"full_name","label":"Applicant Name","type":"text","required":true},{"key":"parent_guardian_name","label":"Parent / Guardian Name","type":"text","required":true},{"key":"email","label":"Email","type":"email","required":true},{"key":"phone","label":"Mobile Number","type":"phone","required":true},{"key":"branch_interested","label":"Interested Program","type":"select","required":true},{"key":"academic_year_interested","label":"Academic Year","type":"select","required":true},{"key":"current_qualification","label":"Current Qualification / Class","type":"text","required":false},{"key":"preferred_contact_method","label":"Preferred Contact Method","type":"select","required":false},{"key":"message","label":"Questions or Notes","type":"textarea","required":true},{"key":"consent","label":"Consent Checkbox","type":"consent","required":true}]'::jsonb
        WHEN 'campus_visit' THEN '[{"key":"full_name","label":"Visitor Name","type":"text","required":true},{"key":"visitor_type","label":"Visitor Type","type":"select","required":true},{"key":"email","label":"Email","type":"email","required":true},{"key":"phone","label":"Mobile Number","type":"phone","required":true},{"key":"preferred_visit_date","label":"Preferred Visit Date","type":"date","required":true},{"key":"preferred_time_range","label":"Preferred Time Slot","type":"select","required":true},{"key":"visitor_count","label":"Number of Visitors","type":"number","required":false},{"key":"subject","label":"Purpose of Visit","type":"text","required":true}]'::jsonb
        ELSE '[{"key":"full_name","label":"Your Name","type":"text","required":true},{"key":"phone","label":"Mobile Number","type":"phone","required":true},{"key":"preferred_callback_time","label":"Preferred Callback Time","type":"select","required":true},{"key":"enquiry_type","label":"Topic Category","type":"select","required":true},{"key":"consent","label":"Consent Checkbox","type":"consent","required":true}]'::jsonb
    END
FROM inserted_forms
ON CONFLICT (form_id, version_number) DO NOTHING;

-- 4. Assignments, Internal Notes, Status History, Follow-ups, Responses, Attachments, Activity Logs, Settings
CREATE TABLE IF NOT EXISTS website_enquiry_assignments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    enquiry_id UUID NOT NULL REFERENCES website_contact_enquiries(id) ON DELETE CASCADE,
    assigned_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    assigned_user_name VARCHAR(200),
    assigned_by UUID REFERENCES users(id) ON DELETE SET NULL,
    assigned_by_name VARCHAR(200),
    deadline_at TIMESTAMPTZ,
    assigned_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    unassigned_at TIMESTAMPTZ,
    assignment_reason TEXT
);
CREATE INDEX IF NOT EXISTS idx_wea_enquiry ON website_enquiry_assignments(enquiry_id, assigned_at DESC);

CREATE TABLE IF NOT EXISTS website_enquiry_notes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    enquiry_id UUID NOT NULL REFERENCES website_contact_enquiries(id) ON DELETE CASCADE,
    note TEXT NOT NULL,
    visibility VARCHAR(30) NOT NULL DEFAULT 'internal',
    created_by UUID REFERENCES users(id) ON DELETE SET NULL,
    created_by_name VARCHAR(200),
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_wen_enquiry ON website_enquiry_notes(enquiry_id, created_at DESC);

CREATE TABLE IF NOT EXISTS website_enquiry_status_history (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    enquiry_id UUID NOT NULL REFERENCES website_contact_enquiries(id) ON DELETE CASCADE,
    previous_status VARCHAR(40),
    new_status VARCHAR(40) NOT NULL,
    changed_by UUID REFERENCES users(id) ON DELETE SET NULL,
    changed_by_name VARCHAR(200),
    reason TEXT,
    changed_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_wesh_enquiry ON website_enquiry_status_history(enquiry_id, changed_at DESC);

CREATE TABLE IF NOT EXISTS website_enquiry_followups (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    enquiry_id UUID NOT NULL REFERENCES website_contact_enquiries(id) ON DELETE CASCADE,
    assigned_to UUID REFERENCES users(id) ON DELETE SET NULL,
    assigned_to_name VARCHAR(200),
    scheduled_at TIMESTAMPTZ NOT NULL,
    followup_method VARCHAR(40) NOT NULL DEFAULT 'phone', -- 'phone' | 'email' | 'in_person' | 'whatsapp'
    notes TEXT,
    outcome VARCHAR(60), -- 'contacted' | 'no_response' | 'requested_info' | 'interested' | 'not_interested' | 'visit_scheduled' | 'application_started' | 'resolved'
    next_followup_at TIMESTAMPTZ,
    completed_at TIMESTAMPTZ,
    created_by UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_wef_enquiry_sched ON website_enquiry_followups(enquiry_id, scheduled_at ASC);
CREATE INDEX IF NOT EXISTS idx_wef_overdue ON website_enquiry_followups(completed_at, scheduled_at);

CREATE TABLE IF NOT EXISTS website_enquiry_responses (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    enquiry_id UUID NOT NULL REFERENCES website_contact_enquiries(id) ON DELETE CASCADE,
    response_channel VARCHAR(30) NOT NULL DEFAULT 'email',
    subject VARCHAR(300),
    response_content TEXT NOT NULL,
    template_id UUID REFERENCES communication_email_templates(id) ON DELETE SET NULL,
    provider_name VARCHAR(60) DEFAULT 'brevo',
    provider_message_id VARCHAR(200),
    delivery_status VARCHAR(40) NOT NULL DEFAULT 'queued', -- 'queued' | 'accepted_by_provider' | 'delivered' | 'bounced' | 'failed' | 'simulated'
    error_message TEXT,
    sent_by UUID REFERENCES users(id) ON DELETE SET NULL,
    sent_by_name VARCHAR(200),
    sent_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_wer_enquiry ON website_enquiry_responses(enquiry_id, created_at DESC);

CREATE TABLE IF NOT EXISTS website_enquiry_attachments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    enquiry_id UUID NOT NULL REFERENCES website_contact_enquiries(id) ON DELETE CASCADE,
    storage_key VARCHAR(400) NOT NULL,
    storage_provider VARCHAR(60) NOT NULL DEFAULT 'local_disk',
    original_filename VARCHAR(255) NOT NULL,
    mime_type VARCHAR(120) NOT NULL,
    file_size_bytes BIGINT NOT NULL DEFAULT 0,
    uploaded_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS website_enquiry_activity_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    enquiry_id UUID REFERENCES website_contact_enquiries(id) ON DELETE CASCADE,
    actor_id UUID REFERENCES users(id) ON DELETE SET NULL,
    actor_name VARCHAR(200),
    actor_role VARCHAR(60),
    action VARCHAR(80) NOT NULL,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_weal_created ON website_enquiry_activity_logs(created_at DESC);

CREATE TABLE IF NOT EXISTS website_enquiry_settings (
    id SERIAL PRIMARY KEY,
    website_configuration_id VARCHAR(60) NOT NULL UNIQUE DEFAULT 'default',
    send_acknowledgement_email BOOLEAN NOT NULL DEFAULT TRUE,
    notify_chairman_on_new BOOLEAN NOT NULL DEFAULT TRUE,
    notify_admission_staff BOOLEAN NOT NULL DEFAULT TRUE,
    enable_attachments BOOLEAN NOT NULL DEFAULT TRUE,
    max_attachment_mb INT NOT NULL DEFAULT 5,
    visit_allowed_days JSONB NOT NULL DEFAULT '["Mon","Tue","Wed","Thu","Fri","Sat"]'::jsonb,
    visit_time_slots JSONB NOT NULL DEFAULT '["09:30 AM - 11:00 AM","11:30 AM - 01:00 PM","02:30 PM - 04:30 PM"]'::jsonb,
    homepage_default_form VARCHAR(40) NOT NULL DEFAULT 'contact', -- 'contact' | 'general' | 'admission' | 'callback'
    retention_days INT NOT NULL DEFAULT 730,
    updated_by UUID REFERENCES users(id) ON DELETE SET NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

INSERT INTO website_enquiry_settings (website_configuration_id)
VALUES ('default')
ON CONFLICT (website_configuration_id) DO NOTHING;

-- Seed reusable email response templates cleanly into communication_email_templates
INSERT INTO communication_email_templates (template_code, template_name, subject_template, body_html_template, is_active)
VALUES
    ('ENQUIRY_ACK', 'Visitor Enquiry Acknowledgement', 'Enquiry Received ({{reference_number}}) — {{college_name}}', '<p>Dear {{visitor_name}},</p><p>Thank you for contacting <strong>{{college_name}}</strong>. Your enquiry has been recorded safely in our official desk.</p><p><strong>Reference Number:</strong> {{reference_number}}<br/><strong>Category:</strong> {{enquiry_type}}</p><p>Our authorized admissions & administration team will review your request and respond shortly.</p>', TRUE),
    ('ENQUIRY_VISIT_CONFIRMED', 'Campus Visit Confirmation', 'Campus Visit Confirmed ({{reference_number}}) — {{college_name}}', '<p>Dear {{visitor_name}},</p><p>We are pleased to confirm your guided campus visit at <strong>{{college_name}}</strong>.</p><p><strong>Date:</strong> {{visit_date}}<br/><strong>Time Slot:</strong> {{visit_time}}<br/><strong>Reference:</strong> {{reference_number}}</p><p>Please bring a valid ID to the main reception desk upon arrival.</p>', TRUE),
    ('ENQUIRY_GENERAL_REPLY', 'Standard Enquiry Response', 'Re: {{subject}} ({{reference_number}})', '<p>Dear {{visitor_name}},</p><p>{{response_body}}</p><p>Warm regards,<br/>Administration & Admissions Office<br/>{{college_name}}</p>', TRUE)
ON CONFLICT (template_code) DO NOTHING;

-- Seed durable job definition cleanly into scheduled_jobs
INSERT INTO scheduled_jobs (job_key, job_name, description, job_type, cron_expression, is_enabled)
VALUES ('check_overdue_enquiry_followups', 'Overdue Enquiry Follow-up Digest', 'Alerts assigned staff when enquiry follow-ups become overdue.', 'interval', '*/30 * * * *', TRUE)
ON CONFLICT (job_key) DO NOTHING;
