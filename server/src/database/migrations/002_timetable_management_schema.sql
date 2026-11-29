-- =====================================================================
-- MODULE 01: COLLEGE TIMETABLE MANAGEMENT SYSTEM
-- MIGRATION: 002_timetable_management_schema.sql
-- TARGET: SUPABASE POSTGRESQL
-- =====================================================================

-- 1. Timetable Configurations (Schedule Definitions / Master Rules)
CREATE TABLE IF NOT EXISTS timetable_configs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    academic_year_id INT NOT NULL REFERENCES academic_years(id) ON DELETE CASCADE,
    name VARCHAR(150) NOT NULL,
    description TEXT,
    working_days INT[] DEFAULT '{1,2,3,4,5,6}', -- 1: Mon, 6: Sat
    periods_per_day INT DEFAULT 7,
    effective_from DATE NOT NULL,
    effective_to DATE NOT NULL,
    status VARCHAR(30) DEFAULT 'draft' CHECK (status IN ('draft', 'review', 'approved', 'published', 'archived')),
    created_by UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 2. Timetable Periods (Daily Period Slots & Break Definitions)
CREATE TABLE IF NOT EXISTS timetable_periods (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    timetable_config_id UUID NOT NULL REFERENCES timetable_configs(id) ON DELETE CASCADE,
    period_number INT NOT NULL,
    period_name VARCHAR(100) NOT NULL, -- e.g. "Period 1", "Morning Break", "Lunch"
    start_time TIME NOT NULL,
    end_time TIME NOT NULL,
    period_type VARCHAR(30) DEFAULT 'lecture' CHECK (period_type IN ('lecture', 'practical', 'break', 'assembly', 'sports', 'study')),
    is_break BOOLEAN DEFAULT FALSE,
    is_active BOOLEAN DEFAULT TRUE,
    day_specific INT, -- Optional specific day of week override (e.g. half-day Saturday)
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT check_period_time_valid CHECK (end_time > start_time),
    UNIQUE(timetable_config_id, period_number, day_specific)
);

-- 3. Faculty Unavailability Windows (For intelligent scheduling & conflict checks)
CREATE TABLE IF NOT EXISTS faculty_availability (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    faculty_id UUID NOT NULL REFERENCES faculty_profiles(id) ON DELETE CASCADE,
    day_of_week INT NOT NULL CHECK (day_of_week BETWEEN 1 AND 7),
    start_time TIME NOT NULL,
    end_time TIME NOT NULL,
    availability_status VARCHAR(30) DEFAULT 'unavailable' CHECK (availability_status IN ('available', 'unavailable', 'preferred')),
    reason TEXT,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 4. Enhanced Timetable Schedules / Allocation Entries
CREATE TABLE IF NOT EXISTS timetable_schedule_entries (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    timetable_config_id UUID NOT NULL REFERENCES timetable_configs(id) ON DELETE CASCADE,
    branch_id INT NOT NULL REFERENCES branches(id) ON DELETE CASCADE,
    year_id INT NOT NULL REFERENCES years(id) ON DELETE CASCADE,
    section_id INT NOT NULL REFERENCES sections(id) ON DELETE CASCADE,
    subject_id INT NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
    faculty_id UUID NOT NULL REFERENCES faculty_profiles(id) ON DELETE CASCADE,
    classroom_id INT REFERENCES classrooms(id) ON DELETE SET NULL,
    lab_id INT REFERENCES labs(id) ON DELETE SET NULL,
    day_of_week INT NOT NULL CHECK (day_of_week BETWEEN 1 AND 7),
    period_id UUID REFERENCES timetable_periods(id) ON DELETE SET NULL,
    start_time TIME NOT NULL,
    end_time TIME NOT NULL,
    class_type VARCHAR(30) DEFAULT 'theory' CHECK (class_type IN ('theory', 'practical', 'tutorial', 'seminar')),
    status VARCHAR(30) DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'cancelled', 'rescheduled', 'substituted')),
    created_by UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT check_entry_time_valid CHECK (end_time > start_time)
);

