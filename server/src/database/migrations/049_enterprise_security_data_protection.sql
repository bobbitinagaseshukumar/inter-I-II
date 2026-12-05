-- =====================================================================
-- Migration 049: Enterprise Security, Data Protection, MFA Recovery,
--                Tamper-Evident Audit Chaining, Incidents,
--                Vulnerability Tracking, Backup Verification & DR
-- Reuses canonical users, roles, user_tokens, security_events,
-- data_governance_policies, data_governance_jobs, file_metadata,
-- audit_logs, and integration_configurations.
-- =====================================================================

-- 1. Extend users with MFA method metadata (never stores raw OTPs/recovery codes)
ALTER TABLE users
  ADD COLUMN IF NOT EXISTS mfa_method VARCHAR(30) NOT NULL DEFAULT 'email_otp'
    CHECK (mfa_method IN ('none','email_otp','totp'));

-- 2. Hashed single-use MFA recovery codes (SHA-256 hash stored, zero plaintext)
CREATE TABLE IF NOT EXISTS mfa_recovery_codes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  code_hash VARCHAR(128) NOT NULL,
  used_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(user_id, code_hash)
);

CREATE INDEX IF NOT EXISTS idx_mfa_rc_user ON mfa_recovery_codes(user_id, used_at);

-- 3. Tamper-evident hash-chaining extensions on canonical audit_logs
ALTER TABLE audit_logs
  ADD COLUMN IF NOT EXISTS previous_hash VARCHAR(128),
  ADD COLUMN IF NOT EXISTS entry_hash VARCHAR(128);

CREATE INDEX IF NOT EXISTS idx_audit_logs_entry_hash ON audit_logs(entry_hash) WHERE entry_hash IS NOT NULL;

-- 4. Centralized Security Policies & Immutable Version History
CREATE TABLE IF NOT EXISTS security_policies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  policy_key VARCHAR(100) UNIQUE NOT NULL,
  title VARCHAR(200) NOT NULL,
  category VARCHAR(40) NOT NULL CHECK (category IN ('account','authentication','data_protection','operational')),
  description TEXT NOT NULL,
  owner_role VARCHAR(60) NOT NULL DEFAULT 'chairman',
  owner_name VARCHAR(120) NOT NULL DEFAULT 'Institutional Security Officer',
  effective_date DATE NOT NULL DEFAULT CURRENT_DATE,
  rules_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  is_enforced BOOLEAN NOT NULL DEFAULT TRUE,
  requires_authorization BOOLEAN NOT NULL DEFAULT TRUE,
  version_number INT NOT NULL DEFAULT 1,
  updated_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS security_policy_versions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  policy_id UUID NOT NULL REFERENCES security_policies(id) ON DELETE CASCADE,
  version_number INT NOT NULL,
  rules_json JSONB NOT NULL,
  change_reason TEXT,
  changed_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(policy_id, version_number)
);

