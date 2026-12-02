-- =====================================================================
-- MIGRATION 030: COMPLETE EXAMINATION AND MARKS MANAGEMENT SYSTEM (PROMPT 10)
-- Reuses canonical examinations, examination_subjects, examination_groups,
-- examination_registrations, hall_tickets, examination_halls, examination_attendance_*,
-- assessment_configs, assessment_sessions, student_marks, marks_submissions,
-- marks_correction_requests, marks_audit_logs, grade_scales, result_publications,
-- result_snapshots, college_settings, notifications, student_enrollments, faculty_profiles
-- =====================================================================

-- 1. Configurable Examination Categories
CREATE TABLE IF NOT EXISTS examination_categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  institution_id INTEGER DEFAULT 1,
  name VARCHAR(120) NOT NULL,
  code VARCHAR(50) NOT NULL,
  description TEXT,
  default_max_marks NUMERIC(6,2) NOT NULL DEFAULT 100,
  default_passing_marks NUMERIC(6,2) NOT NULL DEFAULT 35,
  default_duration_minutes INTEGER NOT NULL DEFAULT 180,
  category_type VARCHAR(40) NOT NULL DEFAULT 'theory', -- theory | internal | practical | external | combined
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_by UUID REFERENCES users(id) ON DELETE SET NULL,
  updated_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_exam_cat_code ON examination_categories(COALESCE(institution_id,1), UPPER(TRIM(code)));

INSERT INTO examination_categories (institution_id, name, code, default_max_marks, default_passing_marks, default_duration_minutes, category_type)
VALUES
  (1, 'Unit Test', 'UT', 25, 9, 60, 'internal'),
  (1, 'Mid Examination', 'MID', 50, 18, 120, 'theory'),
  (1, 'Final Examination', 'FINAL', 100, 35, 180, 'combined'),
  (1, 'Practical Examination', 'PRAC', 30, 11, 180, 'practical')
ON CONFLICT DO NOTHING;

-- 2. Grading Schemes (Multi-scheme support wrapping canonical grade_scales)
CREATE TABLE IF NOT EXISTS grading_schemes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  institution_id INTEGER DEFAULT 1,
  scheme_name VARCHAR(150) NOT NULL,
  description TEXT,
  pass_rule VARCHAR(40) NOT NULL DEFAULT 'ALL_SUBJECTS_PASS', -- ALL_SUBJECTS_PASS | OVERALL_PERCENTAGE
  overall_minimum_percentage NUMERIC(5,2) NOT NULL DEFAULT 35.00,
  distinction_percentage NUMERIC(5,2) NOT NULL DEFAULT 75.00,
  is_default BOOLEAN NOT NULL DEFAULT FALSE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

ALTER TABLE grade_scales
  ADD COLUMN IF NOT EXISTS scheme_id UUID REFERENCES grading_schemes(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS letter_grade VARCHAR(15);

-- Seed default grading scheme & boundaries if none exist
DO $$
DECLARE
  v_scheme_id UUID;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM grading_schemes WHERE is_active = TRUE) THEN
    INSERT INTO grading_schemes (institution_id, scheme_name, description, is_default, is_active)
    VALUES (1, 'Standard Institutional 7-Tier Percentage Scale', 'Default Intermediate grading scale', TRUE, TRUE)
    RETURNING id INTO v_scheme_id;

    INSERT INTO grade_scales (scheme_id, grade_name, letter_grade, minimum_percentage, maximum_percentage, grade_points, description, is_pass)
    VALUES
      (v_scheme_id, 'A+', 'A+', 90.00, 100.00, 10.0, 'Outstanding', TRUE),
      (v_scheme_id, 'A', 'A', 80.00, 89.99, 9.0, 'Excellent', TRUE),
      (v_scheme_id, 'B+', 'B+', 70.00, 79.99, 8.0, 'Very Good', TRUE),
      (v_scheme_id, 'B', 'B', 60.00, 69.99, 7.0, 'Good', TRUE),
      (v_scheme_id, 'C', 'C', 50.00, 59.99, 6.0, 'Above Average', TRUE),
      (v_scheme_id, 'D', 'D', 35.00, 49.99, 5.0, 'Pass', TRUE),
      (v_scheme_id, 'F', 'F', 0.00, 34.99, 0.0, 'Fail / Needs Improvement', FALSE);
  END IF;
END $$;

