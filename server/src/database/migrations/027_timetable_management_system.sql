-- =====================================================================
-- MIGRATION 027: COMPLETE TIMETABLE MANAGEMENT SYSTEM (PROMPT 8)
-- Reuses canonical timetable_configs, timetable_periods, timetable_schedule_entries,
-- timetable_versions, timetable_publications, timetable_substitutions, timetable_working_settings,
-- timetable_subject_requirements, timetable_change_logs, classrooms, labs, college_holidays,
-- faculty_profiles, branches, sections, subjects, academic_years, notifications
-- =====================================================================

-- 1. Extend canonical timetable_configs
ALTER TABLE timetable_configs
  ADD COLUMN IF NOT EXISTS institution_id INTEGER DEFAULT 1,
  ADD COLUMN IF NOT EXISTS branch_id INTEGER REFERENCES branches(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS year_id INTEGER REFERENCES years(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS section_id INTEGER REFERENCES sections(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS approval_status VARCHAR(30) DEFAULT 'DRAFT',
  ADD COLUMN IF NOT EXISTS submitted_by UUID REFERENCES users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS submitted_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS approved_by UUID REFERENCES users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS approved_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS published_by UUID REFERENCES users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS published_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS current_version_number INTEGER DEFAULT 1,
  ADD COLUMN IF NOT EXISTS is_archived BOOLEAN DEFAULT FALSE;

UPDATE timetable_configs
   SET approval_status = CASE
     WHEN LOWER(COALESCE(status, '')) = 'published' THEN 'PUBLISHED'
     WHEN LOWER(COALESCE(status, '')) = 'approved' THEN 'APPROVED'
     WHEN LOWER(COALESCE(status, '')) = 'under_review' THEN 'UNDER_REVIEW'
     WHEN LOWER(COALESCE(status, '')) = 'archived' THEN 'ARCHIVED'
     ELSE 'DRAFT'
   END
 WHERE approval_status IS NULL OR approval_status = 'DRAFT';

-- 2. Extend timetable_periods
ALTER TABLE timetable_periods
  ADD COLUMN IF NOT EXISTS duration_minutes INTEGER,
  ADD COLUMN IF NOT EXISTS break_type VARCHAR(40),
  ADD COLUMN IF NOT EXISTS session_mode VARCHAR(40) DEFAULT 'regular',
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP;

UPDATE timetable_periods
   SET duration_minutes = GREATEST(5, EXTRACT(EPOCH FROM (end_time - start_time))::int / 60)
 WHERE duration_minutes IS NULL;

-- 3. Partial uniqueness & overlap protection on canonical timetable_schedule_entries
-- Prevents double-booking section, faculty, or room inside the same timetable config for active slots
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE indexname = 'uq_tse_section_active_slot') THEN
    CREATE UNIQUE INDEX uq_tse_section_active_slot
      ON timetable_schedule_entries (timetable_config_id, section_id, day_of_week, period_id)
      WHERE UPPER(COALESCE(status, 'ACTIVE')) IN ('ACTIVE', 'PUBLISHED');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE indexname = 'uq_tse_faculty_active_slot') THEN
    CREATE UNIQUE INDEX uq_tse_faculty_active_slot
      ON timetable_schedule_entries (timetable_config_id, faculty_id, day_of_week, period_id)
      WHERE UPPER(COALESCE(status, 'ACTIVE')) IN ('ACTIVE', 'PUBLISHED');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE indexname = 'uq_tse_room_active_slot') THEN
    CREATE UNIQUE INDEX uq_tse_room_active_slot
      ON timetable_schedule_entries (timetable_config_id, classroom_id, day_of_week, period_id)
      WHERE classroom_id IS NOT NULL AND UPPER(COALESCE(status, 'ACTIVE')) IN ('ACTIVE', 'PUBLISHED');
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_tse_branch_section ON timetable_schedule_entries(branch_id, section_id);
CREATE INDEX IF NOT EXISTS idx_tse_faculty_day ON timetable_schedule_entries(faculty_id, day_of_week);
CREATE INDEX IF NOT EXISTS idx_tse_subject ON timetable_schedule_entries(subject_id);

