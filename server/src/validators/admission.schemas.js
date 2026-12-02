import { z } from 'zod';

const optionalInt = z.preprocess((v) => (v === '' || v === null || v === undefined ? null : Number(v)), z.number().int().nullable().optional());
const optionalNum = z.preprocess((v) => (v === '' || v === null || v === undefined ? null : Number(v)), z.number().nullable().optional());
const optionalStr = z.preprocess((v) => (v === undefined || v === null ? null : String(v)), z.string().nullable().optional());

export const campaignCreateSchema = z.object({
  academicYearId: z.coerce.number().int().positive(),
  campaignName: z.string().trim().min(2).max(200).optional(),
  title: z.string().trim().min(2).max(250),
  code: z.string().trim().max(80).optional(),
  description: optionalStr,
  startDate: z.string().min(4),
  endDate: z.string().min(4),
  openingTime: optionalStr,
  closingTime: optionalStr,
  contactEmail: optionalStr,
  contactPhone: optionalStr,
  officeAddress: optionalStr,
  bannerUrl: optionalStr,
  brochureUrl: optionalStr,
  prospectusUrl: optionalStr,
  eligibilityDocumentUrl: optionalStr,
  instructions: optionalStr,
  termsAndConditions: optionalStr,
  showSeatsPublicly: z.boolean().optional().default(true),
  autoCreateStudentAccount: z.boolean().optional().default(false),
  paymentRequired: z.boolean().optional().default(false),
  paymentDeadline: optionalStr,
  refundPolicy: optionalStr,
  applicationFee: optionalNum,
  admissionFee: optionalNum,
  selectionMethod: z.enum(['merit', 'entrance_test', 'interview', 'first_come']).optional().default('merit'),
  requiresTest: z.boolean().optional().default(false),
  requiresInterview: z.boolean().optional().default(false),
  status: z.enum(['DRAFT', 'SCHEDULED', 'PUBLISHED', 'PAUSED', 'CLOSED', 'ARCHIVED']).optional().default('DRAFT'),
  scheduledPublishAt: optionalStr,
  allowOverrideCapacity: z.boolean().optional().default(false),
  branchConfigurations: z
    .array(
      z.object({
        branchId: z.coerce.number().int().positive(),
        admissionCapacity: z.coerce.number().int().min(0),
        applicationFeeId: optionalInt,
        applicationFeeAmount: optionalNum,
        availableStudyLevels: z.array(z.coerce.number().int()).optional(),
        eligibilityRules: z.record(z.any()).optional(),
        instructions: optionalStr,
        isAvailable: z.boolean().optional().default(true),
      })
    )
    .optional()
    .default([]),
  sectionConfigurations: z
    .array(
      z.object({
        sectionId: z.coerce.number().int().positive(),
        admissionCapacity: z.coerce.number().int().min(0),
        isAvailable: z.boolean().optional().default(true),
      })
    )
    .optional()
    .default([]),
  formFields: z
    .array(
      z.object({
        sectionGroup: z.string().optional().default('additional'),
        fieldName: z.string().trim().min(1).max(150),
        fieldKey: z.string().trim().min(1).max(120),
        fieldType: z.enum(['text', 'number', 'date', 'dropdown', 'multi_select', 'radio', 'checkbox', 'file']),
        fieldDescription: optionalStr,
        isRequired: z.boolean().optional().default(false),
        options: z.array(z.string()).optional().default([]),
        validationRules: z.record(z.any()).optional().default({}),
        displayOrder: z.coerce.number().int().optional().default(0),
      })
    )
    .optional()
    .default([]),
  documentRequirements: z
    .array(
      z.object({
        documentKey: z.string().trim().min(1).max(100),
        documentName: z.string().trim().min(1).max(200),
        description: optionalStr,
        isRequired: z.boolean().optional().default(true),
        verificationRequired: z.boolean().optional().default(true),
        allowedFormats: z.array(z.string()).optional().default(['pdf', 'jpg', 'jpeg', 'png']),
        maximumFileSize: z.coerce.number().int().min(1024).max(20 * 1024 * 1024).optional().default(5242880),
        allowMultiple: z.boolean().optional().default(false),
        displayOrder: z.coerce.number().int().optional().default(0),
      })
    )
    .optional()
    .default([]),
});

export const campaignUpdateSchema = campaignCreateSchema.partial();

export const applicationSubmitSchema = z.object({
  campaignId: z.coerce.number().int().positive(),
  academicYearId: optionalInt,
  targetYearId: z.coerce.number().int().min(1).max(4).optional().default(1),
  preferredBranchId: z.coerce.number().int().positive(),
  secondPreferenceBranchId: optionalInt,
  thirdPreferenceBranchId: optionalInt,
  preferredSectionId: optionalInt,
  admissionCategory: z.string().trim().max(60).optional().default('General'),
  studentFullName: z.string().trim().min(2).max(200),
  dateOfBirth: z.string().min(4),
  gender: optionalStr,
  nationality: z.string().trim().optional().default('Indian'),
  applicantEmail: z.string().email().optional().or(z.literal('')).nullable(),
  applicantPhone: z.string().trim().min(7).max(30),
  fatherName: z.string().trim().min(1).max(200),
  fatherPhone: z.string().trim().min(7).max(30),
  motherName: optionalStr,
  guardianName: optionalStr,
  guardianPhone: optionalStr,
  parentEmail: z.string().email().optional().or(z.literal('')).nullable(),
  parentOccupation: optionalStr,
  permanentAddress: z.string().trim().min(3),
  currentAddress: optionalStr,
  state: optionalStr,
  district: optionalStr,
  pincode: optionalStr,
  previousSchool: z.string().trim().min(1).max(250),
  previousBoard: z.string().trim().max(150).optional().default('SSC / State Board'),
  previousClass: z.string().trim().max(100).optional().default('10th / SSC'),
  previousPassingYear: optionalInt,
  previousHallTicket: optionalStr,
  tenthGpaOrMarks: optionalStr,
  previousPercentage: optionalNum,
  hostelRequired: z.boolean().optional().default(false),
  transportRequired: z.boolean().optional().default(false),
  photoUrl: optionalStr,
  saveAsDraft: z.boolean().optional().default(false),
  customFieldValues: z.record(z.any()).optional().default({}),
  documents: z
    .array(
      z.object({
        documentRequirementId: optionalStr,
        documentType: z.string().trim().min(1).max(100),
        originalFilename: z.string().trim().min(1).max(255),
        mimeType: z.string().trim().min(3).max(120),
        fileSizeBytes: z.coerce.number().int().min(1).max(10 * 1024 * 1024),
        dataBase64: optionalStr,
        externalUrl: optionalStr,
      })
    )
    .optional()
    .default([]),
});

