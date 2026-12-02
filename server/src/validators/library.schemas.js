import { z } from 'zod';

const optionalUuid = z.string().uuid().optional().nullable();
const optionalInt = z.coerce.number().int().positive().optional().nullable();

export const categorySchema = z.object({
  id: optionalUuid,
  code: z.string().trim().min(2).max(50),
  name: z.string().trim().min(2).max(100),
  category_type: z.enum(['academic', 'reference', 'competitive', 'periodical', 'digital', 'general']).default('academic'),
  academic_level: z.string().trim().max(50).optional().default('Intermediate 1st & 2nd Year'),
  description: z.string().trim().max(500).optional().nullable(),
  is_active: z.boolean().optional().default(true),
});

export const authorSchema = z.object({
  name: z.string().trim().min(2).max(150),
  affiliation: z.string().trim().max(150).optional().nullable(),
  biography: z.string().trim().max(2000).optional().nullable(),
});

export const publisherSchema = z.object({
  name: z.string().trim().min(2).max(150),
  address: z.string().trim().max(500).optional().nullable(),
  contact_email: z.string().trim().email().optional().nullable().or(z.literal('')),
  website: z.string().trim().max(255).optional().nullable(),
});

export const bookSchema = z.object({
  id: optionalUuid,
  title: z.string().trim().min(2).max(255),
  subtitle: z.string().trim().max(255).optional().nullable(),
  isbn_10: z.string().trim().max(20).optional().nullable(),
  isbn_13: z.string().trim().max(30).optional().nullable(),
  author_id: optionalUuid,
  primary_author: z.string().trim().min(2).max(150),
  co_authors: z.array(z.string().trim()).optional().default([]),
  publisher_id: optionalUuid,
  publisher_name: z.string().trim().max(150).optional().nullable(),
  edition: z.string().trim().max(50).optional().nullable(),
  publication_year: z.coerce.number().int().min(1900).max(2100).optional().nullable(),
  language: z.string().trim().max(50).optional().default('English'),
  category_id: optionalUuid,
  category_name: z.string().trim().max(100).optional().nullable(),
  branch_id: optionalInt,
  academic_year_scope: z.string().trim().max(50).optional().default('all'),
  subject: z.string().trim().max(100).optional().nullable(),
  description: z.string().trim().max(3000).optional().nullable(),
  keywords: z.array(z.string().trim()).optional().default([]),
  page_count: z.coerce.number().int().positive().optional().nullable(),
  physical_format: z.string().trim().max(50).optional().default('Paperback'),
  recommended_academic_level: z.string().trim().max(50).optional().default('Intermediate 1st & 2nd Year'),
  call_number: z.string().trim().max(50).optional().nullable(),
  shelf_location: z.string().trim().max(50).optional().nullable(),
  rack_number: z.string().trim().max(50).optional().nullable(),
  is_reference_only: z.boolean().optional().default(false),
  is_restricted_circulation: z.boolean().optional().default(false),
  initial_copies_count: z.coerce.number().int().min(0).max(100).optional().default(0),
  library_location_id: optionalUuid,
  purchase_price: z.coerce.number().min(0).optional().default(0),
  funding_source: z.string().trim().max(100).optional().default('College Library Fund'),
});

export const copySchema = z.object({
  book_id: z.string().uuid(),
  accession_number: z.string().trim().min(2).max(50),
  barcode: z.string().trim().min(2).max(100),
  rfid_tag: z.string().trim().max(100).optional().nullable(),
  library_location_id: optionalUuid,
  shelf_location: z.string().trim().max(50).optional().nullable(),
  rack_number: z.string().trim().max(50).optional().nullable(),
  purchase_date: z.string().optional().nullable(),
  purchase_price: z.coerce.number().min(0).optional().default(0),
  funding_source: z.string().trim().max(100).optional().default('College Library Fund'),
  condition: z.string().trim().max(50).optional().default('Good Condition'),
  status: z.enum([
    'available', 'issued', 'reserved', 'reference_only',
    'under_maintenance', 'lost', 'damaged', 'withdrawn', 'archived',
  ]).optional().default('available'),
  notes: z.string().trim().max(500).optional().nullable(),
});

