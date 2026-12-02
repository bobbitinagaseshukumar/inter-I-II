import { z } from 'zod';

const optUuid = z.string().uuid().optional().nullable();
const optInt = z.coerce.number().int().positive().optional().nullable();

export const hostelBuildingSchema = z.object({
  id: optUuid,
  hostel_code: z.string().trim().min(2).max(40),
  hostel_name: z.string().trim().min(2).max(150),
  hostel_category: z.enum(['Boys Hostel', 'Girls Hostel', 'Staff Accommodation', 'Guest Accommodation', 'Other']).default('Boys Hostel'),
  gender_eligibility: z.enum(['male', 'female', 'co_ed', 'staff']).default('male'),
  address: z.string().trim().max(500).optional().nullable(),
  floors_count: z.coerce.number().int().min(1).max(30).default(3),
  total_rooms_declared: z.coerce.number().int().min(0).max(500).default(0),
  total_bed_capacity: z.coerce.number().int().min(1).max(5000).default(50),
  chief_warden_id: optUuid,
  contact_number: z.string().trim().max(30).optional().nullable(),
  emergency_contact: z.string().trim().max(100).optional().nullable(),
  description: z.string().trim().max(1000).optional().nullable(),
  operating_status: z.enum(['active', 'temporarily_closed', 'under_maintenance', 'inactive']).default('active'),
});

export const blockSchema = z.object({
  hostel_id: z.string().uuid(),
  block_code: z.string().trim().min(1).max(40),
  block_name: z.string().trim().min(1).max(120),
  gender_eligibility: z.enum(['male', 'female', 'co_ed', 'staff']).default('male'),
  floors_count: z.coerce.number().int().min(1).max(20).default(1),
  declared_capacity: z.coerce.number().int().min(0).max(5000).default(0),
  warden_user_id: optUuid,
  contact_number: z.string().trim().max(30).optional().nullable(),
});

export const floorSchema = z.object({
  hostel_id: z.string().uuid(),
  block_id: z.string().uuid(),
  floor_number: z.coerce.number().int().min(0).max(30),
  floor_name: z.string().trim().min(1).max(80),
  floor_capacity: z.coerce.number().int().min(0).max(1000).default(20),
});

export const roomSchema = z.object({
  hostel_id: z.string().uuid(),
  block_id: z.string().uuid(),
  floor_id: optUuid,
  room_number: z.string().trim().min(1).max(40),
  room_type: z.enum(['single', 'double', 'three_sharing', 'four_sharing', 'dormitory']).default('double'),
  room_capacity: z.coerce.number().int().min(1).max(30),
  has_attached_bathroom: z.boolean().default(false),
  has_study_table: z.boolean().default(true),
  has_fan: z.boolean().default(true),
  has_ac: z.boolean().default(false),
  furniture_details: z.string().trim().max(300).optional().nullable(),
  auto_generate_beds: z.boolean().optional().default(true),
});

export const bedSchema = z.object({
  hostel_id: z.string().uuid(),
  block_id: z.string().uuid(),
  floor_id: optUuid,
  room_id: z.string().uuid(),
  bed_number: z.string().trim().min(1).max(40),
  bed_code: z.string().trim().min(2).max(80).optional(),
  bed_type: z.string().trim().max(40).default('Single Cot'),
  status: z.enum(['available', 'reserved', 'under_maintenance', 'inactive']).default('available'),
});

export const hostelFeeConfigSchema = z.object({
  academic_year_id: optInt,
  hostel_id: optUuid,
  room_type: z.enum(['single', 'double', 'three_sharing', 'four_sharing', 'dormitory']).default('double'),
  annual_fee_amount: z.coerce.number().min(0),
  security_deposit: z.coerce.number().min(0).default(0),
  mess_fee_amount: z.coerce.number().min(0).default(0),
  payment_frequency: z.enum(['annual', 'term', 'monthly']).default('annual'),
});

export const hostelAppSchema = z.object({
  student_id: optUuid,
  preferred_hostel_id: z.string().uuid(),
  preferred_room_type: z.enum(['single', 'double', 'three_sharing', 'four_sharing', 'dormitory']).default('double'),
  residential_address: z.string().trim().max(500).optional().nullable(),
  parent_contact: z.string().trim().min(6).max(30),
  emergency_contact: z.string().trim().max(100).optional().nullable(),
  medical_notes: z.string().trim().max(1000).optional().nullable(),
  special_requests: z.string().trim().max(500).optional().nullable(),
});

