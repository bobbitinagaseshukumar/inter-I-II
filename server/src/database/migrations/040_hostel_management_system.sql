-- =====================================================================
-- Migration 040: Complete Hostel & Accommodation Management System
-- Reuses canonical students, parents, parent_student_links, faculty,
-- fee_heads ('HOSTEL'), student_fee_accounts, student_fee_charges,
-- expense_categories ('HOSTEL-OPS'), expense_requests, complaints, and
-- notifications tables. Configurable & zero fake operational records.
-- =====================================================================

INSERT INTO roles (name, display_name, description)
VALUES
  ('hostel_admin', 'Hostel Administrator', 'Hostel buildings, blocks, floors, rooms, beds, applications, allocations, transfers, vacating and operations'),
  ('chief_warden', 'Chief Hostel Warden', 'Oversight across assigned hostels, wardens, roll-call attendance, outpass approvals and safety escalations'),
  ('warden', 'Hostel Warden', 'Block and building supervision, hostel roll-call attendance, student outpasses, visitors and complaints'),
  ('hostel_security', 'Hostel Security Staff', 'Gate entry/exit verification for approved student outpasses and registered visitors'),
  ('mess_admin', 'Mess & Dining Administrator', 'Mess dining facilities, daily meal menus, meal attendance and dietary feedback')
ON CONFLICT (name) DO NOTHING;

INSERT INTO expense_categories (institution_id, name, code, description, budget_group, requires_chairman_approval, allow_recurring, is_active)
VALUES (1, 'Hostel & Mess Operations', 'HOSTEL-OPS', 'Hostel electricity, water, housekeeping, mess supplies, furniture, security and repairs', 'Hostel & Mess', FALSE, TRUE, TRUE)
ON CONFLICT (code) DO NOTHING;

-- 1. Hostel Infrastructure (Buildings -> Blocks -> Floors -> Rooms -> Beds)
CREATE TABLE IF NOT EXISTS hostels (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  hostel_code VARCHAR(40) UNIQUE NOT NULL,
  hostel_name VARCHAR(150) NOT NULL,
  hostel_category VARCHAR(60) NOT NULL DEFAULT 'Boys Hostel', -- 'Boys Hostel', 'Girls Hostel', 'Staff Accommodation', 'Guest Accommodation', 'Other'
  gender_eligibility VARCHAR(20) NOT NULL DEFAULT 'male', -- 'male', 'female', 'co_ed', 'staff'
  address TEXT,
  floors_count INT NOT NULL DEFAULT 3,
  total_rooms_declared INT NOT NULL DEFAULT 0,
  total_bed_capacity INT NOT NULL DEFAULT 0,
  admin_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  chief_warden_id UUID REFERENCES users(id) ON DELETE SET NULL,
  contact_number VARCHAR(30),
  emergency_contact VARCHAR(100),
  description TEXT,
  photo_url TEXT,
  operating_status VARCHAR(30) NOT NULL DEFAULT 'active', -- 'active', 'temporarily_closed', 'under_maintenance', 'inactive'
  created_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS hostel_blocks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  hostel_id UUID NOT NULL REFERENCES hostels(id) ON DELETE CASCADE,
  block_code VARCHAR(40) NOT NULL,
  block_name VARCHAR(120) NOT NULL,
  gender_eligibility VARCHAR(20) DEFAULT 'male',
  floors_count INT NOT NULL DEFAULT 1,
  declared_capacity INT NOT NULL DEFAULT 0,
  warden_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  contact_number VARCHAR(30),
  status VARCHAR(30) NOT NULL DEFAULT 'active',
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(hostel_id, block_code)
);

CREATE TABLE IF NOT EXISTS hostel_floors (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  hostel_id UUID NOT NULL REFERENCES hostels(id) ON DELETE CASCADE,
  block_id UUID NOT NULL REFERENCES hostel_blocks(id) ON DELETE CASCADE,
  floor_number INT NOT NULL,
  floor_name VARCHAR(80) NOT NULL,
  floor_capacity INT NOT NULL DEFAULT 0,
  status VARCHAR(30) NOT NULL DEFAULT 'active',
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(block_id, floor_number)
);

