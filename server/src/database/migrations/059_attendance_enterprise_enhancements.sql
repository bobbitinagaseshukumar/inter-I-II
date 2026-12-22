-- =====================================================================
-- MIGRATION 059: ATTENDANCE ENTERPRISE ENHANCEMENTS
-- Strictly extends existing canonical attendance tables without
-- duplicating students, faculty, branches, sections, subjects, or years.
-- Fully idempotent & safe on Neon PostgreSQL.
-- =====================================================================

-- 1. Link table between approved student leave requests and reflected attendance records
CREATE TABLE IF NOT EXISTS attendance_leave_links (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  attendance_record_id BIGINT REFERENCES attendance_records(id) ON DELETE CASCADE,
  leave_request_id UUID NOT NULL REFERENCES student_leave_requests(id) ON DELETE CASCADE,
  student_id UUID REFERENCES student_profiles(id) ON DELETE CASCADE,
  attendance_date DATE,
  applied_status VARCHAR(40),
  created_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (attendance_record_id, leave_request_id)
);

CREATE INDEX IF NOT EXISTS idx_att_leave_links_leave ON attendance_leave_links(leave_request_id);
CREATE INDEX IF NOT EXISTS idx_att_leave_links_student_date ON attendance_leave_links(student_id, attendance_date);

-- 2. Extend attendance_policies for year/semester scoping and calculation method
ALTER TABLE attendance_policies
  ADD COLUMN IF NOT EXISTS year_id INTEGER REFERENCES years(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS calculation_method VARCHAR(30) DEFAULT 'hybrid';

-- 3. Extend attendance_settings with granular notification channel & trigger toggles
ALTER TABLE attendance_settings
  ADD COLUMN IF NOT EXISTS notify_on_absent BOOLEAN DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS notify_on_late BOOLEAN DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS notify_on_leave_decision BOOLEAN DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS notify_on_correction_decision BOOLEAN DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS notify_on_shortage BOOLEAN DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS notify_channel_in_app BOOLEAN DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS notify_channel_email BOOLEAN DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS notify_channel_sms BOOLEAN DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS notify_channel_whatsapp BOOLEAN DEFAULT FALSE;

-- 4. Expand faculty_attendance status CHECK constraint to include On Duty, Work From Home, Holiday
DO $$
DECLARE
  con_name text;
BEGIN
  SELECT c.conname INTO con_name
  FROM pg_constraint c
  JOIN pg_class t ON t.oid = c.conrelid
  WHERE t.relname = 'faculty_attendance'
    AND c.contype = 'c'
    AND pg_get_constraintdef(c.oid) ILIKE '%status%';

  IF con_name IS NOT NULL THEN
    EXECUTE format('ALTER TABLE faculty_attendance DROP CONSTRAINT %I', con_name);
  END IF;

  ALTER TABLE faculty_attendance
    ADD CONSTRAINT faculty_attendance_status_check
    CHECK (status IN ('Present', 'Absent', 'On Leave', 'Half Day', 'Late', 'On Duty', 'Work From Home', 'Holiday'));
EXCEPTION WHEN OTHERS THEN
  RAISE NOTICE 'faculty_attendance status constraint update skipped: %', SQLERRM;
END $$;

-- 5. Expand faculty_attendance_corrections status CHECK constraint safely
DO $$
DECLARE
  con_name text;
BEGIN
  SELECT c.conname INTO con_name
  FROM pg_constraint c
  JOIN pg_class t ON t.oid = c.conrelid
  WHERE t.relname = 'faculty_attendance_corrections'
    AND c.contype = 'c'
    AND pg_get_constraintdef(c.oid) ILIKE '%requested_status%';

  IF con_name IS NOT NULL THEN
    EXECUTE format('ALTER TABLE faculty_attendance_corrections DROP CONSTRAINT %I', con_name);
  END IF;

  ALTER TABLE faculty_attendance_corrections
    ADD CONSTRAINT faculty_attendance_corrections_requested_status_check
    CHECK (requested_status IN ('Present', 'Absent', 'On Leave', 'Half Day', 'Late', 'On Duty', 'Work From Home', 'Holiday'));
EXCEPTION WHEN OTHERS THEN
  RAISE NOTICE 'faculty_attendance_corrections status constraint update skipped: %', SQLERRM;
END $$;

-- 6. Extend student_late_arrivals & student_early_departures for scheduled times & approvals
ALTER TABLE student_late_arrivals
  ADD COLUMN IF NOT EXISTS scheduled_time TIME,
  ADD COLUMN IF NOT EXISTS person_type VARCHAR(20) DEFAULT 'student',
  ADD COLUMN IF NOT EXISTS faculty_id UUID REFERENCES faculty_profiles(id) ON DELETE SET NULL;

ALTER TABLE student_early_departures
  ADD COLUMN IF NOT EXISTS scheduled_time TIME,
  ADD COLUMN IF NOT EXISTS minutes_early INTEGER DEFAULT 0,
  ADD COLUMN IF NOT EXISTS approval_status VARCHAR(30) DEFAULT 'APPROVED',
  ADD COLUMN IF NOT EXISTS person_type VARCHAR(20) DEFAULT 'student',
  ADD COLUMN IF NOT EXISTS faculty_id UUID REFERENCES faculty_profiles(id) ON DELETE SET NULL;

-- 7. Performance indexes for fast dashboard, register, and shortage queries
CREATE INDEX IF NOT EXISTS idx_att_sessions_ay_date ON attendance_sessions(academic_year_id, session_date DESC);
CREATE INDEX IF NOT EXISTS idx_att_sessions_subject_date ON attendance_sessions(subject_id, session_date DESC);
CREATE INDEX IF NOT EXISTS idx_att_records_session_status ON attendance_records(session_id, status);
CREATE INDEX IF NOT EXISTS idx_att_alert_student_created ON attendance_alert_history(student_id, created_at DESC);