export const reviewHostelAppSchema = z.object({
  decision: z.enum(['under_review', 'forwarded_to_principal', 'approved', 'rejected', 'waitlisted', 'info_requested']),
  review_notes: z.string().trim().max(500).optional().nullable(),
});

export const allocateBedSchema = z.object({
  application_id: optUuid,
  student_id: z.string().uuid(),
  bed_id: z.string().uuid(),
  expected_vacating_date: z.string().optional().nullable(),
});

export const transferRequestSchema = z.object({
  student_id: optUuid,
  target_hostel_id: optUuid,
  target_room_id: optUuid,
  target_bed_id: optUuid,
  reason: z.string().trim().min(3).max(500),
});

export const transferDecisionSchema = z.object({
  decision: z.enum(['warden_reviewed', 'approved', 'rejected']),
  target_bed_id: optUuid,
  review_notes: z.string().trim().max(500).optional().nullable(),
});

export const vacatingRequestSchema = z.object({
  allocation_id: optUuid,
  requested_vacate_date: z.string().optional(),
  reason: z.string().trim().min(3).max(500),
});

export const vacatingProcessSchema = z.object({
  action: z.enum(['warden_verified', 'approved', 'completed', 'rejected']),
  room_inspected: z.boolean().optional(),
  property_returned: z.boolean().optional(),
  dues_cleared: z.boolean().optional(),
  damage_cost: z.coerce.number().min(0).optional(),
  refund_amount: z.coerce.number().min(0).optional(),
});

export const wardenSchema = z.object({
  user_id: optUuid,
  faculty_id: optUuid,
  employee_code: z.string().trim().max(50).optional().nullable(),
  full_name: z.string().trim().min(2).max(150),
  warden_role: z.enum(['chief_warden', 'assistant_warden', 'block_warden', 'warden']).default('warden'),
  assigned_hostel_id: optUuid,
  assigned_block_id: optUuid,
  phone: z.string().trim().min(6).max(30),
  email: z.string().trim().email().optional().nullable().or(z.literal('')),
});

export const hostelStaffSchema = z.object({
  user_id: optUuid,
  full_name: z.string().trim().min(2).max(150),
  staff_role: z.enum(['security', 'housekeeping', 'mess_staff', 'maintenance', 'office']).default('housekeeping'),
  hostel_id: optUuid,
  block_id: optUuid,
  phone: z.string().trim().min(6).max(30),
  duty_schedule: z.string().trim().max(120).optional().default('06:00 - 14:00'),
});

export const hostelAttendanceSchema = z.object({
  hostel_id: z.string().uuid(),
  block_id: optUuid,
  attendance_date: z.string().optional(),
  session_name: z.enum(['morning', 'evening', 'night', 'roll_call']).default('night'),
  records: z.array(z.object({
    student_id: z.string().uuid(),
    room_id: optUuid,
    attendance_status: z.enum(['present', 'absent', 'on_leave', 'on_outpass', 'excused']),
    remarks: z.string().trim().max(250).optional().nullable(),
  })).min(1),
  is_correction: z.boolean().optional().default(false),
  correction_reason: z.string().trim().max(300).optional().nullable(),
});

export const outpassSchema = z.object({
  student_id: optUuid,
  outpass_type: z.enum(['day_outing', 'overnight', 'weekend', 'emergency', 'medical', 'special_permission']).default('day_outing'),
  departure_at: z.string(),
  expected_return_at: z.string(),
  destination: z.string().trim().min(2).max(200),
  reason: z.string().trim().min(3).max(500),
  emergency_contact: z.string().trim().max(100).optional().nullable(),
});

export const outpassDecisionSchema = z.object({
  action: z.enum(['parent_approved', 'parent_rejected', 'warden_reviewed', 'approved', 'rejected', 'gate_exit', 'gate_return']),
  notes: z.string().trim().max(500).optional().nullable(),
});

