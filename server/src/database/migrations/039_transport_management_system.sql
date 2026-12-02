-- =====================================================================
-- Migration 039: Complete College Transport Management System
-- Reuses users, student_profiles, parent_profiles, parent_student_links,
-- faculty_profiles, academic_years, branches, sections, fee_heads,
-- student_fee_accounts, student_fee_charges, expense_categories,
-- expense_requests, complaints, and notifications.
-- =====================================================================

-- 1. Ensure Transport Roles exist
INSERT INTO roles (name, display_name, description)
VALUES
  ('transport_admin', 'Transport Administrator', 'Fleet vehicles, routes, drivers, trip schedules, transport applications & maintenance management'),
  ('driver', 'College Bus Driver', 'View assigned routes, vehicle inspections, trip status updates and transport issue reporting'),
  ('conductor', 'Bus Conductor / Attendant', 'View passenger lists, mark transport boarding/drop-off attendance and trip assistance')
ON CONFLICT (name) DO NOTHING;

-- 2. Ensure Canonical Fee Head & Expense Category exist for Transport Integration
INSERT INTO fee_heads (name, code, description, default_amount, is_mandatory, is_refundable, payment_frequency, is_active)
VALUES ('Transport Fee', 'TRANSPORT_FEE', 'Annual / term college bus transport fee integrated per route & pickup zone', 12000.00, FALSE, TRUE, 'annual', TRUE)
ON CONFLICT (code) DO NOTHING;

INSERT INTO expense_categories (institution_id, name, code, description, budget_group, requires_chairman_approval, allow_recurring, is_active)
VALUES (1, 'Transport & Fleet Operations', 'TRANS-OPS', 'College bus fuel, servicing, insurance, permits, fitness certificates and repairs', 'Fleet & Transport', FALSE, TRUE, TRUE)
ON CONFLICT (code) DO NOTHING;

-- 3. Vehicle Categories
CREATE TABLE IF NOT EXISTS transport_vehicle_categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code VARCHAR(40) UNIQUE NOT NULL,
  name VARCHAR(100) NOT NULL,
  default_capacity INT NOT NULL DEFAULT 40,
  description TEXT,
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

INSERT INTO transport_vehicle_categories (code, name, default_capacity, description)
VALUES
  ('BUS', 'College Bus', 52, 'Standard institutional heavy passenger coach'),
  ('MINIBUS', 'Mini Bus', 28, 'Medium capacity college shuttle bus'),
  ('VAN', 'Transport Van', 14, 'Compact van for specialized routes and suburban feeder stops'),
  ('STAFF', 'Staff Vehicle', 8, 'Faculty and administrative pool transport vehicle'),
  ('SHUTTLE', 'Event / Special Shuttle', 32, 'Institutional excursion, sports & educational visit bus')
ON CONFLICT (code) DO NOTHING;

-- 4. Vehicles Master
CREATE TABLE IF NOT EXISTS transport_vehicles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  registration_number VARCHAR(50) UNIQUE NOT NULL,
  vehicle_name VARCHAR(120) NOT NULL,
  category_id UUID REFERENCES transport_vehicle_categories(id) ON DELETE SET NULL,
  vehicle_type VARCHAR(60) NOT NULL DEFAULT 'College Bus',
  manufacturer VARCHAR(100),
  model VARCHAR(100),
  manufacturing_year INT,
  seating_capacity INT NOT NULL CHECK (seating_capacity > 0),
  reserved_seats INT NOT NULL DEFAULT 0 CHECK (reserved_seats >= 0),
  fuel_type VARCHAR(40) DEFAULT 'Diesel', -- 'Diesel', 'Petrol', 'CNG', 'Electric', 'Hybrid'
  engine_number VARCHAR(80),
  chassis_number VARCHAR(80),
  purchase_date DATE,
  ownership_type VARCHAR(40) DEFAULT 'owned', -- 'owned', 'leased', 'contract'
  status VARCHAR(40) NOT NULL DEFAULT 'available', -- 'active', 'available', 'assigned', 'under_maintenance', 'out_of_service', 'retired'
  photo_url TEXT,
  notes TEXT,
  created_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT chk_transport_vehicle_status CHECK (status IN ('active', 'available', 'assigned', 'under_maintenance', 'out_of_service', 'retired'))
);

