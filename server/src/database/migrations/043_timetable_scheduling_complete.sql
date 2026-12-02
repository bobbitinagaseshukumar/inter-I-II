-- ============================================================================
-- Migration 043: Complete Timetable, Classroom & Academic Scheduling (Prompt 23)
-- Safely extends Prompt 8 schema (classrooms, labs, faculty_availability,
-- timetable_working_settings, timetable_schedule_entries, timetable_configs,
-- timetable_settings) and adds room_availability + timetable_change_requests
-- + timetable_change_approvals. Non-destructive and strictly idempotent.
-- ============================================================================

-- 1. Extend classrooms with maintenance & assignment controls
ALTER TABLE classrooms
  ADD COLUMN IF NOT EXISTS maintenance_status VARCHAR(30) DEFAULT 'available'
    CHECK (maintenance_status IN ('available', 'maintenance', 'reserved', 'inactive')),
  ADD COLUMN IF NOT EXISTS maintenance_reason TEXT,
  ADD COLUMN IF NOT EXISTS equipment_required JSONB DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS assigned_branch_id INT REFERENCES branches(id) ON DELETE SET NULL;

-- 2. Extend labs with room type, maintenance controls, and equipment metadata
ALTER TABLE labs
  ADD COLUMN IF NOT EXISTS room_type VARCHAR(40) DEFAULT 'laboratory',
  ADD COLUMN IF NOT EXISTS maintenance_status VARCHAR(30) DEFAULT 'available'
    CHECK (maintenance_status IN ('available', 'maintenance', 'reserved', 'inactive')),
  ADD COLUMN IF NOT EXISTS maintenance_reason TEXT,
  ADD COLUMN IF NOT EXISTS equipment_required JSONB DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS status VARCHAR(30) DEFAULT 'active';

-- 3. Room & Lab Time-Slot Availability / Maintenance Blocks
CREATE TABLE IF NOT EXISTS room_availability (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  classroom_id INT REFERENCES classrooms(id) ON DELETE CASCADE,
  lab_id INT REFERENCES labs(id) ON DELETE CASCADE,
  day_of_week INT CHECK (day_of_week BETWEEN 1 AND 7),
  start_time TIME,
  end_time TIME,
  availability_status VARCHAR(30) NOT NULL DEFAULT 'unavailable'
    CHECK (availability_status IN ('available', 'unavailable', 'maintenance', 'reserved')),
  reason TEXT,
  academic_year_id INT REFERENCES academic_years(id) ON DELETE SET NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  CHECK (classroom_id IS NOT NULL OR lab_id IS NOT NULL)
);
CREATE INDEX IF NOT EXISTS idx_room_avail_lookup
  ON room_availability (classroom_id, lab_id, day_of_week, is_active);

-- 4. Extend faculty_availability with rule classification & approval tracking
ALTER TABLE faculty_availability
  ADD COLUMN IF NOT EXISTS rule_type VARCHAR(30) DEFAULT 'unavailable'
    CHECK (rule_type IN ('available', 'unavailable', 'preferred', 'max_consecutive', 'restriction')),
  ADD COLUMN IF NOT EXISTS academic_year_id INT REFERENCES academic_years(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS approved_by UUID REFERENCES users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP;

-- 5. Extend timetable_working_settings with branch overrides, Saturday mode & day-level timing rules
ALTER TABLE timetable_working_settings
  ADD COLUMN IF NOT EXISTS branch_id INT REFERENCES branches(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS saturday_mode VARCHAR(30) DEFAULT 'REGULAR'
    CHECK (saturday_mode IN ('REGULAR', 'HALF_DAY', 'HOLIDAY', 'ALTERNATE')),
  ADD COLUMN IF NOT EXISTS day_schedules JSONB DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP;

-- 6. Extend timetable_schedule_entries for double-period practicals & lab assistants
ALTER TABLE timetable_schedule_entries
  ADD COLUMN IF NOT EXISTS is_double_period BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS paired_entry_id UUID,
  ADD COLUMN IF NOT EXISTS practical_group VARCHAR(40),
  ADD COLUMN IF NOT EXISTS assistant_faculty_id UUID REFERENCES faculty_profiles(id) ON DELETE SET NULL;

-- Atomic DB uniqueness on active lab slots (prevent simultaneous lab booking)
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE indexname = 'uq_tse_lab_active_slot') THEN
    CREATE UNIQUE INDEX uq_tse_lab_active_slot
      ON timetable_schedule_entries (timetable_config_id, lab_id, day_of_week, period_id)
      WHERE lab_id IS NOT NULL AND UPPER(COALESCE(status, 'ACTIVE')) IN ('SCHEDULED', 'ACTIVE', 'PUBLISHED');
  END IF;
END $$;

-- 7. Timetable Change Requests & Approval Audit Trail
CREATE TABLE IF NOT EXISTS timetable_change_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  timetable_config_id UUID NOT NULL REFERENCES timetable_configs(id) ON DELETE CASCADE,
  schedule_entry_id UUID REFERENCES timetable_schedule_entries(id) ON DELETE SET NULL,
  request_type VARCHAR(40) NOT NULL DEFAULT 'SLOT_SWAP'
    CHECK (request_type IN ('SLOT_SWAP', 'FACULTY_CHANGE', 'ROOM_CHANGE', 'TIME_ADJUSTMENT', 'SUBSTITUTION', 'NEW_SLOT', 'CANCEL_SLOT')),
  requested_by UUID REFERENCES users(id) ON DELETE SET NULL,
  branch_id INT REFERENCES branches(id) ON DELETE SET NULL,
  section_id INT REFERENCES sections(id) ON DELETE SET NULL,
  proposed_changes JSONB NOT NULL DEFAULT '{}'::jsonb,
  reason TEXT NOT NULL,
  priority VARCHAR(20) NOT NULL DEFAULT 'NORMAL' CHECK (priority IN ('LOW', 'NORMAL', 'HIGH', 'URGENT')),
  status VARCHAR(30) NOT NULL DEFAULT 'DRAFT'
    CHECK (status IN ('DRAFT', 'SUBMITTED', 'UNDER_REVIEW', 'APPROVED', 'REJECTED', 'APPLIED', 'CANCELLED')),
  reviewed_by UUID REFERENCES users(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  review_remarks TEXT,
  applied_by UUID REFERENCES users(id) ON DELETE SET NULL,
  applied_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_tcr_status_config
  ON timetable_change_requests (timetable_config_id, status, created_at DESC);

CREATE TABLE IF NOT EXISTS timetable_change_approvals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  change_request_id UUID NOT NULL REFERENCES timetable_change_requests(id) ON DELETE CASCADE,
  action VARCHAR(30) NOT NULL CHECK (action IN ('CREATED', 'SUBMITTED', 'REVIEWED', 'APPROVED', 'REJECTED', 'APPLIED', 'CANCELLED')),
  actor_id UUID REFERENCES users(id) ON DELETE SET NULL,
  comments TEXT,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 8. Extend timetable_configs & timetable_settings for unpublish audit and advanced scheduler flags
ALTER TABLE timetable_configs
  ADD COLUMN IF NOT EXISTS unpublished_by UUID REFERENCES users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS unpublished_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS unpublish_reason TEXT;

ALTER TABLE timetable_settings
  ADD COLUMN IF NOT EXISTS block_slot_on_approved_leave BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS enforce_double_period_for_lab BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS allow_draft_preview_for_hod BOOLEAN NOT NULL DEFAULT TRUE;
