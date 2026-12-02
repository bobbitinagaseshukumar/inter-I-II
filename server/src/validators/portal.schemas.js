import { z } from 'zod';

const EDITABLE_STUDENT_FIELDS = [
  'primary_phone',
  'personal_email',
  'present_address',
  'permanent_address',
  'emergency_contact',
  'blood_group',
];

const IMMUTABLE_STUDENT_FIELDS = [
  'admission_number',
  'roll_number',
  'branch_id',
  'year_id',
  'section_id',
  'academic_year_id',
  'status',
  'first_name',
  'last_name',
  'date_of_birth',
];

export const profileChangeRequestSchema = z.object({
  studentId: z.string().uuid().optional().nullable(),
  fieldCategory: z.enum(['contact', 'address', 'emergency', 'guardian', 'general']).default('contact'),
  proposedChanges: z.record(z.any()).refine((obj) => {
    const keys = Object.keys(obj || {});
    if (keys.length === 0) return false;
    return keys.every((k) => EDITABLE_STUDENT_FIELDS.includes(k) && !IMMUTABLE_STUDENT_FIELDS.includes(k));
  }, {
    message: `Only editable contact/address/emergency fields (${EDITABLE_STUDENT_FIELDS.join(', ')}) may be requested; official admission/enrollment fields are locked.`,
  }),
  reason: z.string().trim().min(5).max(500),
});

export const profileChangeDecisionSchema = z.object({
  action: z.enum(['UNDER_REVIEW', 'APPROVED', 'REJECTED']),
  comments: z.string().trim().max(500).optional().default(''),
});

export const portalPrefsSchema = z.object({
  emailAlerts: z.boolean().optional(),
  smsAlerts: z.boolean().optional(),
  attendanceAlerts: z.boolean().optional(),
  feeReminders: z.boolean().optional(),
  examAlerts: z.boolean().optional(),
  assignmentAlerts: z.boolean().optional(),
  circularAlerts: z.boolean().optional(),
  eventAlerts: z.boolean().optional(),
  preferredLanguage: z.enum(['en', 'hi', 'te']).optional(),
});

export { EDITABLE_STUDENT_FIELDS };