CREATE INDEX IF NOT EXISTS idx_trans_vehicles_status ON transport_vehicles(status);

-- 5. Vehicle Documents & Renewal History
CREATE TABLE IF NOT EXISTS transport_vehicle_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  vehicle_id UUID NOT NULL REFERENCES transport_vehicles(id) ON DELETE CASCADE,
  document_type VARCHAR(60) NOT NULL, -- 'RC', 'Insurance', 'Fitness Certificate', 'Permit', 'PUC', 'Tax Document', 'Other'
  document_number VARCHAR(100),
  issue_date DATE,
  expiry_date DATE,
  file_url TEXT,
  is_mandatory BOOLEAN DEFAULT TRUE,
  verification_status VARCHAR(30) DEFAULT 'pending', -- 'pending', 'verified', 'rejected', 'expired'
  verified_by UUID REFERENCES users(id) ON DELETE SET NULL,
  verified_at TIMESTAMPTZ,
  verification_notes TEXT,
  version_number INT NOT NULL DEFAULT 1,
  uploaded_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_trans_vdocs_veh_expiry ON transport_vehicle_documents(vehicle_id, expiry_date);

CREATE TABLE IF NOT EXISTS transport_vehicle_document_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id UUID NOT NULL REFERENCES transport_vehicle_documents(id) ON DELETE CASCADE,
  vehicle_id UUID NOT NULL REFERENCES transport_vehicles(id) ON DELETE CASCADE,
  version_number INT NOT NULL,
  document_type VARCHAR(60) NOT NULL,
  document_number VARCHAR(100),
  issue_date DATE,
  expiry_date DATE,
  file_url TEXT,
  verification_status VARCHAR(30),
  uploaded_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 6. Drivers & Conductors / Staff
