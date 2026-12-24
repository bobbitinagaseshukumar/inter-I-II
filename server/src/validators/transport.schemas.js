import { z } from 'zod';

const optUuid = z.string().uuid().optional().nullable();
const optInt = z.coerce.number().int().positive().optional().nullable();

export const vehicleCategorySchema = z.object({
  id: optUuid,
  code: z.string().trim().min(2).max(40),
  name: z.string().trim().min(2).max(100),
  default_capacity: z.coerce.number().int().min(1).max(120).default(40),
  description: z.string().trim().max(500).optional().nullable(),
  is_active: z.boolean().default(true),
});

export const vehicleSchema = z.object({
  id: optUuid,
  registration_number: z.string().trim().min(4).max(50),
  vehicle_name: z.string().trim().min(2).max(120),
  category_id: optUuid,
  vehicle_type: z.string().trim().min(2).max(60).default('College Bus'),
  manufacturer: z.string().trim().max(100).optional().nullable(),
  model: z.string().trim().max(100).optional().nullable(),
  manufacturing_year: z.coerce.number().int().min(1990).max(2100).optional().nullable(),
  seating_capacity: z.coerce.number().int().min(2).max(120),
  reserved_seats: z.coerce.number().int().min(0).max(60).optional().default(0),
  fuel_type: z.string().trim().max(40).default('Diesel'),
  engine_number: z.string().trim().max(80).optional().nullable(),
  chassis_number: z.string().trim().max(80).optional().nullable(),
  purchase_date: z.string().optional().nullable(),
  ownership_type: z.enum(['owned', 'leased', 'contract']).default('owned'),
  status: z.enum(['active', 'available', 'assigned', 'under_maintenance', 'out_of_service', 'retired']).default('available'),
  photo_url: z.string().trim().max(500).optional().nullable(),
  notes: z.string().trim().max(1000).optional().nullable(),
});

export const vehicleDocumentSchema = z.object({
  id: optUuid,
  vehicle_id: z.string().uuid(),
  document_type: z.enum(['RC', 'Insurance', 'Fitness Certificate', 'Permit', 'PUC', 'Tax Document', 'Other']),
  document_number: z.string().trim().max(100).optional().nullable(),
  issue_date: z.string().optional().nullable(),
  expiry_date: z.string().min(8),
  file_url: z.string().trim().max(1000).optional().nullable(),
  is_mandatory: z.boolean().optional().default(true),
});

export const verifyVehicleDocSchema = z.object({
  verification_status: z.enum(['verified', 'rejected', 'expired']),
  verification_notes: z.string().trim().max(500).optional().nullable(),
});

export const driverSchema = z.object({
  id: optUuid,
  user_id: optUuid,
  employee_code: z.string().trim().max(50).optional().nullable(),
  full_name: z.string().trim().min(2).max(150),
  phone: z.string().trim().min(6).max(30),
  address: z.string().trim().max(500).optional().nullable(),
  joining_date: z.string().optional().nullable(),
  emergency_contact: z.string().trim().max(100).optional().nullable(),
  licence_number: z.string().trim().min(4).max(80),
  licence_category: z.string().trim().max(40).default('HPMV / Transport'),
  licence_issue_date: z.string().optional().nullable(),
  licence_expiry_date: z.string().min(8),
  employment_status: z.enum(['active', 'on_leave', 'suspended', 'inactive']).default('active'),
  photo_url: z.string().trim().max(500).optional().nullable(),
  document_url: z.string().trim().max(1000).optional().nullable(),
});

export const verifyDriverSchema = z.object({
  verification_status: z.enum(['verified', 'rejected', 'pending']),
});

export const conductorSchema = z.object({
  id: optUuid,
  user_id: optUuid,
  employee_code: z.string().trim().max(50).optional().nullable(),
  full_name: z.string().trim().min(2).max(150),
  role_type: z.enum(['conductor', 'supervisor', 'attendant', 'helper']).default('conductor'),
  phone: z.string().trim().min(6).max(30),
  emergency_contact: z.string().trim().max(100).optional().nullable(),
  address: z.string().trim().max(500).optional().nullable(),
  joining_date: z.string().optional().nullable(),
  employment_status: z.enum(['active', 'on_leave', 'suspended', 'inactive']).default('active'),
  document_url: z.string().trim().max(1000).optional().nullable(),
});

