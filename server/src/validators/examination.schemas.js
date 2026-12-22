import { z } from 'zod';

const optInt = z.preprocess((v) => (v === '' || v === null || v === undefined ? null : Number(v)), z.number().int().nullable().optional());
const optNum = z.preprocess((v) => (v === '' || v === null || v === undefined ? null : Number(v)), z.number().nullable().optional());
const optStr = z.preprocess((v) => (v === undefined || v === null ? null : String(v)), z.string().nullable().optional());

export const categorySchema = z.object({
  name: z.string().trim().min(2).max(120),
  code: z.string().trim().min(1).max(50),
  description: optStr,
  defaultMaxMarks: z.coerce.number().positive().max(1000).default(100),
  defaultPassingMarks: z.coerce.number().min(0).max(1000).default(35),
  defaultDurationMinutes: z.coerce.number().int().min(15).max(480).default(180),
  categoryType: z.enum(['theory', 'internal', 'practical', 'external', 'combined']).optional().default('theory'),
  isActive: z.boolean().optional().default(true),
});

export const examinationCreateSchema = z.object({
  title: z.string().trim().min(3).max(200),
  examCode: optStr,
  academicYearId: z.coerce.number().int().positive(),
  yearId: optInt,
  branchId: optInt,
  applicableSections: z.array(z.coerce.number().int().positive()).optional().default([]),
  categoryId: optStr,
  examType: z.string().trim().min(2).max(60).optional().default('final'),
  description: optStr,
  instructions: optStr,
  startDate: z.string().min(4),
  endDate: z.string().min(4),
  durationMinutes: z.coerce.number().int().min(15).max(480).optional().default(180),
  registrationStart: optStr,
  registrationEnd: optStr,
  maxMarks: z.coerce.number().positive().max(1000).default(100),
  passingMarks: z.coerce.number().min(0).max(1000).default(35),
  theoryMarks: z.coerce.number().min(0).default(80),
  practicalMarks: z.coerce.number().min(0).default(0),
  internalMarks: z.coerce.number().min(0).default(20),
  externalMarks: z.coerce.number().min(0).default(80),
  negativeMarkingRatio: z.coerce.number().min(0).max(1).default(0),
  gradingSchemeId: optStr,
  requireAttendanceEligibility: z.boolean().optional().default(true),
  minAttendancePercentage: z.coerce.number().min(0).max(100).optional().default(75),
  status: z.enum(['Draft', 'Scheduled', 'Registration Open', 'Ongoing', 'Completed', 'Marks Verification', 'Results Approved', 'Published', 'Archived']).optional().default('Scheduled'),
});

export const examScheduleItemSchema = z.object({
  examinationId: z.coerce.number().int().positive(),
  subjectId: z.coerce.number().int().positive(),
  branchId: z.coerce.number().int().positive(),
  yearId: optInt,
  sectionId: optInt,
  facultyId: optStr,
  examinerId: optStr,
  classroomId: optInt,
  roomLabel: optStr,
  examDate: z.string().min(4),
  startTime: z.string().trim().min(4).max(10),
  endTime: z.string().trim().min(4).max(10),
  maximumMarks: z.coerce.number().positive().max(1000).default(100),
  passingMarks: z.coerce.number().min(0).max(1000).default(35),
  theoryMaxMarks: z.coerce.number().min(0).default(80),
  practicalMaxMarks: z.coerce.number().min(0).default(0),
  internalMaxMarks: z.coerce.number().min(0).default(20),
  externalMaxMarks: z.coerce.number().min(0).default(80),
  examinationMode: z.enum(['theory', 'practical', 'internal', 'external', 'viva', 'combined']).optional().default('theory'),
  credits: z.coerce.number().min(0).max(20).optional().default(1),
  instructions: optStr,
});

export const examRegistrationSchema = z.object({
  examinationId: z.coerce.number().int().positive(),
  mode: z.enum(['AUTO_ELIGIBLE', 'MANUAL']).optional().default('AUTO_ELIGIBLE'),
  studentIds: z.array(z.string().uuid()).optional().default([]),
  branchId: optInt,
  sectionId: optInt,
  overrideAttendanceForSelected: z.boolean().optional().default(false),
  remarks: optStr,
});

export const examAttendanceMarkSchema = z.object({
  examinationSubjectId: z.coerce.number().int().positive(),
  records: z
    .array(
      z.object({
        studentId: z.string().uuid(),
        attendanceStatus: z.enum(['present', 'absent', 'late', 'withheld', 'exempted', 'special_permission']),
        answerSheetStatus: z.enum(['collected', 'not_submitted', 'damaged', 'withheld']).optional().default('collected'),
        remarks: optStr,
      })
    )
    .min(1),
});

export const assessmentComponentSchema = z.object({
  academicYearId: z.coerce.number().int().positive(),
  branchId: z.coerce.number().int().positive(),
  yearId: optInt,
  sectionId: optInt,
  subjectId: z.coerce.number().int().positive(),
  assessmentName: z.string().trim().min(2).max(150),
  assessmentType: z.enum(['unit_test', 'assignment', 'midterm', 'final_theory', 'practical', 'project', 'viva', 'internal']).default('internal'),
  maximumMarks: z.coerce.number().positive().max(500),
  minimumPassingMarks: z.coerce.number().min(0).max(500).default(0),
  weightage: z.coerce.number().min(0).max(100).default(20),
});

