-- =====================================================================
-- MODULE 13: ADVANCED AUTOMATIC TIMETABLE GENERATION, WORKING PERIODS,
--            ACADEMIC DOCUMENTS, DIGITAL ANSWER SHEETS, QUESTION PAPERS,
--            FACULTY HOMEWORK, AND STUDENT LEARNING REPOSITORY
-- TARGET: SUPABASE POSTGRESQL / POSTGRES
-- VERSION: 1.0.0
-- =====================================================================

-- 1. COLLEGE WORKING TIME & PERIOD MASTER CONFIGURATION
CREATE TABLE IF NOT EXISTS timetable_working_settings (
    id SERIAL PRIMARY KEY,
    academic_year_id INT REFERENCES academic_years(id) ON DELETE CASCADE,
    opening_time TIME NOT NULL DEFAULT '09:00:00',
    closing_time TIME NOT NULL DEFAULT '16:00:00',
    working_days INT[] DEFAULT '{1,2,3,4,5,6}', -- 1: Mon .. 6: Sat
    weekly_holidays INT[] DEFAULT '{7}',
    periods_per_day INT DEFAULT 7,
    period_duration_mins INT DEFAULT 45,
    short_break_duration_mins INT DEFAULT 15,
    lunch_break_duration_mins INT DEFAULT 45,
    afternoon_break_duration_mins INT DEFAULT 15,
    assembly_duration_mins INT DEFAULT 15,
    practical_duration_mins INT DEFAULT 90,
    special_activity_duration_mins INT DEFAULT 45,
    study_hour_duration_mins INT DEFAULT 45,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 2. SUBJECT PERIOD REQUIREMENTS & FACULTY WORKLOAD CONSTRAINTS
CREATE TABLE IF NOT EXISTS timetable_subject_requirements (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    academic_year_id INT NOT NULL REFERENCES academic_years(id) ON DELETE CASCADE,
    branch_id INT NOT NULL REFERENCES branches(id) ON DELETE CASCADE,
    year_id INT NOT NULL REFERENCES years(id) ON DELETE CASCADE,
    section_id INT NOT NULL REFERENCES sections(id) ON DELETE CASCADE,
    subject_id INT NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
    faculty_id UUID NOT NULL REFERENCES faculty_profiles(id) ON DELETE CASCADE,
    weekly_period_count INT NOT NULL DEFAULT 5,
    max_periods_per_day INT DEFAULT 2,
    min_periods_per_day INT DEFAULT 1,
    requires_consecutive_periods BOOLEAN DEFAULT FALSE,
    practical_required BOOLEAN DEFAULT FALSE,
    lab_id INT REFERENCES labs(id) ON DELETE SET NULL,
    classroom_id INT REFERENCES classrooms(id) ON DELETE SET NULL,
    preferred_slots JSONB DEFAULT '[]'::jsonb,
    restricted_slots JSONB DEFAULT '[]'::jsonb,
    priority INT DEFAULT 1,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(academic_year_id, section_id, subject_id, faculty_id)
);

-- 3. AUTOMATIC TIMETABLE GENERATION JOBS
CREATE TABLE IF NOT EXISTS timetable_generation_jobs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    academic_year_id INT REFERENCES academic_years(id) ON DELETE CASCADE,
    branch_id INT REFERENCES branches(id) ON DELETE SET NULL,
    year_id INT REFERENCES years(id) ON DELETE SET NULL,
    status VARCHAR(50) DEFAULT 'draft' CHECK (status IN ('draft', 'generating', 'generated', 'needs_correction', 'submitted_for_approval', 'approved', 'published', 'scheduled', 'archived', 'failed')),
    input_configuration JSONB NOT NULL DEFAULT '{}'::jsonb,
    algorithm_version VARCHAR(50) DEFAULT 'constraint_satisfaction_v2',
    total_required_periods INT DEFAULT 0,
    total_scheduled_periods INT DEFAULT 0,
    unscheduled_periods_count INT DEFAULT 0,
    conflict_count INT DEFAULT 0,
    generation_started_at TIMESTAMPTZ,
    generation_completed_at TIMESTAMPTZ,
    requested_by UUID REFERENCES users(id) ON DELETE SET NULL,
    result_summary JSONB DEFAULT '{}'::jsonb,
    error_summary TEXT,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 4. TIMETABLE GENERATION CONFLICTS (Hard & Soft Violations)
CREATE TABLE IF NOT EXISTS timetable_generation_conflicts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    generation_job_id UUID NOT NULL REFERENCES timetable_generation_jobs(id) ON DELETE CASCADE,
    conflict_type VARCHAR(100) NOT NULL,
    severity VARCHAR(30) DEFAULT 'hard' CHECK (severity IN ('hard', 'soft', 'warning')),
    section_id INT REFERENCES sections(id) ON DELETE SET NULL,
    faculty_id UUID REFERENCES faculty_profiles(id) ON DELETE SET NULL,
    subject_id INT REFERENCES subjects(id) ON DELETE SET NULL,
    classroom_id INT REFERENCES classrooms(id) ON DELETE SET NULL,
    lab_id INT REFERENCES labs(id) ON DELETE SET NULL,
    affected_day INT,
    affected_period INT,
    description TEXT NOT NULL,
    suggested_resolution TEXT,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 5. TIMETABLE GENERATION UNSCHEDULED SLOTS
CREATE TABLE IF NOT EXISTS timetable_generation_unscheduled (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    generation_job_id UUID NOT NULL REFERENCES timetable_generation_jobs(id) ON DELETE CASCADE,
    section_id INT REFERENCES sections(id) ON DELETE CASCADE,
    subject_id INT REFERENCES subjects(id) ON DELETE CASCADE,
    faculty_id UUID REFERENCES faculty_profiles(id) ON DELETE CASCADE,
    required_periods INT NOT NULL,
    scheduled_periods INT NOT NULL DEFAULT 0,
    remaining_periods INT NOT NULL,
    reason TEXT NOT NULL,
    suggested_action TEXT,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 6. TIMETABLE VERSIONS & HISTORICAL SNAPSHOTS
CREATE TABLE IF NOT EXISTS timetable_versions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    timetable_config_id UUID NOT NULL REFERENCES timetable_configs(id) ON DELETE CASCADE,
    version_number INT NOT NULL DEFAULT 1,
    status VARCHAR(50) DEFAULT 'published' CHECK (status IN ('draft', 'submitted_for_approval', 'approved', 'published', 'scheduled', 'archived')),
    change_reason TEXT,
    created_by UUID REFERENCES users(id) ON DELETE SET NULL,
    approved_by UUID REFERENCES users(id) ON DELETE SET NULL,
    published_at TIMESTAMPTZ,
    snapshot_data JSONB NOT NULL DEFAULT '[]'::jsonb,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 7. TIMETABLE MANUAL DRAG & DROP CHANGE LOGS
CREATE TABLE IF NOT EXISTS timetable_manual_changes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    timetable_config_id UUID REFERENCES timetable_configs(id) ON DELETE CASCADE,
    schedule_entry_id UUID REFERENCES timetable_schedule_entries(id) ON DELETE SET NULL,
    previous_values JSONB,
    new_values JSONB,
    change_reason TEXT,
    changed_by UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 8. DIGITAL ANSWER SHEETS & EVALUATED DOCUMENTS
CREATE TABLE IF NOT EXISTS academic_answer_sheets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id UUID REFERENCES student_profiles(id) ON DELETE CASCADE,
    student_admission_no VARCHAR(100) NOT NULL,
    student_roll_no VARCHAR(100),
    student_name VARCHAR(255) NOT NULL,
    examination_id INT REFERENCES examinations(id) ON DELETE SET NULL,
    assessment_id VARCHAR(100),
    examination_name VARCHAR(255) NOT NULL,
    subject_id INT REFERENCES subjects(id) ON DELETE SET NULL,
    subject_name VARCHAR(255) NOT NULL,
    branch_id INT REFERENCES branches(id) ON DELETE SET NULL,
    year_id INT REFERENCES years(id) ON DELETE SET NULL,
    section_id INT REFERENCES sections(id) ON DELETE SET NULL,
    academic_year_id INT REFERENCES academic_years(id) ON DELETE SET NULL,
    faculty_id UUID REFERENCES faculty_profiles(id) ON DELETE SET NULL,
    faculty_name VARCHAR(255),
    storage_bucket VARCHAR(100) DEFAULT 'answer-sheets',
    storage_path TEXT NOT NULL,
    file_url TEXT NOT NULL,
    file_name VARCHAR(255) NOT NULL,
    file_type VARCHAR(50) NOT NULL,
    file_size INT NOT NULL,
    document_type VARCHAR(100) DEFAULT 'internal_exam',
    document_status VARCHAR(50) DEFAULT 'pending_review' CHECK (document_status IN ('draft', 'uploaded', 'processing', 'pending_review', 'verified', 'approved', 'published', 'rejected', 'archived')),
    obtained_marks NUMERIC(6, 2),
    maximum_marks NUMERIC(6, 2),
    remarks TEXT,
    evaluated_at DATE,
    approved_by UUID REFERENCES users(id) ON DELETE SET NULL,
    approved_at TIMESTAMPTZ,
    published_at TIMESTAMPTZ,
    deleted_at TIMESTAMPTZ,
    deleted_by UUID REFERENCES users(id) ON DELETE SET NULL,
    deletion_reason TEXT,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 9. ANSWER SHEET BULK UPLOAD BATCHES
CREATE TABLE IF NOT EXISTS answer_sheet_upload_batches (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    uploaded_by UUID REFERENCES users(id) ON DELETE SET NULL,
    examination_name VARCHAR(255) NOT NULL,
    subject_name VARCHAR(255) NOT NULL,
    branch_id INT,
    year_id INT,
    section_id INT,
    total_files INT DEFAULT 0,
    successful_files INT DEFAULT 0,
    failed_files INT DEFAULT 0,
    status VARCHAR(50) DEFAULT 'completed',
    batch_metadata JSONB DEFAULT '[]'::jsonb,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 10. ANSWER SHEET REVIEW HISTORY & AUDIT TRAIL
CREATE TABLE IF NOT EXISTS answer_sheet_review_history (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    answer_sheet_id UUID NOT NULL REFERENCES academic_answer_sheets(id) ON DELETE CASCADE,
    action VARCHAR(50) NOT NULL,
    previous_status VARCHAR(50),
    new_status VARCHAR(50),
    comments TEXT,
    performed_by UUID REFERENCES users(id) ON DELETE SET NULL,
    performed_by_name VARCHAR(255),
    performed_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 11. QUESTION PAPER REPOSITORY & OFFICIAL ANSWER KEYS
CREATE TABLE IF NOT EXISTS examination_documents (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title VARCHAR(255) NOT NULL,
    document_type VARCHAR(100) NOT NULL, -- 'previous_year', 'unit_test', 'monthly_test', 'internal_exam', 'midterm', 'model_exam', 'practical_paper', 'revision_paper', 'sample_paper', 'mock_exam', 'official_answer_key', 'worked_solution', 'model_answers', 'important_questions'
    examination_id INT REFERENCES examinations(id) ON DELETE SET NULL,
    subject_id INT REFERENCES subjects(id) ON DELETE SET NULL,
    subject_name VARCHAR(255) NOT NULL,
    branch_id INT REFERENCES branches(id) ON DELETE SET NULL,
    year_id INT REFERENCES years(id) ON DELETE SET NULL,
    academic_year_id INT REFERENCES academic_years(id) ON DELETE SET NULL,
    uploaded_by UUID REFERENCES users(id) ON DELETE SET NULL,
    uploaded_by_name VARCHAR(255),
    storage_bucket VARCHAR(100) DEFAULT 'examination-documents',
    storage_path TEXT NOT NULL,
    file_url TEXT NOT NULL,
    file_name VARCHAR(255) NOT NULL,
    mime_type VARCHAR(100) NOT NULL,
    file_size INT NOT NULL,
    description TEXT,
    tags TEXT[] DEFAULT '{}',
    visibility VARCHAR(50) DEFAULT 'students_after_exam' CHECK (visibility IN ('admin_only', 'faculty_only', 'selected_faculty', 'students_after_exam', 'students_immediate', 'public_approved')),
    release_at TIMESTAMPTZ,
    expiration_at TIMESTAMPTZ,
    status VARCHAR(50) DEFAULT 'draft' CHECK (status IN ('draft', 'pending_review', 'approved', 'published', 'scheduled', 'rejected', 'archived')),
    approved_by UUID REFERENCES users(id) ON DELETE SET NULL,
    approved_at TIMESTAMPTZ,
    published_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 12. FACULTY HOMEWORK & ASSIGNMENTS
CREATE TABLE IF NOT EXISTS faculty_homework (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title VARCHAR(255) NOT NULL,
    description TEXT NOT NULL,
    instructions TEXT,
    subject_id INT REFERENCES subjects(id) ON DELETE SET NULL,
    subject_name VARCHAR(255) NOT NULL,
    branch_id INT REFERENCES branches(id) ON DELETE SET NULL,
    year_id INT REFERENCES years(id) ON DELETE SET NULL,
    section_id INT REFERENCES sections(id) ON DELETE SET NULL,
    section_name VARCHAR(100),
    academic_year_id INT REFERENCES academic_years(id) ON DELETE SET NULL,
    faculty_id UUID REFERENCES faculty_profiles(id) ON DELETE SET NULL,
    faculty_name VARCHAR(255),
    homework_type VARCHAR(100) DEFAULT 'written' CHECK (homework_type IN ('written', 'reading', 'practical', 'lab_record', 'project', 'worksheet', 'revision', 'research', 'online', 'other')),
    assigned_at DATE NOT NULL DEFAULT CURRENT_DATE,
    due_at DATE NOT NULL,
    due_time TIME DEFAULT '23:59:00',
    priority VARCHAR(30) DEFAULT 'normal' CHECK (priority IN ('normal', 'high', 'urgent')),
    maximum_marks NUMERIC(6, 2),
    allow_late_submission BOOLEAN DEFAULT TRUE,
    submission_type VARCHAR(50) DEFAULT 'file' CHECK (submission_type IN ('file', 'text', 'both')),
    allowed_file_types TEXT[] DEFAULT '{"pdf","doc","docx","png","jpg","jpeg"}',
    max_file_size_mb INT DEFAULT 25,
    status VARCHAR(50) DEFAULT 'published' CHECK (status IN ('draft', 'published', 'closed', 'archived')),
    published_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 13. FACULTY HOMEWORK ATTACHMENTS
CREATE TABLE IF NOT EXISTS faculty_homework_attachments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    homework_id UUID NOT NULL REFERENCES faculty_homework(id) ON DELETE CASCADE,
    file_name VARCHAR(255) NOT NULL,
    file_type VARCHAR(100) NOT NULL,
    file_size INT NOT NULL,
    storage_bucket VARCHAR(100) DEFAULT 'homework-attachments',
    storage_path TEXT NOT NULL,
    file_url TEXT NOT NULL,
    uploaded_by UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 14. STUDENT HOMEWORK SUBMISSIONS
CREATE TABLE IF NOT EXISTS student_homework_submissions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    homework_id UUID NOT NULL REFERENCES faculty_homework(id) ON DELETE CASCADE,
    student_id UUID REFERENCES student_profiles(id) ON DELETE CASCADE,
    student_admission_no VARCHAR(100) NOT NULL,
    student_roll_no VARCHAR(100),
    student_name VARCHAR(255) NOT NULL,
    submission_text TEXT,
    submission_status VARCHAR(50) DEFAULT 'submitted' CHECK (submission_status IN ('not_submitted', 'submitted', 'late_submitted', 'under_review', 'evaluated', 'returned', 'resubmission_required', 'closed')),
    submitted_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    is_late BOOLEAN DEFAULT FALSE,
    evaluated_by UUID REFERENCES faculty_profiles(id) ON DELETE SET NULL,
    evaluated_by_name VARCHAR(255),
    evaluated_at TIMESTAMPTZ,
    marks_obtained NUMERIC(6, 2),
    feedback TEXT,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(homework_id, student_id)
);

-- 15. STUDENT HOMEWORK SUBMISSION FILES
CREATE TABLE IF NOT EXISTS student_homework_submission_files (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    submission_id UUID NOT NULL REFERENCES student_homework_submissions(id) ON DELETE CASCADE,
    file_name VARCHAR(255) NOT NULL,
    file_type VARCHAR(100) NOT NULL,
    file_size INT NOT NULL,
    storage_bucket VARCHAR(100) DEFAULT 'homework-submissions',
    storage_path TEXT NOT NULL,
    file_url TEXT NOT NULL,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 16. DIGITAL STUDY MATERIALS, SUBJECT NOTES & CLASSROOM REPOSITORY
CREATE TABLE IF NOT EXISTS academic_learning_materials (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title VARCHAR(255) NOT NULL,
    description TEXT,
    material_type VARCHAR(100) NOT NULL, -- 'subject_notes', 'chapter_notes', 'pdf', 'presentation', 'lecture_slides', 'reference_book', 'worksheet', 'practice_paper', 'previous_exam_paper', 'video_lecture', 'recorded_class', 'audio_explanation', 'diagram', 'practical_manual', 'lab_instructions', 'syllabus_doc'
    subject_id INT REFERENCES subjects(id) ON DELETE SET NULL,
    subject_name VARCHAR(255) NOT NULL,
    branch_id INT REFERENCES branches(id) ON DELETE SET NULL,
    year_id INT REFERENCES years(id) ON DELETE SET NULL,
    section_id INT REFERENCES sections(id) ON DELETE SET NULL,
    academic_year_id INT REFERENCES academic_years(id) ON DELETE SET NULL,
    chapter VARCHAR(150),
    topic VARCHAR(200),
    faculty_id UUID REFERENCES faculty_profiles(id) ON DELETE SET NULL,
    faculty_name VARCHAR(255),
    storage_bucket VARCHAR(100) DEFAULT 'study-materials',
    storage_path TEXT NOT NULL,
    file_url TEXT NOT NULL,
    file_name VARCHAR(255) NOT NULL,
    file_size INT NOT NULL,
    mime_type VARCHAR(100) NOT NULL,
    visibility VARCHAR(50) DEFAULT 'assigned_sections' CHECK (visibility IN ('all_sections', 'assigned_sections', 'faculty_only')),
    download_allowed BOOLEAN DEFAULT TRUE,
    publish_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    expires_at TIMESTAMPTZ,
    status VARCHAR(50) DEFAULT 'published' CHECK (status IN ('draft', 'pending_approval', 'published', 'archived')),
    approved_by UUID REFERENCES users(id) ON DELETE SET NULL,
    published_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 17. LEARNING MATERIAL BOOKMARKS
CREATE TABLE IF NOT EXISTS learning_material_bookmarks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id UUID REFERENCES student_profiles(id) ON DELETE CASCADE,
    material_id UUID REFERENCES academic_learning_materials(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(student_id, material_id)
);

-- 18. ACADEMIC DOCUMENT AUDIT LOGS
CREATE TABLE IF NOT EXISTS academic_document_audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    document_type VARCHAR(50) NOT NULL, -- 'answer_sheet', 'question_paper', 'homework', 'submission', 'study_material'
    document_id UUID NOT NULL,
    action VARCHAR(50) NOT NULL, -- 'UPLOADED', 'APPROVED', 'REJECTED', 'PUBLISHED', 'UNPUBLISHED', 'ARCHIVED', 'DELETED', 'DOWNLOADED', 'VIEWED'
    user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    user_role VARCHAR(50),
    user_name VARCHAR(255),
    reason TEXT,
    ip_address VARCHAR(100),
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- =====================================================================
-- PERFORMANCE INDEXES
-- =====================================================================
CREATE INDEX IF NOT EXISTS idx_req_sec_subj ON timetable_subject_requirements(section_id, subject_id);
CREATE INDEX IF NOT EXISTS idx_req_faculty ON timetable_subject_requirements(faculty_id);
CREATE INDEX IF NOT EXISTS idx_gen_job_status ON timetable_generation_jobs(status);
CREATE INDEX IF NOT EXISTS idx_ans_student ON academic_answer_sheets(student_id);
CREATE INDEX IF NOT EXISTS idx_ans_exam_sec ON academic_answer_sheets(examination_name, section_id);
CREATE INDEX IF NOT EXISTS idx_ans_status ON academic_answer_sheets(document_status);
CREATE INDEX IF NOT EXISTS idx_exam_doc_type ON examination_documents(document_type, status);
CREATE INDEX IF NOT EXISTS idx_hw_sec_subj ON faculty_homework(section_id, subject_id, status);
CREATE INDEX IF NOT EXISTS idx_subm_hw_student ON student_homework_submissions(homework_id, student_id);
CREATE INDEX IF NOT EXISTS idx_mat_sec_subj ON academic_learning_materials(section_id, subject_id, status);
