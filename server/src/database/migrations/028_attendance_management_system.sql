-- =====================================================================
-- MIGRATION 028: COMPLETE ATTENDANCE MANAGEMENT SYSTEM (PROMPT 9)
-- Reuses canonical attendance_sessions, attendance_records, attendance_policies,
-- student_leave_requests, attendance_correction_requests, attendance_audit_logs,
-- faculty_attendance (026), faculty_leave_requests (026), notifications,
-- student_enrollments, student_profiles, timetable_schedule_entries, timetable_periods
-- =====================================================================

-- 1. Extend canonical attendance_sessions
ALTER TABLE attendance_sessions
  ADD COLUMN IF NOT EXISTS institution_id INTEGER DEFAULT 1,
  ADD COLUMN IF NOT EXISTS attendance_mode VARCHAR(30) DEFAULT 'manual', -- manual | qr | biometric | correction
  ADD COLUMN IF NOT EXISTS period_id UUID REFERENCES timetable_periods(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS approval_status VARCHAR(30) DEFAULT 'APPROVED', -- PENDING | APPROVED | REJECTED | RETURNED
  ADD COLUMN IF NOT EXISTS approved_by UUID REFERENCES users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS approved_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS approval_remarks TEXT,
  ADD COLUMN IF NOT EXISTS substitution_id UUID REFERENCES timetable_substitutions(id) ON DELETE SET NULL;

-- Prevent duplicate attendance session for exact same section + date + period + session_type (e.g. concurrent double submit)
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE indexname = 'uq_att_session_unique_slot') THEN
    CREATE UNIQUE INDEX uq_att_session_unique_slot
      ON attendance_sessions (academic_year_id, section_id, session_date, COALESCE(session_period, 0), LOWER(COALESCE(session_type, 'daily')));
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_att_sessions_date_branch ON attendance_sessions(session_date, branch_id, section_id);
CREATE INDEX IF NOT EXISTS idx_att_sessions_approval ON attendance_sessions(approval_status, session_date DESC);

-- 2. Extend canonical attendance_records
ALTER TABLE attendance_records
  ADD COLUMN IF NOT EXISTS enrollment_id INTEGER REFERENCES student_enrollments(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS is_late BOOLEAN DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS late_minutes INTEGER DEFAULT 0,
  ADD COLUMN IF NOT EXISTS early_departure_minutes INTEGER DEFAULT 0,
  ADD COLUMN IF NOT EXISTS early_departure_reason TEXT,
  ADD COLUMN IF NOT EXISTS early_departure_authorized_by UUID REFERENCES users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS qr_token_id UUID,
  ADD COLUMN IF NOT EXISTS updated_by UUID REFERENCES users(id) ON DELETE SET NULL;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE indexname = 'uq_att_record_session_student') THEN
    CREATE UNIQUE INDEX uq_att_record_session_student ON attendance_records (session_id, student_id);
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_att_records_student ON attendance_records(student_id, status);
CREATE INDEX IF NOT EXISTS idx_att_records_enrollment ON attendance_records(enrollment_id);

