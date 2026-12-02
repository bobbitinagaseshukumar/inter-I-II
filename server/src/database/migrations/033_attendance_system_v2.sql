-- =====================================================================
-- MIGRATION 033: ENTERPRISE ATTENDANCE MANAGEMENT V2 (PROMPT 13)
-- Extends canonical tables from 026 & 028 without duplicating entities
-- =====================================================================

-- 1. Extend attendance_sessions with Locking, Reopening & Cancelled-Class Exclusion
ALTER TABLE attendance_sessions
  ADD COLUMN IF NOT EXISTS is_locked BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS locked_by UUID REFERENCES users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS locked_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS reopened_by UUID REFERENCES users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS reopened_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS reopen_reason TEXT,
  ADD COLUMN IF NOT EXISTS is_cancelled_class BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS cancellation_reason TEXT;

CREATE INDEX IF NOT EXISTS idx_att_sessions_locked_cancel
  ON attendance_sessions(is_locked, is_cancelled_class, session_date DESC);

-- 2. Extend attendance_policies & attendance_settings for Subject Min %, Cancelled Class & Faculty Shift Rules
ALTER TABLE attendance_policies
  ADD COLUMN IF NOT EXISTS subject_minimum_percentage NUMERIC(5,2) DEFAULT 75.00,
  ADD COLUMN IF NOT EXISTS count_cancelled_classes_in_denominator BOOLEAN DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS half_day_credit NUMERIC(3,2) DEFAULT 0.50;

ALTER TABLE attendance_settings
  ADD COLUMN IF NOT EXISTS faculty_shift_start TIME DEFAULT '09:00',
  ADD COLUMN IF NOT EXISTS faculty_shift_end TIME DEFAULT '16:30',
  ADD COLUMN IF NOT EXISTS submission_deadline_time TIME DEFAULT '11:30',
  ADD COLUMN IF NOT EXISTS auto_lock_after_hours INTEGER DEFAULT 24,
  ADD COLUMN IF NOT EXISTS allow_post_lock_reopen_roles VARCHAR(120) DEFAULT 'chairman,principal';

-- 3. Faculty Check-In / Check-Out Server-Timestamped Events
CREATE TABLE IF NOT EXISTS faculty_attendance_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  faculty_id UUID NOT NULL REFERENCES faculty_profiles(id) ON DELETE CASCADE,
  attendance_date DATE NOT NULL,
  event_type VARCHAR(20) NOT NULL CHECK (event_type IN ('CHECK_IN', 'CHECK_OUT', 'MANUAL', 'BIOMETRIC')),
  server_timestamp TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  source VARCHAR(30) NOT NULL DEFAULT 'portal',
  device_id UUID,
  is_late BOOLEAN NOT NULL DEFAULT FALSE,
  late_minutes INTEGER NOT NULL DEFAULT 0,
  remarks TEXT,
  created_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE indexname = 'uq_fac_att_evt_daily_type') THEN
    CREATE UNIQUE INDEX uq_fac_att_evt_daily_type
      ON faculty_attendance_events(faculty_id, attendance_date, event_type)
      WHERE event_type IN ('CHECK_IN', 'CHECK_OUT');
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_fac_att_events_date
  ON faculty_attendance_events(faculty_id, attendance_date DESC);

-- 4. Faculty Attendance Correction Requests (Preserves Payroll Safety Boundary)
CREATE TABLE IF NOT EXISTS faculty_attendance_corrections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  faculty_attendance_id UUID REFERENCES faculty_attendance(id) ON DELETE SET NULL,
  faculty_id UUID NOT NULL REFERENCES faculty_profiles(id) ON DELETE CASCADE,
  attendance_date DATE NOT NULL,
  current_status VARCHAR(30),
  requested_status VARCHAR(30) NOT NULL CHECK (requested_status IN ('Present', 'Absent', 'On Leave', 'Half Day', 'Late')),
  requested_check_in TIME,
  requested_check_out TIME,
  reason TEXT NOT NULL,
  status VARCHAR(30) NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED')),
  requested_by UUID REFERENCES users(id) ON DELETE SET NULL,
  reviewed_by UUID REFERENCES users(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  review_remarks TEXT,
  payroll_impact_note TEXT DEFAULT 'Attendance correction logged; salary processing requires explicit HR/Chairman payroll run.',
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_fac_att_corr_status
  ON faculty_attendance_corrections(status, created_at DESC);

-- 5. Biometric Attendance Devices, Device Event Stream (Zero Biometric Templates Stored) & Sync Logs
CREATE TABLE IF NOT EXISTS attendance_devices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  device_code VARCHAR(80) NOT NULL UNIQUE,
  device_name VARCHAR(150) NOT NULL,
  device_type VARCHAR(50) NOT NULL CHECK (device_type IN ('fingerprint', 'rfid', 'face', 'qr_kiosk', 'smart_card')),
  branch_id INTEGER REFERENCES branches(id) ON DELETE SET NULL,
  location VARCHAR(150) NOT NULL,
  connection_method VARCHAR(50) NOT NULL DEFAULT 'webhook' CHECK (connection_method IN ('webhook', 'push_api', 'agent_poll')),
  endpoint_url TEXT,
  api_key_hash VARCHAR(255),
  api_key_masked VARCHAR(40),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  last_heartbeat_at TIMESTAMPTZ,
  last_sync_at TIMESTAMPTZ,
  last_error TEXT,
  created_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS attendance_device_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  device_id UUID NOT NULL REFERENCES attendance_devices(id) ON DELETE CASCADE,
  external_event_id VARCHAR(150) NOT NULL,
  person_type VARCHAR(20) NOT NULL CHECK (person_type IN ('student', 'faculty')),
  person_identifier VARCHAR(120) NOT NULL,
  student_id UUID REFERENCES student_profiles(id) ON DELETE SET NULL,
  faculty_id UUID REFERENCES faculty_profiles(id) ON DELETE SET NULL,
  event_timestamp TIMESTAMPTZ NOT NULL,
  direction VARCHAR(20) NOT NULL DEFAULT 'IN' CHECK (direction IN ('IN', 'OUT')),
  sync_status VARCHAR(30) NOT NULL DEFAULT 'PROCESSED' CHECK (sync_status IN ('PROCESSED', 'DUPLICATE_IGNORED', 'UNMATCHED_PERSON', 'FAILED')),
  error_message TEXT,
  retry_count INTEGER NOT NULL DEFAULT 0,
  raw_payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  processed_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (device_id, external_event_id)
);

CREATE INDEX IF NOT EXISTS idx_att_dev_events_status
  ON attendance_device_events(device_id, sync_status, event_timestamp DESC);

CREATE TABLE IF NOT EXISTS attendance_device_sync_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  device_id UUID NOT NULL REFERENCES attendance_devices(id) ON DELETE CASCADE,
  sync_type VARCHAR(30) NOT NULL DEFAULT 'PUSH_BATCH',
  total_received INTEGER NOT NULL DEFAULT 0,
  processed_count INTEGER NOT NULL DEFAULT 0,
  duplicate_count INTEGER NOT NULL DEFAULT 0,
  failed_count INTEGER NOT NULL DEFAULT 0,
  status VARCHAR(30) NOT NULL DEFAULT 'SUCCESS',
  error_summary TEXT,
  triggered_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);