CREATE TABLE IF NOT EXISTS transport_drivers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  employee_code VARCHAR(50) UNIQUE,
  full_name VARCHAR(150) NOT NULL,
  phone VARCHAR(30) NOT NULL,
  address TEXT,
  joining_date DATE DEFAULT CURRENT_DATE,
  emergency_contact VARCHAR(100),
  licence_number VARCHAR(80) UNIQUE NOT NULL,
  licence_category VARCHAR(40) DEFAULT 'HPMV / Transport',
  licence_issue_date DATE,
  licence_expiry_date DATE NOT NULL,
  employment_status VARCHAR(30) DEFAULT 'active', -- 'active', 'on_leave', 'suspended', 'inactive'
  verification_status VARCHAR(30) DEFAULT 'pending', -- 'pending', 'verified', 'rejected'
  verified_by UUID REFERENCES users(id) ON DELETE SET NULL,
  verified_at TIMESTAMPTZ,
  photo_url TEXT,
  document_url TEXT,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS transport_conductors (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  employee_code VARCHAR(50) UNIQUE,
  full_name VARCHAR(150) NOT NULL,
  role_type VARCHAR(40) NOT NULL DEFAULT 'conductor', -- 'conductor', 'supervisor', 'attendant', 'helper'
  phone VARCHAR(30) NOT NULL,
  emergency_contact VARCHAR(100),
  address TEXT,
  joining_date DATE DEFAULT CURRENT_DATE,
  employment_status VARCHAR(30) DEFAULT 'active', -- 'active', 'on_leave', 'suspended', 'inactive'
  document_url TEXT,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 7. Routes, Route Versions & Route Stops
CREATE TABLE IF NOT EXISTS transport_routes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  route_code VARCHAR(40) UNIQUE NOT NULL,
  route_name VARCHAR(150) NOT NULL,
  route_type VARCHAR(40) DEFAULT 'student', -- 'student', 'faculty', 'mixed', 'special_event', 'temporary'
  starting_point VARCHAR(150) NOT NULL,
  destination VARCHAR(150) NOT NULL DEFAULT 'College Main Campus',
  description TEXT,
  operating_days VARCHAR(100) DEFAULT 'Mon-Sat',
  morning_departure_time TIME NOT NULL DEFAULT '07:15:00',
  evening_return_time TIME NOT NULL DEFAULT '16:45:00',
  estimated_duration_minutes INT DEFAULT 60,
  max_capacity INT NOT NULL DEFAULT 50,
  status VARCHAR(30) DEFAULT 'active', -- 'active', 'suspended', 'archived'
  version_number INT NOT NULL DEFAULT 1,
  created_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS transport_route_versions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  route_id UUID NOT NULL REFERENCES transport_routes(id) ON DELETE CASCADE,
  version_number INT NOT NULL,
  snapshot_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  changed_by UUID REFERENCES users(id) ON DELETE SET NULL,
  change_reason TEXT,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS transport_route_stops (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  route_id UUID NOT NULL REFERENCES transport_routes(id) ON DELETE CASCADE,
  stop_order INT NOT NULL,
  stop_name VARCHAR(150) NOT NULL,
  stop_code VARCHAR(40) NOT NULL,
  address TEXT,
  latitude NUMERIC(10, 6),
  longitude NUMERIC(10, 6),
  pickup_time TIME,
  drop_time TIME,
  pickup_zone VARCHAR(60) DEFAULT 'Zone A',
  status VARCHAR(30) DEFAULT 'active', -- 'active', 'suspended'
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(route_id, stop_code)
);

CREATE INDEX IF NOT EXISTS idx_trans_stops_route_order ON transport_route_stops(route_id, stop_order);

-- 8. Route-Vehicle-Driver-Conductor Assignment & Staff Duty History
CREATE TABLE IF NOT EXISTS transport_route_vehicle_assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  route_id UUID NOT NULL REFERENCES transport_routes(id) ON DELETE CASCADE,
  vehicle_id UUID NOT NULL REFERENCES transport_vehicles(id) ON DELETE RESTRICT,
  driver_id UUID REFERENCES transport_drivers(id) ON DELETE SET NULL,
  conductor_id UUID REFERENCES transport_conductors(id) ON DELETE SET NULL,
  effective_from DATE NOT NULL DEFAULT CURRENT_DATE,
  effective_to DATE,
  is_active BOOLEAN DEFAULT TRUE,
  assigned_by UUID REFERENCES users(id) ON DELETE SET NULL,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_trans_active_route_veh ON transport_route_vehicle_assignments(route_id) WHERE is_active = TRUE;

CREATE TABLE IF NOT EXISTS transport_staff_assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  driver_id UUID REFERENCES transport_drivers(id) ON DELETE CASCADE,
  conductor_id UUID REFERENCES transport_conductors(id) ON DELETE CASCADE,
  route_id UUID REFERENCES transport_routes(id) ON DELETE SET NULL,
  vehicle_id UUID REFERENCES transport_vehicles(id) ON DELETE SET NULL,
  duty_role VARCHAR(40) NOT NULL,
  effective_from DATE DEFAULT CURRENT_DATE,
  effective_to DATE,
  is_active BOOLEAN DEFAULT TRUE,
  notes TEXT,
  created_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS transport_capacity_rules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  vehicle_id UUID NOT NULL REFERENCES transport_vehicles(id) ON DELETE CASCADE,
  academic_year_id INT REFERENCES academic_years(id) ON DELETE SET NULL,
  reserved_seats_count INT NOT NULL DEFAULT 0,
  allow_overbooking BOOLEAN DEFAULT FALSE,
  require_verified_docs_for_trip BOOLEAN DEFAULT TRUE,
  require_verified_driver_for_trip BOOLEAN DEFAULT TRUE,
  notes TEXT,
  updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(vehicle_id)
);

-- 9. Transport Fee Configurations (linked to canonical fee_heads)
CREATE TABLE IF NOT EXISTS transport_fee_configurations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  academic_year_id INT REFERENCES academic_years(id) ON DELETE SET NULL,
  route_id UUID REFERENCES transport_routes(id) ON DELETE CASCADE,
  pickup_zone VARCHAR(60) DEFAULT 'Standard Zone',
  fee_head_id INT REFERENCES fee_heads(id) ON DELETE RESTRICT,
  fee_amount NUMERIC(10, 2) NOT NULL CHECK (fee_amount >= 0),
  payment_frequency VARCHAR(30) DEFAULT 'annual', -- 'annual', 'term', 'monthly'
  installment_count INT DEFAULT 1,
  concession_eligible BOOLEAN DEFAULT TRUE,
  effective_from DATE DEFAULT CURRENT_DATE,
  is_active BOOLEAN DEFAULT TRUE,
  created_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 10. Student Transport Applications & History
