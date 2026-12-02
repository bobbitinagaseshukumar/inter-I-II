import { z } from 'zod';

const optInt = z.preprocess((v) => (v === '' || v === null || v === undefined ? null : Number(v)), z.number().int().nullable().optional());
const optStr = z.preprocess((v) => (v === undefined || v === null ? null : String(v)), z.string().nullable().optional());

export const createGroupSchema = z.object({
  name: z.string().trim().min(2).max(160),
  description: optStr,
  groupType: z.enum(['faculty_group', 'class_section', 'parents_class', 'department', 'administrative', 'custom']).optional().default('custom'),
  branchId: optInt,
  yearId: optInt,
  sectionId: optInt,
  memberUserIds: z.array(z.string().uuid()).optional().default([]),
});

export const createThreadSchema = z.object({
  subject: z.string().trim().min(2).max(255),
  body: z.string().trim().min(1).max(10000),
  threadType: z.enum(['direct', 'group', 'parent_faculty', 'student_faculty', 'administrative']).optional().default('direct'),
  priority: z.enum(['normal', 'important', 'urgent']).optional().default('normal'),
  recipientUserIds: z.array(z.string().uuid()).optional().default([]),
  groupId: z.string().uuid().nullable().optional(),
  targetScope: z.enum(['users', 'group', 'faculty_all', 'section_students', 'section_parents', 'branch_all', 'institution_all']).optional().default('users'),
  relatedBranchId: optInt,
  relatedSectionId: optInt,
  relatedStudentId: z.string().uuid().nullable().optional(),
  isImportant: z.boolean().optional().default(false),
  idempotencyKey: optStr,
  attachments: z
    .array(
      z.object({
        fileName: z.string().min(1),
        fileType: z.string().optional().default('application/pdf'),
        fileSize: z.coerce.number().int().min(0).optional().default(0),
        storagePath: z.string().min(1),
        fileUrl: z.string().min(1),
      })
    )
    .optional()
    .default([]),
});

export const replyMessageSchema = z.object({
  body: z.string().trim().min(1).max(10000),
  isImportant: z.boolean().optional().default(false),
  idempotencyKey: optStr,
  attachments: z
    .array(
      z.object({
        fileName: z.string().min(1),
        fileType: z.string().optional().default('application/pdf'),
        fileSize: z.coerce.number().int().min(0).optional().default(0),
        storagePath: z.string().min(1),
        fileUrl: z.string().min(1),
      })
    )
    .optional()
    .default([]),
});

export const threadStateSchema = z.object({
  isArchived: z.boolean().optional(),
  isStarred: z.boolean().optional(),
  deleteForMe: z.boolean().optional(),
});

export const circularSchema = z.object({
  circularNumber: z.string().trim().min(2).max(80).optional(),
  title: z.string().trim().min(3).max(255),
  category: z.string().trim().min(2).max(80).optional().default('General'),
  description: z.string().trim().min(3),
  circularDate: optStr,
  effectiveDate: optStr,
  expiryDate: optStr,
  academicYearId: optInt,
  targetAudience: z.enum(['all', 'students', 'parents', 'faculty', 'staff', 'branch', 'section']).optional().default('all'),
  branchId: optInt,
  yearId: optInt,
  sectionId: optInt,
  attachmentUrl: optStr,
  attachmentName: optStr,
  requiresApproval: z.boolean().optional().default(false),
  status: z.enum(['draft', 'pending_approval', 'approved', 'published', 'expired', 'archived']).optional().default('draft'),
});

export const circularReviewSchema = z.object({
  decision: z.enum(['APPROVE', 'REJECT', 'PUBLISH', 'ARCHIVE']),
  remarks: optStr,
});

export const collegeAnnouncementSchema = z.object({
  title: z.string().trim().min(2).max(255),
  content: z.string().trim().min(3),
  category: z.string().trim().min(2).max(80).optional().default('general'),
  audience: z.enum(['all', 'students', 'parents', 'faculty', 'first_year', 'second_year', 'branch', 'section', 'department']).optional().default('all'),
  announcementScope: z.enum(['college', 'class']).optional().default('college'),
  academicYearId: optInt,
  branchId: optInt,
  yearId: optInt,
  sectionId: optInt,
  subjectId: optInt,
  departmentId: optInt,
  priority: z.enum(['normal', 'important', 'urgent']).optional().default('normal'),
  isPinned: z.boolean().optional().default(false),
  publishAt: optStr,
  expiresAt: optStr,
  attachmentUrl: optStr,
});

export const emergencyNotificationSchema = z.object({
  title: z.string().trim().min(3).max(255),
  message: z.string().trim().min(5).max(3000),
  targetAudience: z.enum(['all', 'students', 'parents', 'faculty', 'branch', 'section']).optional().default('all'),
  branchId: optInt,
  sectionId: optInt,
  channels: z.array(z.enum(['in_app', 'email', 'sms', 'push'])).min(1).optional().default(['in_app', 'email']),
  expiresAt: optStr,
  confirmedLargeBroadcast: z.boolean().refine((v) => v === true, 'Explicit broadcast confirmation required'),
  idempotencyKey: optStr,
});