CREATE TABLE IF NOT EXISTS hostel_rooms (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  hostel_id UUID NOT NULL REFERENCES hostels(id) ON DELETE CASCADE,
  block_id UUID NOT NULL REFERENCES hostel_blocks(id) ON DELETE CASCADE,
  floor_id UUID REFERENCES hostel_floors(id) ON DELETE SET NULL,
  room_number VARCHAR(40) NOT NULL,
  room_type VARCHAR(40) NOT NULL DEFAULT 'double', -- 'single', 'double', 'three_sharing', 'four_sharing', 'dormitory'
  room_capacity INT NOT NULL CHECK (room_capacity > 0),
  has_attached_bathroom BOOLEAN DEFAULT FALSE,
  has_study_table BOOLEAN DEFAULT TRUE,
  has_fan BOOLEAN DEFAULT TRUE,
  has_ac BOOLEAN DEFAULT FALSE,
  furniture_details TEXT,
  room_condition VARCHAR(60) DEFAULT 'Good',
  status VARCHAR(30) NOT NULL DEFAULT 'available', -- 'available', 'partially_occupied', 'fully_occupied', 'under_maintenance', 'reserved', 'inactive'
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(block_id, room_number)
);

CREATE TABLE IF NOT EXISTS hostel_beds (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  hostel_id UUID NOT NULL REFERENCES hostels(id) ON DELETE CASCADE,
  block_id UUID NOT NULL REFERENCES hostel_blocks(id) ON DELETE CASCADE,
  floor_id UUID REFERENCES hostel_floors(id) ON DELETE SET NULL,
  room_id UUID NOT NULL REFERENCES hostel_rooms(id) ON DELETE CASCADE,
  bed_number VARCHAR(40) NOT NULL,
  bed_code VARCHAR(80) UNIQUE NOT NULL,
  bed_type VARCHAR(40) DEFAULT 'Single Cot',
  condition VARCHAR(60) DEFAULT 'Good',
  status VARCHAR(30) NOT NULL DEFAULT 'available', -- 'available', 'occupied', 'reserved', 'under_maintenance', 'inactive'
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(room_id, bed_number)
);

