-- =====================================================================
-- Migration 048: Enterprise System Administration, Settings, Granular
--                RBAC, Scope Assignments, Invitations, Numbering,
--                Integrations, Feature Flags & Governance Schema
-- Safely extends canonical users, roles, role_permissions, user_tokens,
-- and college_settings while adding missing Prompt 27 governance tables.
-- =====================================================================

-- 1. Extend Canonical Identity, Roles & Session Tables (Safe Additive Columns)
ALTER TABLE users
    ADD COLUMN IF NOT EXISTS session_invalidated_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS token_version INT NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS last_seen_ip VARCHAR(45),
    ADD COLUMN IF NOT EXISTS last_seen_device TEXT;

ALTER TABLE roles
    ADD COLUMN IF NOT EXISTS is_system BOOLEAN NOT NULL DEFAULT TRUE,
    ADD COLUMN IF NOT EXISTS is_protected BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE,
    ADD COLUMN IF NOT EXISTS hierarchy_level INT NOT NULL DEFAULT 50;

UPDATE roles SET is_protected = TRUE, hierarchy_level = 100 WHERE LOWER(name) IN ('chairman', 'super_admin');
UPDATE roles SET hierarchy_level = 90 WHERE LOWER(name) = 'principal';
UPDATE roles SET hierarchy_level = 70 WHERE LOWER(name) IN ('admin_staff', 'hr_admin');
UPDATE roles SET hierarchy_level = 60 WHERE LOWER(name) IN ('accountant', 'admission_staff', 'librarian', 'inventory_admin', 'transport_admin', 'department_head');
UPDATE roles SET hierarchy_level = 50 WHERE LOWER(name) = 'faculty';
UPDATE roles SET hierarchy_level = 20 WHERE LOWER(name) = 'parent';
UPDATE roles SET hierarchy_level = 10 WHERE LOWER(name) = 'student';

ALTER TABLE role_permissions
    ADD COLUMN IF NOT EXISTS can_approve BOOLEAN DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS can_export BOOLEAN DEFAULT FALSE;

ALTER TABLE user_tokens
    ADD COLUMN IF NOT EXISTS session_id VARCHAR(80),
    ADD COLUMN IF NOT EXISTS device_name VARCHAR(180),
    ADD COLUMN IF NOT EXISTS last_active_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    ADD COLUMN IF NOT EXISTS logout_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_user_tokens_sid ON user_tokens(session_id) WHERE session_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_user_tokens_active ON user_tokens(user_id, is_revoked, expires_at DESC);

ALTER TABLE college_settings
    ADD COLUMN IF NOT EXISTS short_name VARCHAR(120) DEFAULT 'Apex College',
    ADD COLUMN IF NOT EXISTS registration_number VARCHAR(120),
    ADD COLUMN IF NOT EXISTS institution_type VARCHAR(120) DEFAULT 'Intermediate & Degree College',
    ADD COLUMN IF NOT EXISTS city VARCHAR(100) DEFAULT 'Hyderabad',
    ADD COLUMN IF NOT EXISTS state VARCHAR(100) DEFAULT 'Telangana',
    ADD COLUMN IF NOT EXISTS country VARCHAR(80) DEFAULT 'India',
    ADD COLUMN IF NOT EXISTS postal_code VARCHAR(20) DEFAULT '500034',
    ADD COLUMN IF NOT EXISTS official_signature_url TEXT,
    ADD COLUMN IF NOT EXISTS login_logo_url TEXT,
    ADD COLUMN IF NOT EXISTS profile_status VARCHAR(30) DEFAULT 'published',
    ADD COLUMN IF NOT EXISTS profile_version INT NOT NULL DEFAULT 1;

-- 2. Institutional Profile Drafts & Version History
CREATE TABLE IF NOT EXISTS institution_profile_versions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    version_number INT NOT NULL,
    status VARCHAR(30) NOT NULL DEFAULT 'published' CHECK (status IN ('draft', 'published', 'archived')),
    snapshot_json JSONB NOT NULL,
    reason TEXT,
    created_by UUID REFERENCES users(id) ON DELETE SET NULL,
    published_by UUID REFERENCES users(id) ON DELETE SET NULL,
    published_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- Seed initial profile snapshot from live college_settings if none exists