export const copyStatusUpdateSchema = z.object({
  status: z.enum([
    'available', 'issued', 'reserved', 'reference_only',
    'under_maintenance', 'lost', 'damaged', 'withdrawn', 'archived',
  ]),
  condition: z.string().trim().max(50).optional(),
  library_location_id: optionalUuid,
  shelf_location: z.string().trim().max(50).optional().nullable(),
  rack_number: z.string().trim().max(50).optional().nullable(),
  damage_notes: z.string().trim().max(500).optional().nullable(),
  change_reason: z.string().trim().max(500).optional().default('Copy metadata updated'),
});

export const membershipSchema = z.object({
  user_id: z.string().uuid(),
  member_category: z.enum(['student', 'faculty', 'research_staff', 'staff']).optional(),
  branch_id: optionalInt,
  department_id: optionalInt,
  academic_year_id: optionalInt,
  expiry_date: z.string().optional().nullable(),
  max_books_allowed: z.coerce.number().int().min(1).max(30).optional(),
});

export const membershipStatusSchema = z.object({
  status: z.enum(['active', 'pending', 'suspended', 'expired', 'closed']),
  suspension_reason: z.string().trim().max(500).optional().nullable(),
  expiry_date: z.string().optional().nullable(),
  max_books_allowed: z.coerce.number().int().min(0).max(30).optional(),
});

export const policySchema = z.object({
  id: optionalUuid,
  code: z.string().trim().min(2).max(50),
  name: z.string().trim().min(2).max(100),
  member_category: z.enum(['student', 'faculty', 'research_staff', 'staff']),
  branch_id: optionalInt,
  book_category_id: optionalUuid,
  library_location_id: optionalUuid,
  max_books_allowed: z.coerce.number().int().min(1).max(50),
  loan_duration_days: z.coerce.number().int().min(1).max(180),
  max_renewals: z.coerce.number().int().min(0).max(20).default(2),
  renewal_duration_days: z.coerce.number().int().min(1).max(90).default(14),
  grace_period_days: z.coerce.number().int().min(0).max(30).default(2),
  fine_amount_per_day: z.coerce.number().min(0).max(500).default(2),
  max_fine_limit: z.coerce.number().min(0).max(50000).default(500),
  allow_reservations: z.boolean().default(true),
  allow_reference_borrowing: z.boolean().default(false),
  allow_self_renewal: z.boolean().default(true),
  suspension_on_overdue_days: z.coerce.number().int().min(1).max(365).default(30),
  is_active: z.boolean().default(true),
});

export const issueBookSchema = z.object({
  copy_id: optionalUuid,
  barcode: z.string().trim().max(100).optional(),
  accession_number: z.string().trim().max(50).optional(),
  membership_id: optionalUuid,
  member_number: z.string().trim().max(50).optional(),
  user_id: optionalUuid,
  due_date: z.string().optional().nullable(),
  notes: z.string().trim().max(500).optional().nullable(),
  override_reference_only: z.boolean().optional().default(false),
});

export const returnBookSchema = z.object({
  loan_id: optionalUuid,
  copy_id: optionalUuid,
  barcode: z.string().trim().max(100).optional(),
  return_condition: z.enum([
    'Good Condition', 'Minor Damage', 'Major Damage', 'Missing Pages', 'Water Damage', 'Lost',
  ]).optional().default('Good Condition'),
  damage_notes: z.string().trim().max(500).optional().nullable(),
  assessed_damage_cost: z.coerce.number().min(0).optional().default(0),
  return_remarks: z.string().trim().max(500).optional().nullable(),
  waive_overdue_fine: z.boolean().optional().default(false),
});

export const renewBookSchema = z.object({
  loan_id: z.string().uuid(),
  reason: z.string().trim().max(500).optional().default('Requested extension'),
  renewal_days: z.coerce.number().int().min(1).max(60).optional(),
});

export const reservationSchema = z.object({
  book_id: z.string().uuid(),
  membership_id: optionalUuid,
  preferred_location_id: optionalUuid,
  hold_hours: z.coerce.number().int().min(6).max(168).optional().default(48),
});

export const incidentSchema = z.object({
  copy_id: z.string().uuid(),
  membership_id: optionalUuid,
  loan_id: optionalUuid,
  incident_category: z.enum([
    'Lost by member',
    'Damaged by member',
    'Missing from shelf',
    'Missing during inventory',
    'Binding damaged',
    'Pages missing',
    'Unusable condition',
  ]),
  description: z.string().trim().min(4).max(1000),
  assessed_cost: z.coerce.number().min(0).default(0),
  resolution_action: z.enum(['under_investigation', 'fine_assessed', 'replacement_requested', 'resolved']).optional().default('fine_assessed'),
});