-- 2. Hostel Fee Configuration
CREATE TABLE IF NOT EXISTS hostel_fee_configurations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  academic_year_id INT REFERENCES academic_years(id) ON DELETE SET NULL,
  hostel_id UUID REFERENCES hostels(id) ON DELETE CASCADE,
  room_type VARCHAR(40) NOT NULL DEFAULT 'double',
  fee_head_id INT REFERENCES fee_heads(id) ON DELETE RESTRICT,
  annual_fee_amount NUMERIC(10, 2) NOT NULL DEFAULT 30000.00,
  security_deposit NUMERIC(10, 2) NOT NULL DEFAULT 5000.00,
  mess_fee_amount NUMERIC(10, 2) NOT NULL DEFAULT 15000.00,
  payment_frequency VARCHAR(30) DEFAULT 'annual',
  installment_count INT DEFAULT 2,
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 3. Student Applications & History
CREATE TABLE IF NOT EXISTS hostel_applications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  application_number VARCHAR(50) UNIQUE NOT NULL,
  student_id UUID NOT NULL REFERENCES student_profiles(id) ON DELETE CASCADE,
  parent_id UUID REFERENCES parent_profiles(id) ON DELETE SET NULL,
  academic_year_id INT REFERENCES academic_years(id) ON DELETE SET NULL,
  branch_id INT REFERENCES branches(id) ON DELETE SET NULL,
  section_id INT REFERENCES sections(id) ON DELETE SET NULL,
  preferred_hostel_id UUID REFERENCES hostels(id) ON DELETE RESTRICT,
  preferred_room_type VARCHAR(40) DEFAULT 'double',
  residential_address TEXT,
  parent_contact VARCHAR(30) NOT NULL,
  emergency_contact VARCHAR(100),
  medical_notes TEXT,
  special_requests TEXT,
  document_url TEXT,
  status VARCHAR(30) NOT NULL DEFAULT 'pending', -- 'pending', 'under_review', 'forwarded_to_principal', 'approved', 'rejected', 'waitlisted', 'info_requested', 'cancelled'
  review_notes TEXT,
  reviewed_by UUID REFERENCES users(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  submitted_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS hostel_application_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id UUID NOT NULL REFERENCES hostel_applications(id) ON DELETE CASCADE,
  previous_status VARCHAR(30),
  new_status VARCHAR(30) NOT NULL,
  remarks TEXT,
  changed_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 4. Allocations, Transfers & Vacating
CREATE TABLE IF NOT EXISTS hostel_allocations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  allocation_number VARCHAR(50) UNIQUE NOT NULL,
  application_id UUID REFERENCES hostel_applications(id) ON DELETE SET NULL,
  student_id UUID NOT NULL REFERENCES student_profiles(id) ON DELETE CASCADE,
  academic_year_id INT REFERENCES academic_years(id) ON DELETE SET NULL,
  hostel_id UUID NOT NULL REFERENCES hostels(id) ON DELETE RESTRICT,
  block_id UUID NOT NULL REFERENCES hostel_blocks(id) ON DELETE RESTRICT,
  floor_id UUID REFERENCES hostel_floors(id) ON DELETE SET NULL,
  room_id UUID NOT NULL REFERENCES hostel_rooms(id) ON DELETE RESTRICT,
  bed_id UUID NOT NULL REFERENCES hostel_beds(id) ON DELETE RESTRICT,
  effective_from DATE NOT NULL DEFAULT CURRENT_DATE,
  expected_vacating_date DATE,
  vacated_at TIMESTAMPTZ,
  fee_account_id UUID REFERENCES student_fee_accounts(id) ON DELETE SET NULL,
  fee_charge_id UUID REFERENCES student_fee_charges(id) ON DELETE SET NULL,
  annual_fee_amount NUMERIC(10, 2) DEFAULT 0.00,
  security_deposit NUMERIC(10, 2) DEFAULT 0.00,
  status VARCHAR(30) NOT NULL DEFAULT 'active', -- 'active', 'transferred', 'vacated', 'cancelled'
  allocated_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- Strict DB invariants: one active student per bed, and max one active hostel bed per student
CREATE UNIQUE INDEX IF NOT EXISTS uq_hostel_active_bed ON hostel_allocations(bed_id) WHERE status = 'active';
CREATE UNIQUE INDEX IF NOT EXISTS uq_hostel_active_student ON hostel_allocations(student_id) WHERE status = 'active';

CREATE TABLE IF NOT EXISTS hostel_allocation_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  allocation_id UUID NOT NULL REFERENCES hostel_allocations(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES student_profiles(id) ON DELETE CASCADE,
  action_type VARCHAR(40) NOT NULL, -- 'allocated', 'transferred', 'vacated', 'cancelled'
  hostel_id UUID REFERENCES hostels(id) ON DELETE SET NULL,
  room_id UUID REFERENCES hostel_rooms(id) ON DELETE SET NULL,
  bed_id UUID REFERENCES hostel_beds(id) ON DELETE SET NULL,
  notes TEXT,
  actor_id UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS hostel_transfer_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  request_number VARCHAR(50) UNIQUE NOT NULL,
  student_id UUID NOT NULL REFERENCES student_profiles(id) ON DELETE CASCADE,
  current_allocation_id UUID NOT NULL REFERENCES hostel_allocations(id) ON DELETE CASCADE,
  target_hostel_id UUID REFERENCES hostels(id) ON DELETE SET NULL,
  target_room_id UUID REFERENCES hostel_rooms(id) ON DELETE SET NULL,
  target_bed_id UUID REFERENCES hostel_beds(id) ON DELETE SET NULL,
  reason TEXT NOT NULL,
  status VARCHAR(30) NOT NULL DEFAULT 'pending', -- 'pending', 'warden_reviewed', 'approved', 'rejected'
  review_notes TEXT,
  requested_by UUID REFERENCES users(id) ON DELETE SET NULL,
  approved_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS hostel_vacating_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  request_number VARCHAR(50) UNIQUE NOT NULL,
  allocation_id UUID NOT NULL REFERENCES hostel_allocations(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES student_profiles(id) ON DELETE CASCADE,
  requested_vacate_date DATE NOT NULL DEFAULT CURRENT_DATE,
  reason TEXT NOT NULL,
  room_inspected BOOLEAN DEFAULT FALSE,
  property_returned BOOLEAN DEFAULT FALSE,
  dues_cleared BOOLEAN DEFAULT FALSE,
  damage_cost NUMERIC(10, 2) DEFAULT 0.00,
  refund_amount NUMERIC(10, 2) DEFAULT 0.00,
  status VARCHAR(30) NOT NULL DEFAULT 'submitted', -- 'submitted', 'warden_verified', 'approved', 'completed', 'rejected'
  requested_by UUID REFERENCES users(id) ON DELETE SET NULL,
  approved_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 5. Wardens & Hostel Staff
CREATE TABLE IF NOT EXISTS hostel_wardens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  faculty_id UUID REFERENCES faculty_profiles(id) ON DELETE SET NULL,
  employee_code VARCHAR(50) UNIQUE,
  full_name VARCHAR(150) NOT NULL,
  warden_role VARCHAR(40) NOT NULL DEFAULT 'warden', -- 'chief_warden', 'assistant_warden', 'block_warden', 'warden'
  assigned_hostel_id UUID REFERENCES hostels(id) ON DELETE SET NULL,
  assigned_block_id UUID REFERENCES hostel_blocks(id) ON DELETE SET NULL,
  phone VARCHAR(30) NOT NULL,
  email VARCHAR(150),
  emergency_contact VARCHAR(100),
  joining_date DATE DEFAULT CURRENT_DATE,
  employment_status VARCHAR(30) DEFAULT 'active',
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS hostel_staff_assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  employee_code VARCHAR(50),
  full_name VARCHAR(150) NOT NULL,
  staff_role VARCHAR(40) NOT NULL DEFAULT 'housekeeping', -- 'security', 'housekeeping', 'mess_staff', 'maintenance', 'office'
  hostel_id UUID REFERENCES hostels(id) ON DELETE SET NULL,
  block_id UUID REFERENCES hostel_blocks(id) ON DELETE SET NULL,
  phone VARCHAR(30) NOT NULL,
  duty_schedule VARCHAR(120) DEFAULT '06:00 - 14:00',
  employment_status VARCHAR(30) DEFAULT 'active',
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 6. Isolated Hostel Attendance & Outpasses
CREATE TABLE IF NOT EXISTS hostel_attendance_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  hostel_id UUID NOT NULL REFERENCES hostels(id) ON DELETE CASCADE,
  block_id UUID REFERENCES hostel_blocks(id) ON DELETE SET NULL,
  attendance_date DATE NOT NULL DEFAULT CURRENT_DATE,
  session_name VARCHAR(40) NOT NULL DEFAULT 'night', -- 'morning', 'evening', 'night', 'roll_call'
  recorded_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(hostel_id, block_id, attendance_date, session_name)
);

CREATE TABLE IF NOT EXISTS hostel_attendance_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID NOT NULL REFERENCES hostel_attendance_sessions(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES student_profiles(id) ON DELETE CASCADE,
  room_id UUID REFERENCES hostel_rooms(id) ON DELETE SET NULL,
  attendance_status VARCHAR(30) NOT NULL DEFAULT 'present', -- 'present', 'absent', 'on_leave', 'on_outpass', 'excused'
  marked_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  recorded_by UUID REFERENCES users(id) ON DELETE SET NULL,
  remarks TEXT,
  is_corrected BOOLEAN DEFAULT FALSE,
  correction_reason TEXT,
  corrected_by UUID REFERENCES users(id) ON DELETE SET NULL,
  UNIQUE(session_id, student_id)
);

CREATE TABLE IF NOT EXISTS hostel_outpass_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  outpass_number VARCHAR(50) UNIQUE NOT NULL,
  student_id UUID NOT NULL REFERENCES student_profiles(id) ON DELETE CASCADE,
  hostel_id UUID NOT NULL REFERENCES hostels(id) ON DELETE CASCADE,
  allocation_id UUID REFERENCES hostel_allocations(id) ON DELETE SET NULL,
  leave_request_id UUID REFERENCES student_leave_requests(id) ON DELETE SET NULL,
  outpass_type VARCHAR(40) NOT NULL DEFAULT 'day_outing', -- 'day_outing', 'overnight', 'weekend', 'emergency', 'medical', 'special_permission'
  departure_at TIMESTAMPTZ NOT NULL,
  expected_return_at TIMESTAMPTZ NOT NULL,
  actual_exit_at TIMESTAMPTZ,
  actual_return_at TIMESTAMPTZ,
  destination VARCHAR(200) NOT NULL,
  reason TEXT NOT NULL,
  emergency_contact VARCHAR(100),
  document_url TEXT,
  parent_consent_status VARCHAR(30) DEFAULT 'pending', -- 'not_required', 'pending', 'approved', 'rejected'
  parent_consented_by UUID REFERENCES users(id) ON DELETE SET NULL,
  parent_consented_at TIMESTAMPTZ,
  status VARCHAR(30) NOT NULL DEFAULT 'pending', -- 'pending', 'warden_reviewed', 'approved', 'exited', 'returned', 'rejected', 'expired'
  approved_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS hostel_outpass_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  outpass_id UUID NOT NULL REFERENCES hostel_outpass_records(id) ON DELETE CASCADE,
  event_type VARCHAR(40) NOT NULL,
  actor_id UUID REFERENCES users(id) ON DELETE SET NULL,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 7. Visitors & Entry/Exit
CREATE TABLE IF NOT EXISTS hostel_visitor_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  visitor_pass_number VARCHAR(50) UNIQUE NOT NULL,
  hostel_id UUID NOT NULL REFERENCES hostels(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES student_profiles(id) ON DELETE CASCADE,
  visitor_name VARCHAR(150) NOT NULL,
  visitor_phone VARCHAR(30) NOT NULL,
  visitor_category VARCHAR(40) NOT NULL DEFAULT 'parent', -- 'parent', 'guardian', 'relative', 'official', 'service_provider', 'other'
  id_type VARCHAR(40) DEFAULT 'Aadhaar',
  id_verified BOOLEAN DEFAULT FALSE,
  relationship VARCHAR(80),
  purpose TEXT NOT NULL,
  visit_date DATE NOT NULL DEFAULT CURRENT_DATE,
  expected_exit_at TIMESTAMPTZ,
  actual_entry_at TIMESTAMPTZ,
  actual_exit_at TIMESTAMPTZ,
  status VARCHAR(30) NOT NULL DEFAULT 'pending', -- 'pending', 'approved', 'inside', 'exited', 'rejected'
  approved_by UUID REFERENCES users(id) ON DELETE SET NULL,
  recorded_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 8. Mess Facilities, Menus, Isolated Meal Attendance & Feedback
CREATE TABLE IF NOT EXISTS hostel_mess_facilities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  mess_code VARCHAR(40) UNIQUE NOT NULL,
  mess_name VARCHAR(150) NOT NULL,
  hostel_id UUID REFERENCES hostels(id) ON DELETE SET NULL,
  location VARCHAR(150),
  capacity INT NOT NULL DEFAULT 150,
  operating_schedule VARCHAR(150) DEFAULT '07:00 - 21:30',
  in_charge_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  status VARCHAR(30) DEFAULT 'active',
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS hostel_mess_menus (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  mess_id UUID NOT NULL REFERENCES hostel_mess_facilities(id) ON DELETE CASCADE,
  menu_date DATE NOT NULL DEFAULT CURRENT_DATE,
  meal_type VARCHAR(30) NOT NULL, -- 'breakfast', 'lunch', 'snacks', 'dinner', 'special'
  menu_items TEXT NOT NULL,
  dietary_tags VARCHAR(120) DEFAULT 'Vegetarian / Standard',
  special_instructions TEXT,
  is_published BOOLEAN DEFAULT TRUE,
  published_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS hostel_mess_attendance (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  mess_id UUID NOT NULL REFERENCES hostel_mess_facilities(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES student_profiles(id) ON DELETE CASCADE,
  meal_date DATE NOT NULL DEFAULT CURRENT_DATE,
  meal_type VARCHAR(30) NOT NULL,
  verification_mode VARCHAR(30) DEFAULT 'manual',
  recorded_by UUID REFERENCES users(id) ON DELETE SET NULL,
  marked_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(mess_id, student_id, meal_date, meal_type)
);

CREATE TABLE IF NOT EXISTS hostel_mess_feedback (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  mess_id UUID NOT NULL REFERENCES hostel_mess_facilities(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES student_profiles(id) ON DELETE CASCADE,
  category VARCHAR(60) DEFAULT 'Food quality',
  rating INT CHECK (rating BETWEEN 1 AND 5),
  comments TEXT NOT NULL,
  is_sensitive BOOLEAN DEFAULT FALSE,
  admin_response TEXT,
  responded_by UUID REFERENCES users(id) ON DELETE SET NULL,
  status VARCHAR(30) DEFAULT 'open',
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 9. Maintenance, Complaints (linked to complaints), Discipline & Safety Incidents
CREATE TABLE IF NOT EXISTS hostel_maintenance_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_number VARCHAR(50) UNIQUE NOT NULL,
  hostel_id UUID NOT NULL REFERENCES hostels(id) ON DELETE CASCADE,
  block_id UUID REFERENCES hostel_blocks(id) ON DELETE SET NULL,
  room_id UUID REFERENCES hostel_rooms(id) ON DELETE SET NULL,
  issue_category VARCHAR(60) NOT NULL,
  description TEXT NOT NULL,
  priority VARCHAR(20) DEFAULT 'normal', -- 'low', 'normal', 'high', 'urgent'
  attachment_url TEXT,
  assigned_technician VARCHAR(120),
  estimated_cost NUMERIC(12, 2) DEFAULT 0.00,
  actual_cost NUMERIC(12, 2) DEFAULT 0.00,
  status VARCHAR(30) NOT NULL DEFAULT 'submitted', -- 'submitted', 'under_review', 'approved', 'assigned', 'in_progress', 'completed', 'rejected'
  expense_request_id UUID REFERENCES expense_requests(id) ON DELETE SET NULL,
  reported_by UUID REFERENCES users(id) ON DELETE SET NULL,
  approved_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS hostel_complaint_links (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  complaint_id UUID NOT NULL REFERENCES complaints(id) ON DELETE CASCADE,
  hostel_id UUID REFERENCES hostels(id) ON DELETE SET NULL,
  room_id UUID REFERENCES hostel_rooms(id) ON DELETE SET NULL,
  student_id UUID REFERENCES student_profiles(id) ON DELETE SET NULL,
  hostel_category VARCHAR(80) NOT NULL,
  is_confidential BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(complaint_id)
);

CREATE TABLE IF NOT EXISTS hostel_discipline_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  case_number VARCHAR(50) UNIQUE NOT NULL,
  student_id UUID NOT NULL REFERENCES student_profiles(id) ON DELETE CASCADE,
  hostel_id UUID NOT NULL REFERENCES hostels(id) ON DELETE CASCADE,
  incident_date DATE NOT NULL DEFAULT CURRENT_DATE,
  incident_category VARCHAR(80) NOT NULL,
  description TEXT NOT NULL,
  evidence_url TEXT,
  student_response TEXT,
  action_taken TEXT,
  review_status VARCHAR(30) NOT NULL DEFAULT 'reported', -- 'reported', 'under_review', 'action_approved', 'dismissed'
  reported_by UUID REFERENCES users(id) ON DELETE SET NULL,
  reviewed_by UUID REFERENCES users(id) ON DELETE SET NULL,
  is_restricted BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS hostel_incidents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  incident_number VARCHAR(50) UNIQUE NOT NULL,
  hostel_id UUID NOT NULL REFERENCES hostels(id) ON DELETE CASCADE,
  location_detail VARCHAR(150),
  incident_type VARCHAR(60) NOT NULL, -- 'Medical emergency', 'Fire', 'Electrical hazard', 'Missing student', 'Security incident', 'Other'
  severity VARCHAR(20) NOT NULL DEFAULT 'high', -- 'low', 'medium', 'high', 'critical'
  description TEXT NOT NULL,
  immediate_action TEXT,
  escalation_status VARCHAR(30) NOT NULL DEFAULT 'open', -- 'open', 'escalated', 'resolved'
  resolution TEXT,
  reported_by UUID REFERENCES users(id) ON DELETE SET NULL,
  notify_parents BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 10. Settings & Immutable Hostel Audit Logs
CREATE TABLE IF NOT EXISTS hostel_settings (
  id INT PRIMARY KEY DEFAULT 1,
  is_hostel_module_enabled BOOLEAN DEFAULT TRUE,
  enforce_gender_eligibility BOOLEAN DEFAULT TRUE,
  require_parent_consent_for_outpass BOOLEAN DEFAULT TRUE,
  auto_generate_hostel_fee BOOLEAN DEFAULT TRUE,
  allow_student_transfer_request BOOLEAN DEFAULT TRUE,
  privacy_hide_roommate_contact BOOLEAN DEFAULT TRUE,
  updated_by UUID REFERENCES users(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

INSERT INTO hostel_settings (id) VALUES (1) ON CONFLICT (id) DO NOTHING;

CREATE TABLE IF NOT EXISTS hostel_activity_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id UUID REFERENCES users(id) ON DELETE SET NULL,
  action VARCHAR(100) NOT NULL,
  entity_type VARCHAR(60) NOT NULL,
  entity_id VARCHAR(100),
  details JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_hostel_audit_created ON hostel_activity_logs(created_at DESC);
