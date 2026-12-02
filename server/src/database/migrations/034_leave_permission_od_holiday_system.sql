-- =====================================================================
-- MIGRATION 034: COMPLETE LEAVE, PERMISSION, ON-DUTY & HOLIDAY SYSTEM (PROMPT 14)
-- Reuses & extends canonical student_leave_requests, faculty_leave_requests,
-- faculty_leave_types, college_holidays, users, faculty_profiles, student_profiles
-- =====================================================================

-- 1. Unified Configurable Leave Types (Syncs cleanly with existing faculty_leave_types)
CREATE TABLE IF NOT EXISTS leave_types (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code VARCHAR(50) NOT NULL UNIQUE,
  name VARCHAR(120) NOT NULL,
  description TEXT,
  applicable_person_types JSONB NOT NULL DEFAULT '["student","faculty","staff"]'::jsonb,
  is_paid BOOLEAN NOT NULL DEFAULT TRUE,
  max_days_per_year NUMERIC(5,1) NOT NULL DEFAULT 12,
  max_consecutive_days INTEGER DEFAULT 15,
  advance_notice_days INTEGER NOT NULL DEFAULT 0,
  requires_document BOOLEAN NOT NULL DEFAULT FALSE,
  deducts_balance BOOLEAN NOT NULL DEFAULT TRUE,
  approval_workflow VARCHAR(80) NOT NULL DEFAULT 'PRINCIPAL_APPROVAL',
  is_emergency_allowed BOOLEAN NOT NULL DEFAULT TRUE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

INSERT INTO leave_types (code, name, description, applicable_person_types, is_paid, max_days_per_year, max_consecutive_days, advance_notice_days, requires_document, deducts_balance, approval_workflow)
VALUES
  ('CL', 'Casual Leave', 'Standard casual leave for personal matters', '["faculty","staff"]', TRUE, 12, 5, 1, FALSE, TRUE, 'PRINCIPAL_APPROVAL'),
  ('SL', 'Medical / Sick Leave', 'Medical absence requiring doctor note for extended leave', '["student","faculty","staff"]', TRUE, 15, 15, 0, TRUE, TRUE, 'CLASS_TEACHER_TO_PRINCIPAL'),
  ('EL', 'Earned / Academic Leave', 'Earned annual leave for eligible employees', '["faculty","staff"]', TRUE, 15, 15, 3, FALSE, TRUE, 'PRINCIPAL_TO_CHAIRMAN'),
  ('PL', 'Personal Leave', 'Student / parent requested personal absence', '["student","parent"]', FALSE, 30, 10, 1, FALSE, FALSE, 'CLASS_TEACHER_TO_PRINCIPAL'),
  ('FEM', 'Family Emergency Leave', 'Urgent family emergency leave', '["student","parent","faculty","staff"]', TRUE, 10, 7, 0, FALSE, FALSE, 'EMERGENCY_FAST_TRACK'),
  ('CULTURAL', 'Religious / Cultural Event Leave', 'Festival or cultural observance leave', '["student","parent"]', FALSE, 10, 5, 1, FALSE, FALSE, 'CLASS_TEACHER_TO_PRINCIPAL'),
  ('SPECIAL', 'Special Leave', 'Chairman-sanctioned special institutional leave', '["faculty","staff"]', TRUE, 10, 10, 2, TRUE, FALSE, 'PRINCIPAL_TO_CHAIRMAN'),
  ('LOP', 'Loss of Pay / Unpaid Leave', 'Approved unpaid leave after exhausting balances', '["faculty","staff"]', FALSE, 60, 30, 0, FALSE, FALSE, 'PRINCIPAL_TO_CHAIRMAN')
ON CONFLICT (code) DO NOTHING;

-- 2. Versioned Institutional Leave Policies
CREATE TABLE IF NOT EXISTS leave_policies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  policy_name VARCHAR(160) NOT NULL,
  person_type VARCHAR(30) NOT NULL CHECK (person_type IN ('student','faculty','staff')),
  academic_year_id INTEGER REFERENCES academic_years(id) ON DELETE SET NULL,
  current_version INTEGER NOT NULL DEFAULT 1,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (person_type, academic_year_id)
);

