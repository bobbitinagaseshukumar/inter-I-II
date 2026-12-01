-- =====================================================================
-- Migration 021: Complete Branch Management System Schema
-- Reconciles existing integer-keyed branches, subjects, sections,
-- academic_years, colleges, academic_year_branches, academic_year_sections,
-- faculty_assignments, faculty_assignment_history & UUID-keyed users/faculty.
-- =====================================================================

-- 1. Safely extend existing master branches table (never duplicating)
ALTER TABLE branches
    ADD COLUMN IF NOT EXISTS institution_id INT REFERENCES colleges(id) ON DELETE SET NULL DEFAULT 1,
    ADD COLUMN IF NOT EXISTS display_name VARCHAR(150),
    ADD COLUMN IF NOT EXISTS branch_category VARCHAR(100) DEFAULT 'Intermediate / Pre-University',
    ADD COLUMN IF NOT EXISTS icon_url TEXT,
    ADD COLUMN IF NOT EXISTS display_order INT NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS archived_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS created_by UUID REFERENCES users(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS updated_by UUID REFERENCES users(id) ON DELETE SET NULL;

-- Normalize existing branches metadata cleanly
UPDATE branches
SET
    institution_id = COALESCE(institution_id, 1),
    display_name = COALESCE(display_name, name),
    status = CASE
        WHEN is_deleted = TRUE THEN 'ARCHIVED'
        WHEN is_active = FALSE THEN 'INACTIVE'
        WHEN UPPER(COALESCE(status, 'ACTIVE')) IN ('ACTIVE', 'INACTIVE', 'ARCHIVED', 'UNDER_REVIEW') THEN UPPER(status)
        ELSE 'ACTIVE'
    END
WHERE display_name IS NULL OR status IS NULL OR status NOT IN ('ACTIVE', 'INACTIVE', 'ARCHIVED', 'UNDER_REVIEW');

-- Partial unique index: prevent duplicate active/inactive/review branch codes within same institution
-- Allows reusing codes only if previous record is permanently deleted; prevents case duplicates (e.g. mpc vs MPC)
CREATE UNIQUE INDEX IF NOT EXISTS uq_branches_code_per_institution
    ON branches(COALESCE(institution_id, 1), UPPER(TRIM(code)))
    WHERE is_deleted = FALSE;

CREATE INDEX IF NOT EXISTS idx_branches_institution_status ON branches(institution_id, status, is_active);
CREATE INDEX IF NOT EXISTS idx_branches_display_order ON branches(display_order, id);

-- 2. Extend existing faculty_assignments and faculty_assignment_history safely (no duplicates)
ALTER TABLE faculty_assignments
    ADD COLUMN IF NOT EXISTS assignment_role VARCHAR(60) DEFAULT 'subject_faculty',
    ADD COLUMN IF NOT EXISTS assignment_start DATE,
    ADD COLUMN IF NOT EXISTS assignment_end DATE,
    ADD COLUMN IF NOT EXISTS status VARCHAR(30) NOT NULL DEFAULT 'active',
    ADD COLUMN IF NOT EXISTS assigned_by UUID REFERENCES users(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS remarks TEXT,
    ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP;

ALTER TABLE faculty_assignment_history
    ADD COLUMN IF NOT EXISTS branch_id INT REFERENCES branches(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS assignment_role VARCHAR(60),
    ADD COLUMN IF NOT EXISTS reason TEXT;

CREATE INDEX IF NOT EXISTS idx_fa_branch_year_status ON faculty_assignments(branch_id, academic_year_id, status);
CREATE INDEX IF NOT EXISTS idx_fa_faculty_year ON faculty_assignments(faculty_id, academic_year_id);

-- 3. Normalized Branch Year Configurations (synchronized with academic_year_branches)
CREATE TABLE IF NOT EXISTS branch_year_configurations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    branch_id INT NOT NULL REFERENCES branches(id) ON DELETE CASCADE,
    academic_year_id INT NOT NULL REFERENCES academic_years(id) ON DELETE CASCADE,
    is_available BOOLEAN NOT NULL DEFAULT TRUE,
    is_admission_open BOOLEAN NOT NULL DEFAULT TRUE,
    total_capacity INT NOT NULL DEFAULT 120 CHECK (total_capacity >= 0),
    admission_capacity INT NOT NULL DEFAULT 120 CHECK (admission_capacity >= 0),
    reserved_capacity INT NOT NULL DEFAULT 0 CHECK (reserved_capacity >= 0),
    min_target_enrollment INT DEFAULT 0 CHECK (min_target_enrollment >= 0),
    course_duration VARCHAR(50) DEFAULT '2 Years',
    min_attendance_percentage NUMERIC(5,2) DEFAULT 75.00,
    exam_pattern VARCHAR(80) DEFAULT 'Board Annual + Internal Assessments',
    academic_instructions TEXT,
    admission_open_date DATE,
    admission_close_date DATE,
    configuration JSONB DEFAULT '{}'::jsonb,
    status VARCHAR(30) NOT NULL DEFAULT 'ACTIVE',
    created_by UUID REFERENCES users(id) ON DELETE SET NULL,
    updated_by UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_branch_year_config UNIQUE (branch_id, academic_year_id),
    CONSTRAINT chk_branch_year_capacity_breakdown CHECK (reserved_capacity <= total_capacity)
);

CREATE INDEX IF NOT EXISTS idx_byc_year_branch ON branch_year_configurations(academic_year_id, branch_id);
CREATE INDEX IF NOT EXISTS idx_byc_admission_open ON branch_year_configurations(academic_year_id, is_available, is_admission_open);

-- Backfill branch_year_configurations from existing academic_year_branches & branches
INSERT INTO branch_year_configurations (
    branch_id, academic_year_id, is_available, is_admission_open,
    total_capacity, admission_capacity, course_duration, configuration, status
)
SELECT
    b.id,
    ay.id,
    COALESCE(ayb.is_active, b.is_active, TRUE),
    COALESCE(ayb.is_active, b.is_active, TRUE),
    COALESCE(ayb.section_capacity, b.seat_capacity, 120),
    COALESCE(ayb.section_capacity, b.seat_capacity, 120),
    CONCAT(COALESCE(b.duration_years, 2), ' Years'),
    COALESCE(ayb.courses_config, '{}'::jsonb),
    CASE WHEN COALESCE(ayb.is_active, b.is_active, TRUE) THEN 'ACTIVE' ELSE 'INACTIVE' END
FROM branches b
CROSS JOIN academic_years ay
LEFT JOIN academic_year_branches ayb
    ON ayb.branch_id = b.id AND ayb.academic_year_id = ay.id
WHERE b.is_deleted = FALSE
  AND COALESCE(ay.is_archived, FALSE) = FALSE
ON CONFLICT (branch_id, academic_year_id) DO NOTHING;

-- 4. Branch Coordinator Assignments (tracks active coordinator & full historical replacements)
CREATE TABLE IF NOT EXISTS branch_coordinator_assignments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    branch_id INT NOT NULL REFERENCES branches(id) ON DELETE CASCADE,
    academic_year_id INT REFERENCES academic_years(id) ON DELETE CASCADE,
    faculty_id UUID NOT NULL REFERENCES faculty_profiles(id) ON DELETE CASCADE,
    role_title VARCHAR(100) NOT NULL DEFAULT 'Head of Department / Coordinator',
    assigned_from DATE NOT NULL DEFAULT CURRENT_DATE,
    assigned_to DATE,
    is_primary BOOLEAN NOT NULL DEFAULT TRUE,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    assignment_reason TEXT,
    remarks TEXT,
    assigned_by UUID REFERENCES users(id) ON DELETE SET NULL,
    ended_by UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_coord_date_range CHECK (assigned_to IS NULL OR assigned_to >= assigned_from)
);

-- Enforce at most ONE active primary coordinator per branch per academic year
CREATE UNIQUE INDEX IF NOT EXISTS uq_active_primary_coordinator
    ON branch_coordinator_assignments(branch_id, COALESCE(academic_year_id, 0))
    WHERE is_active = TRUE AND is_primary = TRUE;

CREATE INDEX IF NOT EXISTS idx_bca_branch_year ON branch_coordinator_assignments(branch_id, academic_year_id, is_active);
CREATE INDEX IF NOT EXISTS idx_bca_faculty ON branch_coordinator_assignments(faculty_id, is_active);

-- 5. Branch Subjects Mapping (many-to-many reuse of existing subjects table, zero duplication)
CREATE TABLE IF NOT EXISTS branch_subjects (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    branch_id INT NOT NULL REFERENCES branches(id) ON DELETE CASCADE,
    academic_year_id INT NOT NULL REFERENCES academic_years(id) ON DELETE CASCADE,
    subject_id INT NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
    year_id INT REFERENCES years(id) ON DELETE SET NULL,
    subject_type VARCHAR(40) NOT NULL DEFAULT 'core', -- core, elective, lab, competitive
    is_mandatory BOOLEAN NOT NULL DEFAULT TRUE,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    credits INT DEFAULT 4,
    weekly_hours INT DEFAULT 5,
    max_marks INT DEFAULT 100,
    pass_marks INT DEFAULT 35,
    syllabus_summary TEXT,
    created_by UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_branch_subject_mapping
    ON branch_subjects(branch_id, academic_year_id, subject_id, COALESCE(year_id, 0));

CREATE INDEX IF NOT EXISTS idx_bs_branch_year ON branch_subjects(branch_id, academic_year_id, is_active);
CREATE INDEX IF NOT EXISTS idx_bs_subject ON branch_subjects(subject_id);

-- Backfill branch_subjects from existing subjects rows safely
INSERT INTO branch_subjects (
    branch_id, academic_year_id, subject_id, year_id, subject_type,
    is_mandatory, is_active, credits, weekly_hours, max_marks, pass_marks
)
SELECT
    s.branch_id,
    ay.id,
    s.id,
    s.year_id,
    CASE WHEN COALESCE(s.is_practical, FALSE) THEN 'lab' ELSE 'core' END,
    TRUE,
    COALESCE(s.is_active, TRUE),
    COALESCE(s.credits, 4),
    COALESCE(s.weekly_hours, 5),
    COALESCE(s.total_marks, 100),
    COALESCE(s.passing_marks, 35)
FROM subjects s
JOIN branches b ON b.id = s.branch_id AND b.is_deleted = FALSE
CROSS JOIN (SELECT id FROM academic_years WHERE is_current = TRUE ORDER BY id DESC LIMIT 1) ay
ON CONFLICT (branch_id, academic_year_id, subject_id, COALESCE(year_id, 0)) DO NOTHING;

-- 6. Branch Sections (links master sections with branch, academic year, room, teacher, capacity)
CREATE TABLE IF NOT EXISTS branch_sections (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    branch_id INT NOT NULL REFERENCES branches(id) ON DELETE CASCADE,
    academic_year_id INT NOT NULL REFERENCES academic_years(id) ON DELETE CASCADE,
    section_id INT NOT NULL REFERENCES sections(id) ON DELETE CASCADE,
    year_id INT REFERENCES years(id) ON DELETE SET NULL,
    classroom_id INT REFERENCES classrooms(id) ON DELETE SET NULL,
    section_code VARCHAR(40),
    section_name VARCHAR(100) NOT NULL,
    capacity INT NOT NULL DEFAULT 40 CHECK (capacity >= 0),
    class_teacher_id UUID REFERENCES faculty_profiles(id) ON DELETE SET NULL,
    class_teacher_name VARCHAR(150),
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    status VARCHAR(30) NOT NULL DEFAULT 'active',
    created_by UUID REFERENCES users(id) ON DELETE SET NULL,
    updated_by UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_branch_section_year UNIQUE (branch_id, academic_year_id, section_id)
);

CREATE INDEX IF NOT EXISTS idx_bsec_branch_year ON branch_sections(branch_id, academic_year_id, is_active);
CREATE INDEX IF NOT EXISTS idx_bsec_section ON branch_sections(section_id);

-- Backfill branch_sections from existing sections + academic_year_sections
INSERT INTO branch_sections (
    branch_id, academic_year_id, section_id, year_id, classroom_id,
    section_code, section_name, capacity, class_teacher_id, class_teacher_name, is_active
)
SELECT
    s.branch_id,
    COALESCE(ays.academic_year_id, s.academic_year_id, cur_ay.id),
    s.id,
    s.year_id,
    COALESCE(ays.classroom_id, s.classroom_id),
    COALESCE(s.code, UPPER(REPLACE(s.name, ' ', '_'))),
    s.name,
    COALESCE(ays.student_capacity, s.max_capacity, 40),
    COALESCE(ays.class_teacher_id, s.class_teacher_id),
    COALESCE(ays.class_teacher_name, s.class_teacher_name),
    COALESCE(ays.is_active, s.is_active, TRUE)
FROM sections s
JOIN branches b ON b.id = s.branch_id AND b.is_deleted = FALSE
CROSS JOIN (SELECT id FROM academic_years WHERE is_current = TRUE ORDER BY id DESC LIMIT 1) cur_ay
LEFT JOIN academic_year_sections ays ON ays.section_id = s.id AND ays.branch_id = s.branch_id
ON CONFLICT (branch_id, academic_year_id, section_id) DO NOTHING;

-- 7. Immutable Branch Capacity History
CREATE TABLE IF NOT EXISTS branch_capacity_history (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    branch_id INT NOT NULL REFERENCES branches(id) ON DELETE CASCADE,
    academic_year_id INT REFERENCES academic_years(id) ON DELETE CASCADE,
    previous_capacity INT NOT NULL,
    new_capacity INT NOT NULL,
    previous_admission_capacity INT,
    new_admission_capacity INT,
    enrolled_at_change INT NOT NULL DEFAULT 0,
    override_below_enrollment BOOLEAN NOT NULL DEFAULT FALSE,
    reason TEXT NOT NULL,
    changed_by UUID REFERENCES users(id) ON DELETE SET NULL,
    changed_by_name VARCHAR(150),
    changed_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_bch_branch_year_time ON branch_capacity_history(branch_id, academic_year_id, changed_at DESC);

-- Prevent modification or deletion of branch_capacity_history (append-only immutable audit)
CREATE OR REPLACE FUNCTION prevent_branch_capacity_history_mutation()
RETURNS TRIGGER AS $$
BEGIN
    RAISE EXCEPTION 'branch_capacity_history is immutable and append-only';
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_immutable_branch_capacity_history ON branch_capacity_history;
CREATE TRIGGER trg_immutable_branch_capacity_history
    BEFORE UPDATE OR DELETE ON branch_capacity_history
    FOR EACH ROW EXECUTE FUNCTION prevent_branch_capacity_history_mutation();

-- 8. Custom Branch Fields & Values (isolated extension tables, never alters core branches table)
CREATE TABLE IF NOT EXISTS branch_custom_fields (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    institution_id INT REFERENCES colleges(id) ON DELETE SET NULL DEFAULT 1,
    field_key VARCHAR(100) NOT NULL,
    field_label VARCHAR(150) NOT NULL,
    field_type VARCHAR(40) NOT NULL DEFAULT 'text', -- text, number, boolean, date, select, textarea
    placeholder TEXT,
    help_text TEXT,
    options_json JSONB DEFAULT '[]'::jsonb,
    default_value TEXT,
    is_required BOOLEAN NOT NULL DEFAULT FALSE,
    is_visible BOOLEAN NOT NULL DEFAULT TRUE,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    sort_order INT NOT NULL DEFAULT 0,
    created_by UUID REFERENCES users(id) ON DELETE SET NULL,
    updated_by UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_branch_custom_field_key
    ON branch_custom_fields(COALESCE(institution_id, 1), LOWER(field_key));

CREATE TABLE IF NOT EXISTS branch_custom_field_values (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    branch_id INT NOT NULL REFERENCES branches(id) ON DELETE CASCADE,
    field_id UUID NOT NULL REFERENCES branch_custom_fields(id) ON DELETE CASCADE,
    academic_year_id INT REFERENCES academic_years(id) ON DELETE CASCADE,
    value_text TEXT,
    value_json JSONB,
    updated_by UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_branch_custom_field_value
    ON branch_custom_field_values(branch_id, field_id, COALESCE(academic_year_id, 0));

CREATE INDEX IF NOT EXISTS idx_bcfv_branch_year ON branch_custom_field_values(branch_id, academic_year_id);

-- Attach updated_at automatic touch triggers cleanly
DO $$
DECLARE
    tbl TEXT;
BEGIN
    FOREACH tbl IN ARRAY ARRAY[
        'branches', 'faculty_assignments', 'branch_year_configurations',
        'branch_coordinator_assignments', 'branch_subjects', 'branch_sections',
        'branch_custom_fields', 'branch_custom_field_values'
    ]
    LOOP
        EXECUTE format('DROP TRIGGER IF EXISTS trg_touch_%I ON %I', tbl, tbl);
        EXECUTE format('CREATE TRIGGER trg_touch_%I BEFORE UPDATE ON %I FOR EACH ROW EXECUTE FUNCTION touch_updated_at()', tbl, tbl);
    END LOOP;
END $$;