export const visitorSchema = z.object({
  hostel_id: z.string().uuid(),
  student_id: z.string().uuid(),
  visitor_name: z.string().trim().min(2).max(150),
  visitor_phone: z.string().trim().min(6).max(30),
  visitor_category: z.enum(['parent', 'guardian', 'relative', 'official', 'service_provider', 'other']).default('parent'),
  id_type: z.string().trim().max(40).default('Aadhaar'),
  id_verified: z.boolean().optional().default(false),
  relationship: z.string().trim().max(80).optional().nullable(),
  purpose: z.string().trim().min(2).max(500),
  expected_exit_at: z.string().optional().nullable(),
});

export const visitorEventSchema = z.object({
  action: z.enum(['approve', 'reject', 'entry', 'exit']),
});

export const messFacilitySchema = z.object({
  mess_code: z.string().trim().min(2).max(40),
  mess_name: z.string().trim().min(2).max(150),
  hostel_id: optUuid,
  location: z.string().trim().max(150).optional().nullable(),
  capacity: z.coerce.number().int().min(10).max(2000).default(150),
});

export const messMenuSchema = z.object({
  mess_id: z.string().uuid(),
  menu_date: z.string().optional(),
  meal_type: z.enum(['breakfast', 'lunch', 'snacks', 'dinner', 'special']),
  menu_items: z.string().trim().min(2).max(1000),
  dietary_tags: z.string().trim().max(120).optional().default('Vegetarian / Balanced'),
});

export const messAttendanceSchema = z.object({
  mess_id: z.string().uuid(),
  student_id: optUuid,
  meal_date: z.string().optional(),
  meal_type: z.enum(['breakfast', 'lunch', 'snacks', 'dinner', 'special']),
  verification_mode: z.enum(['manual', 'qr']).default('manual'),
});

export const messFeedbackSchema = z.object({
  mess_id: z.string().uuid(),
  category: z.string().trim().max(60).default('Food quality'),
  rating: z.coerce.number().int().min(1).max(5),
  comments: z.string().trim().min(3).max(1000),
  is_sensitive: z.boolean().optional().default(false),
});

export const hostelMaintSchema = z.object({
  hostel_id: z.string().uuid(),
  block_id: optUuid,
  room_id: optUuid,
  issue_category: z.string().trim().min(2).max(60),
  description: z.string().trim().min(3).max(1000),
  priority: z.enum(['low', 'normal', 'high', 'urgent']).default('normal'),
  estimated_cost: z.coerce.number().min(0).default(0),
  create_expense_request: z.boolean().optional().default(false),
});

export const hostelMaintDecisionSchema = z.object({
  status: z.enum(['under_review', 'approved', 'assigned', 'in_progress', 'completed', 'rejected']),
  assigned_technician: z.string().trim().max(120).optional().nullable(),
  actual_cost: z.coerce.number().min(0).optional(),
});

export const hostelComplaintSchema = z.object({
  hostel_id: optUuid,
  room_id: optUuid,
  hostel_category: z.string().trim().min(2).max(80),
  subject: z.string().trim().min(3).max(200),
  description: z.string().trim().min(4).max(2000),
  is_confidential: z.boolean().optional().default(false),
});

export const hostelDisciplineSchema = z.object({
  student_id: z.string().uuid(),
  hostel_id: z.string().uuid(),
  incident_category: z.string().trim().min(2).max(80),
  description: z.string().trim().min(4).max(2000),
  action_taken: z.string().trim().max(500).optional().nullable(),
});

export const hostelIncidentSchema = z.object({
  hostel_id: z.string().uuid(),
  location_detail: z.string().trim().max(150).optional().nullable(),
  incident_type: z.string().trim().min(2).max(60),
  severity: z.enum(['low', 'medium', 'high', 'critical']).default('high'),
  description: z.string().trim().min(4).max(2000),
  immediate_action: z.string().trim().max(1000).optional().nullable(),
  notify_parents: z.boolean().optional().default(false),
});

export const hostelSettingsSchema = z.object({
  is_hostel_module_enabled: z.boolean().optional(),
  enforce_gender_eligibility: z.boolean().optional(),
  require_parent_consent_for_outpass: z.boolean().optional(),
  auto_generate_hostel_fee: z.boolean().optional(),
  allow_student_transfer_request: z.boolean().optional(),
  privacy_hide_roommate_contact: z.boolean().optional(),
});