CREATE TABLE IF NOT EXISTS leave_policy_versions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  policy_id UUID NOT NULL REFERENCES leave_policies(id) ON DELETE CASCADE,
  version_number INTEGER NOT NULL,
  person_type VARCHAR(30) NOT NULL,
  max_leave_days INTEGER NOT NULL DEFAULT 15,
  advance_notice_days INTEGER NOT NULL DEFAULT 0,
  require_parent_approval BOOLEAN NOT NULL DEFAULT FALSE,
  medical_cert_after_days INTEGER NOT NULL DEFAULT 3,
  allow_half_day BOOLEAN NOT NULL DEFAULT TRUE,
  allow_carry_forward BOOLEAN NOT NULL DEFAULT FALSE,
  max_carry_forward_days NUMERIC(5,1) DEFAULT 0,
  exclude_holidays_from_count BOOLEAN NOT NULL DEFAULT TRUE,
  prevent_overlapping_requests BOOLEAN NOT NULL DEFAULT TRUE,
  annual_entitlement_days NUMERIC(5,1) DEFAULT 12,
  accrual_frequency VARCHAR(30) DEFAULT 'YEARLY',
  attendance_classification VARCHAR(40) DEFAULT 'On Leave',
  rules_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  effective_from DATE NOT NULL DEFAULT CURRENT_DATE,
  changed_by UUID REFERENCES users(id) ON DELETE SET NULL,
  change_reason TEXT,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (policy_id, version_number)
);

-- Seed active baseline policy versions cleanly for student, faculty & staff
DO $$
DECLARE
  cur_ay INT;
BEGIN
  SELECT id INTO cur_ay FROM academic_years WHERE is_current = TRUE ORDER BY id DESC LIMIT 1;

  INSERT INTO leave_policies (policy_name, person_type, academic_year_id, current_version, is_active)
  VALUES
    ('Standard Student Leave Policy', 'student', cur_ay, 1, TRUE),
    ('Standard Faculty Leave Policy', 'faculty', cur_ay, 1, TRUE),
    ('Standard Non-Teaching Staff Leave Policy', 'staff', cur_ay, 1, TRUE)
  ON CONFLICT (person_type, academic_year_id) DO NOTHING;

  INSERT INTO leave_policy_versions (policy_id, version_number, person_type, max_leave_days, medical_cert_after_days, exclude_holidays_from_count, prevent_overlapping_requests, annual_entitlement_days, attendance_classification, change_reason)
  SELECT lp.id, 1, lp.person_type,
         CASE WHEN lp.person_type = 'student' THEN 20 ELSE 30 END,
         3, TRUE, TRUE,
         CASE WHEN lp.person_type = 'student' THEN 0 ELSE 12 END,
         'On Leave',
         'Initial institutional baseline policy'
  FROM leave_policies lp
  WHERE NOT EXISTS (SELECT 1 FROM leave_policy_versions lpv WHERE lpv.policy_id = lp.id);
END $$;

-- 3. Extend canonical student_leave_requests safely without breaking Prompt 9/13
DO $$
BEGIN
  ALTER TABLE student_leave_requests DROP CONSTRAINT IF EXISTS student_leave_requests_leave_type_check;
  ALTER TABLE student_leave_requests DROP CONSTRAINT IF EXISTS student_leave_requests_status_check;
EXCEPTION WHEN OTHERS THEN NULL;
END $$;

