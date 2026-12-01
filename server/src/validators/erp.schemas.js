import { z } from 'zod';

/**
 * Centralized Domain Zod Validation Schemas
 * Enforces strict request shape & type safety before hitting services or PostgreSQL.
 */
export const createAcademicYearSchema = z.object({
  body: z
    .object({
      name: z.string().trim().min(4, 'Academic year label is required').max(50),
      code: z.string().trim().max(30).optional(),
      start_date: z.string().min(8, 'Start date is required'),
      end_date: z.string().min(8, 'End date is required'),
      description: z.string().max(1000).optional().nullable(),
      terms: z.any().optional(),
      admissions_start_date: z.string().optional().nullable(),
      admissions_end_date: z.string().optional().nullable(),
      exams_schedule_notes: z.string().max(500).optional().nullable(),
      fee_collection_notes: z.string().max(500).optional().nullable(),
      calendar_notes: z.string().max(500).optional().nullable(),
    })
    .refine((b) => new Date(b.end_date) > new Date(b.start_date), {
      message: 'End date must be strictly after start date',
      path: ['end_date'],
    }),
});

export const createBranchSchema = z.object({
  body: z.object({
    code: z.string().trim().min(2).max(20),
    name: z.string().trim().min(2).max(150),
    description: z.string().max(1000).optional().nullable(),
    seat_capacity: z.coerce.number().int().min(1).max(2000).optional().default(120),
    coordinator_name: z.string().max(150).optional().nullable(),
    show_on_website: z.boolean().optional().default(true),
  }),
});

export const createSectionSchema = z.object({
  body: z.object({
    branch_id: z.coerce.number().int().positive('Branch ID must be valid'),
    year_id: z.coerce.number().int().positive('Study year ID must be valid'),
    academic_year_id: z.coerce.number().int().positive().optional().nullable(),
    name: z.string().trim().min(1, 'Section name is required').max(50),
    max_capacity: z.coerce.number().int().min(1).max(300).optional().default(60),
    classroom_id: z.union([z.coerce.number().int().positive(), z.literal(''), z.null()]).optional(),
    class_teacher_name: z.string().max(150).optional().nullable(),
  }),
});

export const createFullStudentSchema = z.object({
  body: z.object({
    first_name: z.string().trim().min(1, 'First name is required').max(100),
    last_name: z.string().trim().max(100).optional().default(''),
    email: z.string().trim().email('Valid student email is required'),
    password: z.string().min(6).max(100).optional(),
    phone: z.string().max(30).optional().nullable(),
    branch_id: z.union([z.coerce.number().int().positive(), z.literal(''), z.null()]).optional(),
    year_id: z.coerce.number().int().positive().optional().default(1),
    section_id: z.union([z.coerce.number().int().positive(), z.literal(''), z.null()]).optional(),
    initial_fee_amount: z.coerce.number().min(0).max(5000000).optional().default(0),
    parent_email: z.union([z.string().email(), z.literal(''), z.null()]).optional(),
  }).passthrough(),
});

export const offlinePaymentSchema = z.object({
  body: z.object({
    studentId: z.string().uuid('Valid student UUID required').optional(),
    student_id: z.string().uuid('Valid student UUID required').optional(),
    amount: z.coerce.number().positive('Payment amount must be greater than zero'),
    paymentMethod: z.enum(['cash', 'upi', 'bank_transfer', 'cheque', 'demand_draft', 'upi_qr']).optional(),
    payment_method: z.string().optional(),
    referenceNumber: z.string().max(150).optional().nullable(),
  }).passthrough(),
});

export const complaintCreateSchema = z.object({
  body: z.object({
    category: z.string().trim().min(2).max(100).optional().default('General'),
    subject: z.string().trim().min(3, 'Subject must be at least 3 characters').max(250),
    description: z.string().trim().min(5, 'Description must be at least 5 characters').max(4000),
    attachment_url: z.string().max(500000).optional().nullable(),
  }),
});

export const fileUploadSchema = z.object({
  body: z.object({
    original_filename: z.string().trim().min(1).max(255),
    mime_type: z.string().trim().min(3).max(120),
    data_base64: z.string().optional(),
    external_url: z.string().url().optional(),
    domain: z.string().trim().max(80).optional().default('general'),
    entity_type: z.string().trim().max(80).optional().nullable(),
    entity_id: z.string().trim().max(120).optional().nullable(),
    access_level: z.enum(['public', 'authenticated', 'restricted']).optional().default('authenticated'),
  }),
});