-- 3. Safely extend canonical examinations
ALTER TABLE examinations
  ADD COLUMN IF NOT EXISTS institution_id INTEGER DEFAULT 1,
  ADD COLUMN IF NOT EXISTS category_id UUID REFERENCES examination_categories(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS branch_id INTEGER REFERENCES branches(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS max_marks NUMERIC(6,2) DEFAULT 100,
  ADD COLUMN IF NOT EXISTS passing_marks NUMERIC(6,2) DEFAULT 35,
  ADD COLUMN IF NOT EXISTS theory_marks NUMERIC(6,2) DEFAULT 80,
  ADD COLUMN IF NOT EXISTS practical_marks NUMERIC(6,2) DEFAULT 0,
  ADD COLUMN IF NOT EXISTS internal_marks NUMERIC(6,2) DEFAULT 20,
  ADD COLUMN IF NOT EXISTS external_marks NUMERIC(6,2) DEFAULT 80,
  ADD COLUMN IF NOT EXISTS negative_marking_ratio NUMERIC(4,2) DEFAULT 0,
  ADD COLUMN IF NOT EXISTS grading_scheme_id UUID REFERENCES grading_schemes(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS require_attendance_eligibility BOOLEAN DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS min_attendance_percentage NUMERIC(5,2) DEFAULT 75.00,
  ADD COLUMN IF NOT EXISTS schedule_published BOOLEAN DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS results_published BOOLEAN DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS is_archived BOOLEAN DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS updated_by UUID REFERENCES users(id) ON DELETE SET NULL;

-- 4. Safely extend examination_subjects with component caps, faculty ownership & room links
ALTER TABLE examination_subjects
  ADD COLUMN IF NOT EXISTS faculty_id UUID REFERENCES faculty_profiles(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS examiner_id UUID REFERENCES faculty_profiles(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS classroom_id INTEGER REFERENCES classrooms(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS room_label VARCHAR(120),
  ADD COLUMN IF NOT EXISTS theory_max_marks NUMERIC(6,2) DEFAULT 80,
  ADD COLUMN IF NOT EXISTS practical_max_marks NUMERIC(6,2) DEFAULT 0,
  ADD COLUMN IF NOT EXISTS internal_max_marks NUMERIC(6,2) DEFAULT 20,
  ADD COLUMN IF NOT EXISTS external_max_marks NUMERIC(6,2) DEFAULT 80;

CREATE INDEX IF NOT EXISTS idx_exam_subj_exam ON examination_subjects(examination_id, branch_id, section_id);
CREATE INDEX IF NOT EXISTS idx_exam_subj_date ON examination_subjects(exam_date, start_time, end_time);

-- 5. Safely extend examination_registrations, hall_tickets, assessment_sessions & student_marks
ALTER TABLE examination_registrations
  ADD COLUMN IF NOT EXISTS enrollment_id INTEGER REFERENCES student_enrollments(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS attendance_percentage NUMERIC(5,2);

ALTER TABLE hall_tickets
  ADD COLUMN IF NOT EXISTS hall_ticket_number VARCHAR(60),
  ADD COLUMN IF NOT EXISTS enrollment_id INTEGER REFERENCES student_enrollments(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS qr_payload JSONB,
  ADD COLUMN IF NOT EXISTS pdf_snapshot JSONB,
  ADD COLUMN IF NOT EXISTS issued_by UUID REFERENCES users(id) ON DELETE SET NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uq_hall_ticket_no ON hall_tickets(hall_ticket_number) WHERE hall_ticket_number IS NOT NULL;

ALTER TABLE assessment_sessions
  ADD COLUMN IF NOT EXISTS examination_subject_id INTEGER REFERENCES examination_subjects(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS faculty_id UUID REFERENCES faculty_profiles(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS component_category VARCHAR(30) DEFAULT 'theory', -- combined | internal | external_theory | practical | viva
  ADD COLUMN IF NOT EXISTS maximum_marks NUMERIC(6,2) DEFAULT 100,
  ADD COLUMN IF NOT EXISTS minimum_passing_marks NUMERIC(6,2) DEFAULT 35,
  ADD COLUMN IF NOT EXISTS verified_by UUID REFERENCES users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS verified_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS approved_by UUID REFERENCES users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS approved_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS remarks TEXT;

ALTER TABLE student_marks
  ADD COLUMN IF NOT EXISTS examination_id INTEGER REFERENCES examinations(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS examination_subject_id INTEGER REFERENCES examination_subjects(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS enrollment_id INTEGER REFERENCES student_enrollments(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS internal_marks NUMERIC(6,2) DEFAULT 0,
  ADD COLUMN IF NOT EXISTS external_marks NUMERIC(6,2) DEFAULT 0,
  ADD COLUMN IF NOT EXISTS practical_marks NUMERIC(6,2) DEFAULT 0,
  ADD COLUMN IF NOT EXISTS viva_marks NUMERIC(6,2) DEFAULT 0,
  ADD COLUMN IF NOT EXISTS maximum_marks NUMERIC(6,2) DEFAULT 100,
  ADD COLUMN IF NOT EXISTS updated_by UUID REFERENCES users(id) ON DELETE SET NULL;

-- 6. Canonical Overall Calculated Exam Results (with Rank & Publication Lock)
CREATE TABLE IF NOT EXISTS student_exam_results (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  examination_id INTEGER NOT NULL REFERENCES examinations(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES student_profiles(id) ON DELETE CASCADE,
  enrollment_id INTEGER REFERENCES student_enrollments(id) ON DELETE SET NULL,
  academic_year_id INTEGER REFERENCES academic_years(id) ON DELETE SET NULL,
  branch_id INTEGER REFERENCES branches(id) ON DELETE SET NULL,
  year_id INTEGER REFERENCES years(id) ON DELETE SET NULL,
  section_id INTEGER REFERENCES sections(id) ON DELETE SET NULL,
  total_marks NUMERIC(8,2) NOT NULL DEFAULT 0,
  maximum_marks NUMERIC(8,2) NOT NULL DEFAULT 0,
  percentage NUMERIC(5,2) NOT NULL DEFAULT 0,
  grade VARCHAR(15),
  grade_points NUMERIC(4,2),
  subjects_passed INTEGER NOT NULL DEFAULT 0,
  subjects_failed INTEGER NOT NULL DEFAULT 0,
  subjects_incomplete INTEGER NOT NULL DEFAULT 0,
  result_status VARCHAR(30) NOT NULL DEFAULT 'INCOMPLETE', -- PASS | FAIL | INCOMPLETE | WITHHELD
  subject_breakdown_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  missing_components_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  rank_college INTEGER,
  rank_branch INTEGER,
  rank_section INTEGER,
  is_published BOOLEAN NOT NULL DEFAULT FALSE,
  published_at TIMESTAMPTZ,
  published_by UUID REFERENCES users(id) ON DELETE SET NULL,
  calculated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (examination_id, student_id)
);
CREATE INDEX IF NOT EXISTS idx_stu_exam_res_exam ON student_exam_results(examination_id, is_published, result_status);

-- 7. Report Card Records
CREATE TABLE IF NOT EXISTS report_card_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  examination_id INTEGER NOT NULL REFERENCES examinations(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES student_profiles(id) ON DELETE CASCADE,
  result_id UUID REFERENCES student_exam_results(id) ON DELETE SET NULL,
  report_card_number VARCHAR(80) NOT NULL UNIQUE,
  attendance_percentage NUMERIC(5,2),
  snapshot_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  generated_by UUID REFERENCES users(id) ON DELETE SET NULL,
  generated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (examination_id, student_id)
);

-- 8. Revaluation & Retotalling Requests (Integrates optionally with Fees)
CREATE TABLE IF NOT EXISTS revaluation_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  examination_id INTEGER NOT NULL REFERENCES examinations(id) ON DELETE CASCADE,
  examination_subject_id INTEGER REFERENCES examination_subjects(id) ON DELETE SET NULL,
  student_marks_id UUID REFERENCES student_marks(id) ON DELETE SET NULL,
  student_id UUID NOT NULL REFERENCES student_profiles(id) ON DELETE CASCADE,
  request_type VARCHAR(30) NOT NULL DEFAULT 'revaluation', -- retotalling | revaluation | answer_script_review
  reason TEXT NOT NULL,
  supporting_doc_url TEXT,
  previous_marks NUMERIC(6,2),
  revised_marks NUMERIC(6,2),
  fee_amount NUMERIC(10,2) DEFAULT 0,
  fee_ledger_id UUID,
  status VARCHAR(30) NOT NULL DEFAULT 'PENDING', -- PENDING | APPROVED | COMPLETED | REJECTED
  reviewed_by UUID REFERENCES users(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  reviewer_remarks TEXT,
  approved_by UUID REFERENCES users(id) ON DELETE SET NULL,
  approved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_reval_exam_status ON revaluation_requests(examination_id, status);

-- 9. Institutional Examination Settings
CREATE TABLE IF NOT EXISTS examination_settings (
  institution_id INTEGER PRIMARY KEY DEFAULT 1,
  require_attendance_for_hall_ticket BOOLEAN DEFAULT TRUE,
  default_min_attendance_percentage NUMERIC(5,2) DEFAULT 75.00,
  require_all_subjects_pass BOOLEAN DEFAULT TRUE,
  enable_revaluation BOOLEAN DEFAULT TRUE,
  revaluation_fee_amount NUMERIC(10,2) DEFAULT 250.00,
  tie_handling_rule VARCHAR(30) DEFAULT 'DENSE_RANK', -- DENSE_RANK | STANDARD_RANK
  hide_public_ranks BOOLEAN DEFAULT FALSE,
  rounding_mode VARCHAR(20) DEFAULT 'HALF_UP',
  updated_by UUID REFERENCES users(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);
INSERT INTO examination_settings (institution_id) VALUES (1) ON CONFLICT (institution_id) DO NOTHING;

-- 10. Examination Audit Logs
CREATE TABLE IF NOT EXISTS examination_audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  examination_id INTEGER REFERENCES examinations(id) ON DELETE SET NULL,
  actor_id UUID REFERENCES users(id) ON DELETE SET NULL,
  actor_role VARCHAR(40),
  action VARCHAR(80) NOT NULL,
  entity_type VARCHAR(60),
  entity_id VARCHAR(120),
  details_json JSONB,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_exam_audit_exam ON examination_audit_logs(examination_id, created_at DESC);