CREATE TABLE IF NOT EXISTS transport_applications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  application_number VARCHAR(50) UNIQUE NOT NULL,
  student_id UUID NOT NULL REFERENCES student_profiles(id) ON DELETE CASCADE,
  parent_id UUID REFERENCES parent_profiles(id) ON DELETE SET NULL,
  academic_year_id INT REFERENCES academic_years(id) ON DELETE SET NULL,
  branch_id INT REFERENCES branches(id) ON DELETE SET NULL,
  section_id INT REFERENCES sections(id) ON DELETE SET NULL,
  requested_route_id UUID NOT NULL REFERENCES transport_routes(id) ON DELETE RESTRICT,
  requested_pickup_stop_id UUID REFERENCES transport_route_stops(id) ON DELETE SET NULL,
  requested_drop_stop_id UUID REFERENCES transport_route_stops(id) ON DELETE SET NULL,
  contact_number VARCHAR(30) NOT NULL,
  emergency_contact VARCHAR(100),
  remarks TEXT,
  status VARCHAR(30) NOT NULL DEFAULT 'pending', -- 'pending', 'under_review', 'approved', 'rejected', 'waitlisted', 'info_requested', 'cancelled'
  review_notes TEXT,
  reviewed_by UUID REFERENCES users(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  submitted_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_trans_apps_status ON transport_applications(status, requested_route_id);

CREATE TABLE IF NOT EXISTS transport_application_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id UUID NOT NULL REFERENCES transport_applications(id) ON DELETE CASCADE,
  previous_status VARCHAR(30),
  new_status VARCHAR(30) NOT NULL,
  remarks TEXT,
  changed_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 11. Student & Faculty Transport Assignments (Historical Preservation)
CREATE TABLE IF NOT EXISTS transport_student_assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id UUID REFERENCES transport_applications(id) ON DELETE SET NULL,
  student_id UUID NOT NULL REFERENCES student_profiles(id) ON DELETE CASCADE,
  academic_year_id INT REFERENCES academic_years(id) ON DELETE SET NULL,
  route_id UUID NOT NULL REFERENCES transport_routes(id) ON DELETE RESTRICT,
  vehicle_id UUID REFERENCES transport_vehicles(id) ON DELETE RESTRICT,
  pickup_stop_id UUID REFERENCES transport_route_stops(id) ON DELETE SET NULL,
  drop_stop_id UUID REFERENCES transport_route_stops(id) ON DELETE SET NULL,
  pickup_stop_name_snapshot VARCHAR(150),
  drop_stop_name_snapshot VARCHAR(150),
  effective_from DATE NOT NULL DEFAULT CURRENT_DATE,
  effective_to DATE,
  fee_account_id UUID REFERENCES student_fee_accounts(id) ON DELETE SET NULL,
  fee_charge_id UUID REFERENCES student_fee_charges(id) ON DELETE SET NULL,
  fee_amount NUMERIC(10, 2) DEFAULT 0.00,
  status VARCHAR(30) NOT NULL DEFAULT 'active', -- 'active', 'changed', 'cancelled', 'completed'
  assigned_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_trans_active_student_asgn ON transport_student_assignments(student_id) WHERE status = 'active';

CREATE TABLE IF NOT EXISTS transport_faculty_assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  faculty_id UUID NOT NULL REFERENCES faculty_profiles(id) ON DELETE CASCADE,
  user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  academic_year_id INT REFERENCES academic_years(id) ON DELETE SET NULL,
  route_id UUID NOT NULL REFERENCES transport_routes(id) ON DELETE RESTRICT,
  vehicle_id UUID REFERENCES transport_vehicles(id) ON DELETE RESTRICT,
  pickup_stop_id UUID REFERENCES transport_route_stops(id) ON DELETE SET NULL,
  drop_stop_id UUID REFERENCES transport_route_stops(id) ON DELETE SET NULL,
  pickup_stop_name_snapshot VARCHAR(150),
  effective_from DATE NOT NULL DEFAULT CURRENT_DATE,
  effective_to DATE,
  status VARCHAR(30) NOT NULL DEFAULT 'active', -- 'active', 'changed', 'cancelled', 'completed'
  assigned_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_trans_active_fac_asgn ON transport_faculty_assignments(faculty_id) WHERE status = 'active';

-- 12. Daily Trips, Trip Replacements & Isolated Transport Attendance
CREATE TABLE IF NOT EXISTS transport_trip_schedules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  trip_number VARCHAR(50) UNIQUE NOT NULL,
  trip_date DATE NOT NULL DEFAULT CURRENT_DATE,
  route_id UUID NOT NULL REFERENCES transport_routes(id) ON DELETE RESTRICT,
  vehicle_id UUID NOT NULL REFERENCES transport_vehicles(id) ON DELETE RESTRICT,
  driver_id UUID REFERENCES transport_drivers(id) ON DELETE SET NULL,
  conductor_id UUID REFERENCES transport_conductors(id) ON DELETE SET NULL,
  trip_type VARCHAR(40) NOT NULL DEFAULT 'morning_pickup', -- 'morning_pickup', 'evening_drop', 'special_trip', 'event_trip', 'educational_visit'
  scheduled_departure TIMESTAMPTZ NOT NULL,
  expected_arrival TIMESTAMPTZ,
  actual_departure TIMESTAMPTZ,
  actual_arrival TIMESTAMPTZ,
  status VARCHAR(30) NOT NULL DEFAULT 'scheduled', -- 'scheduled', 'ready', 'started', 'completed', 'delayed', 'cancelled'
  delay_reason TEXT,
  notes TEXT,
  created_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS transport_trip_assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  trip_id UUID NOT NULL REFERENCES transport_trip_schedules(id) ON DELETE CASCADE,
  vehicle_id UUID NOT NULL REFERENCES transport_vehicles(id) ON DELETE RESTRICT,
  driver_id UUID REFERENCES transport_drivers(id) ON DELETE SET NULL,
  conductor_id UUID REFERENCES transport_conductors(id) ON DELETE SET NULL,
  is_original BOOLEAN DEFAULT FALSE,
  change_reason TEXT,
  assigned_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS transport_attendance_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  trip_id UUID NOT NULL REFERENCES transport_trip_schedules(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES student_profiles(id) ON DELETE CASCADE,
  boarding_stop_id UUID REFERENCES transport_route_stops(id) ON DELETE SET NULL,
  drop_stop_id UUID REFERENCES transport_route_stops(id) ON DELETE SET NULL,
  boarded_at TIMESTAMPTZ,
  dropped_at TIMESTAMPTZ,
  attendance_status VARCHAR(30) NOT NULL DEFAULT 'boarded', -- 'boarded', 'dropped', 'absent', 'cancelled'
  verification_mode VARCHAR(30) DEFAULT 'manual', -- 'manual', 'barcode', 'qr'
  recorded_by UUID REFERENCES users(id) ON DELETE SET NULL,
  is_corrected BOOLEAN DEFAULT FALSE,
  correction_reason TEXT,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(trip_id, student_id)
);

-- 13. Maintenance, Fuel & Linked Expenses / Complaints
CREATE TABLE IF NOT EXISTS transport_maintenance_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  maintenance_number VARCHAR(50) UNIQUE NOT NULL,
  vehicle_id UUID NOT NULL REFERENCES transport_vehicles(id) ON DELETE RESTRICT,
  maintenance_type VARCHAR(60) NOT NULL, -- 'Routine Servicing', 'Engine Maintenance', 'Tyre Replacement', 'Brake Inspection', 'Battery Replacement', 'Electrical Repair', 'Accident Repair', 'Other'
  reported_date DATE NOT NULL DEFAULT CURRENT_DATE,
  service_provider VARCHAR(150),
  description TEXT NOT NULL,
  estimated_cost NUMERIC(12, 2) DEFAULT 0.00,
  approved_cost NUMERIC(12, 2) DEFAULT 0.00,
  actual_cost NUMERIC(12, 2) DEFAULT 0.00,
  service_date DATE,
  next_service_date DATE,
  invoice_url TEXT,
  status VARCHAR(30) NOT NULL DEFAULT 'reported', -- 'reported', 'awaiting_approval', 'approved', 'in_progress', 'completed', 'rejected'
  marks_vehicle_unsafe BOOLEAN DEFAULT FALSE,
  expense_request_id UUID REFERENCES expense_requests(id) ON DELETE SET NULL,
  reported_by UUID REFERENCES users(id) ON DELETE SET NULL,
  approved_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS transport_fuel_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  fuel_voucher_no VARCHAR(50) UNIQUE NOT NULL,
  vehicle_id UUID NOT NULL REFERENCES transport_vehicles(id) ON DELETE RESTRICT,
  fuel_type VARCHAR(40) DEFAULT 'Diesel',
  quantity_liters NUMERIC(10, 2) NOT NULL CHECK (quantity_liters > 0),
  rate_per_liter NUMERIC(10, 2) NOT NULL CHECK (rate_per_liter >= 0),
  total_amount NUMERIC(12, 2) NOT NULL CHECK (total_amount >= 0),
  fuel_station VARCHAR(150),
  fuel_date DATE NOT NULL DEFAULT CURRENT_DATE,
  odometer_reading NUMERIC(12, 1) NOT NULL,
  previous_odometer NUMERIC(12, 1),
  distance_km NUMERIC(10, 1) DEFAULT 0,
  mileage_kmpl NUMERIC(8, 2) DEFAULT 0,
  is_anomaly_flagged BOOLEAN DEFAULT FALSE,
  anomaly_reason TEXT,
  receipt_url TEXT,
  expense_request_id UUID REFERENCES expense_requests(id) ON DELETE SET NULL,
  entered_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS transport_expense_links (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  expense_request_id UUID NOT NULL REFERENCES expense_requests(id) ON DELETE CASCADE,
  vehicle_id UUID REFERENCES transport_vehicles(id) ON DELETE SET NULL,
  route_id UUID REFERENCES transport_routes(id) ON DELETE SET NULL,
  maintenance_id UUID REFERENCES transport_maintenance_records(id) ON DELETE SET NULL,
  fuel_record_id UUID REFERENCES transport_fuel_records(id) ON DELETE SET NULL,
  expense_category_label VARCHAR(80),
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(expense_request_id)
);

CREATE TABLE IF NOT EXISTS transport_complaint_links (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  complaint_id UUID NOT NULL REFERENCES complaints(id) ON DELETE CASCADE,
  student_id UUID REFERENCES student_profiles(id) ON DELETE SET NULL,
  vehicle_id UUID REFERENCES transport_vehicles(id) ON DELETE SET NULL,
  route_id UUID REFERENCES transport_routes(id) ON DELETE SET NULL,
  trip_id UUID REFERENCES transport_trip_schedules(id) ON DELETE SET NULL,
  transport_category VARCHAR(80) NOT NULL,
  is_sensitive BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(complaint_id)
);

-- 14. Settings & Immutable Transport Audit Logs
CREATE TABLE IF NOT EXISTS transport_settings (
  id INT PRIMARY KEY DEFAULT 1,
  enforce_valid_vehicle_docs BOOLEAN DEFAULT TRUE,
  enforce_valid_driver_licence BOOLEAN DEFAULT TRUE,
  alert_days_tier_1 INT DEFAULT 30,
  alert_days_tier_2 INT DEFAULT 15,
  alert_days_tier_3 INT DEFAULT 7,
  allow_student_self_application BOOLEAN DEFAULT TRUE,
  allow_faculty_transport BOOLEAN DEFAULT TRUE,
  auto_generate_transport_fee BOOLEAN DEFAULT TRUE,
  updated_by UUID REFERENCES users(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

INSERT INTO transport_settings (id) VALUES (1) ON CONFLICT (id) DO NOTHING;

CREATE TABLE IF NOT EXISTS transport_activity_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id UUID REFERENCES users(id) ON DELETE SET NULL,
  action VARCHAR(100) NOT NULL,
  entity_type VARCHAR(60) NOT NULL,
  entity_id VARCHAR(100),
  details JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_trans_audit_created ON transport_activity_logs(created_at DESC);
