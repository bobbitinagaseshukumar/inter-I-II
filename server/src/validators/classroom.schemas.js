import { z } from 'zod';

const optInt = z.preprocess((v) => (v === '' || v === null || v === undefined ? null : Number(v)), z.number().int().nullable().optional());
const optNum = z.preprocess((v) => (v === '' || v === null || v === undefined ? null : Number(v)), z.number().nullable().optional());
const optStr = z.preprocess((v) => (v === undefined || v === null ? null : String(v)), z.string().nullable().optional());

export const classroomWorkSchema = z.object({
  itemKind: z.enum(['homework', 'assignment', 'practical']).optional().default('homework'),
  title: z.string().trim().min(2).max(255),
  description: z.string().trim().min(2),
  instructions: optStr,
  learningObjectives: optStr,
  evaluationCriteria: optStr,
  academicYearId: optInt,
  branchId: z.coerce.number().int().positive(),
  yearId: optInt,
  sectionId: z.coerce.number().int().positive(),
  targetSectionIds: z.array(z.coerce.number().int().positive()).optional().default([]),
  targetStudentIds: z.array(z.string().uuid()).optional().default([]),
  subjectId: z.coerce.number().int().positive(),
  homeworkType: z.string().trim().min(2).max(100).optional().default('written'),
  assignedAt: optStr,
  dueAt: z.string().min(4),
  dueTime: optStr,
  priority: z.enum(['normal', 'high', 'urgent']).optional().default('normal'),
  maximumMarks: optNum,
  allowLateSubmission: z.boolean().optional().default(true),
  requireLateApproval: z.boolean().optional().default(false),
  latePenaltyPercent: z.coerce.number().min(0).max(100).optional().default(0),
  allowResubmission: z.boolean().optional().default(true),
  maxResubmissions: z.coerce.number().int().min(1).max(20).optional().default(3),
  submissionType: z.enum(['file', 'text', 'both']).optional().default('both'),
  allowedFileTypes: z.array(z.string()).optional().default(['pdf', 'doc', 'docx', 'png', 'jpg', 'jpeg', 'zip']),
  status: z.enum(['draft', 'published', 'closed', 'archived']).optional().default('published'),
  scheduledPublishAt: optStr,
  unitId: optStr,
  experimentNumber: optStr,
  materialsRequired: optStr,
  procedureSteps: optStr,
  allowExternalLink: z.boolean().optional().default(true),
  attachments: z
    .array(
      z.object({
        fileName: z.string().min(1),
        fileType: z.string().optional().default('application/pdf'),
        fileSize: z.coerce.number().int().min(0).optional().default(0),
        storageBucket: z.string().optional().default('homework-attachments'),
        storagePath: z.string().min(1),
        fileUrl: z.string().min(1),
      })
    )
    .optional()
    .default([]),
});

export const extendDeadlineSchema = z.object({
  newDueAt: z.string().min(4),
  extensionReason: z.string().trim().min(3).max(500),
});

export const submitWorkSchema = z.object({
  submissionText: optStr,
  externalLinkUrl: optStr,
  submissionRemarks: optStr,
  files: z
    .array(
      z.object({
        fileName: z.string().min(1),
        fileType: z.string().optional().default('application/pdf'),
        fileSize: z.coerce.number().int().min(0).optional().default(0),
        storageBucket: z.string().optional().default('homework-submissions'),
        storagePath: z.string().min(1),
        fileUrl: z.string().min(1),
      })
    )
    .optional()
    .default([]),
});

export const evaluateSubmissionSchema = z.object({
  marksObtained: z.coerce.number().min(0),
  feedback: z.string().trim().min(2).max(2000),
  strengths: optStr,
  areasForImprovement: optStr,
  correctionInstructions: optStr,
  resubmissionRequired: z.boolean().optional().default(false),
});

export const studyMaterialSchema = z.object({
  title: z.string().trim().min(2).max(255),
  description: optStr,
  materialType: z.string().trim().min(2).max(100),
  subjectId: z.coerce.number().int().positive(),
  branchId: optInt,
  yearId: optInt,
  sectionId: optInt,
  academicYearId: optInt,
  unitId: optStr,
  categoryId: optStr,
  chapter: optStr,
  topic: optStr,
  storagePath: optStr,
  fileUrl: optStr,
  fileName: optStr,
  fileSize: z.coerce.number().int().min(0).optional().default(0),
  mimeType: optStr,
  externalVideoUrl: optStr,
  videoSourceType: optStr,
  durationSeconds: optInt,
  visibility: z.enum(['all_sections', 'assigned_sections', 'faculty_only']).optional().default('assigned_sections'),
  downloadAllowed: z.boolean().optional().default(true),
  status: z.enum(['draft', 'pending_approval', 'published', 'archived']).optional().default('published'),
});