export const routeSchema = z.object({
  id: optUuid,
  route_code: z.string().trim().min(2).max(40),
  route_name: z.string().trim().min(2).max(150),
  route_type: z.enum(['student', 'faculty', 'mixed', 'special_event', 'temporary']).default('student'),
  starting_point: z.string().trim().min(2).max(150),
  destination: z.string().trim().max(150).default('College Main Campus'),
  description: z.string().trim().max(1000).optional().nullable(),
  operating_days: z.string().trim().max(100).default('Mon-Sat'),
  morning_departure_time: z.string().default('07:15'),
  evening_return_time: z.string().default('16:45'),
  estimated_duration_minutes: z.coerce.number().int().min(5).max(360).default(60),
  max_capacity: z.coerce.number().int().min(1).max(150).default(50),
  status: z.enum(['active', 'suspended', 'archived']).default('active'),
  change_reason: z.string().trim().max(300).optional(),
});

export const routeStopSchema = z.object({
  id: optUuid,
  stop_order: z.coerce.number().int().min(1).max(100),
  stop_name: z.string().trim().min(2).max(150),
  stop_code: z.string().trim().min(2).max(40),
  address: z.string().trim().max(500).optional().nullable(),
  latitude: z.coerce.number().optional().nullable(),
  longitude: z.coerce.number().optional().nullable(),
  pickup_time: z.string().optional().nullable(),
  drop_time: z.string().optional().nullable(),
  pickup_zone: z.string().trim().max(60).default('Zone A'),
  status: z.enum(['active', 'suspended']).default('active'),
});

export const assignRouteVehicleSchema = z.object({
  route_id: z.string().uuid(),
  vehicle_id: z.string().uuid(),
  driver_id: optUuid,
  conductor_id: optUuid,
  notes: z.string().trim().max(500).optional().nullable(),
});

export const transportFeeConfigSchema = z.object({
  id: optUuid,
  academic_year_id: optInt,
  route_id: optUuid,
  pickup_zone: z.string().trim().max(60).default('Standard Zone'),
  fee_amount: z.coerce.number().min(0).max(200000),
  payment_frequency: z.enum(['annual', 'term', 'monthly']).default('annual'),
  installment_count: z.coerce.number().int().min(1).max(12).default(1),
  concession_eligible: z.boolean().default(true),
  is_active: z.boolean().default(true),
});

export const transportApplicationSchema = z.object({
  student_id: optUuid,
  request_type: z.enum(['new', 'route_change', 'stop_change', 'withdrawal', 'renewal']).default('new'),
  requested_route_id: z.string().uuid(),
  requested_pickup_stop_id: optUuid,
  requested_drop_stop_id: optUuid,
  contact_number: z.string().trim().min(6).max(30),
  emergency_contact: z.string().trim().max(100).optional().nullable(),
  remarks: z.string().trim().max(500).optional().nullable(),
});

export const reviewApplicationSchema = z.object({
  decision: z.enum(['approved', 'rejected', 'waitlisted', 'info_requested']),
  vehicle_id: optUuid,
  pickup_stop_id: optUuid,
  drop_stop_id: optUuid,
  review_notes: z.string().trim().max(500).optional().nullable(),
});

export const facultyAssignmentSchema = z.object({
  faculty_id: z.string().uuid(),
  route_id: z.string().uuid(),
  vehicle_id: z.string().uuid(),
  pickup_stop_id: optUuid,
  drop_stop_id: optUuid,
  effective_from: z.string().optional(),
});

export const tripCreateSchema = z.object({
  route_id: z.string().uuid(),
  vehicle_id: z.string().uuid(),
  driver_id: optUuid,
  conductor_id: optUuid,
  trip_date: z.string().optional(),
  trip_type: z.enum(['morning_pickup', 'evening_drop', 'special_trip', 'event_trip', 'educational_visit']).default('morning_pickup'),
  scheduled_departure: z.string(),
  expected_arrival: z.string().optional().nullable(),
  notes: z.string().trim().max(500).optional().nullable(),
});

export const tripStatusUpdateSchema = z.object({
  status: z.enum(['scheduled', 'ready', 'started', 'completed', 'delayed', 'cancelled']).optional(),
  vehicle_id: optUuid,
  driver_id: optUuid,
  conductor_id: optUuid,
  delay_reason: z.string().trim().max(300).optional().nullable(),
  change_reason: z.string().trim().max(300).optional().nullable(),
});

export const transportAttendanceSchema = z.object({
  trip_id: z.string().uuid(),
  student_id: z.string().uuid(),
  boarding_stop_id: optUuid,
  drop_stop_id: optUuid,
  attendance_status: z.enum(['boarded', 'dropped', 'absent', 'cancelled']).default('boarded'),
  verification_mode: z.enum(['manual', 'barcode', 'qr']).default('manual'),
  is_corrected: z.boolean().optional().default(false),
  correction_reason: z.string().trim().max(300).optional().nullable(),
});