-- 5. Data Classification Registry & Confidential Access Monitoring
CREATE TABLE IF NOT EXISTS data_classifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  resource_type VARCHAR(100) UNIQUE NOT NULL,
  display_name VARCHAR(160) NOT NULL,
  classification VARCHAR(30) NOT NULL CHECK (classification IN ('public','internal','confidential','highly_restricted')),
  owner_role VARCHAR(60) NOT NULL DEFAULT 'chairman',
  requires_mfa_or_exec BOOLEAN NOT NULL DEFAULT FALSE,
  allow_public_url BOOLEAN NOT NULL DEFAULT FALSE,
  masking_fields TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  retention_days INT NOT NULL DEFAULT 2555,
  updated_by UUID REFERENCES users(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS data_access_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  actor_role VARCHAR(60),
  action VARCHAR(80) NOT NULL,
  resource_type VARCHAR(80) NOT NULL,
  resource_id VARCHAR(140),
  classification VARCHAR(30) NOT NULL DEFAULT 'confidential',
  result VARCHAR(30) NOT NULL DEFAULT 'allowed' CHECK (result IN ('allowed','denied','error')),
  request_id VARCHAR(80),
  ip_address VARCHAR(80),
  scope_info JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_dae_created ON data_access_events(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_dae_user ON data_access_events(user_id, created_at DESC);

-- 6. File security quarantine & signature inspection metadata on canonical file_metadata
ALTER TABLE file_metadata
  ADD COLUMN IF NOT EXISTS signature_verified BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS scan_status VARCHAR(30) NOT NULL DEFAULT 'not_scanned'
    CHECK (scan_status IN ('not_scanned','clean_signature','rejected_type','quarantined','malware_scanner_unconfigured')),
  ADD COLUMN IF NOT EXISTS data_classification VARCHAR(30) NOT NULL DEFAULT 'confidential';

-- 7. Security Incident Management, Evidence, Containment Actions & Immutable History
CREATE TABLE IF NOT EXISTS security_incidents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  incident_code VARCHAR(40) UNIQUE NOT NULL,
  title VARCHAR(220) NOT NULL,
  incident_type VARCHAR(60) NOT NULL
    CHECK (incident_type IN (
      'account_compromise','suspicious_login','unauthorized_access','data_exposure',
      'malware_detection','integration_credential_leak','suspicious_file_upload',
      'database_security_issue','backup_failure','application_vulnerability'
    )),
  severity VARCHAR(20) NOT NULL CHECK (severity IN ('informational','low','medium','high','critical')),
  status VARCHAR(30) NOT NULL DEFAULT 'open' CHECK (status IN ('open','investigating','contained','resolved','closed')),
  description TEXT NOT NULL,
  affected_module VARCHAR(80),
  affected_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  assigned_to UUID REFERENCES users(id) ON DELETE SET NULL,
  reported_by UUID REFERENCES users(id) ON DELETE SET NULL,
  remediation_notes TEXT,
  closed_by UUID REFERENCES users(id) ON DELETE SET NULL,
  closed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS security_incident_evidence (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  incident_id UUID NOT NULL REFERENCES security_incidents(id) ON DELETE CASCADE,
  evidence_type VARCHAR(60) NOT NULL,
  reference_id VARCHAR(140),
  summary TEXT NOT NULL,
  metadata JSONB DEFAULT '{}'::jsonb,
  added_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS security_incident_actions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  incident_id UUID NOT NULL REFERENCES security_incidents(id) ON DELETE CASCADE,
  action_type VARCHAR(60) NOT NULL
    CHECK (action_type IN ('revoke_sessions','lock_account','disable_integration','pause_unsafe_jobs','restrict_file_access','notify_admins')),
  target_id VARCHAR(140),
  outcome_status VARCHAR(30) NOT NULL DEFAULT 'executed',
  result_message TEXT NOT NULL,
  executed_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS security_incident_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  incident_id UUID NOT NULL REFERENCES security_incidents(id) ON DELETE CASCADE,
  previous_status VARCHAR(30),
  new_status VARCHAR(30),
  note TEXT NOT NULL,
  actor_id UUID REFERENCES users(id) ON DELETE SET NULL,
  actor_role VARCHAR(60),
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 8. Vulnerability & Dependency Security Findings (Real npm audit & config checks)
CREATE TABLE IF NOT EXISTS security_vulnerability_findings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  finding_key VARCHAR(120) UNIQUE NOT NULL,
  source_tool VARCHAR(60) NOT NULL DEFAULT 'npm_audit',
  target_scope VARCHAR(30) NOT NULL DEFAULT 'server' CHECK (target_scope IN ('server','client','configuration','database')),
  package_name VARCHAR(120),
  installed_version VARCHAR(80),
  advisory_title VARCHAR(260) NOT NULL,
  severity VARCHAR(20) NOT NULL CHECK (severity IN ('informational','low','medium','high','critical')),
  recommended_fix TEXT,
  fix_status VARCHAR(30) NOT NULL DEFAULT 'open' CHECK (fix_status IN ('open','triaged','mitigated','resolved','accepted_risk')),
  remediation_notes TEXT,
  last_scanned_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS security_remediation_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  finding_id UUID NOT NULL REFERENCES security_vulnerability_findings(id) ON DELETE CASCADE,
  previous_status VARCHAR(30),
  new_status VARCHAR(30) NOT NULL,
  note TEXT NOT NULL,
  actor_id UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 9. Backup Tracking, Verification, Isolated Restore Testing & Disaster Recovery
CREATE TABLE IF NOT EXISTS backup_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  backup_ref VARCHAR(140) UNIQUE NOT NULL,
  backup_category VARCHAR(40) NOT NULL CHECK (backup_category IN ('database','object_storage','uploaded_documents','configuration','metadata')),
  provider_name VARCHAR(120) NOT NULL,
  storage_location VARCHAR(240),
  size_bytes BIGINT NOT NULL DEFAULT 0,
  checksum_sha256 VARCHAR(128),
  is_encrypted BOOLEAN NOT NULL DEFAULT TRUE,
  retention_days INT NOT NULL DEFAULT 30,
  status VARCHAR(30) NOT NULL DEFAULT 'recorded' CHECK (status IN ('recorded','verified','verification_failed','expired')),
  provider_confirmed BOOLEAN NOT NULL DEFAULT FALSE,
  backup_timestamp TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  recorded_by UUID REFERENCES users(id) ON DELETE SET NULL,
  metadata JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS backup_verification_runs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  backup_id UUID NOT NULL REFERENCES backup_records(id) ON DELETE CASCADE,
  verification_method VARCHAR(80) NOT NULL,
  checks_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  result VARCHAR(20) NOT NULL CHECK (result IN ('passed','failed')),
  error_message TEXT,
  verified_by UUID REFERENCES users(id) ON DELETE SET NULL,
  verified_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS restore_test_runs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  backup_id UUID REFERENCES backup_records(id) ON DELETE SET NULL,
  test_environment VARCHAR(100) NOT NULL,
  isolated_schema VARCHAR(100) NOT NULL,
  status VARCHAR(20) NOT NULL CHECK (status IN ('running','passed','failed')),
  schema_validated BOOLEAN NOT NULL DEFAULT FALSE,
  fk_integrity_validated BOOLEAN NOT NULL DEFAULT FALSE,
  records_validated INT NOT NULL DEFAULT 0,
  document_refs_checked INT NOT NULL DEFAULT 0,
  duration_ms INT,
  report_json JSONB DEFAULT '{}'::jsonb,
  error_message TEXT,
  executed_by UUID REFERENCES users(id) ON DELETE SET NULL,
  started_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  finished_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS disaster_recovery_plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  scenario_key VARCHAR(80) UNIQUE NOT NULL,
  title VARCHAR(180) NOT NULL,
  rpo_target_minutes INT,
  rto_target_minutes INT,
  backup_frequency VARCHAR(80) NOT NULL,
  retention_policy VARCHAR(120) NOT NULL,
  owner_role VARCHAR(60) NOT NULL DEFAULT 'chairman',
  emergency_contacts_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  runbook_steps_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  approved_by UUID REFERENCES users(id) ON DELETE SET NULL,
  approved_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS disaster_recovery_exercises (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  plan_id UUID NOT NULL REFERENCES disaster_recovery_plans(id) ON DELETE CASCADE,
  outcome VARCHAR(30) NOT NULL CHECK (outcome IN ('tabletop_verified','restore_verified','partial','failed')),
  notes TEXT NOT NULL,
  duration_minutes INT,
  conducted_by UUID REFERENCES users(id) ON DELETE SET NULL,
  conducted_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- =====================================================================
-- SEED ENFORCED SECURITY POLICIES, CLASSIFICATIONS & DR RUNBOOKS
-- =====================================================================

INSERT INTO security_policies (policy_key, title, category, description, owner_role, owner_name, rules_json, is_enforced)
VALUES
  ('account_lockout', 'Account Lockout & Activation Policy', 'account', 'Enforces maximum consecutive failed login attempts and temporary lock duration before automatic recovery.', 'chairman', 'Chairman & Security Office', '{"max_failed_attempts":5,"lockout_duration_minutes":30,"require_activation_approval":true}'::jsonb, TRUE),
  ('authentication_hardening', 'Authentication, Session & MFA Enforcement Policy', 'authentication', 'Enforces minimum password length, session inactivity timeout, single-use OTPs, and privileged MFA requirements.', 'chairman', 'Chief Security Officer', '{"password_min_length":8,"session_max_idle_minutes":240,"max_concurrent_sessions":5,"privileged_mfa_required":true}'::jsonb, TRUE),
  ('data_protection_export', 'Confidential Data & Export Governance Policy', 'data_protection', 'Requires explicit permission, scope validation, field exclusion, and executive signoff for large or confidential exports.', 'chairman', 'Data Governance Officer', '{"require_export_approval":true,"allow_public_private_files":false,"max_upload_mb":25,"signed_url_ttl_seconds":300}'::jsonb, TRUE),
  ('operational_audit_backup', 'Audit Integrity & Backup Verification Policy', 'operational', 'Governs append-only audit retention, scheduled backup verification checks, and periodic isolated restore drills.', 'chairman', 'Infrastructure Lead', '{"audit_retention_days":2555,"backup_verification_frequency_hours":24,"restore_test_frequency_days":30,"incident_sla_hours":4}'::jsonb, TRUE)
ON CONFLICT (policy_key) DO NOTHING;

INSERT INTO data_classifications (resource_type, display_name, classification, owner_role, requires_mfa_or_exec, allow_public_url, masking_fields, retention_days)
VALUES
  ('public_cms', 'Public Website Content & Events', 'public', 'principal', FALSE, TRUE, ARRAY[]::TEXT[], 3650),
  ('internal_circulars', 'Internal Circulars & Announcements', 'internal', 'principal', FALSE, FALSE, ARRAY[]::TEXT[], 1825),
  ('student_records', 'Student Profiles, Attendance & Exam Marks', 'confidential', 'principal', FALSE, FALSE, ARRAY['primary_phone','aadhaar_number'], 2555),
  ('parent_contacts', 'Parent & Guardian Contact Directory', 'confidential', 'principal', FALSE, FALSE, ARRAY['father_phone','mother_phone','email'], 2555),
  ('faculty_hr', 'Faculty & Payroll HR Records', 'highly_restricted', 'chairman', TRUE, FALSE, ARRAY['bank_account_number','pan_number'], 3650),
  ('financial_secrets', 'Fee Treasury & Payment Secrets', 'highly_restricted', 'chairman', TRUE, FALSE, ARRAY['encrypted_secrets_json','key_secret'], 3650),
  ('auth_credentials', 'Passwords, OTPs, Tokens & Security Config', 'highly_restricted', 'chairman', TRUE, FALSE, ARRAY['password_hash','mfa_secret','mfa_otp_hash','refresh_token_hash'], 2555)
ON CONFLICT (resource_type) DO NOTHING;

INSERT INTO disaster_recovery_plans (scenario_key, title, rpo_target_minutes, rto_target_minutes, backup_frequency, retention_policy, owner_role, emergency_contacts_json, runbook_steps_json)
VALUES
  ('database_failure', 'Managed PostgreSQL Database Failure Recovery', NULL, NULL, 'Managed externally by Neon/PostgreSQL PITR', 'Minimum 30 days provider snapshot retention', 'chairman', '[{"role":"Chairman","channel":"Registered Executive Email"},{"role":"Database Admin","channel":"On-Call Incident Roster"}]'::jsonb, '["1. Confirm database outage via /api/v1/health and Neon provider console.","2. Identify latest verified backup record or PITR timestamp.","3. Execute restore test in isolated branch/schema and verify core table + FK counts.","4. Obtain Chairman authorization before promoting recovery target to production."]'::jsonb),
  ('storage_failure', 'Document & Object Storage Recovery', NULL, NULL, 'Tracked checksum & Supabase versioning', 'Active + 180 days archival retention', 'chairman', '[{"role":"Security Lead","channel":"Incident Command"}]'::jsonb, '["1. Inspect Storage Health and file_metadata checksum records.","2. Identify impacted domain paths and affected student/admission documents.","3. Restore verified objects from provider bucket history and re-verify SHA-256 digests."]'::jsonb),
  ('backend_outage', 'Render API Service Outage Recovery', NULL, NULL, 'Immutable Git release tags', 'All production deployment tags retained', 'chairman', '[{"role":"Platform Lead","channel":"Render Dashboard"}]'::jsonb, '["1. Inspect Render deployment logs and environment variable integrity.","2. Roll back to last verified healthy Git commit in Render if regression confirmed.","3. Validate PostgreSQL connectivity and auth/RBAC smoke checks."]'::jsonb),
  ('credential_compromise', 'Credential / Integration Secret Compromise', NULL, NULL, 'Instant revocation capability', 'Audit trail retained 7 years', 'chairman', '[{"role":"Security Officer","channel":"Urgent Incident Alert"}]'::jsonb, '["1. Revoke all active user sessions via Session Security.","2. Rotate compromised API keys in Render/Vercel/System Integrations.","3. Disable compromised integration immediately via Incident Response workflow.","4. Audit data_access_events and audit_logs across exposure window."]'::jsonb),
  ('accidental_modification', 'Accidental Data Modification Recovery', NULL, NULL, 'Append-only audit trail + snapshots', '2555 days audit retention', 'chairman', '[{"role":"Chairman","channel":"Executive Approval"}]'::jsonb, '["1. Inspect audit_logs and configuration_change_logs for before/after snapshots.","2. Scope exact affected primary keys and pause automated jobs if needed.","3. Apply approved compensating restoration inside transactional workflow."]'::jsonb)
ON CONFLICT (scenario_key) DO NOTHING;