ALTER TABLE student_leave_requests
  ADD COLUMN IF NOT EXISTS request_number VARCHAR(50) UNIQUE,
  ADD COLUMN IF NOT EXISTS applicant_type VARCHAR(20) NOT NULL DEFAULT 'student',
  ADD COLUMN IF NOT EXISTS leave_type_id UUID REFERENCES leave_types(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS is_emergency BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS parent_id UUID REFERENCES parent_profiles(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS parent_confirmed BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS working_days NUMERIC(5,1),
  ADD COLUMN IF NOT EXISTS approval_stage VARCHAR(50) DEFAULT 'CLASS_TEACHER_OR_PRINCIPAL',
  ADD COLUMN IF NOT EXISTS current_approver_role VARCHAR(40) DEFAULT 'principal',
  ADD COLUMN IF NOT EXISTS forwarded_to UUID REFERENCES users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS requested_docs_note TEXT,
  ADD COLUMN IF NOT EXISTS is_confidential_medical BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS policy_version_id UUID REFERENCES leave_policy_versions(id) ON DELETE SET NULL;

-- Backfill missing request_number on any legacy student_leave_requests safely
UPDATE student_leave_requests
SET request_number = 'LV-STU-' || TO_CHAR(COALESCE(created_at, CURRENT_TIMESTAMP), 'YYYY') || '-' || UPPER(SUBSTRING(id::text, 1, 6))
WHERE request_number IS NULL;

-- 4. Extend canonical faculty_leave_requests (Also hosts non-teaching staff leave cleanly without second employee master!)
DO $$
BEGIN
  ALTER TABLE faculty_leave_requests ALTER COLUMN faculty_id DROP NOT NULL;
  ALTER TABLE faculty_leave_requests DROP CONSTRAINT IF EXISTS faculty_leave_requests_status_check;
EXCEPTION WHEN OTHERS THEN NULL;
END $$;

ALTER TABLE faculty_leave_requests
  ADD COLUMN IF NOT EXISTS request_number VARCHAR(50) UNIQUE,
  ADD COLUMN IF NOT EXISTS person_type VARCHAR(20) NOT NULL DEFAULT 'faculty',
  ADD COLUMN IF NOT EXISTS staff_user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS staff_role VARCHAR(60),
  ADD COLUMN IF NOT EXISTS leave_config_type_id UUID REFERENCES leave_types(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS academic_year_id INTEGER REFERENCES academic_years(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS branch_id INTEGER REFERENCES branches(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS department_id INTEGER REFERENCES departments(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS is_emergency BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS is_half_day BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS half_day_session VARCHAR(20),
  ADD COLUMN IF NOT EXISTS working_days NUMERIC(5,1),
  ADD COLUMN IF NOT EXISTS approval_stage VARCHAR(50) DEFAULT 'PRINCIPAL_REVIEW',
  ADD COLUMN IF NOT EXISTS current_approver_role VARCHAR(40) DEFAULT 'principal',
  ADD COLUMN IF NOT EXISTS forwarded_to UUID REFERENCES users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS requested_docs_note TEXT,
  ADD COLUMN IF NOT EXISTS substitute_required BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS is_confidential_medical BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS submitted_by UUID REFERENCES users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS policy_version_id UUID REFERENCES leave_policy_versions(id) ON DELETE SET NULL;

UPDATE faculty_leave_requests
SET request_number = 'LV-FAC-' || TO_CHAR(COALESCE(created_at, CURRENT_TIMESTAMP), 'YYYY') || '-' || UPPER(SUBSTRING(id::text, 1, 6))
WHERE request_number IS NULL;

CREATE INDEX IF NOT EXISTS idx_flr_person_dates ON faculty_leave_requests(person_type, staff_user_id, start_date, end_date, status);

-- 5. Transaction-Based Leave Balance Accounts & Ledger (For Eligible Faculty & Staff)
CREATE TABLE IF NOT EXISTS leave_balance_accounts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  person_type VARCHAR(20) NOT NULL CHECK (person_type IN ('faculty','staff')),
  faculty_id UUID REFERENCES faculty_profiles(id) ON DELETE CASCADE,
  staff_user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  leave_type_id UUID NOT NULL REFERENCES leave_types(id) ON DELETE CASCADE,
  academic_year_id INTEGER REFERENCES academic_years(id) ON DELETE CASCADE,
  opening_balance NUMERIC(6,1) NOT NULL DEFAULT 0,
  accrued_days NUMERIC(6,1) NOT NULL DEFAULT 0,
  adjusted_days NUMERIC(6,1) NOT NULL DEFAULT 0,
  used_days NUMERIC(6,1) NOT NULL DEFAULT 0,
  carry_forward_days NUMERIC(6,1) NOT NULL DEFAULT 0,
  available_balance NUMERIC(6,1) GENERATED ALWAYS AS (opening_balance + accrued_days + carry_forward_days + adjusted_days - used_days) STORED,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_leave_bal_fac
  ON leave_balance_accounts(faculty_id, leave_type_id, academic_year_id) WHERE faculty_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uq_leave_bal_staff
  ON leave_balance_accounts(staff_user_id, leave_type_id, academic_year_id) WHERE staff_user_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS leave_balance_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  balance_account_id UUID NOT NULL REFERENCES leave_balance_accounts(id) ON DELETE CASCADE,
  transaction_type VARCHAR(30) NOT NULL CHECK (transaction_type IN ('OPENING','ACCRUAL','APPROVED_DEDUCTION','CANCELLATION_RESTORE','ADJUSTMENT','CARRY_FORWARD')),
  days_delta NUMERIC(6,1) NOT NULL,
  reference_leave_id UUID,
  reason TEXT NOT NULL,
  created_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 6. Short-Duration Permission Requests (Students, Faculty, Staff)
CREATE TABLE IF NOT EXISTS permission_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  request_number VARCHAR(50) NOT NULL UNIQUE,
  person_type VARCHAR(20) NOT NULL CHECK (person_type IN ('student','faculty','staff')),
  student_id UUID REFERENCES student_profiles(id) ON DELETE CASCADE,
  faculty_id UUID REFERENCES faculty_profiles(id) ON DELETE CASCADE,
  staff_user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  academic_year_id INTEGER REFERENCES academic_years(id) ON DELETE SET NULL,
  branch_id INTEGER REFERENCES branches(id) ON DELETE SET NULL,
  section_id INTEGER REFERENCES sections(id) ON DELETE SET NULL,
  permission_date DATE NOT NULL,
  from_time TIME NOT NULL,
  to_time TIME NOT NULL,
  duration_minutes INTEGER NOT NULL CHECK (duration_minutes > 0),
  permission_category VARCHAR(60) NOT NULL DEFAULT 'Early Departure',
  reason TEXT NOT NULL,
  contact_details VARCHAR(120),
  document_url TEXT,
  is_confidential_medical BOOLEAN NOT NULL DEFAULT FALSE,
  status VARCHAR(30) NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING','APPROVED','REJECTED','CANCELLED')),
  submitted_by UUID REFERENCES users(id) ON DELETE SET NULL,
  reviewed_by UUID REFERENCES users(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  review_remarks TEXT,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_perm_date_person ON permission_requests(permission_date, person_type, status);

-- 7. On-Duty (OD) Requests (Distinct from ordinary attendance)
CREATE TABLE IF NOT EXISTS on_duty_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  request_number VARCHAR(50) NOT NULL UNIQUE,
  person_type VARCHAR(20) NOT NULL CHECK (person_type IN ('student','faculty','staff')),
  student_id UUID REFERENCES student_profiles(id) ON DELETE CASCADE,
  faculty_id UUID REFERENCES faculty_profiles(id) ON DELETE CASCADE,
  staff_user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  academic_year_id INTEGER REFERENCES academic_years(id) ON DELETE SET NULL,
  branch_id INTEGER REFERENCES branches(id) ON DELETE SET NULL,
  section_id INTEGER REFERENCES sections(id) ON DELETE SET NULL,
  department_id INTEGER REFERENCES departments(id) ON DELETE SET NULL,
  od_type VARCHAR(80) NOT NULL,
  event_name VARCHAR(200) NOT NULL,
  purpose TEXT NOT NULL,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  total_days NUMERIC(5,1) NOT NULL DEFAULT 1,
  location VARCHAR(180),
  organizer VARCHAR(180),
  responsible_faculty_id UUID REFERENCES faculty_profiles(id) ON DELETE SET NULL,
  document_url TEXT,
  approval_stage VARCHAR(40) NOT NULL DEFAULT 'PRINCIPAL_APPROVAL',
  status VARCHAR(30) NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING','DEPT_REVIEW','APPROVED','REJECTED','CANCELLED')),
  submitted_by UUID REFERENCES users(id) ON DELETE SET NULL,
  reviewed_by UUID REFERENCES users(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  review_remarks TEXT,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT chk_od_dates CHECK (end_date >= start_date)
);
CREATE INDEX IF NOT EXISTS idx_od_dates_status ON on_duty_requests(person_type, status, start_date DESC);

-- 8. Leave Cancellation & Extension Workflows
CREATE TABLE IF NOT EXISTS leave_cancellation_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  request_number VARCHAR(50) NOT NULL UNIQUE,
  source_table VARCHAR(40) NOT NULL CHECK (source_table IN ('student_leave_requests','faculty_leave_requests')),
  leave_request_id UUID NOT NULL,
  person_type VARCHAR(20) NOT NULL,
  reason TEXT NOT NULL,
  status VARCHAR(30) NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING','APPROVED','REJECTED')),
  requested_by UUID REFERENCES users(id) ON DELETE SET NULL,
  reviewed_by UUID REFERENCES users(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  review_remarks TEXT,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS leave_extension_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  request_number VARCHAR(50) NOT NULL UNIQUE,
  source_table VARCHAR(40) NOT NULL CHECK (source_table IN ('student_leave_requests','faculty_leave_requests')),
  leave_request_id UUID NOT NULL,
  person_type VARCHAR(20) NOT NULL,
  original_end_date DATE NOT NULL,
  requested_new_end_date DATE NOT NULL,
  extra_days NUMERIC(5,1) NOT NULL,
  reason TEXT NOT NULL,
  document_url TEXT,
  status VARCHAR(30) NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING','APPROVED','REJECTED')),
  requested_by UUID REFERENCES users(id) ON DELETE SET NULL,
  reviewed_by UUID REFERENCES users(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  review_remarks TEXT,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 9. Extend canonical college_holidays cleanly
ALTER TABLE college_holidays
  ADD COLUMN IF NOT EXISTS applicable_departments JSONB DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS applicable_person_types JSONB DEFAULT '["student","faculty","staff"]'::jsonb,
  ADD COLUMN IF NOT EXISTS holiday_history JSONB DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS published_by UUID REFERENCES users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS published_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS cancelled_reason TEXT;

-- 10. Unified Leave Approval History, Notification Logs, Activity Audit & System Settings
CREATE TABLE IF NOT EXISTS leave_approval_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  entity_type VARCHAR(40) NOT NULL, -- STUDENT_LEAVE | FACULTY_LEAVE | STAFF_LEAVE | PERMISSION | ON_DUTY | CANCELLATION | EXTENSION
  entity_id UUID NOT NULL,
  approval_stage VARCHAR(50),
  previous_status VARCHAR(40),
  new_status VARCHAR(40) NOT NULL,
  actor_id UUID REFERENCES users(id) ON DELETE SET NULL,
  actor_role VARCHAR(40),
  remarks TEXT,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_leave_apr_hist_entity ON leave_approval_history(entity_type, entity_id, created_at DESC);

CREATE TABLE IF NOT EXISTS leave_notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  entity_type VARCHAR(40) NOT NULL,
  entity_id UUID,
  recipient_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  recipient_email VARCHAR(255),
  channel VARCHAR(40) NOT NULL DEFAULT 'IN_APP_AND_EMAIL',
  subject VARCHAR(255),
  message TEXT NOT NULL,
  delivery_status VARCHAR(30) NOT NULL DEFAULT 'SENT',
  provider_message_id VARCHAR(255),
  error_message TEXT,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS leave_activity_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  entity_type VARCHAR(40) NOT NULL,
  entity_id UUID,
  action VARCHAR(60) NOT NULL,
  actor_id UUID REFERENCES users(id) ON DELETE SET NULL,
  actor_role VARCHAR(40),
  details JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS leave_settings (
  institution_id INTEGER PRIMARY KEY DEFAULT 1,
  student_approval_route VARCHAR(80) DEFAULT 'CLASS_TEACHER -> PRINCIPAL',
  parent_approval_route VARCHAR(80) DEFAULT 'CLASS_TEACHER -> PRINCIPAL',
  faculty_approval_route VARCHAR(80) DEFAULT 'PRINCIPAL -> CHAIRMAN',
  staff_approval_route VARCHAR(80) DEFAULT 'DEPARTMENT_HEAD -> PRINCIPAL',
  allow_self_approval BOOLEAN NOT NULL DEFAULT FALSE,
  emergency_temp_approval_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  student_od_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  allow_student_leave_balance BOOLEAN NOT NULL DEFAULT FALSE,
  exclude_holidays_in_leave_days BOOLEAN NOT NULL DEFAULT TRUE,
  updated_by UUID REFERENCES users(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

INSERT INTO leave_settings (institution_id) VALUES (1) ON CONFLICT (institution_id) DO NOTHING;

-- Allow student 'OD' (On Duty) status inside attendance_records CHECK if one exists
DO $$
BEGIN
  ALTER TABLE attendance_records DROP CONSTRAINT IF EXISTS attendance_records_status_check;
EXCEPTION WHEN OTHERS THEN NULL;
END $$;
