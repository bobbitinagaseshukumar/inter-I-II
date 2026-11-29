-- =====================================================================
-- MODULE 03: STUDENT MARKS ENTRY & ACADEMIC PERFORMANCE SYSTEM
-- MIGRATION: 004_marks_management_schema.sql
-- TARGET: SUPABASE POSTGRESQL
-- =====================================================================

-- 1. Assessment Configurations (Curriculum structure, max/passing marks, weightages)
CREATE TABLE IF NOT EXISTS assessment_configs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    academic_year_id INT NOT NULL REFERENCES academic_years(id) ON DELETE CASCADE,
    branch_id INT NOT NULL REFERENCES branches(id) ON DELETE CASCADE,
    year_id INT NOT NULL REFERENCES years(id) ON DELETE CASCADE,
    section_id INT REFERENCES sections(id) ON DELETE SET NULL,
    subject_id INT NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
    assessment_name VARCHAR(150) NOT NULL, -- e.g. 'Unit Test 1', 'Midterm Theory', 'Practical Lab', 'Project Work'
    assessment_type VARCHAR(50) NOT NULL CHECK (assessment_type IN ('unit_test', 'assignment', 'midterm', 'final_theory', 'practical', 'project', 'viva', 'internal')),
    maximum_marks NUMERIC(5,2) NOT NULL DEFAULT 100.00,
    minimum_passing_marks NUMERIC(5,2) NOT NULL DEFAULT 35.00,
    weightage NUMERIC(5,2) NOT NULL DEFAULT 100.00,
    is_compulsory BOOLEAN NOT NULL DEFAULT TRUE,
    contributes_to_final BOOLEAN NOT NULL DEFAULT TRUE,
    allow_decimal BOOLEAN NOT NULL DEFAULT FALSE,
    allow_negative BOOLEAN NOT NULL DEFAULT FALSE,
    status VARCHAR(30) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'draft', 'archived')),
    created_by UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT check_marks_range CHECK (maximum_marks > 0 AND minimum_passing_marks >= 0 AND minimum_passing_marks <= maximum_marks)
);

-- 2. Assessment Sessions (Specific instances where marks are recorded for a cohort)
CREATE TABLE IF NOT EXISTS assessment_sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    assessment_config_id UUID NOT NULL REFERENCES assessment_configs(id) ON DELETE CASCADE,
    examination_id INT REFERENCES examinations(id) ON DELETE SET NULL,
    academic_year_id INT NOT NULL REFERENCES academic_years(id) ON DELETE CASCADE,
    subject_id INT NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
    branch_id INT NOT NULL REFERENCES branches(id) ON DELETE CASCADE,
    year_id INT NOT NULL REFERENCES years(id) ON DELETE CASCADE,
    section_id INT REFERENCES sections(id) ON DELETE SET NULL,
    assessment_date DATE NOT NULL DEFAULT CURRENT_DATE,
    entry_deadline DATE,
    status VARCHAR(30) NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'submitted', 'verified', 'approved', 'rejected', 'published', 'locked')),
    created_by UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 3. Student Marks Records (Individual marks for each student per assessment session)
CREATE TABLE IF NOT EXISTS student_marks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    assessment_session_id UUID NOT NULL REFERENCES assessment_sessions(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES student_profiles(id) ON DELETE CASCADE,
    marks_obtained NUMERIC(5,2), -- NULL if absent or exempted
    marks_status VARCHAR(30) NOT NULL DEFAULT 'present' CHECK (marks_status IN ('present', 'absent', 'medical_exemption', 'official_exemption', 'withheld', 'not_applicable', 'pending')),
    remarks TEXT,
    entered_by UUID REFERENCES users(id) ON DELETE SET NULL,
    entered_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(assessment_session_id, student_id)
);

-- 4. Marks Submissions & Verification Lifecycle
CREATE TABLE IF NOT EXISTS marks_submissions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    assessment_session_id UUID NOT NULL REFERENCES assessment_sessions(id) ON DELETE CASCADE,
    submitted_by UUID REFERENCES users(id) ON DELETE SET NULL,
    submitted_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    submission_status VARCHAR(30) NOT NULL DEFAULT 'submitted' CHECK (submission_status IN ('draft', 'submitted', 'returned', 'approved', 'rejected')),
    verification_status VARCHAR(30) NOT NULL DEFAULT 'pending' CHECK (verification_status IN ('pending', 'verified', 'rejected')),
    verified_by UUID REFERENCES users(id) ON DELETE SET NULL,
    verified_at TIMESTAMPTZ,
    verification_remarks TEXT
);