export const subjectUnitSchema = z.object({
  subjectId: z.coerce.number().int().positive(),
  branchId: optInt,
  yearId: optInt,
  unitNumber: z.coerce.number().int().min(1).max(100),
  unitTitle: z.string().trim().min(2).max(180),
  description: optStr,
});

export const resourceCategorySchema = z.object({
  code: z.string().trim().min(2).max(50),
  name: z.string().trim().min(2).max(120),
  description: optStr,
  isActive: z.boolean().optional().default(true),
});

export const projectWorkSchema = z.object({
  title: z.string().trim().min(2).max(220),
  description: z.string().trim().min(3),
  subjectId: z.coerce.number().int().positive(),
  academicYearId: optInt,
  branchId: optInt,
  yearId: optInt,
  sectionId: z.coerce.number().int().positive(),
  projectType: z.enum(['individual', 'group']).optional().default('group'),
  startDate: optStr,
  dueDate: z.string().min(4),
  maximumMarks: z.coerce.number().min(1).max(1000).optional().default(50),
  evaluationCriteria: optStr,
  milestones: z.array(z.object({ milestoneTitle: z.string().min(2), dueDate: z.string().min(4), weightPercent: z.coerce.number().min(1).max(100) })).optional().default([]),
});

export const projectGroupSchema = z.object({
  groupName: z.string().trim().min(2).max(120),
  leaderStudentId: optStr,
  memberStudentIds: z.array(z.string().uuid()).min(1),
});

export const projectGroupSubmitSchema = z.object({
  submissionText: optStr,
  demoLink: optStr,
  reportUrl: optStr,
  sourceArchiveUrl: optStr,
});

export const projectGroupEvaluateSchema = z.object({
  marksObtained: z.coerce.number().min(0),
  facultyFeedback: z.string().trim().min(2).max(2000),
});

export const questionPaperV2Schema = z.object({
  title: z.string().trim().min(2).max(255),
  documentType: z.string().trim().min(2).max(100),
  subjectId: z.coerce.number().int().positive(),
  branchId: optInt,
  yearId: optInt,
  academicYearId: optInt,
  unitId: optStr,
  questionFormat: optStr,
  description: optStr,
  fileUrl: z.string().min(1),
  storagePath: optStr,
  fileName: optStr,
  mimeType: optStr,
  fileSize: z.coerce.number().int().min(0).optional().default(0),
  visibility: z.enum(['admin_only', 'faculty_only', 'selected_faculty', 'students_after_exam', 'students_immediate', 'public_approved']).optional().default('students_immediate'),
  status: z.enum(['draft', 'pending_review', 'approved', 'published', 'archived']).optional().default('published'),
  isRevisionOnly: z.boolean().optional().default(true),
});

export const classAnnouncementSchema = z.object({
  title: z.string().trim().min(2).max(255),
  content: z.string().trim().min(3),
  audience: z.enum(['all', 'students', 'parents', 'faculty', 'branch']).optional().default('students'),
  branchId: optInt,
  yearId: optInt,
  sectionId: optInt,
  subjectId: optInt,
  priority: z.enum(['normal', 'important', 'urgent']).optional().default('normal'),
  publishAt: optStr,
  expiresAt: optStr,
  attachmentUrl: optStr,
});

export const doubtCreateSchema = z.object({
  subjectId: z.coerce.number().int().positive(),
  topic: optStr,
  title: z.string().trim().min(3).max(220),
  description: z.string().trim().min(3).max(2000),
  attachmentUrl: optStr,
});

export const doubtResponseSchema = z.object({
  message: z.string().trim().min(2).max(2000),
  attachmentUrl: optStr,
  nextStatus: z.enum(['ANSWERED', 'RESOLVED', 'REOPENED']).optional(),
});

export const classroomSettingsSchema = z.object({
  maxUploadMb: z.coerce.number().int().min(1).max(100).optional(),
  allowZipUploads: z.boolean().optional(),
  allowExternalVideoUrls: z.boolean().optional(),
  parentCanViewFeedback: z.boolean().optional(),
  parentCanViewMarks: z.boolean().optional(),
  defaultLatePenaltyPercent: z.coerce.number().min(0).max(100).optional(),
});
