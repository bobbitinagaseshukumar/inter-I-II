-- =====================================================================
-- MIGRATION 060: EXAMINATION & RESULTS ENTERPRISE ENHANCEMENTS
-- Strictly extends existing canonical examination tables from 001/005/030.
-- Zero duplicate student, faculty, branch, section, subject, or AY records.
-- Fully idempotent & safe on Neon PostgreSQL.
-- =====================================================================

-- 1. Extend examinations with exam_code, duration_minutes, applicable_sections & lifecycle status
ALTER TABLE examinations
  ADD COLUMN IF NOT EXISTS exam_code VARCHAR(60),
  ADD COLUMN IF NOT EXISTS duration_minutes INTEGER DEFAULT 180,
  ADD COLUMN IF NOT EXISTS applicable_sections JSONB DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS result_lifecycle_status VARCHAR(40) DEFAULT 'DRAFT';

CREATE UNIQUE INDEX IF NOT EXISTS uq_exam_code_per_ay
  ON examinations (academic_year_id, UPPER(TRIM(exam_code)))
  WHERE exam_code IS NOT NULL AND COALESCE(is_archived, FALSE) = FALSE;

-- Seed additional standard examination types idempotently
INSERT INTO examination_categories (institution_id, name, code, default_max_marks, default_passing_marks, default_duration_minutes, category_type)
VALUES
  (1, 'Internal Assessment', 'IA', 25, 9, 60, 'internal'),
  (1, 'Semester Examination', 'SEM', 100, 35, 180, 'combined'),
  (1, 'End-Term Examination', 'ENDTERM', 100, 35, 180, 'external'),
  (1, 'Laboratory Examination', 'LAB', 50, 18, 180, 'practical'),
  (1, 'Viva Examination', 'VIVA', 25, 9, 30, 'practical'),
  (1, 'Assignment Assessment', 'ASSIGN', 20, 7, 0, 'internal'),
  (1, 'Project Evaluation', 'PROJ', 100, 35, 120, 'practical'),
  (1, 'Supplementary Examination', 'SUPP', 100, 35, 180, 'external'),
  (1, 'Re-Examination', 'REEXAM', 100, 35, 180, 'external')
ON CONFLICT DO NOTHING;

-- 2. Extend examination_subjects with credits for GPA/CGPA calculation
ALTER TABLE examination_subjects
  ADD COLUMN IF NOT EXISTS credits NUMERIC(4,2) NOT NULL DEFAULT 1.00;

-- 3. Immutable Grading Policy Versions (Reproducible historical results)
CREATE TABLE IF NOT EXISTS grading_policy_versions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  scheme_id UUID NOT NULL REFERENCES grading_schemes(id) ON DELETE CASCADE,
  version_number INTEGER NOT NULL DEFAULT 1,
  snapshot_json JSONB NOT NULL,
  created_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (scheme_id, version_number)
);

-- 4. Extend student_exam_results with GPA, CGPA, policy version snapshot & backlog count
ALTER TABLE student_exam_results
  ADD COLUMN IF NOT EXISTS gpa NUMERIC(4,2) DEFAULT 0,
  ADD COLUMN IF NOT EXISTS cgpa NUMERIC(4,2) DEFAULT 0,
  ADD COLUMN IF NOT EXISTS backlog_count INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS grading_policy_version_id UUID REFERENCES grading_policy_versions(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS grading_scheme_snapshot JSONB,
  ADD COLUMN IF NOT EXISTS result_lifecycle_status VARCHAR(40) DEFAULT 'CALCULATED';

-- 5. Controlled Marks Moderation Table (Immutable before/after audit trail)
CREATE TABLE IF NOT EXISTS examination_moderation (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  examination_id INTEGER NOT NULL REFERENCES examinations(id) ON DELETE CASCADE,
  examination_subject_id INTEGER REFERENCES examination_subjects(id) ON DELETE SET NULL,
  student_marks_id UUID NOT NULL REFERENCES student_marks(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES student_profiles(id) ON DELETE CASCADE,
  previous_marks NUMERIC(6,2) NOT NULL,
  recommended_marks NUMERIC(6,2) NOT NULL,
  final_marks NUMERIC(6,2),
  adjustment_delta NUMERIC(6,2) NOT NULL DEFAULT 0,
  reason TEXT NOT NULL,
  status VARCHAR(30) NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED')),
  requested_by UUID REFERENCES users(id) ON DELETE SET NULL,
  approved_by UUID REFERENCES users(id) ON DELETE SET NULL,
  approved_at TIMESTAMPTZ,
  reviewer_remarks TEXT,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_exam_moderation_exam_status ON examination_moderation(examination_id, status, created_at DESC);

-- 6. Supplementary Examination Registrations & Backlog Attempt History
CREATE TABLE IF NOT EXISTS supplementary_registrations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  original_examination_id INTEGER REFERENCES examinations(id) ON DELETE SET NULL,
  supplementary_examination_id INTEGER REFERENCES examinations(id) ON DELETE SET NULL,
  examination_subject_id INTEGER REFERENCES examination_subjects(id) ON DELETE SET NULL,
  subject_id INTEGER REFERENCES subjects(id) ON DELETE SET NULL,
  student_id UUID NOT NULL REFERENCES student_profiles(id) ON DELETE CASCADE,
  attempt_number INTEGER NOT NULL DEFAULT 1,
  previous_marks NUMERIC(6,2),
  new_marks NUMERIC(6,2),
  fee_amount NUMERIC(10,2) DEFAULT 0,
  payment_status VARCHAR(30) DEFAULT 'NOT_REQUIRED',
  registration_status VARCHAR(30) NOT NULL DEFAULT 'REGISTERED' CHECK (registration_status IN ('REGISTERED', 'APPROVED', 'APPEARED', 'CLEARED', 'FAILED', 'CANCELLED')),
  remarks TEXT,
  registered_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_supp_reg_student ON supplementary_registrations(student_id, registration_status);
CREATE INDEX IF NOT EXISTS idx_supp_reg_exam ON supplementary_registrations(supplementary_examination_id, subject_id);

-- 7. Examination Notifications Log (Deduplicated via event_key)
CREATE TABLE IF NOT EXISTS examination_notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  examination_id INTEGER REFERENCES examinations(id) ON DELETE SET NULL,
  recipient_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  recipient_email VARCHAR(255),
  recipient_role VARCHAR(40),
  notification_type VARCHAR(60) NOT NULL,
  event_key VARCHAR(200) UNIQUE,
  subject VARCHAR(255),
  message TEXT NOT NULL,
  delivery_channel VARCHAR(40) DEFAULT 'IN_APP_AND_EMAIL',
  delivery_status VARCHAR(30) DEFAULT 'SENT',
  error_message TEXT,
  sent_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_exam_notif_exam_created ON examination_notifications(examination_id, created_at DESC);

-- 8. Extend examination_settings for revaluation window, fee eligibility & homepage announcement control
ALTER TABLE examination_settings
  ADD COLUMN IF NOT EXISTS revaluation_window_days INTEGER DEFAULT 15,
  ADD COLUMN IF NOT EXISTS require_fee_clearance_for_hall_ticket BOOLEAN DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS auto_create_homepage_announcement BOOLEAN DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS notify_on_timetable_publish BOOLEAN DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS notify_on_result_publish BOOLEAN DEFAULT TRUE;