-- 4. Extend timetable_versions & timetable_change_logs
ALTER TABLE timetable_versions
  ADD COLUMN IF NOT EXISTS previous_version_id UUID REFERENCES timetable_versions(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS section_id INTEGER REFERENCES sections(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS branch_id INTEGER REFERENCES branches(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS academic_year_id INTEGER REFERENCES academic_years(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS change_summary TEXT,
  ADD COLUMN IF NOT EXISTS restored_from_version_id UUID REFERENCES timetable_versions(id) ON DELETE SET NULL;

ALTER TABLE timetable_change_logs
  ADD COLUMN IF NOT EXISTS timetable_config_id UUID REFERENCES timetable_configs(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS version_number INTEGER DEFAULT 1,
  ADD COLUMN IF NOT EXISTS actor_role VARCHAR(40);

-- 5. Extend timetable_substitutions so original entries are never overwritten
ALTER TABLE timetable_substitutions
  ADD COLUMN IF NOT EXISTS timetable_config_id UUID REFERENCES timetable_configs(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS branch_id INTEGER REFERENCES branches(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS section_id INTEGER REFERENCES sections(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS subject_id INTEGER REFERENCES subjects(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS period_id UUID REFERENCES timetable_periods(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS day_of_week INTEGER,
  ADD COLUMN IF NOT EXISTS approved_by UUID REFERENCES users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS approved_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS notification_sent BOOLEAN DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP;

CREATE INDEX IF NOT EXISTS idx_tt_subs_date_faculty ON timetable_substitutions(effective_date, original_faculty_id, status);

-- 6. Extend college_holidays for Working Days, Special Working Days, Half-Days & Suspended Schedules
ALTER TABLE college_holidays
  ADD COLUMN IF NOT EXISTS suspend_normal_timetable BOOLEAN DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS is_half_day BOOLEAN DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS half_day_session VARCHAR(20),
  ADD COLUMN IF NOT EXISTS day_category VARCHAR(40) DEFAULT 'Holiday',
  ADD COLUMN IF NOT EXISTS updated_by UUID REFERENCES users(id) ON DELETE SET NULL;

-- 7. Timetable Templates
CREATE TABLE IF NOT EXISTS timetable_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  institution_id INTEGER DEFAULT 1,
  template_name VARCHAR(160) NOT NULL,
  description TEXT,
  academic_year_id INTEGER REFERENCES academic_years(id) ON DELETE SET NULL,
  branch_id INTEGER REFERENCES branches(id) ON DELETE SET NULL,
  working_days INTEGER[] DEFAULT ARRAY[1,2,3,4,5,6],
  periods_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  subject_distribution_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  session_types_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  is_archived BOOLEAN DEFAULT FALSE,
  created_by UUID REFERENCES users(id) ON DELETE SET NULL,
  updated_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_timetable_templates_name ON timetable_templates (LOWER(TRIM(template_name))) WHERE is_archived = FALSE;

-- 8. Timetable Approvals Workflow History
CREATE TABLE IF NOT EXISTS timetable_approvals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  timetable_config_id UUID NOT NULL REFERENCES timetable_configs(id) ON DELETE CASCADE,
  version_number INTEGER NOT NULL DEFAULT 1,
  action VARCHAR(30) NOT NULL, -- SUBMITTED | APPROVED | REJECTED | PUBLISHED | ARCHIVED | RESTORED
  actor_id UUID REFERENCES users(id) ON DELETE SET NULL,
  actor_role VARCHAR(40),
  remarks TEXT,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_tt_approvals_cfg ON timetable_approvals(timetable_config_id, created_at DESC);

-- 9. Live Conflict Registry
CREATE TABLE IF NOT EXISTS timetable_conflicts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  timetable_config_id UUID NOT NULL REFERENCES timetable_configs(id) ON DELETE CASCADE,
  schedule_entry_id UUID REFERENCES timetable_schedule_entries(id) ON DELETE SET NULL,
  conflict_type VARCHAR(50) NOT NULL, -- FACULTY_OVERLAP | SECTION_OVERLAP | ROOM_OVERLAP | SUBJECT_EXCESS | SUBJECT_SHORTFALL | WORKLOAD_EXCEEDED | AVAILABILITY_CONFLICT | HOLIDAY_CONFLICT
  severity VARCHAR(20) NOT NULL DEFAULT 'CRITICAL', -- CRITICAL | WARNING
  section_id INTEGER REFERENCES sections(id) ON DELETE SET NULL,
  faculty_id UUID REFERENCES faculty_profiles(id) ON DELETE SET NULL,
  classroom_id INTEGER REFERENCES classrooms(id) ON DELETE SET NULL,
  subject_id INTEGER REFERENCES subjects(id) ON DELETE SET NULL,
  day_of_week INTEGER,
  period_id UUID REFERENCES timetable_periods(id) ON DELETE SET NULL,
  description TEXT NOT NULL,
  suggested_resolution TEXT,
  resolved_status VARCHAR(20) NOT NULL DEFAULT 'OPEN', -- OPEN | RESOLVED | IGNORED
  resolved_by UUID REFERENCES users(id) ON DELETE SET NULL,
  resolved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_tt_conflicts_cfg_status ON timetable_conflicts(timetable_config_id, resolved_status, severity);

-- 10. Classroom Reservations & Explicit Room Allocations
CREATE TABLE IF NOT EXISTS classroom_reservations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  classroom_id INTEGER NOT NULL REFERENCES classrooms(id) ON DELETE CASCADE,
  timetable_config_id UUID REFERENCES timetable_configs(id) ON DELETE CASCADE,
  schedule_entry_id UUID REFERENCES timetable_schedule_entries(id) ON DELETE CASCADE,
  section_id INTEGER REFERENCES sections(id) ON DELETE SET NULL,
  academic_year_id INTEGER REFERENCES academic_years(id) ON DELETE SET NULL,
  day_of_week INTEGER,
  period_id UUID REFERENCES timetable_periods(id) ON DELETE SET NULL,
  reservation_date DATE,
  purpose VARCHAR(160) DEFAULT 'Scheduled Class',
  status VARCHAR(30) DEFAULT 'ACTIVE',
  reserved_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_cr_room_day ON classroom_reservations(classroom_id, day_of_week, period_id, status);

-- 11. Timetable Settings
CREATE TABLE IF NOT EXISTS timetable_settings (
  institution_id INTEGER PRIMARY KEY DEFAULT 1,
  default_max_consecutive_periods INTEGER DEFAULT 2,
  default_max_daily_faculty_periods INTEGER DEFAULT 6,
  require_approval_before_publish BOOLEAN DEFAULT TRUE,
  allow_cross_branch_faculty BOOLEAN DEFAULT TRUE,
  enforce_lab_room_for_practical BOOLEAN DEFAULT TRUE,
  notify_on_publish BOOLEAN DEFAULT TRUE,
  notify_on_substitution BOOLEAN DEFAULT TRUE,
  updated_by UUID REFERENCES users(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

INSERT INTO timetable_settings (institution_id) VALUES (1) ON CONFLICT (institution_id) DO NOTHING;

-- Prevent duplicate active room_number in classrooms safely
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE indexname = 'uq_classrooms_room_number_active') THEN
    CREATE UNIQUE INDEX uq_classrooms_room_number_active
      ON classrooms (LOWER(TRIM(room_number)))
      WHERE COALESCE(is_active, TRUE) = TRUE;
  END IF;
END $$;
