-- =====================================================================
-- Migration 023: Complete Section Management System Schema
-- Safely reconciles & extends master sections, classrooms, student_enrollments,
-- student_transfer_requests, student_transfer_history, branch_sections, and
-- academic_year_sections with zero duplicate entities.
-- =====================================================================

-- 1. Safely extend master sections table (INT primary key)
ALTER TABLE sections
    ADD COLUMN IF NOT EXISTS institution_id INT REFERENCES colleges(id) ON DELETE SET NULL DEFAULT 1,
    ADD COLUMN IF NOT EXISTS display_name VARCHAR(150),
    ADD COLUMN IF NOT EXISTS description TEXT,
    ADD COLUMN IF NOT EXISTS display_order INT NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS is_deleted BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS archived_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS created_by UUID REFERENCES users(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS updated_by UUID REFERENCES users(id) ON DELETE SET NULL;

-- Drop narrow legacy unique constraint (branch_id, year_id, name) so identical section names
-- can safely exist across different branches AND across different academic years without collisions.
ALTER TABLE sections DROP CONSTRAINT IF EXISTS sections_branch_id_year_id_name_key;

-- Normalize existing rows safely
UPDATE sections s
SET
    institution_id = COALESCE(s.institution_id, 1),
    academic_year_id = COALESCE(
        s.academic_year_id,
        (SELECT id FROM academic_years WHERE is_current = TRUE ORDER BY id DESC LIMIT 1)
    ),
    display_name = COALESCE(s.display_name, s.name),
    code = COALESCE(
        NULLIF(TRIM(s.code), ''),
        UPPER(CONCAT(
            COALESCE((SELECT b.code FROM branches b WHERE b.id = s.branch_id), 'BR'),
            '-',
            COALESCE(s.year_id::text, '1'),
            '-',
            REGEXP_REPLACE(TRIM(s.name), '[^A-Za-z0-9]+', '_', 'g')
        ))
    ),
    status = CASE
        WHEN COALESCE(s.is_deleted, FALSE) = TRUE OR UPPER(COALESCE(s.status, '')) = 'ARCHIVED' THEN 'ARCHIVED'
        WHEN s.is_active = FALSE OR UPPER(COALESCE(s.status, '')) = 'INACTIVE' THEN 'INACTIVE'
        WHEN UPPER(COALESCE(s.status, '')) = 'DRAFT' THEN 'DRAFT'
        ELSE 'ACTIVE'
    END;

-- Enforce section uniqueness within Branch + Academic Year + Study Level AND unique section code within Institution + Academic Year
CREATE UNIQUE INDEX IF NOT EXISTS uq_section_name_per_branch_year_level
    ON sections(branch_id, COALESCE(academic_year_id, 0), COALESCE(year_id, 1), LOWER(TRIM(name)))
    WHERE COALESCE(is_deleted, FALSE) = FALSE AND UPPER(COALESCE(status, 'ACTIVE')) <> 'ARCHIVED';

CREATE UNIQUE INDEX IF NOT EXISTS uq_section_code_per_inst_year
    ON sections(COALESCE(institution_id, 1), COALESCE(academic_year_id, 0), UPPER(TRIM(code)))
    WHERE COALESCE(is_deleted, FALSE) = FALSE AND UPPER(COALESCE(status, 'ACTIVE')) <> 'ARCHIVED';

CREATE INDEX IF NOT EXISTS idx_sections_institution ON sections(institution_id);
CREATE INDEX IF NOT EXISTS idx_sections_branch ON sections(branch_id);
CREATE INDEX IF NOT EXISTS idx_sections_academic_year ON sections(academic_year_id);
CREATE INDEX IF NOT EXISTS idx_sections_status ON sections(status, is_active);

-- 2. Section Configurations
CREATE TABLE IF NOT EXISTS section_configurations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    section_id INT UNIQUE NOT NULL REFERENCES sections(id) ON DELETE CASCADE,
    maximum_capacity INT NOT NULL DEFAULT 60 CHECK (maximum_capacity >= 0),
    minimum_enrollment_target INT NOT NULL DEFAULT 0 CHECK (minimum_enrollment_target >= 0),
    admission_seat_capacity INT NOT NULL DEFAULT 60 CHECK (admission_seat_capacity >= 0),
    reserved_seat_capacity INT NOT NULL DEFAULT 0 CHECK (reserved_seat_capacity >= 0),
    capacity_warning_threshold INT NOT NULL DEFAULT 90 CHECK (capacity_warning_threshold BETWEEN 1 AND 100),
    configuration JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_sec_cfg_reserved CHECK (reserved_seat_capacity <= maximum_capacity)
);

