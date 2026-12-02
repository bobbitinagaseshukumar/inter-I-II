-- Align partial unique conflict indexes on timetable_schedule_entries with canonical 'scheduled' status
DROP INDEX IF EXISTS uq_tse_section_active_slot;
DROP INDEX IF EXISTS uq_tse_faculty_active_slot;
DROP INDEX IF EXISTS uq_tse_room_active_slot;

CREATE UNIQUE INDEX IF NOT EXISTS uq_tse_section_active_slot
  ON timetable_schedule_entries (timetable_config_id, section_id, day_of_week, period_id)
  WHERE UPPER(COALESCE(status, 'scheduled')) IN ('SCHEDULED', 'ACTIVE', 'PUBLISHED');

CREATE UNIQUE INDEX IF NOT EXISTS uq_tse_faculty_active_slot
  ON timetable_schedule_entries (timetable_config_id, faculty_id, day_of_week, period_id)
  WHERE UPPER(COALESCE(status, 'scheduled')) IN ('SCHEDULED', 'ACTIVE', 'PUBLISHED');

CREATE UNIQUE INDEX IF NOT EXISTS uq_tse_room_active_slot
  ON timetable_schedule_entries (timetable_config_id, classroom_id, day_of_week, period_id)
  WHERE classroom_id IS NOT NULL AND UPPER(COALESCE(status, 'scheduled')) IN ('SCHEDULED', 'ACTIVE', 'PUBLISHED');