export const maintenanceSchema = z.object({
  id: optUuid,
  vehicle_id: z.string().uuid(),
  maintenance_type: z.string().trim().min(2).max(60),
  service_provider: z.string().trim().max(150).optional().nullable(),
  description: z.string().trim().min(3).max(1000),
  estimated_cost: z.coerce.number().min(0).default(0),
  actual_cost: z.coerce.number().min(0).optional().default(0),
  service_date: z.string().optional().nullable(),
  next_service_date: z.string().optional().nullable(),
  invoice_url: z.string().trim().max(500).optional().nullable(),
  marks_vehicle_unsafe: z.boolean().optional().default(false),
  create_expense_request: z.boolean().optional().default(false),
});

export const maintenanceDecisionSchema = z.object({
  status: z.enum(['awaiting_approval', 'approved', 'in_progress', 'completed', 'rejected']),
  approved_cost: z.coerce.number().min(0).optional(),
  actual_cost: z.coerce.number().min(0).optional(),
});

export const fuelRecordSchema = z.object({
  vehicle_id: z.string().uuid(),
  fuel_type: z.string().trim().max(40).default('Diesel'),
  quantity_liters: z.coerce.number().positive().max(2000),
  rate_per_liter: z.coerce.number().positive().max(500),
  fuel_station: z.string().trim().max(150).optional().nullable(),
  fuel_date: z.string().optional(),
  odometer_reading: z.coerce.number().nonnegative(),
  receipt_url: z.string().trim().max(500).optional().nullable(),
  create_expense_request: z.boolean().optional().default(false),
});

export const vehicleExpenseSchema = z.object({
  vehicle_id: z.string().uuid(),
  route_id: optUuid,
  title: z.string().trim().min(3).max(200),
  description: z.string().trim().max(1000).optional().nullable(),
  expense_category_label: z.string().trim().max(80).default('Repairs'),
  estimated_amount: z.coerce.number().positive(),
  expense_type: z.enum(['one_time', 'recurring', 'purchase', 'maintenance', 'emergency']).default('maintenance'),
});

export const transportComplaintSchema = z.object({
  student_id: optUuid,
  vehicle_id: optUuid,
  route_id: optUuid,
  trip_id: optUuid,
  transport_category: z.string().trim().min(2).max(80),
  severity: z.enum(['low', 'medium', 'high', 'critical']).default('medium'),
  subject: z.string().trim().min(3).max(200),
  description: z.string().trim().min(4).max(2000),
  immediate_action: z.string().trim().max(500).optional().nullable(),
  is_sensitive: z.boolean().optional().default(false),
});

export const resolveComplaintSchema = z.object({
  status: z.enum(['open', 'in_progress', 'resolved', 'closed']),
  resolution_notes: z.string().trim().max(500).optional().nullable(),
});

export const transportSettingsSchema = z.object({
  enforce_valid_vehicle_docs: z.boolean().optional(),
  enforce_valid_driver_licence: z.boolean().optional(),
  alert_days_tier_1: z.coerce.number().int().min(1).max(180).optional(),
  alert_days_tier_2: z.coerce.number().int().min(1).max(90).optional(),
  alert_days_tier_3: z.coerce.number().int().min(1).max(30).optional(),
  allow_student_self_application: z.boolean().optional(),
  allow_faculty_transport: z.boolean().optional(),
  auto_generate_transport_fee: z.boolean().optional(),
  gps_enabled: z.boolean().optional(),
  gps_provider: z.string().trim().max(80).optional().nullable(),
  gps_api_endpoint: z.string().trim().max(500).optional().nullable(),
});

export const busPassCreateSchema = z.object({
  assignment_id: z.string().uuid(),
  valid_until: z.string().optional().nullable(),
});

export const busPassStatusSchema = z.object({
  status: z.enum(['active', 'expired', 'cancelled']),
});

export const gpsDeviceSchema = z.object({
  device_identifier: z.string().trim().min(3).max(100),
  vehicle_id: z.string().uuid(),
  provider_name: z.string().trim().max(80).default('Generic Webhook'),
  is_active: z.boolean().default(true),
});

export const gpsLocationUpdateSchema = z.object({
  device_identifier: z.string().trim().min(3).max(100),
  latitude: z.coerce.number().min(-90).max(90),
  longitude: z.coerce.number().min(-180).max(180),
  speed_kmh: z.coerce.number().min(0).max(220).optional().nullable(),
  heading_deg: z.coerce.number().min(0).max(360).optional().nullable(),
  recorded_at: z.string().optional().nullable(),
});