-- Backfill section_configurations for all existing non-archived sections
INSERT INTO section_configurations (
    section_id, maximum_capacity, admission_seat_capacity
)
SELECT id, COALESCE(max_capacity, 60), COALESCE(max_capacity, 60)
FROM sections
ON CONFLICT (section_id) DO NOTHING;

-- 3. Safely upgrade student_enrollments so historical transfer rows remain intact while only 1 ACTIVE row is allowed per year
ALTER TABLE student_enrollments
    ALTER COLUMN section_id DROP NOT NULL,
    ADD COLUMN IF NOT EXISTS institution_id INT REFERENCES colleges(id) ON DELETE SET NULL DEFAULT 1,
    ADD COLUMN IF NOT EXISTS allocated_by UUID REFERENCES users(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS remarks TEXT,
    ADD COLUMN IF NOT EXISTS ended_at TIMESTAMPTZ;

ALTER TABLE student_enrollments DROP CONSTRAINT IF EXISTS student_enrollments_student_id_academic_year_id_key;

CREATE UNIQUE INDEX IF NOT EXISTS uq_active_student_enrollment_per_year
    ON student_enrollments(student_id, academic_year_id)
    WHERE LOWER(COALESCE(status, 'active')) = 'active';

CREATE INDEX IF NOT EXISTS idx_sse_student ON student_enrollments(student_id);
CREATE INDEX IF NOT EXISTS idx_sse_section ON student_enrollments(section_id);
CREATE INDEX IF NOT EXISTS idx_sse_year ON student_enrollments(academic_year_id);
CREATE INDEX IF NOT EXISTS idx_sse_section_year_status ON student_enrollments(section_id, academic_year_id, status);

-- 4. Safely extend student_transfer_requests & student_transfer_history for Section & Roll tracking
ALTER TABLE student_transfer_requests
    ADD COLUMN IF NOT EXISTS previous_roll_number VARCHAR(50),
    ADD COLUMN IF NOT EXISTS new_roll_number VARCHAR(50),
    ADD COLUMN IF NOT EXISTS requested_by UUID REFERENCES users(id) ON DELETE SET NULL;

ALTER TABLE student_transfer_history
    ADD COLUMN IF NOT EXISTS academic_year_id INT REFERENCES academic_years(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS previous_roll_number VARCHAR(50),
    ADD COLUMN IF NOT EXISTS new_roll_number VARCHAR(50),
    ADD COLUMN IF NOT EXISTS transfer_reason TEXT,
    ADD COLUMN IF NOT EXISTS requested_by UUID REFERENCES users(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS approval_status VARCHAR(30) DEFAULT 'APPROVED';

-- 5. Section Teacher Assignments (Class Teacher / Assistant Teacher / Coordinator history)
CREATE TABLE IF NOT EXISTS section_teacher_assignments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    section_id INT NOT NULL REFERENCES sections(id) ON DELETE CASCADE,
    faculty_id UUID NOT NULL REFERENCES faculty_profiles(id) ON DELETE CASCADE,
    academic_year_id INT NOT NULL REFERENCES academic_years(id) ON DELETE CASCADE,
    assignment_type VARCHAR(40) NOT NULL DEFAULT 'CLASS_TEACHER', -- CLASS_TEACHER, ASSISTANT_TEACHER, SECTION_COORDINATOR
    effective_from DATE NOT NULL DEFAULT CURRENT_DATE,
    effective_until DATE,
    status VARCHAR(30) NOT NULL DEFAULT 'ACTIVE', -- ACTIVE, ENDED, REPLACED
    assigned_by UUID REFERENCES users(id) ON DELETE SET NULL,
    remarks TEXT,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_sta_dates CHECK (effective_until IS NULL OR effective_until >= effective_from)
);

-- Enforce max ONE active primary CLASS_TEACHER per section per academic year
CREATE UNIQUE INDEX IF NOT EXISTS uq_active_section_class_teacher
    ON section_teacher_assignments(section_id, academic_year_id)
    WHERE status = 'ACTIVE' AND assignment_type = 'CLASS_TEACHER';

CREATE INDEX IF NOT EXISTS idx_sta_faculty ON section_teacher_assignments(faculty_id, status);
CREATE INDEX IF NOT EXISTS idx_sta_section_year ON section_teacher_assignments(section_id, academic_year_id, status);

-- 6. Section Subject Assignments (links existing subjects + optional faculty to sections cleanly)
CREATE TABLE IF NOT EXISTS section_subject_assignments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    section_id INT NOT NULL REFERENCES sections(id) ON DELETE CASCADE,
    subject_id INT NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
    academic_year_id INT NOT NULL REFERENCES academic_years(id) ON DELETE CASCADE,
    faculty_id UUID REFERENCES faculty_profiles(id) ON DELETE SET NULL,
    is_compulsory BOOLEAN NOT NULL DEFAULT TRUE,
    display_order INT NOT NULL DEFAULT 0,
    status VARCHAR(30) NOT NULL DEFAULT 'ACTIVE', -- ACTIVE, INACTIVE
    created_by UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_active_section_subject
    ON section_subject_assignments(section_id, subject_id, academic_year_id)
    WHERE status = 'ACTIVE';

CREATE INDEX IF NOT EXISTS idx_ssa_subject ON section_subject_assignments(subject_id);
CREATE INDEX IF NOT EXISTS idx_ssa_section_year ON section_subject_assignments(section_id, academic_year_id, status);

-- 7. Safely extend classrooms & add section_classroom_assignments
ALTER TABLE classrooms
    ADD COLUMN IF NOT EXISTS institution_id INT REFERENCES colleges(id) ON DELETE SET NULL DEFAULT 1,
    ADD COLUMN IF NOT EXISTS classroom_name VARCHAR(150),
    ADD COLUMN IF NOT EXISTS facilities_json JSONB DEFAULT '[]'::jsonb,
    ADD COLUMN IF NOT EXISTS photo_url TEXT,
    ADD COLUMN IF NOT EXISTS status VARCHAR(30) DEFAULT 'ACTIVE',
    ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP;

UPDATE classrooms
SET
    institution_id = COALESCE(institution_id, 1),
    classroom_name = COALESCE(classroom_name, CONCAT(room_number, ' — ', COALESCE(building, 'Main Block'))),
    status = CASE WHEN is_active = FALSE THEN 'INACTIVE' ELSE 'ACTIVE' END
WHERE classroom_name IS NULL OR status IS NULL;

CREATE TABLE IF NOT EXISTS section_classroom_assignments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    section_id INT NOT NULL REFERENCES sections(id) ON DELETE CASCADE,
    classroom_id INT NOT NULL REFERENCES classrooms(id) ON DELETE CASCADE,
    academic_year_id INT NOT NULL REFERENCES academic_years(id) ON DELETE CASCADE,
    effective_from DATE NOT NULL DEFAULT CURRENT_DATE,
    effective_until DATE,
    status VARCHAR(30) NOT NULL DEFAULT 'ACTIVE', -- ACTIVE, ENDED
    notes TEXT,
    assigned_by UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- At most one active primary classroom assignment per section in an academic year
CREATE UNIQUE INDEX IF NOT EXISTS uq_active_classroom_per_section_year
    ON section_classroom_assignments(section_id, academic_year_id)
    WHERE status = 'ACTIVE';

CREATE INDEX IF NOT EXISTS idx_sca_classroom ON section_classroom_assignments(classroom_id, academic_year_id, status);

-- 8. Roll Number Sequences & Immutable Change History
CREATE TABLE IF NOT EXISTS section_roll_number_sequences (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    institution_id INT REFERENCES colleges(id) ON DELETE SET NULL DEFAULT 1,
    academic_year_id INT NOT NULL REFERENCES academic_years(id) ON DELETE CASCADE,
    branch_id INT NOT NULL REFERENCES branches(id) ON DELETE CASCADE,
    section_id INT NOT NULL REFERENCES sections(id) ON DELETE CASCADE,
    prefix VARCHAR(50) NOT NULL DEFAULT '',
    suffix VARCHAR(30) NOT NULL DEFAULT '',
    separator VARCHAR(10) NOT NULL DEFAULT '-',
    start_number BIGINT NOT NULL DEFAULT 1,
    next_number BIGINT NOT NULL DEFAULT 1,
    number_padding INT NOT NULL DEFAULT 3 CHECK (number_padding BETWEEN 1 AND 8),
    auto_generate_on_allocation BOOLEAN NOT NULL DEFAULT TRUE,
    allow_manual_override BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_roll_seq_section_year UNIQUE (section_id, academic_year_id)
);

CREATE TABLE IF NOT EXISTS section_roll_number_history (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id UUID NOT NULL REFERENCES student_profiles(id) ON DELETE CASCADE,
    academic_year_id INT NOT NULL REFERENCES academic_years(id) ON DELETE CASCADE,
    branch_id INT NOT NULL REFERENCES branches(id) ON DELETE CASCADE,
    section_id INT NOT NULL REFERENCES sections(id) ON DELETE CASCADE,
    previous_roll_number VARCHAR(50),
    new_roll_number VARCHAR(50) NOT NULL,
    reason TEXT,
    changed_by UUID REFERENCES users(id) ON DELETE SET NULL,
    changed_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 9. Section Capacity Change History (append-only immutable log)
CREATE TABLE IF NOT EXISTS section_capacity_history (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    section_id INT NOT NULL REFERENCES sections(id) ON DELETE CASCADE,
    previous_capacity INT NOT NULL,
    new_capacity INT NOT NULL,
    allocated_at_change INT NOT NULL DEFAULT 0,
    override_below_allocation BOOLEAN NOT NULL DEFAULT FALSE,
    reason TEXT NOT NULL,
    changed_by UUID REFERENCES users(id) ON DELETE SET NULL,
    changed_by_name VARCHAR(150),
    changed_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 10. Custom Section Fields & Values
CREATE TABLE IF NOT EXISTS section_custom_fields (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    institution_id INT REFERENCES colleges(id) ON DELETE SET NULL DEFAULT 1,
    field_name VARCHAR(150) NOT NULL,
    field_key VARCHAR(100) NOT NULL,
    field_type VARCHAR(30) NOT NULL DEFAULT 'text', -- text, number, date, dropdown, multiselect, boolean, url
    placeholder TEXT,
    help_text TEXT,
    is_required BOOLEAN NOT NULL DEFAULT FALSE,
    options JSONB DEFAULT '[]'::jsonb,
    display_order INT NOT NULL DEFAULT 0,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_by UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_section_custom_field_key
    ON section_custom_fields(COALESCE(institution_id, 1), LOWER(field_key));

CREATE TABLE IF NOT EXISTS section_custom_field_values (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    section_id INT NOT NULL REFERENCES sections(id) ON DELETE CASCADE,
    custom_field_id UUID NOT NULL REFERENCES section_custom_fields(id) ON DELETE CASCADE,
    value JSONB,
    updated_by UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_section_custom_field_val UNIQUE (section_id, custom_field_id)
);

-- 11. Section Governance Settings (per institution / academic year)
CREATE TABLE IF NOT EXISTS section_settings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    institution_id INT REFERENCES colleges(id) ON DELETE SET NULL DEFAULT 1,
    default_max_capacity INT NOT NULL DEFAULT 60,
    default_warning_threshold INT NOT NULL DEFAULT 90,
    require_transfer_approval BOOLEAN NOT NULL DEFAULT TRUE,
    auto_generate_roll_on_allocation BOOLEAN NOT NULL DEFAULT TRUE,
    prevent_classroom_conflict BOOLEAN NOT NULL DEFAULT TRUE,
    preserve_roll_on_transfer BOOLEAN NOT NULL DEFAULT FALSE,
    updated_by UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_section_settings_inst UNIQUE (institution_id)
);

INSERT INTO section_settings (institution_id) VALUES (1) ON CONFLICT (institution_id) DO NOTHING;

-- Attach touch triggers
DO $$
DECLARE
    tbl TEXT;
BEGIN
    FOREACH tbl IN ARRAY ARRAY[
        'sections', 'section_configurations', 'student_enrollments',
        'section_teacher_assignments', 'section_subject_assignments',
        'classrooms', 'section_classroom_assignments',
        'section_roll_number_sequences', 'section_custom_fields',
        'section_custom_field_values', 'section_settings'
    ]
    LOOP
        EXECUTE format('DROP TRIGGER IF EXISTS trg_touch_%I ON %I', tbl, tbl);
        EXECUTE format('CREATE TRIGGER trg_touch_%I BEFORE UPDATE ON %I FOR EACH ROW EXECUTE FUNCTION touch_updated_at()', tbl, tbl);
    END LOOP;
END $$;