export const marksEntrySaveSchema = z.object({
  examinationId: z.coerce.number().int().positive(),
  examinationSubjectId: z.coerce.number().int().positive(),
  sectionId: optInt,
  componentCategory: z.enum(['combined', 'internal', 'external_theory', 'practical', 'viva']).optional().default('combined'),
  assessmentDate: optStr,
  remarks: optStr,
  submitForVerification: z.boolean().optional().default(false),
  entries: z
    .array(
      z.object({
        studentId: z.string().uuid(),
        marksStatus: z.enum(['present', 'absent', 'medical_exemption', 'official_exemption', 'withheld', 'not_applicable']).optional().default('present'),
        marksObtained: z.coerce.number().min(0).optional().default(0),
        internalMarks: optNum,
        externalMarks: optNum,
        practicalMarks: optNum,
        vivaMarks: optNum,
        remarks: optStr,
      })
    )
    .min(1),
});

export const sessionActionSchema = z.object({
  decision: z.enum(['VERIFY', 'RETURN', 'REJECT', 'APPROVE']).optional(),
  remarks: optStr,
});

export const approvedCorrectionSchema = z.object({
  studentMarksId: z.string().uuid(),
  revisedMarks: z.coerce.number().min(0),
  reason: z.string().trim().min(3).max(600),
});

export const gradingSchemeSchema = z.object({
  schemeName: z.string().trim().min(2).max(150),
  description: optStr,
  passRule: z.enum(['ALL_SUBJECTS_PASS', 'OVERALL_PERCENTAGE']).optional().default('ALL_SUBJECTS_PASS'),
  overallMinimumPercentage: z.coerce.number().min(0).max(100).default(35),
  distinctionPercentage: z.coerce.number().min(0).max(100).default(75),
  isDefault: z.boolean().optional().default(false),
  ranges: z
    .array(
      z.object({
        letterGrade: z.string().trim().min(1).max(15),
        minPct: z.coerce.number().min(0).max(100),
        maxPct: z.coerce.number().min(0).max(100),
        gradePoints: z.coerce.number().min(0).max(10).default(0),
        isPass: z.boolean().default(true),
        description: optStr,
      })
    )
    .min(2),
});

export const revaluationCreateSchema = z.object({
  examinationId: z.coerce.number().int().positive(),
  examinationSubjectId: optInt,
  studentMarksId: optStr,
  requestType: z.enum(['retotalling', 'revaluation', 'answer_script_review']).default('revaluation'),
  reason: z.string().trim().min(5).max(800),
  supportingDocUrl: optStr,
});

export const revaluationDecisionSchema = z.object({
  decision: z.enum(['APPROVED', 'REJECTED', 'COMPLETED']),
  revisedMarks: optNum,
  remarks: optStr,
});

export const examSettingsSchema = z.object({
  requireAttendanceForHallTicket: z.boolean().optional(),
  defaultMinAttendancePercentage: z.coerce.number().min(0).max(100).optional(),
  requireAllSubjectsPass: z.boolean().optional(),
  enableRevaluation: z.boolean().optional(),
  revaluationFeeAmount: z.coerce.number().min(0).optional(),
  revaluationWindowDays: z.coerce.number().int().min(1).max(90).optional(),
  requireFeeClearanceForHallTicket: z.boolean().optional(),
  autoCreateHomepageAnnouncement: z.boolean().optional(),
  notifyOnTimetablePublish: z.boolean().optional(),
  notifyOnResultPublish: z.boolean().optional(),
  tieHandlingRule: z.enum(['DENSE_RANK', 'STANDARD_RANK']).optional(),
  hidePublicRanks: z.boolean().optional(),
});

export const eligibilityReviewSchema = z.object({
  eligibilityStatus: z.enum(['eligible', 'ineligible', 'exempted', 'special_approval']),
  registrationStatus: z.enum(['registered', 'approved', 'pending', 'rejected']).optional(),
  reason: z.string().trim().min(3).max(500),
});

export const moderationCreateSchema = z.object({
  examinationId: z.coerce.number().int().positive(),
  studentMarksId: z.string().uuid(),
  recommendedMarks: z.coerce.number().min(0),
  reason: z.string().trim().min(3).max(800),
});

export const moderationDecisionSchema = z.object({
  decision: z.enum(['APPROVED', 'REJECTED']),
  finalMarks: optNum,
  remarks: optStr,
});

export const supplementaryCreateSchema = z.object({
  originalExaminationId: z.coerce.number().int().positive(),
  supplementaryExaminationId: optInt,
  subjectId: optInt,
  studentId: z.string().uuid(),
  previousMarks: optNum,
  feeAmount: z.coerce.number().min(0).optional().default(0),
  remarks: optStr,
});