export const complaintCreateV2Schema = z.object({
  category: z.string().trim().min(2).max(100),
  subject: z.string().trim().min(3).max(200),
  description: z.string().trim().min(5).max(5000),
  relatedDepartment: optStr,
  relatedBranchId: optInt,
  relatedSectionId: optInt,
  relatedStudentId: z.string().uuid().nullable().optional(),
  submittedForUserId: z.string().uuid().nullable().optional(),
  attachmentUrl: optStr,
  priority: z.enum(['low', 'normal', 'high', 'urgent']).optional().default('normal'),
  isConfidential: z.boolean().optional().default(false),
});

export const complaintAssignSchema = z.object({
  assignedTo: z.string().uuid(),
  assignedDepartment: optStr,
  priority: z.enum(['low', 'normal', 'high', 'urgent']).optional(),
  targetResolutionDate: optStr,
  assignmentNote: optStr,
});

export const complaintStatusSchema = z.object({
  status: z.enum(['submitted', 'received', 'under_review', 'assigned', 'in_progress', 'awaiting_information', 'resolved', 'rejected', 'closed', 'reopened']),
  remarks: optStr,
  resolutionText: optStr,
  actionTaken: optStr,
});

export const complaintNoteSchema = z.object({
  note: z.string().trim().min(2).max(2000),
});

export const feedbackCreateSchema = z.object({
  category: z.enum(['academic', 'teaching', 'facility', 'administrative', 'event', 'general']),
  title: z.string().trim().min(3).max(220),
  description: z.string().trim().min(5).max(4000),
  isAnonymous: z.boolean().optional().default(false),
  relatedBranchId: optInt,
});

export const feedbackReviewSchema = z.object({
  status: z.enum(['under_review', 'reviewed', 'action_planned', 'closed']),
  internalNotes: optStr,
  publishedResponse: optStr,
  actionTaken: optStr,
});

export const appointmentCreateSchema = z.object({
  relatedStudentId: z.string().uuid().nullable().optional(),
  staffUserId: z.string().uuid(),
  purpose: z.string().trim().min(3).max(220),
  description: optStr,
  preferredDate: z.string().min(4),
  preferredTime: z.string().min(3),
  attachmentUrl: optStr,
});

export const appointmentActionSchema = z.object({
  action: z.enum(['PROPOSE_TIME', 'CONFIRM', 'RESCHEDULE', 'CANCEL', 'COMPLETE', 'NO_SHOW']),
  proposedDate: optStr,
  proposedTime: optStr,
  locationOrLink: optStr,
  remarks: optStr,
});

export const ptmCreateSchema = z.object({
  title: z.string().trim().min(3).max(220),
  agenda: optStr,
  meetingScope: z.enum(['institution', 'branch', 'section', 'individual']).optional().default('section'),
  academicYearId: optInt,
  branchId: optInt,
  sectionId: optInt,
  meetingDate: z.string().min(4),
  startTime: z.string().min(3),
  endTime: z.string().min(3),
  meetingMode: z.enum(['physical', 'online', 'hybrid']).optional().default('physical'),
  physicalLocation: optStr,
  onlineMeetingLink: optStr,
  targetStudentIds: z.array(z.string().uuid()).optional().default([]),
});

export const ptmRsvpSchema = z.object({
  studentId: z.string().uuid(),
  rsvpStatus: z.enum(['confirmed', 'reschedule_requested', 'declined']),
  rsvpNote: optStr,
});

export const ptmAttendanceSchema = z.object({
  entries: z.array(z.object({
    parentId: z.string().uuid(),
    studentId: z.string().uuid(),
    attendanceStatus: z.enum(['present', 'absent', 'late']),
    remarks: optStr,
  })).min(1),
});

export const ptmNoteSchema = z.object({
  studentId: z.string().uuid().nullable().optional(),
  noteText: z.string().trim().min(2).max(2500),
  followUpAction: optStr,
  isConfidential: z.boolean().optional().default(true),
});

export const emailTemplateSchema = z.object({
  subjectTemplate: z.string().trim().min(2).max(300),
  bodyHtmlTemplate: z.string().trim().min(5).max(20000),
  isActive: z.boolean().optional().default(true),
});

export const sendTemplatedEmailSchema = z.object({
  templateCode: optStr,
  recipientGroup: z.enum(['individual', 'students', 'parents', 'faculty', 'branch', 'section', 'all']),
  recipientEmails: z.array(z.string().email()).optional().default([]),
  branchId: optInt,
  sectionId: optInt,
  variables: z.record(z.any()).optional().default({}),
  customSubject: optStr,
  customHtml: optStr,
  idempotencyKey: optStr,
});

export const commSettingsSchema = z.object({
  allowAnonymousFeedback: z.boolean().optional(),
  allowStudentBulkBroadcast: z.boolean().optional(),
  allowParentBulkBroadcast: z.boolean().optional(),
  allowFacultyEmergencyAlert: z.boolean().optional(),
  requireCircularApproval: z.boolean().optional(),
  maxAttachmentMb: z.coerce.number().int().min(1).max(50).optional(),
  maxMessageLength: z.coerce.number().int().min(200).max(20000).optional(),
});