INSERT INTO institution_profile_versions (version_number, status, snapshot_json, reason, published_at)
SELECT 1, 'published', to_jsonb(cs.*), 'Initial canonical institutional profile baseline', CURRENT_TIMESTAMP
FROM college_settings cs
WHERE NOT EXISTS (SELECT 1 FROM institution_profile_versions)
LIMIT 1;

-- 3. Centralized System Settings & Preferences Registry
CREATE TABLE IF NOT EXISTS system_settings (
    key VARCHAR(120) PRIMARY KEY,
    category VARCHAR(60) NOT NULL CHECK (category IN ('institutional', 'operational', 'application', 'security', 'preferences', 'notification', 'data_governance', 'advanced')),
    label VARCHAR(180) NOT NULL,
    description TEXT NOT NULL,
    value_json JSONB NOT NULL DEFAULT '{}'::jsonb,
    dependent_modules TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    is_sensitive BOOLEAN NOT NULL DEFAULT FALSE,
    requires_confirmation BOOLEAN NOT NULL DEFAULT FALSE,
    version_number INT NOT NULL DEFAULT 1,
    updated_by UUID REFERENCES users(id) ON DELETE SET NULL,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS configuration_change_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    config_type VARCHAR(60) NOT NULL, -- 'system_setting', 'institution_profile', 'branding', 'integration', 'sequence', 'feature_flag', 'permission_matrix'
    config_key VARCHAR(140) NOT NULL,
    previous_value JSONB,
    new_value JSONB,
    reason TEXT,
    approval_status VARCHAR(30) NOT NULL DEFAULT 'applied',
    changed_by UUID REFERENCES users(id) ON DELETE SET NULL,
    changed_by_name VARCHAR(200),
    changed_by_role VARCHAR(60),
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_cfg_change_logs_cat ON configuration_change_logs(config_type, config_key, created_at DESC);

-- 4. Granular Permission Registry & Role Permission Grants
CREATE TABLE IF NOT EXISTS permissions (
    id SERIAL PRIMARY KEY,
    permission_key VARCHAR(120) UNIQUE NOT NULL,
    module_key VARCHAR(80) NOT NULL,
    module_label VARCHAR(140) NOT NULL,
    action_key VARCHAR(60) NOT NULL,
    description TEXT NOT NULL,
    is_sensitive BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS role_permission_grants (
    id SERIAL PRIMARY KEY,
    role_id INT NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
    permission_id INT NOT NULL REFERENCES permissions(id) ON DELETE CASCADE,
    granted_by UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(role_id, permission_id)
);

CREATE INDEX IF NOT EXISTS idx_rpg_role ON role_permission_grants(role_id);

-- 5. Scope-Aware & Multi-Role / Temporary User Role Assignments
CREATE TABLE IF NOT EXISTS user_role_assignments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    role_id INT NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
    is_primary BOOLEAN NOT NULL DEFAULT FALSE,
    branch_id INT REFERENCES branches(id) ON DELETE SET NULL,
    department_id INT REFERENCES departments(id) ON DELETE SET NULL,
    academic_year_id INT REFERENCES academic_years(id) ON DELETE SET NULL,
    section_id INT REFERENCES sections(id) ON DELETE SET NULL,
    starts_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    expires_at TIMESTAMPTZ,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    assigned_by UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_ura_user_active ON user_role_assignments(user_id, is_active, expires_at);

CREATE TABLE IF NOT EXISTS role_assignment_history (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    assignment_id UUID REFERENCES user_role_assignments(id) ON DELETE SET NULL,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    role_id INT NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
    action VARCHAR(40) NOT NULL, -- 'ASSIGNED', 'UPDATED', 'REVOKED', 'EXPIRED'
    scope_snapshot JSONB DEFAULT '{}'::jsonb,
    actor_id UUID REFERENCES users(id) ON DELETE SET NULL,
    reason TEXT,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- Sync existing canonical user role links cleanly into user_role_assignments
INSERT INTO user_role_assignments (user_id, role_id, is_primary, is_active)
SELECT u.id, u.role_id, TRUE, u.is_active
FROM users u
WHERE u.is_deleted = FALSE
  AND NOT EXISTS (SELECT 1 FROM user_role_assignments ura WHERE ura.user_id = u.id AND ura.role_id = u.role_id);

-- 6. Secure Single-Use User Invitations & Onboarding
CREATE TABLE IF NOT EXISTS user_invitations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email VARCHAR(255) NOT NULL,
    full_name VARCHAR(200) NOT NULL,
    role_id INT NOT NULL REFERENCES roles(id) ON DELETE RESTRICT,
    linked_entity_type VARCHAR(40), -- 'student', 'parent', 'faculty', 'employee', null
    linked_entity_id VARCHAR(120),
    branch_id INT REFERENCES branches(id) ON DELETE SET NULL,
    department_id INT REFERENCES departments(id) ON DELETE SET NULL,
    token_hash VARCHAR(255) UNIQUE NOT NULL,
    status VARCHAR(30) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'cancelled', 'expired')),
    expires_at TIMESTAMPTZ NOT NULL,
    accepted_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    accepted_at TIMESTAMPTZ,
    invited_by UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_uinv_email_status ON user_invitations(email, status);

-- 7. Atomic Identifier & Numbering Sequence Registry
CREATE TABLE IF NOT EXISTS identifier_sequences (
    sequence_key VARCHAR(60) PRIMARY KEY,
    display_name VARCHAR(140) NOT NULL,
    module_name VARCHAR(80) NOT NULL,
    prefix VARCHAR(30) NOT NULL DEFAULT 'ID',
    suffix VARCHAR(30) NOT NULL DEFAULT '',
    include_academic_year BOOLEAN NOT NULL DEFAULT TRUE,
    include_branch BOOLEAN NOT NULL DEFAULT FALSE,
    padding_length INT NOT NULL DEFAULT 4 CHECK (padding_length BETWEEN 2 AND 10),
    current_counter BIGINT NOT NULL DEFAULT 0,
    reset_policy VARCHAR(30) NOT NULL DEFAULT 'academic_year' CHECK (reset_policy IN ('never', 'academic_year', 'calendar_year')),
    last_reset_label VARCHAR(40) DEFAULT '2026',
    updated_by UUID REFERENCES users(id) ON DELETE SET NULL,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS identifier_sequence_history (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    sequence_key VARCHAR(60) NOT NULL REFERENCES identifier_sequences(sequence_key) ON DELETE CASCADE,
    action VARCHAR(40) NOT NULL, -- 'CONFIG_UPDATED', 'GENERATED', 'RESET_CHECKED'
    generated_identifier VARCHAR(120),
    counter_value BIGINT,
    previous_config JSONB,
    new_config JSONB,
    actor_id UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 8. Integration Configurations (Secrets Encrypted Server-Side, Never Exposed)
CREATE TABLE IF NOT EXISTS integration_configurations (
    integration_key VARCHAR(60) PRIMARY KEY,
    provider_name VARCHAR(120) NOT NULL,
    category VARCHAR(60) NOT NULL, -- 'email', 'sms', 'payment', 'storage', 'oauth', 'biometric', 'webhook'
    is_enabled BOOLEAN NOT NULL DEFAULT TRUE,
    config_public_json JSONB NOT NULL DEFAULT '{}'::jsonb,
    encrypted_secrets_json TEXT,
    last_check_status VARCHAR(40) NOT NULL DEFAULT 'not_configured' CHECK (last_check_status IN ('connected', 'not_configured', 'incomplete', 'failed', 'disabled')),
    last_checked_at TIMESTAMPTZ,
    last_error TEXT,
    updated_by UUID REFERENCES users(id) ON DELETE SET NULL,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS integration_health_checks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    integration_key VARCHAR(60) NOT NULL REFERENCES integration_configurations(integration_key) ON DELETE CASCADE,
    status VARCHAR(40) NOT NULL,
    latency_ms INT,
    message TEXT,
    checked_by UUID REFERENCES users(id) ON DELETE SET NULL,
    checked_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 9. System Module & Feature Flags (Dependency-Aware Governance)
CREATE TABLE IF NOT EXISTS system_feature_flags (
    module_key VARCHAR(60) PRIMARY KEY,
    module_name VARCHAR(120) NOT NULL,
    description TEXT NOT NULL,
    category VARCHAR(60) NOT NULL,
    is_enabled BOOLEAN NOT NULL DEFAULT TRUE,
    is_core BOOLEAN NOT NULL DEFAULT FALSE,
    depends_on TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    required_permissions TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    updated_by UUID REFERENCES users(id) ON DELETE SET NULL,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 10. Data Import & Export Governance Policies & Jobs
CREATE TABLE IF NOT EXISTS data_governance_policies (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    data_category VARCHAR(80) UNIQUE NOT NULL,
    display_name VARCHAR(140) NOT NULL,
    require_approval_for_export BOOLEAN NOT NULL DEFAULT FALSE,
    allowed_export_roles TEXT[] NOT NULL DEFAULT ARRAY['chairman', 'super_admin', 'principal'],
    allowed_import_roles TEXT[] NOT NULL DEFAULT ARRAY['chairman', 'super_admin'],
    excluded_fields TEXT[] NOT NULL DEFAULT ARRAY['password_hash', 'mfa_secret', 'mfa_otp_hash', 'encrypted_secrets_json'],
    max_rows_per_export INT NOT NULL DEFAULT 5000,
    retention_days INT NOT NULL DEFAULT 365,
    updated_by UUID REFERENCES users(id) ON DELETE SET NULL,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS data_governance_jobs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    job_type VARCHAR(20) NOT NULL CHECK (job_type IN ('export', 'import')),
    data_category VARCHAR(80) NOT NULL,
    status VARCHAR(30) NOT NULL DEFAULT 'completed' CHECK (status IN ('pending_approval', 'approved', 'completed', 'rejected', 'failed')),
    requested_by UUID REFERENCES users(id) ON DELETE SET NULL,
    requested_by_role VARCHAR(60),
    approved_by UUID REFERENCES users(id) ON DELETE SET NULL,
    approved_at TIMESTAMPTZ,
    row_count INT NOT NULL DEFAULT 0,
    filters_json JSONB DEFAULT '{}'::jsonb,
    error_report_json JSONB DEFAULT '[]'::jsonb,
    expires_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- =====================================================================
-- SEED BASELINE GRANULAR PERMISSIONS, SETTINGS, SEQUENCES, INTEGRATIONS & FLAGS
-- =====================================================================

INSERT INTO permissions (permission_key, module_key, module_label, action_key, description, is_sensitive) VALUES
('system.overview.view', 'system_admin', 'System Administration', 'view', 'View system administration overview and governance statistics', TRUE),
('users.view', 'users', 'User Management', 'view', 'View institutional user directory and account statuses', TRUE),
('users.create', 'users', 'User Management', 'create', 'Create institutional user accounts and link canonical identities', TRUE),
('users.update', 'users', 'User Management', 'update', 'Update user profile status, lock/unlock, suspend/reactivate accounts', TRUE),
('users.export', 'users', 'User Management', 'export', 'Export filtered non-secret user directory data', TRUE),
('roles.view', 'rbac', 'Roles & Permissions', 'view', 'View system roles and permission matrices', TRUE),
('roles.manage', 'rbac', 'Roles & Permissions', 'manage', 'Create/update custom roles and permission assignments (non-protected roles)', TRUE),
('role_assignments.manage', 'rbac', 'Role Assignments', 'manage', 'Assign roles, branch/department scopes, and temporary expiry windows', TRUE),
('invitations.manage', 'invitations', 'User Invitations', 'manage', 'Issue, resend, and cancel user onboarding invitations', TRUE),
('settings.general.manage', 'settings', 'General Settings', 'manage', 'Modify general institutional, operational, and application preferences', TRUE),
('settings.institution.manage', 'settings', 'Institutional Profile', 'manage', 'Edit and publish college profile details, logo, and leadership details', TRUE),
('settings.security.manage', 'settings', 'Security Policies', 'manage', 'Modify authentication, password, session, and lockout policies', TRUE),
('settings.advanced.manage', 'settings', 'Advanced Settings', 'manage', 'Manage sensitive advanced platform settings (Chairman/Owner only)', TRUE),
('sessions.view', 'security', 'Sessions & Devices', 'view', 'Inspect active sessions, login activity, and failed login events', TRUE),
('sessions.revoke', 'security', 'Sessions & Devices', 'revoke', 'Force revoke active user login sessions', TRUE),
('sequences.manage', 'numbering', 'Numbering & Sequences', 'manage', 'Configure and generate atomic institutional identifier sequences', TRUE),
('integrations.view', 'integrations', 'Integrations', 'view', 'View integration status and masked configuration', TRUE),
('integrations.manage', 'integrations', 'Integrations', 'manage', 'Configure external integration providers and encrypted credentials', TRUE),
('integrations.test', 'integrations', 'Integrations', 'test', 'Run live connectivity diagnostics against integration providers', TRUE),
('features.manage', 'features', 'Module & Feature Flags', 'manage', 'Enable or disable non-core institutional modules with dependency checks', TRUE),
('data_governance.view', 'data_governance', 'Data Governance', 'view', 'View export/import governance rules and history', TRUE),
('data_governance.manage', 'data_governance', 'Data Governance', 'manage', 'Approve sensitive exports and configure data governance policies', TRUE),
('audit_logs.view', 'audit', 'Audit Logs', 'view', 'Inspect immutable administrative audit logs and configuration history', TRUE),
('system_health.view', 'diagnostics', 'System Health & Recovery', 'view', 'View real-time database, storage, backup, and runtime diagnostics', TRUE),
('students.view', 'students', 'Student Management', 'view', 'View student directory and enrollments', FALSE),
('students.create', 'students', 'Student Management', 'create', 'Register new students', FALSE),
('students.update', 'students', 'Student Management', 'update', 'Update student profile and academic enrollment records', FALSE),
('students.export', 'students', 'Student Management', 'export', 'Export student roster with governance logging', TRUE),
('faculty.view', 'faculty', 'Faculty Management', 'view', 'View faculty directory and workload assignments', FALSE),
('faculty.manage', 'faculty', 'Faculty Management', 'manage', 'Create/update faculty records and assignments', TRUE),
('fees.view', 'fees', 'Fee Management', 'view', 'View fee structures, installments, and receipts', TRUE),
('fees.collect', 'fees', 'Fee Management', 'collect', 'Collect fees and record verified payments', TRUE),
('expenses.view', 'expenses', 'Expense Management', 'view', 'View institutional expense requests and budgets', TRUE),
('expenses.approve', 'expenses', 'Expense Management', 'approve', 'Approve institutional expense payouts per threshold rules', TRUE),
('attendance.view', 'attendance', 'Attendance', 'view', 'View attendance records', FALSE),
('attendance.mark', 'attendance', 'Attendance', 'mark', 'Mark daily/period attendance', FALSE),
('examinations.view', 'examinations', 'Examinations', 'view', 'View examination schedules and published results', FALSE),
('marks.enter', 'examinations', 'Examinations', 'enter', 'Enter and submit student marks', FALSE)
ON CONFLICT (permission_key) DO NOTHING;

-- Map baseline role grants cleanly
INSERT INTO role_permission_grants (role_id, permission_id)
SELECT r.id, p.id FROM roles r CROSS JOIN permissions p
WHERE LOWER(r.name) IN ('chairman', 'super_admin')
ON CONFLICT (role_id, permission_id) DO NOTHING;

INSERT INTO role_permission_grants (role_id, permission_id)
SELECT r.id, p.id FROM roles r JOIN permissions p ON p.permission_key IN (
  'system.overview.view', 'users.view', 'roles.view', 'settings.institution.manage',
  'sessions.view', 'audit_logs.view', 'students.view', 'students.create', 'students.update',
  'faculty.view', 'faculty.manage', 'fees.view', 'attendance.view', 'examinations.view'
)
WHERE LOWER(r.name) = 'principal'
ON CONFLICT (role_id, permission_id) DO NOTHING;

INSERT INTO role_permission_grants (role_id, permission_id)
SELECT r.id, p.id FROM roles r JOIN permissions p ON p.permission_key IN ('fees.view', 'fees.collect', 'expenses.view', 'students.view')
WHERE LOWER(r.name) = 'accountant'
ON CONFLICT (role_id, permission_id) DO NOTHING;

INSERT INTO role_permission_grants (role_id, permission_id)
SELECT r.id, p.id FROM roles r JOIN permissions p ON p.permission_key IN ('students.view', 'attendance.view', 'attendance.mark', 'examinations.view', 'marks.enter')
WHERE LOWER(r.name) = 'faculty'
ON CONFLICT (role_id, permission_id) DO NOTHING;

-- Seed centralized system_settings defaults
INSERT INTO system_settings (key, category, label, description, value_json, dependent_modules, is_sensitive, requires_confirmation) VALUES
('general.timezone', 'operational', 'Default Timezone', 'Canonical timezone used for scheduling, attendance cutoffs, and audit timestamps.', '{"value": "Asia/Kolkata"}'::jsonb, ARRAY['Timetable','Attendance','Audit Logs','Notifications'], FALSE, FALSE),
('general.date_format', 'preferences', 'Default Date Format', 'Display format across web portals, printable receipts, and reports.', '{"value": "DD/MM/YYYY"}'::jsonb, ARRAY['Fees','Examinations','Student Portal','Reports'], FALSE, FALSE),
('general.time_format', 'preferences', 'Default Time Format', '12-hour or 24-hour clock format for schedules and logs.', '{"value": "12h"}'::jsonb, ARRAY['Timetable','Attendance'], FALSE, FALSE),
('general.currency', 'preferences', 'Institutional Currency', 'Currency symbol/ISO code for fee ledgers and expense reports (does not rewrite historical transactions).', '{"value": "INR", "symbol": "₹", "decimals": 2}'::jsonb, ARRAY['Fee Management','Expense Management','Control Center'], FALSE, TRUE),
('general.language', 'preferences', 'Default Language', 'Primary portal interface language.', '{"value": "en"}'::jsonb, ARRAY['Public Website','Portals'], FALSE, FALSE),
('general.pagination_size', 'operational', 'Default Table Page Size', 'Default server-side page size for directories and audit tables.', '{"value": 25, "max": 100}'::jsonb, ARRAY['Users','Students','Faculty','Audit Logs'], FALSE, FALSE),
('general.working_days', 'operational', 'College Working Days', 'Standard weekly academic operating days.', '{"days": ["Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"]}'::jsonb, ARRAY['Timetable','Attendance','Leave Management'], FALSE, FALSE),
('app.maintenance_mode', 'application', 'Maintenance Mode', 'When enabled, non-executive portals display a scheduled maintenance banner.', '{"enabled": false, "message": "Scheduled institutional system maintenance is underway."}'::jsonb, ARRAY['All Portals'], TRUE, TRUE),
('app.read_only_mode', 'application', 'System Read-Only Mode', 'Advisory operational freeze flag for end-of-year archival audits.', '{"enabled": false}'::jsonb, ARRAY['Academic Years','Control Center'], TRUE, TRUE),
('app.announcement', 'application', 'System-Wide Banner Announcement', 'Broadcast banner displayed to signed-in staff and portals when enabled.', '{"enabled": false, "text": ""}'::jsonb, ARRAY['Admin Portal','Student Portal','Parent Portal'], FALSE, FALSE),
('security.password_policy', 'security', 'Password Complexity & Reset Policy', 'Enforced by passwordPolicy validator across registration, password resets, and invitations.', '{"minLength": 8, "requireUppercase": true, "requireLowercase": true, "requireNumber": true, "requireSpecial": true, "maxFailedAttempts": 5, "lockoutMinutes": 30}'::jsonb, ARRAY['Authentication','User Invitations'], TRUE, TRUE),
('security.session_policy', 'security', 'Session Timeout & Revocation Policy', 'JWT expiration and mandatory DB-backed session revocation enforcement.', '{"accessTokenTtl": "1d", "refreshTokenTtl": "7d", "enforceServerSessionCheck": true, "maxConcurrentSessions": 5}'::jsonb, ARRAY['Authentication','Sessions'], TRUE, TRUE),
('security.mfa_policy', 'security', 'Multi-Factor Authentication Policy', 'Email OTP MFA policy for privileged institutional roles when mail provider is active.', '{"requireForChairman": true, "requireForPrincipal": true, "otpExpiryMinutes": 10, "maxAttempts": 5}'::jsonb, ARRAY['Authentication','Chairman Control'], TRUE, TRUE),
('storage.upload_policy', 'application', 'Document Upload Policy', 'Maximum upload size limits and permitted extensions enforced by StorageService.', '{"maxImageMb": 10, "maxDocumentMb": 25, "maxVideoMb": 50, "allowedTypes": ["image/jpeg","image/png","image/webp","application/pdf","text/csv"]}'::jsonb, ARRAY['Storage','Admissions','Students','CMS'], FALSE, TRUE),
('notifications.defaults', 'notification', 'Institutional Notification Channels', 'Default channel toggles synchronized with portal and automation preferences.', '{"inApp": true, "email": true, "sms": false, "push": false}'::jsonb, ARRAY['Notifications','Communication'], FALSE, FALSE)
ON CONFLICT (key) DO NOTHING;

-- Seed atomic identifier_sequences
INSERT INTO identifier_sequences (sequence_key, display_name, module_name, prefix, suffix, include_academic_year, include_branch, padding_length, current_counter, reset_policy) VALUES
('student_id', 'Student IDs', 'Student Management', 'STU', '', TRUE, TRUE, 4, 0, 'academic_year'),
('admission_number', 'Admission Numbers', 'Admission Management', 'ADM', '', TRUE, TRUE, 4, 0, 'academic_year'),
('faculty_id', 'Faculty IDs', 'Faculty Management', 'FAC', '', TRUE, FALSE, 4, 0, 'never'),
('employee_id', 'Employee IDs', 'HR & Staff', 'EMP', '', TRUE, FALSE, 4, 0, 'never'),
('receipt_number', 'Fee Receipt Numbers', 'Fee Management', 'REC', '', TRUE, FALSE, 5, 0, 'academic_year'),
('expense_voucher', 'Expense Voucher Numbers', 'Expense Management', 'EXP', '', TRUE, FALSE, 4, 0, 'academic_year'),
('purchase_order', 'Purchase Order Numbers', 'Inventory & Procurement', 'PO', '', TRUE, FALSE, 4, 0, 'academic_year'),
('library_member', 'Library Membership IDs', 'Library Management', 'LIB', '', TRUE, FALSE, 4, 0, 'never'),
('exam_code', 'Examination Identifiers', 'Examination Management', 'EXM', '', TRUE, FALSE, 4, 0, 'academic_year'),
('certificate_number', 'Certificate Numbers', 'Academic Documents', 'CERT', '', TRUE, FALSE, 5, 0, 'never')
ON CONFLICT (sequence_key) DO NOTHING;

-- Seed integration_configurations metadata cleanly (NO fake connected flags or plaintext secrets)
INSERT INTO integration_configurations (integration_key, provider_name, category, is_enabled, config_public_json, last_check_status) VALUES
('email_brevo', 'Brevo Transactional Email / SMTP', 'email', TRUE, '{"senderEmail": "admissions@apexcollege.edu.in", "senderName": "Apex College Portal"}'::jsonb, 'not_configured'),
('payment_razorpay', 'Razorpay Online Fee Gateway', 'payment', TRUE, '{"environment": "sandbox", "webhookRegistered": true}'::jsonb, 'not_configured'),
('storage_supabase', 'Supabase Object Storage Bucket', 'storage', TRUE, '{"bucketName": "college-assets", "signedUrlExpiryHours": 168}'::jsonb, 'not_configured'),
('oauth_google', 'Firebase / Google Workspace OAuth', 'oauth', TRUE, '{"projectId": "inter-i-ii"}'::jsonb, 'connected'),
('biometric_attendance', 'Campus Biometric Sync Devices', 'biometric', FALSE, '{"syncProtocol": "HTTP/Webhook"}'::jsonb, 'not_configured'),
('sms_gateway', 'SMS OTP & Alert Provider', 'sms', FALSE, '{"provider": "None configured"}'::jsonb, 'not_configured')
ON CONFLICT (integration_key) DO NOTHING;

-- Seed system_feature_flags across real modules
INSERT INTO system_feature_flags (module_key, module_name, description, category, is_enabled, is_core, depends_on, required_permissions) VALUES
('admissions', 'Admission Management', 'Public application portal, document verification, and student onboarding.', 'Academic & Enrollment', TRUE, TRUE, ARRAY['academics'], ARRAY['students.create']),
('students', 'Student Management', 'Canonical student profiles, enrollments, promotions, and ID cards.', 'Core Identity', TRUE, TRUE, ARRAY['academics'], ARRAY['students.view']),
('faculty', 'Faculty Management', 'Faculty profiles, workload tracking, and section/subject allocations.', 'Core Identity', TRUE, TRUE, ARRAY['academics'], ARRAY['faculty.view']),
('academics', 'Academic Years, Branches & Sections', 'Master college academic hierarchy and course structure.', 'Core Foundation', TRUE, TRUE, ARRAY[]::TEXT[], ARRAY['settings.general.manage']),
('fees', 'Fee & Payment Ledger', 'Fee agreements, installments, Razorpay online payments, and counter receipts.', 'Finance', TRUE, TRUE, ARRAY['students'], ARRAY['fees.view']),
('expenses', 'Expense & Budget Management', 'Institutional expenditure requests, approvals, and vendor payouts.', 'Finance', TRUE, FALSE, ARRAY['fees'], ARRAY['expenses.view']),
('attendance', 'Student & Faculty Attendance', 'Daily/period marking, shortage alerts, and biometric sync.', 'Academic Operations', TRUE, TRUE, ARRAY['students','faculty'], ARRAY['attendance.view']),
('leaves', 'Leave, Permission & OD Management', 'Student/faculty leaves, permissions, and academic holiday calendar.', 'Academic Operations', TRUE, FALSE, ARRAY['attendance'], ARRAY['attendance.view']),
('examinations', 'Examinations & Marks', 'Exam scheduling, marks entry, moderation, and published report cards.', 'Academic Operations', TRUE, TRUE, ARRAY['students','academics'], ARRAY['examinations.view']),
('timetable', 'Timetable & Room Scheduling', 'Automated and manual class timetables, substitutions, and lab schedules.', 'Academic Operations', TRUE, FALSE, ARRAY['academics','faculty'], ARRAY['faculty.view']),
('classroom', 'Digital Classroom & Homework', 'Published homework, assignments, study materials, and submissions.', 'Learning', TRUE, FALSE, ARRAY['students','faculty'], ARRAY['students.view']),
('communication', 'Communication & PTM', 'Official circulars, notices, stakeholder messaging, and complaints.', 'Engagement', TRUE, FALSE, ARRAY['students'], ARRAY['students.view']),
('events', 'Campus Events & Activities', 'College events, venues, certificates, and participation records.', 'Engagement', TRUE, FALSE, ARRAY[]::TEXT[], ARRAY['students.view']),
('library', 'Library Management', 'Catalogue, book circulation, overdue fines, and memberships.', 'Campus Services', TRUE, FALSE, ARRAY['students'], ARRAY['students.view']),
('transport', 'Transport & Fleet', 'Bus routes, stops, vehicle fitness, and student allocations.', 'Campus Services', TRUE, FALSE, ARRAY['students'], ARRAY['students.view']),
('hostel', 'Hostel & Mess', 'Hostel blocks, rooms, bed allocation, outpasses, and mess billing.', 'Campus Services', TRUE, FALSE, ARRAY['students'], ARRAY['students.view']),
('inventory', 'Inventory & Asset Management', 'Asset register, stock SKUs, purchase orders, and maintenance.', 'Operations', TRUE, FALSE, ARRAY[]::TEXT[], ARRAY['expenses.view']),
('hr', 'Human Resources & Payroll', 'Employee onboarding, contracts, leave balances, and payroll.', 'Operations', TRUE, FALSE, ARRAY[]::TEXT[], ARRAY['faculty.view']),
('public_cms', 'Public Website & CMS', 'Public institutional pages, gallery, news, banners, and enquiries.', 'Public Presence', TRUE, FALSE, ARRAY['academics'], ARRAY['settings.institution.manage'])
ON CONFLICT (module_key) DO NOTHING;

-- Seed data_governance_policies
INSERT INTO data_governance_policies (data_category, display_name, require_approval_for_export, allowed_export_roles, allowed_import_roles, max_rows_per_export) VALUES
('students', 'Student Profiles & Enrollments', FALSE, ARRAY['chairman','super_admin','principal','admission_staff'], ARRAY['chairman','super_admin'], 5000),
('parents', 'Parent & Guardian Contacts', TRUE, ARRAY['chairman','super_admin','principal'], ARRAY['chairman','super_admin'], 2500),
('employees', 'HR & Faculty Employee Records', TRUE, ARRAY['chairman','super_admin','hr_admin'], ARRAY['chairman','super_admin','hr_admin'], 2000),
('financial_ledger', 'Fee Payments & Expense Ledger', TRUE, ARRAY['chairman','super_admin','accountant'], ARRAY['chairman','super_admin'], 10000),
('identity_documents', 'Restricted Identity Documents', TRUE, ARRAY['chairman','super_admin'], ARRAY['chairman','super_admin'], 500),
('users_directory', 'User Accounts Directory (No Secrets)', FALSE, ARRAY['chairman','super_admin','principal'], ARRAY['chairman','super_admin'], 5000)
ON CONFLICT (data_category) DO NOTHING;
