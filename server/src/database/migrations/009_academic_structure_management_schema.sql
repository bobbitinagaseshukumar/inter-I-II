-- =====================================================================
-- Migration 009: Comprehensive Academic Structure & Configuration Engine
-- Module 08: Academic Years, Courses, Branches, Study Years, Sections,
--            Subjects, Curricula, Class Allocations, Faculty Workload & Audit
-- =====================================================================

-- 1. COURSES / PROGRAMS MASTER
CREATE TABLE IF NOT EXISTS courses (
    id SERIAL PRIMARY KEY,
    code VARCHAR(50) UNIQUE NOT NULL,
    name VARCHAR(150) NOT NULL,
    description TEXT,
    duration_years INT NOT NULL DEFAULT 2,
    degree_level VARCHAR(50) DEFAULT 'Intermediate', -- 'Intermediate', 'Undergraduate', 'Postgraduate', 'Diploma'
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

INSERT INTO courses (code, name, description, duration_years, degree_level)
VALUES ('INTER-COLLEGE', 'Two-Year Intermediate Collegiate Program', 'Official Board of Intermediate Education curriculum spanning MPC, BiPC, and MA streams.', 2, 'Intermediate')
ON CONFLICT (code) DO NOTHING;

-- 2. EXTEND ACADEMIC YEARS
ALTER TABLE academic_years
    ADD COLUMN IF NOT EXISTS code VARCHAR(50),
    ADD COLUMN IF NOT EXISTS status VARCHAR(50) DEFAULT 'active', -- 'draft', 'scheduled', 'active', 'completed', 'archived'
    ADD COLUMN IF NOT EXISTS terms JSONB DEFAULT '[]'::jsonb;

UPDATE academic_years
SET code = 'AY-2026-2027', status = 'active'
WHERE name = '2026-2027' AND (code IS NULL OR code = '');

-- 3. EXTEND BRANCHES
ALTER TABLE branches
    ADD COLUMN IF NOT EXISTS course_id INT REFERENCES courses(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS coordinator_id UUID REFERENCES users(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS status VARCHAR(50) DEFAULT 'active', -- 'active', 'inactive', 'archived'
    ADD COLUMN IF NOT EXISTS duration_years INT DEFAULT 2;

UPDATE branches
SET course_id = 1
WHERE course_id IS NULL;

-- 4. EXTEND SECTIONS
ALTER TABLE sections
    ADD COLUMN IF NOT EXISTS code VARCHAR(50),
    ADD COLUMN IF NOT EXISTS class_teacher_id UUID REFERENCES users(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS status VARCHAR(50) DEFAULT 'active';

-- 5. EXTEND CLASSROOMS
ALTER TABLE classrooms
    ADD COLUMN IF NOT EXISTS room_type VARCHAR(50) DEFAULT 'Classroom', -- 'Classroom', 'Computer Lab', 'Physics Lab', 'Chemistry Lab', 'Biology Lab', 'Seminar Hall', 'Examination Hall'
    ADD COLUMN IF NOT EXISTS equipment TEXT;

-- 6. SUBJECT CATEGORIES
CREATE TABLE IF NOT EXISTS subject_categories (
    id SERIAL PRIMARY KEY,
    code VARCHAR(50) UNIQUE NOT NULL,
    name VARCHAR(100) NOT NULL,
    description TEXT,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

INSERT INTO subject_categories (code, name, description)
VALUES
('CORE', 'Core Compulsory Subject', 'Foundational discipline-specific subjects required for board graduation.'),
('PRACTICAL', 'Practical / Laboratory', 'Hands-on experiential lab experiments and viva examinations.'),
('LANGUAGE', 'Languages', 'Compulsory first and second regional or international languages.'),
('ELECTIVE', 'Elective / Optional Subject', 'Candidate-selected specialized academic subjects.')
ON CONFLICT (code) DO NOTHING;

-- 7. EXTEND SUBJECTS
ALTER TABLE subjects
    ADD COLUMN IF NOT EXISTS category_id INT REFERENCES subject_categories(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS credits INT DEFAULT 4,
    ADD COLUMN IF NOT EXISTS weekly_hours INT DEFAULT 4,
    ADD COLUMN IF NOT EXISTS theory_hours INT DEFAULT 3,
    ADD COLUMN IF NOT EXISTS practical_hours INT DEFAULT 1,
    ADD COLUMN IF NOT EXISTS internal_marks INT DEFAULT 20,
    ADD COLUMN IF NOT EXISTS external_marks INT DEFAULT 80,
    ADD COLUMN IF NOT EXISTS syllabus_url TEXT;

-- 8. CURRICULUM STRUCTURES
CREATE TABLE IF NOT EXISTS curriculum_structures (
    id SERIAL PRIMARY KEY,
    academic_year_id INT NOT NULL REFERENCES academic_years(id) ON DELETE CASCADE,
    course_id INT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
    branch_id INT NOT NULL REFERENCES branches(id) ON DELETE CASCADE,
    year_id INT NOT NULL REFERENCES years(id) ON DELETE CASCADE,
    title VARCHAR(150) NOT NULL,
    status VARCHAR(50) DEFAULT 'active', -- 'draft', 'active', 'superseded', 'archived'
    effective_date DATE DEFAULT CURRENT_DATE,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(academic_year_id, branch_id, year_id)
);

-- 9. CURRICULUM SUBJECTS
CREATE TABLE IF NOT EXISTS curriculum_subjects (
    id SERIAL PRIMARY KEY,
    curriculum_id INT NOT NULL REFERENCES curriculum_structures(id) ON DELETE CASCADE,
    subject_id INT NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
    is_elective BOOLEAN DEFAULT FALSE,
    elective_group VARCHAR(50),
    weekly_periods INT DEFAULT 5,
    max_marks INT DEFAULT 100,
    UNIQUE(curriculum_id, subject_id)
);

-- 10. SUBJECT CLASS ASSIGNMENTS
CREATE TABLE IF NOT EXISTS subject_class_assignments (
    id SERIAL PRIMARY KEY,
    academic_year_id INT NOT NULL REFERENCES academic_years(id) ON DELETE CASCADE,
    section_id INT NOT NULL REFERENCES sections(id) ON DELETE CASCADE,
    subject_id INT NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
    faculty_id UUID REFERENCES users(id) ON DELETE SET NULL,
    assignment_type VARCHAR(50) DEFAULT 'theory', -- 'theory', 'practical', 'tutorial'
    weekly_periods INT DEFAULT 5,
    status VARCHAR(50) DEFAULT 'active', -- 'active', 'substitute', 'completed', 'inactive'
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 11. FACULTY RESPONSIBILITIES
CREATE TABLE IF NOT EXISTS faculty_responsibilities (
    id SERIAL PRIMARY KEY,
    faculty_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    responsibility_type VARCHAR(50) NOT NULL, -- 'class_teacher', 'assistant_class_teacher', 'branch_coordinator', 'academic_coordinator'
    academic_year_id INT NOT NULL REFERENCES academic_years(id) ON DELETE CASCADE,
    branch_id INT REFERENCES branches(id) ON DELETE CASCADE,
    section_id INT REFERENCES sections(id) ON DELETE CASCADE,
    is_primary BOOLEAN DEFAULT TRUE,
    assigned_by UUID REFERENCES users(id),
    assigned_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 12. ACADEMIC STRUCTURE CHANGE REQUESTS (Controlled Change Management)
CREATE TABLE IF NOT EXISTS academic_structure_change_requests (
    id SERIAL PRIMARY KEY,
    change_type VARCHAR(100) NOT NULL, -- 'branch_update', 'subject_code_change', 'faculty_reassignment', 'capacity_expansion', 'curriculum_alteration'
    target_entity VARCHAR(50) NOT NULL, -- 'branch', 'section', 'subject', 'curriculum', 'faculty_assignment'
    target_entity_id INT NOT NULL,
    current_value JSONB,
    proposed_value JSONB NOT NULL,
    impact_assessment JSONB, -- Affected students, faculty, timetables, marks
    reason TEXT NOT NULL,
    status VARCHAR(50) DEFAULT 'pending', -- 'pending', 'approved', 'rejected', 'applied'
    requested_by UUID REFERENCES users(id),
    reviewed_by UUID REFERENCES users(id),
    reviewed_at TIMESTAMPTZ,
    review_notes TEXT,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 13. ACADEMIC STRUCTURE CHANGE HISTORY
CREATE TABLE IF NOT EXISTS academic_structure_change_history (
    id SERIAL PRIMARY KEY,
    request_id INT REFERENCES academic_structure_change_requests(id) ON DELETE SET NULL,
    change_type VARCHAR(100) NOT NULL,
    applied_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    applied_by UUID REFERENCES users(id),
    details JSONB
);

-- 14. ACADEMIC AUDIT LOGS
CREATE TABLE IF NOT EXISTS academic_configuration_audit_logs (
    id SERIAL PRIMARY KEY,
    actor_id UUID REFERENCES users(id),
    actor_role VARCHAR(50) DEFAULT 'admin',
    action VARCHAR(100) NOT NULL,
    entity_type VARCHAR(50) NOT NULL,
    entity_id INT,
    previous_data JSONB,
    new_data JSONB,
    reason TEXT,
    ip_address VARCHAR(50),
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- QUERY OPTIMIZATION INDEXES
CREATE INDEX IF NOT EXISTS idx_sections_branch_year ON sections(branch_id, year_id);
CREATE INDEX IF NOT EXISTS idx_subjects_branch_year ON subjects(branch_id, year_id);
CREATE INDEX IF NOT EXISTS idx_subject_class_sec_subj ON subject_class_assignments(section_id, subject_id);
CREATE INDEX IF NOT EXISTS idx_faculty_resp_faculty ON faculty_responsibilities(faculty_id);
CREATE INDEX IF NOT EXISTS idx_curriculum_academic_branch ON curriculum_structures(academic_year_id, branch_id);
