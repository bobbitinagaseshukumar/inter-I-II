-- =====================================================================
-- Migration 020: Complete Academic Year Management System Schema
-- Reconciles existing integer-keyed academic_years, branches, sections,
-- classrooms, colleges, and UUID-keyed users & college_holidays.
-- =====================================================================

-- 1. Extend master academic_years table safely
ALTER TABLE academic_years
    ADD COLUMN IF NOT EXISTS is_archived BOOLEAN DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS created_by UUID REFERENCES users(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS updated_by UUID REFERENCES users(id) ON DELETE SET NULL;

UPDATE academic_years SET status = 'ACTIVE' WHERE is_current = TRUE AND (status IS NULL OR status = 'active');
UPDATE academic_years SET status = 'COMPLETED' WHERE is_current = FALSE AND (status IS NULL OR status IN ('active', 'closed'));

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_academic_years_date_order') THEN
        ALTER TABLE academic_years ADD CONSTRAINT chk_academic_years_date_order CHECK (end_date > start_date);
    END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS uq_academic_year_code_per_college
    ON academic_years(COALESCE(college_id, 1), LOWER(code))
    WHERE code IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_ay_college ON academic_years(college_id);
CREATE INDEX IF NOT EXISTS idx_ay_status ON academic_years(status);
CREATE INDEX IF NOT EXISTS idx_ay_dates ON academic_years(start_date, end_date);

-- 2. Extend existing college_holidays table (non-destructive holiday enrichment)
ALTER TABLE college_holidays
    ADD COLUMN IF NOT EXISTS applicable_branches JSONB DEFAULT '[]'::jsonb,
    ADD COLUMN IF NOT EXISTS applicable_sections JSONB DEFAULT '[]'::jsonb,
    ADD COLUMN IF NOT EXISTS repeat_annually BOOLEAN DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS notice_pdf_url TEXT,
    ADD COLUMN IF NOT EXISTS status VARCHAR(20) DEFAULT 'published',
    ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP;

CREATE UNIQUE INDEX IF NOT EXISTS uq_holiday_per_year_date
    ON college_holidays(COALESCE(academic_year_id, 2), LOWER(holiday_name), start_date)
    WHERE is_active = TRUE;

-- 3. Academic Year Settings (Normalized structured columns + flexible config JSONB)
CREATE TABLE IF NOT EXISTS academic_year_settings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    academic_year_id INT UNIQUE NOT NULL REFERENCES academic_years(id) ON DELETE CASCADE,
    institution_id INT REFERENCES colleges(id) ON DELETE SET NULL DEFAULT 1,
    weekly_holidays JSONB NOT NULL DEFAULT '["Sunday"]'::jsonb,
    college_start_time TIME NOT NULL DEFAULT '08:30:00',
    college_end_time TIME NOT NULL DEFAULT '16:30:00',
    break_start_time TIME DEFAULT '12:45:00',
    break_end_time TIME DEFAULT '13:30:00',
    academic_structure_type VARCHAR(30) NOT NULL DEFAULT 'annual_terms',
    total_terms INT NOT NULL DEFAULT 2,
    working_days_per_week INT NOT NULL DEFAULT 6,
    admission_open_date DATE,
    admission_close_date DATE,
    admission_instructions TEXT,
    admission_prospectus_url TEXT,
    admission_contact_info TEXT,
    exam_schedules JSONB DEFAULT '[]'::jsonb,
    fee_open_date DATE,
    fee_close_date DATE,
    fee_installment_plan JSONB DEFAULT '[]'::jsonb,
    notification_settings JSONB DEFAULT '{"notify_students":true,"notify_parents":true,"notify_faculty":true}'::jsonb,
    configuration_data JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_ay_settings_year ON academic_year_settings(academic_year_id);

INSERT INTO academic_year_settings (
    academic_year_id, institution_id, academic_structure_type, total_terms,
    admission_open_date, admission_close_date, fee_open_date, fee_close_date
)
SELECT
    id, COALESCE(college_id, 1), 'annual_terms', 2,
    admissions_start_date, admissions_end_date, start_date, end_date
FROM academic_years
ON CONFLICT (academic_year_id) DO NOTHING;

-- 4. Academic Periods (Terms / Semesters / Quarters per Academic Year)
CREATE TABLE IF NOT EXISTS academic_periods (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    academic_year_id INT NOT NULL REFERENCES academic_years(id) ON DELETE CASCADE,
    period_name VARCHAR(100) NOT NULL,
    period_code VARCHAR(50),
    period_type VARCHAR(30) NOT NULL DEFAULT 'term',
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    display_order INT NOT NULL DEFAULT 1,
    allow_overlap BOOLEAN DEFAULT FALSE,
    status VARCHAR(20) NOT NULL DEFAULT 'planned',
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_period_dates CHECK (end_date >= start_date)
);

CREATE INDEX IF NOT EXISTS idx_periods_ay ON academic_periods(academic_year_id, display_order);

-- Seed default Term 1 / Term 2 for current academic years if empty
INSERT INTO academic_periods (academic_year_id, period_name, period_code, period_type, start_date, end_date, display_order, status)
SELECT id, 'Term 1 (First Half)', COALESCE(code, 'AY') || '-T1', 'term', start_date, (start_date + INTERVAL '5 months')::date, 1,
       CASE WHEN is_current THEN 'active' ELSE 'completed' END
FROM academic_years ay
WHERE NOT EXISTS (SELECT 1 FROM academic_periods ap WHERE ap.academic_year_id = ay.id);

INSERT INTO academic_periods (academic_year_id, period_name, period_code, period_type, start_date, end_date, display_order, status)
SELECT id, 'Term 2 (Second Half)', COALESCE(code, 'AY') || '-T2', 'term', (start_date + INTERVAL '5 months 1 day')::date, end_date, 2,
       CASE WHEN is_current THEN 'upcoming' ELSE 'completed' END
FROM academic_years ay
WHERE (SELECT COUNT(*) FROM academic_periods ap WHERE ap.academic_year_id = ay.id) < 2;

-- 5. Year-Wise Branch Availability (Preserves Branch Master without duplicating records)
CREATE TABLE IF NOT EXISTS academic_year_branches (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    academic_year_id INT NOT NULL REFERENCES academic_years(id) ON DELETE CASCADE,
    branch_id INT NOT NULL REFERENCES branches(id) ON DELETE CASCADE,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    coordinator_id UUID REFERENCES users(id) ON DELETE SET NULL,
    coordinator_name VARCHAR(255),
    section_capacity INT DEFAULT 60,
    courses_config JSONB DEFAULT '[]'::jsonb,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(academic_year_id, branch_id)
);

CREATE INDEX IF NOT EXISTS idx_ay_branches ON academic_year_branches(academic_year_id, branch_id);

INSERT INTO academic_year_branches (academic_year_id, branch_id, is_active, coordinator_name, section_capacity)
SELECT ay.id, b.id, b.is_active, b.coordinator_name, COALESCE(b.seat_capacity, 60)
FROM academic_years ay
CROSS JOIN branches b
WHERE b.is_deleted = FALSE
ON CONFLICT (academic_year_id, branch_id) DO NOTHING;

-- 6. Year-Wise Section Availability & Assignment
CREATE TABLE IF NOT EXISTS academic_year_sections (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    academic_year_id INT NOT NULL REFERENCES academic_years(id) ON DELETE CASCADE,
    branch_id INT NOT NULL REFERENCES branches(id) ON DELETE CASCADE,
    section_id INT NOT NULL REFERENCES sections(id) ON DELETE CASCADE,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    student_capacity INT NOT NULL DEFAULT 60,
    class_teacher_id UUID REFERENCES users(id) ON DELETE SET NULL,
    class_teacher_name VARCHAR(255),
    classroom_id INT REFERENCES classrooms(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(academic_year_id, section_id)
);

CREATE INDEX IF NOT EXISTS idx_ay_sections ON academic_year_sections(academic_year_id, branch_id, section_id);

INSERT INTO academic_year_sections (academic_year_id, branch_id, section_id, is_active, student_capacity, class_teacher_name, classroom_id)
SELECT COALESCE(s.academic_year_id, (SELECT id FROM academic_years WHERE is_current = TRUE LIMIT 1)), s.branch_id, s.id, s.is_active, COALESCE(s.max_capacity, 60), s.class_teacher_name, s.classroom_id
FROM sections s
WHERE COALESCE(s.academic_year_id, (SELECT id FROM academic_years WHERE is_current = TRUE LIMIT 1)) IS NOT NULL
ON CONFLICT (academic_year_id, section_id) DO NOTHING;

-- 7. Normalized Academic Calendar Events (Year/Branch/Section/Audience Aware)
CREATE TABLE IF NOT EXISTS academic_calendar_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    academic_year_id INT NOT NULL REFERENCES academic_years(id) ON DELETE CASCADE,
    branch_id INT REFERENCES branches(id) ON DELETE SET NULL,
    section_id INT REFERENCES sections(id) ON DELETE SET NULL,
    event_title VARCHAR(200) NOT NULL,
    event_description TEXT,
    event_type VARCHAR(50) NOT NULL DEFAULT 'ACADEMIC', -- ACADEMIC, HOLIDAY, EXAMINATION, ADMISSION, CULTURAL, SPORTS, MEETING, OTHER
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    start_time TIME,
    end_time TIME,
    is_holiday BOOLEAN NOT NULL DEFAULT FALSE,
    visibility VARCHAR(30) NOT NULL DEFAULT 'all_portals', -- all_portals, students_parents, faculty_only, admin_only
    status VARCHAR(20) NOT NULL DEFAULT 'published', -- draft, published, archived
    created_by UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_cal_event_dates CHECK (end_date >= start_date)
);

CREATE INDEX IF NOT EXISTS idx_cal_events_year_dates ON academic_calendar_events(academic_year_id, start_date, end_date);
CREATE INDEX IF NOT EXISTS idx_cal_events_status ON academic_calendar_events(status, visibility);

-- Seed baseline academic calendar events for current year if empty
INSERT INTO academic_calendar_events (academic_year_id, event_title, event_description, event_type, start_date, end_date, visibility, status)
SELECT id, 'Academic Session Commencement & Orientation', 'Opening day assembly and orientation for intermediate streams.', 'ACADEMIC', start_date, start_date, 'all_portals', 'published'
FROM academic_years ay
WHERE NOT EXISTS (SELECT 1 FROM academic_calendar_events ace WHERE ace.academic_year_id = ay.id);

-- 8. Academic Year Transition Logs & Task Tracker
CREATE TABLE IF NOT EXISTS academic_year_transition_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    institution_id INT REFERENCES colleges(id) ON DELETE SET NULL DEFAULT 1,
    source_academic_year_id INT NOT NULL REFERENCES academic_years(id) ON DELETE RESTRICT,
    destination_academic_year_id INT NOT NULL REFERENCES academic_years(id) ON DELETE RESTRICT,
    initiated_by UUID REFERENCES users(id) ON DELETE SET NULL,
    transition_status VARCHAR(30) NOT NULL DEFAULT 'previewed', -- previewed, in_progress, completed, partial_failure, finalized
    started_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    completed_at TIMESTAMPTZ,
    transition_summary JSONB DEFAULT '{}'::jsonb,
    error_details JSONB,
    idempotency_key VARCHAR(160) UNIQUE,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_ay_trans_src_dst ON academic_year_transition_logs(source_academic_year_id, destination_academic_year_id);

CREATE TABLE IF NOT EXISTS academic_year_transition_tasks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    transition_id UUID NOT NULL REFERENCES academic_year_transition_logs(id) ON DELETE CASCADE,
    task_code VARCHAR(100) NOT NULL,
    task_name VARCHAR(200) NOT NULL,
    task_description TEXT,
    task_status VARCHAR(30) NOT NULL DEFAULT 'pending', -- pending, running, completed, failed
    total_records INT NOT NULL DEFAULT 0,
    processed_records INT NOT NULL DEFAULT 0,
    error_count INT NOT NULL DEFAULT 0,
    payload_json JSONB DEFAULT '{}'::jsonb,
    started_at TIMESTAMPTZ,
    completed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_ay_trans_tasks ON academic_year_transition_tasks(transition_id, task_status);

-- Attach updated_at automatic touch triggers cleanly
DO $$
DECLARE
    tbl TEXT;
BEGIN
    FOREACH tbl IN ARRAY ARRAY[
        'academic_year_settings', 'academic_periods', 'academic_year_branches',
        'academic_year_sections', 'academic_calendar_events',
        'academic_year_transition_logs', 'academic_year_transition_tasks',
        'college_holidays'
    ]
    LOOP
        EXECUTE format('DROP TRIGGER IF EXISTS trg_touch_%I ON %I', tbl, tbl);
        EXECUTE format('CREATE TRIGGER trg_touch_%I BEFORE UPDATE ON %I FOR EACH ROW EXECUTE FUNCTION touch_updated_at()', tbl, tbl);
    END LOOP;
END $$;