export const applicationUpdateSchema = applicationSubmitSchema.partial();

export const documentUploadSchema = z.object({
  documentRequirementId: optionalStr,
  documentType: z.string().trim().min(1).max(100),
  originalFilename: z.string().trim().min(1).max(255),
  mimeType: z.string().trim().min(3).max(120),
  fileSizeBytes: z.coerce.number().int().min(1).max(10 * 1024 * 1024),
  dataBase64: optionalStr,
  externalUrl: optionalStr,
});

export const documentVerifySchema = z.object({
  verificationStatus: z.enum(['VERIFIED', 'REJECTED', 'RESUBMISSION_REQUIRED', 'PENDING']),
  remarks: optionalStr,
});

export const applicationDecisionSchema = z.object({
  remarks: optionalStr,
  reason: optionalStr,
  rejectionCategory: optionalStr,
  allocatedBranchId: optionalInt,
  allocatedSectionId: optionalInt,
  scholarshipPercentage: optionalNum,
  instructions: optionalStr,
  documentId: optionalStr,
  bypassDocGuard: z.boolean().optional().default(false),
  waitlistPosition: optionalInt,
  waitlistValidUntil: optionalStr,
});

export const interviewCreateSchema = z.object({
  interviewDate: z.string().min(4),
  interviewTime: z.string().optional().default('10:00'),
  location: z.string().trim().min(2),
  interviewerId: optionalStr,
  interviewerName: optionalStr,
  remarks: optionalStr,
});

export const interviewUpdateSchema = z.object({
  interviewStatus: z.enum(['SCHEDULED', 'COMPLETED', 'ABSENT', 'CANCELLED', 'RESCHEDULED']).optional(),
  attendanceStatus: z.string().optional(),
  score: optionalNum,
  recommendation: z.enum(['RECOMMENDED', 'HOLD', 'NOT_RECOMMENDED']).optional(),
  comments: optionalStr,
  remarks: optionalStr,
});

export const enrollApplicationSchema = z.object({
  branchId: optionalInt,
  sectionId: optionalInt,
  academicYearId: optionalInt,
  yearId: z.coerce.number().int().min(1).max(4).optional().default(1),
  accountMode: z.enum(['create', 'link', 'skip']).optional().default('create'),
  existingStudentId: optionalStr,
  feeStructureId: optionalInt,
  scholarshipPercentage: optionalNum,
  manualAdmissionNumber: optionalStr,
  assignRollNumber: z.boolean().optional().default(true),
  sendConfirmationEmail: z.boolean().optional().default(true),
});

export const trackRequestOtpSchema = z.object({
  applicationNumber: z.string().trim().min(4),
  contact: z.string().trim().min(4),
});

export const trackVerifyOtpSchema = z.object({
  applicationNumber: z.string().trim().min(4),
  contact: z.string().trim().min(4),
  otp: z.string().trim().min(4).max(10),
});

export const admissionPaymentOrderSchema = z.object({
  applicationId: z.string().uuid(),
  feeType: z.enum(['application_fee', 'admission_fee']).optional().default('application_fee'),
  amount: z.coerce.number().positive(),
  paymentChannel: z.enum(['razorpay', 'offline_utr', 'cash', 'dd']).optional().default('razorpay'),
  transactionReference: optionalStr,
  bankName: optionalStr,
});

export const admissionPaymentVerifySchema = z.object({
  applicationId: z.string().uuid(),
  orderId: z.string().min(2),
  paymentId: optionalStr,
  signature: optionalStr,
  feeType: z.enum(['application_fee', 'admission_fee']).optional().default('application_fee'),
  verificationStatus: z.enum(['VERIFIED', 'REJECTED']).optional(),
  rejectionReason: optionalStr,
});

export const admissionNumberSeqSchema = z.object({
  academicYearId: z.coerce.number().int().positive(),
  prefix: z.string().trim().min(1).max(30),
  separator: z.string().max(10).optional().default('-'),
  includeYear: z.boolean().optional().default(true),
  nextNumber: z.coerce.number().int().min(1).optional(),
  numberPadding: z.coerce.number().int().min(2).max(8).optional().default(4),
});

export const admissionSettingsSchema = z.object({
  allowPublicApplications: z.boolean().optional(),
  requireMandatoryDocsBeforeApprove: z.boolean().optional(),
  requireFeeBeforeEnrollment: z.boolean().optional(),
  allowDuplicatePhoneApplications: z.boolean().optional(),
  autoAssignRollOnEnroll: z.boolean().optional(),
  defaultApplicationFee: z.coerce.number().min(0).optional(),
  emailTemplates: z.record(z.string()).optional(),
});
