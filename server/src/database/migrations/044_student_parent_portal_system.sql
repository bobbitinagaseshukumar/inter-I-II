-- ============================================================================
-- Migration 044: Student & Parent Portal Extensions (Prompt 24)
-- Adds ONLY portal-specific tables not covered by existing modules:
--   1. student_profile_change_requests
--   2. student_profile_change_history
--   3. portal_notification_preferences
--   4. portal_activity_logs
-- Does NOT duplicate student, parent, fee, attendance, marks, timetable,
-- homework, leave, library, events, transport, or communication tables.
-- ============================================================================

-- 1. Student Profile Correction Requests (Submitted -> Under Review -> Approved/Rejected)
CREATE TABLE IF NOT EXISTS student_profile_change_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES student_profiles(id) ON DELETE CASCADE,
  requested_by_user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  requested_by_role VARCHAR(30) NOT NULL DEFAULT 'student',
  field_category VARCHAR(40) NOT NULL DEFAULT 'contact'
    CHECK (field_category IN ('contact', 'address', 'emergency', 'guardian', 'general')),
  proposed_changes JSONB NOT NULL DEFAULT '{}'::jsonb,
  previous_values JSONB NOT NULL DEFAULT '{}'::jsonb,
  reason TEXT NOT NULL,
  status VARCHAR(30) NOT NULL DEFAULT 'SUBMITTED'
    CHECK (status IN ('SUBMITTED', 'UNDER_REVIEW', 'APPROVED', 'REJECTED')),
  reviewed_by UUID REFERENCES users(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  review_remarks TEXT,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_spcr_student_status
  ON student_profile_change_requests (student_id, status, created_at DESC);

-- 2. Immutable Audit History for Student Profile Changes
CREATE TABLE IF NOT EXISTS student_profile_change_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  change_request_id UUID NOT NULL REFERENCES student_profile_change_requests(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES student_profiles(id) ON DELETE CASCADE,
  action VARCHAR(30) NOT NULL CHECK (action IN ('SUBMITTED', 'UNDER_REVIEW', 'APPROVED', 'REJECTED')),
  actor_id UUID REFERENCES users(id) ON DELETE SET NULL,
  actor_role VARCHAR(30),
  previous_values JSONB DEFAULT '{}'::jsonb,
  new_values JSONB DEFAULT '{}'::jsonb,
  comments TEXT,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 3. Portal Notification & Display Preferences
CREATE TABLE IF NOT EXISTS portal_notification_preferences (
  user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  email_alerts BOOLEAN NOT NULL DEFAULT TRUE,
  sms_alerts BOOLEAN NOT NULL DEFAULT TRUE,
  attendance_alerts BOOLEAN NOT NULL DEFAULT TRUE,
  fee_reminders BOOLEAN NOT NULL DEFAULT TRUE,
  exam_alerts BOOLEAN NOT NULL DEFAULT TRUE,
  assignment_alerts BOOLEAN NOT NULL DEFAULT TRUE,
  circular_alerts BOOLEAN NOT NULL DEFAULT TRUE,
  event_alerts BOOLEAN NOT NULL DEFAULT TRUE,
  preferred_language VARCHAR(20) NOT NULL DEFAULT 'en',
  updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 4. Portal Activity & Document Access Logs
CREATE TABLE IF NOT EXISTS portal_activity_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  user_role VARCHAR(30) NOT NULL,
  student_id UUID REFERENCES student_profiles(id) ON DELETE SET NULL,
  action VARCHAR(60) NOT NULL,
  module VARCHAR(50) NOT NULL DEFAULT 'PORTAL',
  metadata JSONB DEFAULT '{}'::jsonb,
  ip_address VARCHAR(64),
  user_agent TEXT,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_pal_user_created
  ON portal_activity_logs (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_psl_parent_student_active
  ON parent_student_links (parent_id, student_id);