-- 5. Timetable Substitutions (Temporary faculty substitutions without mutating original schedule)
CREATE TABLE IF NOT EXISTS timetable_substitutions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    schedule_entry_id UUID NOT NULL REFERENCES timetable_schedule_entries(id) ON DELETE CASCADE,
    original_faculty_id UUID NOT NULL REFERENCES faculty_profiles(id) ON DELETE CASCADE,
    substitute_faculty_id UUID NOT NULL REFERENCES faculty_profiles(id) ON DELETE CASCADE,
    effective_date DATE NOT NULL,
    reason TEXT NOT NULL,
    status VARCHAR(30) DEFAULT 'confirmed' CHECK (status IN ('pending', 'confirmed', 'rejected', 'cancelled')),
    created_by UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(schedule_entry_id, effective_date)
);

-- 6. Temporary Schedule Overrides (College events, special classes, revised schedules)
CREATE TABLE IF NOT EXISTS timetable_overrides (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    timetable_config_id UUID NOT NULL REFERENCES timetable_configs(id) ON DELETE CASCADE,
    branch_id INT REFERENCES branches(id) ON DELETE CASCADE,
    year_id INT REFERENCES years(id) ON DELETE CASCADE,
    section_id INT REFERENCES sections(id) ON DELETE CASCADE,
    effective_date DATE NOT NULL,
    override_type VARCHAR(50) DEFAULT 'special_schedule' CHECK (override_type IN ('holiday', 'exam', 'special_schedule', 'sports_day', 'cancellation')),
    title VARCHAR(150) NOT NULL,
    description TEXT,
    replacement_data JSONB, -- Optional structured replacement entries for this specific date
    status VARCHAR(30) DEFAULT 'active' CHECK (status IN ('active', 'inactive', 'revoked')),
    created_by UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 7. Publication History & Versioning
CREATE TABLE IF NOT EXISTS timetable_publications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    timetable_config_id UUID NOT NULL REFERENCES timetable_configs(id) ON DELETE CASCADE,
    version_number INT NOT NULL DEFAULT 1,
    published_by UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    published_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    publication_notes TEXT,
    snapshot_data JSONB -- Full JSON snapshot of all schedule entries at time of publication
);

-- 8. Audit Change Logs
CREATE TABLE IF NOT EXISTS timetable_change_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    schedule_entry_id UUID REFERENCES timetable_schedule_entries(id) ON DELETE SET NULL,
    action VARCHAR(50) NOT NULL, -- e.g. 'CREATED', 'UPDATED', 'DELETED', 'SUBSTITUTED', 'PUBLISHED'
    previous_values JSONB,
    new_values JSONB,
    reason TEXT,
    changed_by UUID REFERENCES users(id) ON DELETE SET NULL,
    changed_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- =====================================================================
-- INDEXES FOR HIGH-PERFORMANCE CONFLICT CHECKS & REAL-TIME QUERIES
-- =====================================================================

CREATE INDEX IF NOT EXISTS idx_sched_faculty_day ON timetable_schedule_entries(faculty_id, day_of_week);
CREATE INDEX IF NOT EXISTS idx_sched_classroom_day ON timetable_schedule_entries(classroom_id, day_of_week);
CREATE INDEX IF NOT EXISTS idx_sched_section_day ON timetable_schedule_entries(section_id, day_of_week);
CREATE INDEX IF NOT EXISTS idx_sched_lab_day ON timetable_schedule_entries(lab_id, day_of_week);
CREATE INDEX IF NOT EXISTS idx_sched_config ON timetable_schedule_entries(timetable_config_id);
CREATE INDEX IF NOT EXISTS idx_substitutions_date ON timetable_substitutions(effective_date, substitute_faculty_id);
CREATE INDEX IF NOT EXISTS idx_overrides_date ON timetable_overrides(effective_date);
