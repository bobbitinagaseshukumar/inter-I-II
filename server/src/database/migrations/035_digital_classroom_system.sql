-- =====================================================================
-- MIGRATION 035: DIGITAL CLASSROOM, HOMEWORK, ASSIGNMENTS, STUDY MATERIALS,
-- PRACTICALS, PROJECTS, DOUBTS & CLASS ANNOUNCEMENTS (PROMPT 15)
-- Reuses & extends faculty_homework, student_homework_submissions,
-- academic_learning_materials, examination_documents, announcements,
-- file_metadata, academic_document_audit_logs
-- =====================================================================

-- 1. Configurable Resource Categories & Subject Units/Chapters (No Subject Master Duplication)
CREATE TABLE IF NOT EXISTS learning_resource_categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code VARCHAR(50) NOT NULL UNIQUE,
  name VARCHAR(120) NOT NULL,
  description TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

INSERT INTO learning_resource_categories (code, name, description) VALUES
  ('NOTES', 'Notes & Chapter Summaries', 'Structured subject and chapter notes'),
  ('TEXTBOOK', 'Textbook References', 'Core reference texts and e-chapters'),
  ('WORKSHEET', 'Worksheets & Practice Sets', 'Topic-wise practice problems and exercises'),
  ('REVISION', 'Revision Material & Formula Sheets', 'Quick exam revision summaries'),
  ('PRACTICAL', 'Practical Manuals & Lab Guides', 'Experiment procedures and safety sheets'),
  ('QUESTION_BANK', 'Question Bank & Important Questions', 'Curated unit-wise revision questions'),
  ('VIDEO', 'Video Learning Resources', 'Recorded lectures and lab demonstrations'),
  ('SLIDES', 'Lecture Presentations (PPT/PDF)', 'Classroom visual slide decks')
ON CONFLICT (code) DO NOTHING;

CREATE TABLE IF NOT EXISTS subject_units (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  subject_id INTEGER NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
  branch_id INTEGER REFERENCES branches(id) ON DELETE SET NULL,
  year_id INTEGER REFERENCES years(id) ON DELETE SET NULL,
  unit_number INTEGER NOT NULL DEFAULT 1,
  unit_title VARCHAR(180) NOT NULL,
  description TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (subject_id, unit_number, unit_title)
);

-- 2. Extend canonical faculty_homework for Assignments, Practicals, Late Rules & Versioning
DO $$
BEGIN
  ALTER TABLE faculty_homework DROP CONSTRAINT IF EXISTS faculty_homework_status_check;
  ALTER TABLE faculty_homework DROP CONSTRAINT IF EXISTS faculty_homework_homework_type_check;
  ALTER TABLE faculty_homework DROP CONSTRAINT IF EXISTS faculty_homework_submission_type_check;
EXCEPTION WHEN OTHERS THEN NULL;
END $$;