-- 5. Marks Correction Requests (Audit-protected discrepancy adjustments)
CREATE TABLE IF NOT EXISTS marks_correction_requests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_marks_id UUID NOT NULL REFERENCES student_marks(id) ON DELETE CASCADE,
    old_marks NUMERIC(5,2),
    requested_marks NUMERIC(5,2),
    old_status VARCHAR(30),
    requested_status VARCHAR(30),
    reason TEXT NOT NULL,
    evidence_url TEXT,
    status VARCHAR(30) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'cancelled')),
    requested_by UUID REFERENCES users(id) ON DELETE SET NULL,
    reviewed_by UUID REFERENCES users(id) ON DELETE SET NULL,
    reviewed_at TIMESTAMPTZ,
    review_remarks TEXT,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 6. Configurable Grade Scales (A+, A, B+, B, C, D, F with percentage boundaries)
CREATE TABLE IF NOT EXISTS grade_scales (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    academic_year_id INT REFERENCES academic_years(id) ON DELETE CASCADE,
    grade_name VARCHAR(10) NOT NULL,
    minimum_percentage NUMERIC(5,2) NOT NULL,
    maximum_percentage NUMERIC(5,2) NOT NULL,
    grade_points NUMERIC(3,1) DEFAULT 0.0,
    description VARCHAR(100),
    is_pass BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT check_percentage_bounds CHECK (maximum_percentage >= minimum_percentage AND minimum_percentage >= 0 AND maximum_percentage <= 100)
);

-- 7. Result Publications (Controlled official release of results)
CREATE TABLE IF NOT EXISTS result_publications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    academic_year_id INT NOT NULL REFERENCES academic_years(id) ON DELETE CASCADE,
    assessment_session_id UUID REFERENCES assessment_sessions(id) ON DELETE CASCADE,
    published_by UUID REFERENCES users(id) ON DELETE SET NULL,
    published_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    publication_status VARCHAR(30) NOT NULL DEFAULT 'published' CHECK (publication_status IN ('published', 'locked', 'reopened', 'archived')),
    version_number INT NOT NULL DEFAULT 1
);

-- 8. Result Snapshots (Pre-calculated aggregate scores for fast student/parent queries)
CREATE TABLE IF NOT EXISTS result_snapshots (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id UUID NOT NULL REFERENCES student_profiles(id) ON DELETE CASCADE,
    academic_year_id INT NOT NULL REFERENCES academic_years(id) ON DELETE CASCADE,
    assessment_session_id UUID REFERENCES assessment_sessions(id) ON DELETE CASCADE,
    total_marks NUMERIC(6,2) NOT NULL,
    maximum_marks NUMERIC(6,2) NOT NULL,
    percentage NUMERIC(5,2) NOT NULL,
    grade VARCHAR(10),
    result_status VARCHAR(30) NOT NULL DEFAULT 'pass' CHECK (result_status IN ('pass', 'fail', 'withheld', 'promoted')),
    calculated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(student_id, assessment_session_id)
);

-- 9. Marks Audit Logs (Complete immutable change history)
CREATE TABLE IF NOT EXISTS marks_audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_marks_id UUID REFERENCES student_marks(id) ON DELETE SET NULL,
    assessment_session_id UUID REFERENCES assessment_sessions(id) ON DELETE SET NULL,
    action VARCHAR(50) NOT NULL CHECK (action IN ('created', 'updated', 'corrected', 'deleted', 'bulk_imported', 'approved', 'published')),
    previous_values JSONB,
    new_values JSONB,
    changed_by UUID REFERENCES users(id) ON DELETE SET NULL,
    reason TEXT,
    changed_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 10. Marks Import Jobs Tracking
CREATE TABLE IF NOT EXISTS marks_import_jobs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    uploaded_by UUID REFERENCES users(id) ON DELETE SET NULL,
    file_path TEXT,
    assessment_session_id UUID REFERENCES assessment_sessions(id) ON DELETE CASCADE,
    total_rows INT NOT NULL DEFAULT 0,
    valid_rows INT NOT NULL DEFAULT 0,
    invalid_rows INT NOT NULL DEFAULT 0,
    import_status VARCHAR(30) NOT NULL DEFAULT 'pending' CHECK (import_status IN ('pending', 'completed', 'failed')),
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    completed_at TIMESTAMPTZ
);

-- Performance Indexes
CREATE INDEX IF NOT EXISTS idx_assessment_configs_scope ON assessment_configs(branch_id, year_id, subject_id);
CREATE INDEX IF NOT EXISTS idx_assessment_sessions_config ON assessment_sessions(assessment_config_id);
CREATE INDEX IF NOT EXISTS idx_assessment_sessions_scope ON assessment_sessions(branch_id, year_id, section_id, subject_id);
CREATE INDEX IF NOT EXISTS idx_student_marks_session ON student_marks(assessment_session_id);
CREATE INDEX IF NOT EXISTS idx_student_marks_student ON student_marks(student_id);
CREATE INDEX IF NOT EXISTS idx_result_snapshots_student ON result_snapshots(student_id);
CREATE INDEX IF NOT EXISTS idx_result_publications_session ON result_publications(assessment_session_id);
CREATE INDEX IF NOT EXISTS idx_marks_audit_student_marks ON marks_audit_logs(student_marks_id);
