import { z } from 'zod';

const VALID_YEAR_STATUSES = ['DRAFT', 'UPCOMING', 'ACTIVE', 'COMPLETED', 'ARCHIVED'];
const VALID_EVENT_TYPES = ['ACADEMIC', 'HOLIDAY', 'EXAMINATION', 'ADMISSION', 'CULTURAL', 'SPORTS', 'MEETING', 'OTHER'];
const VALID_VISIBILITIES = ['all_portals', 'students_parents', 'faculty_only', 'admin_only'];

export const ayCreateWizardSchema = z.object({
  body: z
    .object({
      name: z.string().trim().min(4, 'Academic year name is required').max(40),
      year_name: z.string().trim().max(40).optional(),
      code: z.string().trim().min(2, 'Year code is required').max(30),
      year_code: z.string().trim().max(30).optional(),
      start_date: z.string().min(8, 'Start date is required'),
      end_date: z.string().min(8, 'End date is required'),
      description: z.string().max(2000).optional().nullable(),
      status: z.enum(VALID_YEAR_STATUSES).optional().default('UPCOMING'),
      institution_id: z.coerce.number().int().positive().optional().default(1),
      settings: z.record(z.any()).optional(),
      periods: z.array(z.any()).optional(),
      branches: z.array(z.any()).optional(),
      sections: z.array(z.any()).optional(),
    })
    .refine((d) => new Date(d.end_date) > new Date(d.start_date), {
      message: 'Academic year end_date must be strictly later than start_date.',
      path: ['end_date'],
    }),
});

export const ayUpdateSchema = z.object({
  body: z
    .object({
      name: z.string().trim().min(4).max(40).optional(),
      code: z.string().trim().min(2).max(30).optional(),
      start_date: z.string().min(8).optional(),
      end_date: z.string().min(8).optional(),
      description: z.string().max(2000).optional().nullable(),
      status: z.enum(VALID_YEAR_STATUSES).optional(),
      exams_schedule_notes: z.string().max(1000).optional().nullable(),
      fee_collection_notes: z.string().max(1000).optional().nullable(),
      calendar_notes: z.string().max(1000).optional().nullable(),
    })
    .refine(
      (d) => !d.start_date || !d.end_date || new Date(d.end_date) > new Date(d.start_date),
      { message: 'End date must be later than start date.', path: ['end_date'] }
    ),
});

export const ayPeriodSchema = z.object({
  body: z
    .object({
      period_name: z.string().trim().min(2, 'Period name is required').max(100),
      period_code: z.string().trim().max(50).optional(),
      period_type: z.enum(['term', 'semester', 'quarter', 'trimester', 'custom']).optional().default('term'),
      start_date: z.string().min(8, 'Start date is required'),
      end_date: z.string().min(8, 'End date is required'),
      display_order: z.coerce.number().int().min(1).optional().default(1),
      allow_overlap: z.boolean().optional().default(false),
      status: z.enum(['planned', 'upcoming', 'active', 'completed', 'archived']).optional().default('planned'),
    })
    .refine((d) => new Date(d.end_date) >= new Date(d.start_date), {
      message: 'Period end date must be on or after start date.',
      path: ['end_date'],
    }),
});

export const ayCalendarEventSchema = z.object({
  body: z
    .object({
      academic_year_id: z.coerce.number().int().positive(),
      branch_id: z.union([z.coerce.number().int().positive(), z.literal(''), z.null()]).optional(),
      section_id: z.union([z.coerce.number().int().positive(), z.literal(''), z.null()]).optional(),
      event_title: z.string().trim().min(2, 'Event title is required').max(200),
      event_description: z.string().max(2000).optional().nullable(),
      event_type: z.enum(VALID_EVENT_TYPES).optional().default('ACADEMIC'),
      start_date: z.string().min(8),
      end_date: z.string().min(8).optional(),
      start_time: z.string().optional().nullable(),
      end_time: z.string().optional().nullable(),
      is_holiday: z.boolean().optional().default(false),
      visibility: z.enum(VALID_VISIBILITIES).optional().default('all_portals'),
      status: z.enum(['draft', 'published', 'archived']).optional().default('published'),
    })
    .refine((d) => !d.end_date || new Date(d.end_date) >= new Date(d.start_date), {
      message: 'Event end date cannot be earlier than start date.',
      path: ['end_date'],
    }),
});

export const ayHolidaySchema = z.object({
  body: z.object({
    academic_year_id: z.coerce.number().int().positive().optional(),
    holiday_name: z.string().trim().min(2, 'Holiday name is required').max(200),
    holiday_type: z.string().trim().max(80).optional().default('Institutional Holiday'),
    start_date: z.string().min(8, 'Holiday date is required'),
    end_date: z.string().min(8).optional(),
    description: z.string().max(1000).optional().nullable(),
    applicable_branches: z.array(z.any()).optional().default([]),
    applicable_sections: z.array(z.any()).optional().default([]),
    repeat_annually: z.boolean().optional().default(false),
    notice_pdf_url: z.string().max(500000).optional().nullable(),
    status: z.enum(['draft', 'published', 'archived']).optional().default('published'),
  }),
});

export const ayTransitionPreviewSchema = z.object({
  body: z
    .object({
      source_academic_year_id: z.coerce.number().int().positive(),
      destination_academic_year_id: z.coerce.number().int().positive(),
    })
    .refine((d) => d.source_academic_year_id !== d.destination_academic_year_id, {
      message: 'Source and destination academic years must be different.',
      path: ['destination_academic_year_id'],
    }),
});
