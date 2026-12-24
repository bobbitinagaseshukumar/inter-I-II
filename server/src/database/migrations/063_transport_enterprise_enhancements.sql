-- =====================================================================
-- Migration 063: Transport Enterprise Enhancements
-- Adds: Digital Bus Passes, GPS Device/Location Integration Layer,
--       Application Request Types (new/route_change/withdrawal),
--       and Incident Severity Tracking.
-- =====================================================================

-- 1. Support request_type on transport_applications (new, route_change, stop_change, withdrawal, renewal)
ALTER TABLE transport_applications
  ADD COLUMN IF NOT EXISTS request_type VARCHAR(30) NOT NULL DEFAULT 'new';

-- 2. GPS Integration Settings on transport_settings (disabled by default - never fake GPS)
ALTER TABLE transport_settings
  ADD COLUMN IF NOT EXISTS gps_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS gps_provider VARCHAR(80),
  ADD COLUMN IF NOT EXISTS gps_api_endpoint TEXT;

-- 3. Incident severity & immediate action on transport_complaint_links
ALTER TABLE transport_complaint_links
  ADD COLUMN IF NOT EXISTS severity VARCHAR(20) NOT NULL DEFAULT 'medium',
  ADD COLUMN IF NOT EXISTS immediate_action TEXT;

-- 4. Digital Bus Passes linked to student_profiles & active assignments
CREATE TABLE IF NOT EXISTS transport_passes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  pass_number VARCHAR(50) UNIQUE NOT NULL,
  assignment_id UUID NOT NULL REFERENCES transport_student_assignments(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES student_profiles(id) ON DELETE CASCADE,
  route_id UUID NOT NULL REFERENCES transport_routes(id) ON DELETE RESTRICT,
  vehicle_id UUID REFERENCES transport_vehicles(id) ON DELETE SET NULL,
  pickup_stop_name VARCHAR(150),
  drop_stop_name VARCHAR(150),
  valid_from DATE NOT NULL DEFAULT CURRENT_DATE,
  valid_until DATE NOT NULL DEFAULT (CURRENT_DATE + INTERVAL '1 year')::date,
  qr_token VARCHAR(120) UNIQUE NOT NULL,
  status VARCHAR(30) NOT NULL DEFAULT 'active', -- 'active', 'expired', 'cancelled'
  issued_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_trans_passes_student_status ON transport_passes(student_id, status);

-- 5. GPS Hardware Devices & Real Location Updates (no fabricated coordinates)
CREATE TABLE IF NOT EXISTS transport_gps_devices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  device_identifier VARCHAR(100) UNIQUE NOT NULL,
  vehicle_id UUID NOT NULL REFERENCES transport_vehicles(id) ON DELETE CASCADE,
  provider_name VARCHAR(80) NOT NULL DEFAULT 'Generic Webhook',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  last_ping_at TIMESTAMPTZ,
  created_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(vehicle_id)
);

CREATE TABLE IF NOT EXISTS transport_location_updates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  device_id UUID NOT NULL REFERENCES transport_gps_devices(id) ON DELETE CASCADE,
  vehicle_id UUID NOT NULL REFERENCES transport_vehicles(id) ON DELETE CASCADE,
  latitude NUMERIC(10, 6) NOT NULL,
  longitude NUMERIC(10, 6) NOT NULL,
  speed_kmh NUMERIC(6, 2),
  heading_deg NUMERIC(6, 2),
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_trans_loc_vehicle_time ON transport_location_updates(vehicle_id, recorded_at DESC);