export const finePaymentSchema = z.object({
  fine_id: z.string().uuid(),
  amount_paid: z.coerce.number().positive(),
  payment_method: z.enum(['cash', 'upi_counter', 'existing_fee_portal', 'bank_transfer', 'dd']).default('cash'),
  transaction_reference: z.string().trim().max(100).optional().nullable(),
  notes: z.string().trim().max(500).optional().nullable(),
});

export const fineWaiverRequestSchema = z.object({
  fine_id: z.string().uuid(),
  waive_amount: z.coerce.number().positive(),
  reason: z.string().trim().min(3).max(500),
});

export const fineWaiverDecisionSchema = z.object({
  decision: z.enum(['approved', 'rejected']),
  review_notes: z.string().trim().max(500).optional().nullable(),
});

export const digitalResourceSchema = z.object({
  id: optionalUuid,
  title: z.string().trim().min(2).max(255),
  author: z.string().trim().max(150).optional().nullable(),
  publisher: z.string().trim().max(150).optional().nullable(),
  description: z.string().trim().max(2000).optional().nullable(),
  subject: z.string().trim().max(100).optional().nullable(),
  category: z.string().trim().max(100).optional().default('E-Book'),
  resource_type: z.enum(['pdf', 'epub', 'video_link', 'database_link', 'audio', 'notes']).default('pdf'),
  file_url: z.string().trim().max(1000).optional().nullable(),
  external_access_url: z.string().trim().max(1000).optional().nullable(),
  external_usage_instructions: z.string().trim().max(1000).optional().nullable(),
  file_size_mb: z.coerce.number().min(0).optional().nullable(),
  access_type: z.enum(['public', 'college_only', 'department_restricted', 'branch_restricted', 'licensed_external', 'faculty_only']).default('college_only'),
  department_id: optionalInt,
  branch_id: optionalInt,
  book_id: optionalUuid,
  academic_year_scope: z.string().trim().max(50).optional().default('all'),
  version_label: z.string().trim().max(40).optional().default('v1.0'),
  is_reference_only: z.boolean().optional().default(true),
  changelog: z.string().trim().max(500).optional().nullable(),
});

export const visitCheckInSchema = z.object({
  membership_id: optionalUuid,
  member_number: z.string().trim().max(50).optional(),
  library_location_id: optionalUuid,
  seat_id: optionalUuid,
  purpose: z.string().trim().max(100).optional().default('Reading & Self-Study'),
  notes: z.string().trim().max(500).optional().nullable(),
});

export const seatReservationSchema = z.object({
  seat_id: z.string().uuid(),
  membership_id: optionalUuid,
  reservation_date: z.string().optional(),
  start_time: z.string().min(4).max(10),
  end_time: z.string().min(4).max(10),
});

export const inventorySessionSchema = z.object({
  session_code: z.string().trim().max(50).optional(),
  session_name: z.string().trim().min(3).max(150),
  library_location_id: optionalUuid,
  category_filter: optionalUuid,
  shelf_filter: z.string().trim().max(50).optional().nullable(),
  notes: z.string().trim().max(500).optional().nullable(),
});

export const inventoryScanSchema = z.object({
  barcode: z.string().trim().min(2).max(100),
  scanned_location: z.string().trim().max(100).optional().nullable(),
  verification_status: z.enum(['verified', 'misplaced', 'damaged']).optional().default('verified'),
});

export const librarySettingsSchema = z.object({
  parent_view_enabled: z.boolean().optional(),
  default_hold_hours: z.coerce.number().int().min(6).max(168).optional(),
  auto_overdue_suspension_days: z.coerce.number().int().min(1).max(365).optional(),
  fine_receipt_prefix: z.string().trim().min(2).max(20).optional(),
  loan_number_prefix: z.string().trim().min(2).max(20).optional(),
  allow_faculty_reference_loan: z.boolean().optional(),
  allow_student_self_renewal: z.boolean().optional(),
  reading_room_max_hours: z.coerce.number().int().min(1).max(12).optional(),
});