-- 3. Extend attendance_policies and seed default policy if none exists
ALTER TABLE attendance_policies
  ADD COLUMN IF NOT EXISTS branch_id INTEGER REFERENCES branches(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS exclude_approved_leave_from_denominator BOOLEAN DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS early_departure_grace_minutes INTEGER DEFAULT 15,
  ADD COLUMN IF NOT EXISTS require_daily_approval BOOLEAN DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS auto_absent_alert BOOLEAN DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS consecutive_absence_alert_days INTEGER DEFAULT 3,
  ADD COLUMN IF NOT EXISTS qr_token_ttl_seconds INTEGER DEFAULT 180,
  ADD COLUMN IF NOT EXISTS biometric_hardware_enabled BOOLEAN DEFAULT FALSE;

INSERT INTO attendance_policies (
  academic_year_id, policy_name, minimum_percentage, warning_percentage, critical_percentage,
  count_approved_leaves_as_present, count_od_as_present, count_medical_leave_as_present,
  count_late_as_present_ratio, late_grace_minutes, effective_from, is_active,
  exclude_approved_leave_from_denominator, early_departure_grace_minutes, require_daily_approval,
  auto_absent_alert, consecutive_absence_alert_days, qr_token_ttl_seconds
)
SELECT
  (SELECT id FROM academic_years WHERE is_current = TRUE ORDER BY id DESC LIMIT 1),
  'Intermediate Institutional Attendance Policy',
  75.00, 80.00, 65.00,
  TRUE, TRUE, TRUE,
  1.00, 15, CURRENT_DATE, TRUE,
  FALSE, 15, FALSE,
  TRUE, 3, 180
WHERE NOT EXISTS (SELECT 1 FROM attendance_policies WHERE is_active = TRUE);

-- 4. Extend student_leave_requests
ALTER TABLE student_leave_requests
  ADD COLUMN IF NOT EXISTS enrollment_id INTEGER REFERENCES student_enrollments(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS academic_year_id INTEGER REFERENCES academic_years(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS total_days NUMERIC(5,1) DEFAULT 1,
  ADD COLUMN IF NOT EXISTS submitted_by UUID REFERENCES users(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_stu_leave_student_dates ON student_leave_requests(student_id, status, start_date, end_date);

-- 5. Extend attendance_correction_requests
ALTER TABLE attendance_correction_requests
  ADD COLUMN IF NOT EXISTS academic_year_id INTEGER REFERENCES academic_years(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS attendance_date DATE,
  ADD COLUMN IF NOT EXISTS enrollment_id INTEGER REFERENCES student_enrollments(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS requested_by_role VARCHAR(40);

-- 6. Extend faculty_attendance (created cleanly in 026) for Late Arrival / Early Departure / Working Hours
ALTER TABLE faculty_attendance
  ADD COLUMN IF NOT EXISTS branch_id INTEGER REFERENCES branches(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS late_minutes INTEGER DEFAULT 0,
  ADD COLUMN IF NOT EXISTS early_departure_minutes INTEGER DEFAULT 0,
  ADD COLUMN IF NOT EXISTS early_departure_reason TEXT,
  ADD COLUMN IF NOT EXISTS authorized_by UUID REFERENCES users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS working_hours NUMERIC(5,2);

-- 7. Unified Approval History across Sessions, Leaves, Corrections
CREATE TABLE IF NOT EXISTS attendance_approval_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  entity_type VARCHAR(40) NOT NULL, -- SESSION | STUDENT_LEAVE | CORRECTION | LATE_ARRIVAL | EARLY_DEPARTURE
  entity_id UUID NOT NULL,
  action VARCHAR(30) NOT NULL, -- SUBMITTED | APPROVED | REJECTED | RETURNED | CANCELLED
  actor_id UUID REFERENCES users(id) ON DELETE SET NULL,
  actor_role VARCHAR(40),
  remarks TEXT,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_att_approval_hist_entity ON attendance_approval_history(entity_type, entity_id, created_at DESC);

-- 8. Time-Limited Dynamic QR Attendance Tokens & Deduplicated Scans
CREATE TABLE IF NOT EXISTS attendance_qr_tokens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID REFERENCES attendance_sessions(id) ON DELETE CASCADE,
  academic_year_id INTEGER REFERENCES academic_years(id) ON DELETE SET NULL,
  branch_id INTEGER REFERENCES branches(id) ON DELETE SET NULL,
  section_id INTEGER REFERENCES sections(id) ON DELETE CASCADE,
  subject_id INTEGER REFERENCES subjects(id) ON DELETE SET NULL,
  timetable_entry_id UUID REFERENCES timetable_schedule_entries(id) ON DELETE SET NULL,
  faculty_id UUID REFERENCES faculty_profiles(id) ON DELETE SET NULL,
  token_code VARCHAR(128) NOT NULL UNIQUE,
  expires_at TIMESTAMPTZ NOT NULL,
  is_revoked BOOLEAN DEFAULT FALSE,
  created_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS attendance_qr_scans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  qr_token_id UUID NOT NULL REFERENCES attendance_qr_tokens(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES student_profiles(id) ON DELETE CASCADE,
  enrollment_id INTEGER REFERENCES student_enrollments(id) ON DELETE SET NULL,
  scanned_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  ip_address VARCHAR(64),
  UNIQUE (qr_token_id, student_id)
);

-- 9. Attendance Alert History with Event Deduplication & Retry Support
CREATE TABLE IF NOT EXISTS attendance_alert_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  institution_id INTEGER DEFAULT 1,
  alert_type VARCHAR(60) NOT NULL, -- STUDENT_ABSENT | CONSECUTIVE_ABSENCE | SHORTAGE_WARNING | SHORTAGE_CRITICAL | LEAVE_DECISION | CORRECTION_DECISION | FACULTY_ABSENT | UNMARKED_REMINDER
  recipient_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  recipient_email VARCHAR(255),
  recipient_role VARCHAR(40),
  student_id UUID REFERENCES student_profiles(id) ON DELETE SET NULL,
  faculty_id UUID REFERENCES faculty_profiles(id) ON DELETE SET NULL,
  event_key VARCHAR(180) UNIQUE,
  subject VARCHAR(255),
  message TEXT NOT NULL,
  delivery_channel VARCHAR(40) DEFAULT 'IN_APP_AND_EMAIL',
  delivery_status VARCHAR(30) DEFAULT 'PENDING', -- SENT | FAILED | PENDING | IN_APP_ONLY
  retry_count INTEGER DEFAULT 0,
  error_message TEXT,
  provider_message_id VARCHAR(255),
  sent_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_att_alert_hist_status ON attendance_alert_history(delivery_status, created_at DESC);

-- 10. Institutional Attendance System Settings
CREATE TABLE IF NOT EXISTS attendance_settings (
  institution_id INTEGER PRIMARY KEY DEFAULT 1,
  default_method VARCHAR(30) DEFAULT 'manual',
  enable_qr_attendance BOOLEAN DEFAULT TRUE,
  enable_biometric_interface BOOLEAN DEFAULT FALSE,
  biometric_device_note TEXT DEFAULT 'Hardware biometric connector interface ready (no live terminal bonded)',
  allow_student_correction_request BOOLEAN DEFAULT TRUE,
  allow_parent_leave_request BOOLEAN DEFAULT TRUE,
  require_bulk_present_confirmation BOOLEAN DEFAULT TRUE,
  updated_by UUID REFERENCES users(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

INSERT INTO attendance_settings (institution_id) VALUES (1) ON CONFLICT (institution_id) DO NOTHING;