ALTER TABLE faculty_homework
  ADD COLUMN IF NOT EXISTS item_kind VARCHAR(30) NOT NULL DEFAULT 'homework', -- homework | assignment | practical
  ADD COLUMN IF NOT EXISTS learning_objectives TEXT,
  ADD COLUMN IF NOT EXISTS evaluation_criteria TEXT,
  ADD COLUMN IF NOT EXISTS allow_resubmission BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS max_resubmissions INTEGER NOT NULL DEFAULT 3,
  ADD COLUMN IF NOT EXISTS require_late_approval BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS late_penalty_percent NUMERIC(5,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS scheduled_publish_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS unit_id UUID REFERENCES subject_units(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS target_scope VARCHAR(30) NOT NULL DEFAULT 'section',
  ADD COLUMN IF NOT EXISTS version_number INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS cancelled_reason TEXT,
  ADD COLUMN IF NOT EXISTS experiment_number VARCHAR(40),
  ADD COLUMN IF NOT EXISTS materials_required TEXT,
  ADD COLUMN IF NOT EXISTS procedure_steps TEXT,
  ADD COLUMN IF NOT EXISTS allow_external_link BOOLEAN NOT NULL DEFAULT TRUE;

CREATE TABLE IF NOT EXISTS homework_targets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  homework_id UUID NOT NULL REFERENCES faculty_homework(id) ON DELETE CASCADE,
  section_id INTEGER REFERENCES sections(id) ON DELETE CASCADE,
  student_id UUID REFERENCES student_profiles(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_hw_targets_lookup ON homework_targets(homework_id, section_id, student_id);

CREATE TABLE IF NOT EXISTS homework_versions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  homework_id UUID NOT NULL REFERENCES faculty_homework(id) ON DELETE CASCADE,
  version_number INTEGER NOT NULL,
  previous_due_at DATE,
  new_due_at DATE,
  change_summary TEXT NOT NULL,
  snapshot_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  changed_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 3. Extend canonical student_homework_submissions for Enrollment, Resubmission & Evaluation History
ALTER TABLE student_homework_submissions
  ADD COLUMN IF NOT EXISTS enrollment_id INTEGER REFERENCES student_enrollments(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS attempt_number INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS submission_remarks TEXT,
  ADD COLUMN IF NOT EXISTS external_link_url TEXT,
  ADD COLUMN IF NOT EXISTS strengths TEXT,
  ADD COLUMN IF NOT EXISTS areas_for_improvement TEXT,
  ADD COLUMN IF NOT EXISTS correction_instructions TEXT,
  ADD COLUMN IF NOT EXISTS resubmission_required BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS late_penalty_applied NUMERIC(5,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS late_approved BOOLEAN NOT NULL DEFAULT FALSE;

CREATE TABLE IF NOT EXISTS homework_submission_versions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  submission_id UUID NOT NULL REFERENCES student_homework_submissions(id) ON DELETE CASCADE,
  attempt_number INTEGER NOT NULL,
  submission_text TEXT,
  external_link_url TEXT,
  files_snapshot JSONB NOT NULL DEFAULT '[]'::jsonb,
  is_late BOOLEAN NOT NULL DEFAULT FALSE,
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS homework_evaluation_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  submission_id UUID NOT NULL REFERENCES student_homework_submissions(id) ON DELETE CASCADE,
  marks_obtained NUMERIC(6,2),
  previous_marks NUMERIC(6,2),
  feedback TEXT,
  strengths TEXT,
  areas_for_improvement TEXT,
  resubmission_required BOOLEAN DEFAULT FALSE,
  evaluated_by UUID REFERENCES users(id) ON DELETE SET NULL,
  evaluated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 4. Extend canonical academic_learning_materials for Categories, Units, Videos & Versioning
ALTER TABLE academic_learning_materials
  ADD COLUMN IF NOT EXISTS category_id UUID REFERENCES learning_resource_categories(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS unit_id UUID REFERENCES subject_units(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS external_video_url TEXT,
  ADD COLUMN IF NOT EXISTS video_source_type VARCHAR(40),
  ADD COLUMN IF NOT EXISTS duration_seconds INTEGER,
  ADD COLUMN IF NOT EXISTS version_number INTEGER NOT NULL DEFAULT 1;

CREATE TABLE IF NOT EXISTS study_material_versions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  material_id UUID NOT NULL REFERENCES academic_learning_materials(id) ON DELETE CASCADE,
  version_number INTEGER NOT NULL,
  file_name VARCHAR(255),
  file_url TEXT,
  change_note TEXT,
  replaced_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 5. Extend examination_documents & announcements cleanly
ALTER TABLE examination_documents
  ADD COLUMN IF NOT EXISTS unit_id UUID REFERENCES subject_units(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS question_format VARCHAR(40), -- mcq | short_answer | long_answer | mixed
  ADD COLUMN IF NOT EXISTS is_revision_only BOOLEAN NOT NULL DEFAULT TRUE;

ALTER TABLE announcements
  ADD COLUMN IF NOT EXISTS section_id INTEGER REFERENCES sections(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS subject_id INTEGER REFERENCES subjects(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS priority VARCHAR(30) DEFAULT 'normal',
  ADD COLUMN IF NOT EXISTS publish_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP;

-- 6. Project Work, Project Groups & Milestones
CREATE TABLE IF NOT EXISTS project_work (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title VARCHAR(220) NOT NULL,
  description TEXT NOT NULL,
  subject_id INTEGER REFERENCES subjects(id) ON DELETE SET NULL,
  academic_year_id INTEGER REFERENCES academic_years(id) ON DELETE SET NULL,
  branch_id INTEGER REFERENCES branches(id) ON DELETE SET NULL,
  year_id INTEGER REFERENCES years(id) ON DELETE SET NULL,
  section_id INTEGER REFERENCES sections(id) ON DELETE SET NULL,
  project_type VARCHAR(40) NOT NULL DEFAULT 'group', -- individual | group
  start_date DATE NOT NULL DEFAULT CURRENT_DATE,
  due_date DATE NOT NULL,
  maximum_marks NUMERIC(6,2) DEFAULT 50,
  evaluation_criteria TEXT,
  faculty_id UUID REFERENCES faculty_profiles(id) ON DELETE SET NULL,
  status VARCHAR(30) NOT NULL DEFAULT 'published',
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS project_groups (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES project_work(id) ON DELETE CASCADE,
  group_name VARCHAR(120) NOT NULL,
  leader_student_id UUID REFERENCES student_profiles(id) ON DELETE SET NULL,
  submission_text TEXT,
  demo_link TEXT,
  report_url TEXT,
  source_archive_url TEXT,
  submitted_at TIMESTAMPTZ,
  marks_obtained NUMERIC(6,2),
  faculty_feedback TEXT,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS project_group_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id UUID NOT NULL REFERENCES project_groups(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES student_profiles(id) ON DELETE CASCADE,
  role_in_team VARCHAR(100) DEFAULT 'Member',
  UNIQUE (group_id, student_id)
);

CREATE TABLE IF NOT EXISTS project_milestones (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES project_work(id) ON DELETE CASCADE,
  milestone_title VARCHAR(160) NOT NULL,
  due_date DATE NOT NULL,
  weight_percent NUMERIC(5,2) DEFAULT 25
);

-- 7. Private Student Doubts & Questions (Scoped to Student + Assigned Faculty/Executive)
CREATE TABLE IF NOT EXISTS student_doubts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES student_profiles(id) ON DELETE CASCADE,
  academic_year_id INTEGER REFERENCES academic_years(id) ON DELETE SET NULL,
  section_id INTEGER REFERENCES sections(id) ON DELETE SET NULL,
  subject_id INTEGER NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
  topic VARCHAR(180),
  title VARCHAR(220) NOT NULL,
  description TEXT NOT NULL,
  attachment_url TEXT,
  status VARCHAR(30) NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN','ANSWERED','RESOLVED','REOPENED')),
  assigned_faculty_id UUID REFERENCES faculty_profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS student_doubt_responses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  doubt_id UUID NOT NULL REFERENCES student_doubts(id) ON DELETE CASCADE,
  responder_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  responder_role VARCHAR(40),
  message TEXT NOT NULL,
  attachment_url TEXT,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 8. Digital Classroom Governance Settings
CREATE TABLE IF NOT EXISTS digital_classroom_settings (
  institution_id INTEGER PRIMARY KEY DEFAULT 1,
  max_upload_mb INTEGER NOT NULL DEFAULT 25,
  allow_zip_uploads BOOLEAN NOT NULL DEFAULT TRUE,
  allow_external_video_urls BOOLEAN NOT NULL DEFAULT TRUE,
  parent_can_view_feedback BOOLEAN NOT NULL DEFAULT TRUE,
  parent_can_view_marks BOOLEAN NOT NULL DEFAULT TRUE,
  default_late_penalty_percent NUMERIC(5,2) NOT NULL DEFAULT 0,
  updated_by UUID REFERENCES users(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

INSERT INTO digital_classroom_settings (institution_id) VALUES (1) ON CONFLICT (institution_id) DO NOTHING;
