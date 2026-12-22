-- ============================================================================
-- MIGRATION 061: TIMETABLE & ACADEMIC SCHEDULING ENTERPRISE ENHANCEMENTS
-- Idempotent, non-destructive upgrade to existing timetable_settings & indexes.
-- Zero duplicate tables or academic records.
-- ============================================================================

-- 1. Extend canonical timetable_settings with capacity, exam blocking & homepage controls
ALTER TABLE timetable_settings
  ADD COLUMN IF NOT EXISTS enforce_room_capacity BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS block_exam_dates BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS auto_homepage_announcement_on_publish BOOLEAN NOT NULL DEFAULT FALSE;

-- 2. Performance indexes for cross-module capacity, exam overlap & conflict checks
CREATE INDEX IF NOT EXISTS idx_tse_cfg_section_status
  ON timetable_schedule_entries (timetable_config_id, section_id, status);

CREATE INDEX IF NOT EXISTS idx_tse_room_day_status
  ON timetable_schedule_entries (classroom_id, day_of_week, status)
  WHERE classroom_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_exam_subj_room_date
  ON examination_subjects (classroom_id, exam_date, start_time, end_time)
  WHERE classroom_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_student_enroll_sec_ay_status
  ON student_enrollments (section_id, academic_year_id, status);
