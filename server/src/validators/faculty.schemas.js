import { z } from 'zod';

const optInt = z.preprocess((v) => (v === '' || v === null || v === undefined ? null : Number(v)), z.number().int().nullable().optional());
const optNum = z.preprocess((v) => (v === '' || v === null || v === undefined ? null : Number(v)), z.number().nullable().optional());
const optStr = z.preprocess((v) => (v === undefined || v === null ? null : String(v)), z.string().nullable().optional());

export const facultyCreateSchema = z.object({
  firstName: z.string().trim().min(1).max(120),
  lastName: z.string().trim().max(120).optional().default(''),
  employeeCode: z.string().trim().min(2).max(60),
  designation: z.string().trim().min(2).max(120).optional().default('Lecturer'),
  departmentId: optInt,
  employmentType: z.string().trim().max(60).optional().default('Permanent'),
  employmentStatus: z.enum(['Active', 'Inactive', 'On Leave', 'Resigned', 'Retired', 'Suspended']).optional().default('Active'),
  joiningDate: optStr,
  yearsOfExperience: optNum,
  previousInstitution: optStr,
  previousDesignation: optStr,
  specialization: optStr,
  bio: optStr,
  dateOfBirth: optStr,
  gender: optStr,
  bloodGroup: optStr,
  contactPhone: z.string().trim().min(7).max(30),
  personalEmail: z.string().email().optional().or(z.literal('')).nullable(),
  officialEmail: z.string().email().optional().or(z.literal('')).nullable(),
  presentAddress: optStr,
  permanentAddress: optStr,
  emergencyContact: optStr,
  profilePhotoUrl: optStr,
  maxWeeklyPeriods: z.coerce.number().int().min(1).max(60).optional().default(24),
  maxDailyPeriods: z.coerce.number().int().min(1).max(12).optional().default(6),
  academicYearId: optInt,
  branchAssignments: z
    .array(
      z.object({
        branchId: z.coerce.number().int().positive(),
        departmentId: optInt,
        roleTitle: optStr,
        isCoordinator: z.boolean().optional(),
      })
    )
    .optional()
    .default([]),
  additionalDepartmentIds: z.array(z.coerce.number().int().positive()).optional().default([]),
  qualifications: z
    .array(
      z.object({
        degree: z.string().trim().min(1).max(150),
        specialization: optStr,
        institution: z.string().trim().min(1).max(250),
        university: optStr,
        completionYear: optInt,
        percentageOrCgpa: optStr,
        certificateUrl: optStr,
      })
    )
    .optional()
    .default([]),
  documents: z
    .array(
      z.object({
        documentType: z.string().trim().min(1).max(80),
        documentTitle: z.string().trim().min(1).max(200),
        originalFilename: z.string().trim().min(1).max(255),
        mimeType: z.string().trim().min(3).max(120),
        fileSizeBytes: z.coerce.number().int().min(1).max(10 * 1024 * 1024),
        dataBase64: optStr,
        externalUrl: optStr,
      })
    )
    .optional()
    .default([]),
  accountMode: z.enum(['create', 'link', 'skip']).optional().default('create'),
  existingUserId: optStr,
  sendInviteEmail: z.boolean().optional().default(true),
  salaryProfile: z
    .object({
      payGrade: optStr,
      basicPay: z.coerce.number().min(0).optional().default(0),
      allowances: z.coerce.number().min(0).optional().default(0),
      deductions: z.coerce.number().min(0).optional().default(0),
      bankAccountMasked: optStr,
    })
    .optional(),
  customValues: z.record(z.any()).optional().default({}),
});

export const facultyUpdateSchema = facultyCreateSchema.partial();

export const departmentSchema = z.object({
  name: z.string().trim().min(2).max(150),
  code: z.string().trim().min(1).max(50),
  description: optStr,
  headFacultyId: optStr,
  isActive: z.boolean().optional().default(true),
});

export const branchAssignmentSchema = z.object({
  facultyId: z.string().uuid(),
  academicYearId: z.coerce.number().int().positive(),
  branchId: z.coerce.number().int().positive(),
  departmentId: optInt,
  roleTitle: z.string().trim().max(100).optional().default('Lecturer'),
  startDate: optStr,
  remarks: optStr,
});

export const subjectAssignmentSchema = z.object({
  facultyId: z.string().uuid(),
  academicYearId: z.coerce.number().int().positive(),
  branchId: z.coerce.number().int().positive(),
  sectionId: z.coerce.number().int().positive(),
  subjectId: z.coerce.number().int().positive(),
  isCompulsory: z.boolean().optional().default(true),
  remarks: optStr,
});

export const classTeacherAssignSchema = z.object({
  facultyId: z.string().uuid(),
  sectionId: z.coerce.number().int().positive(),
  assignmentType: z.enum(['CLASS_TEACHER', 'ASSISTANT_TEACHER', 'SECTION_COORDINATOR']).optional().default('CLASS_TEACHER'),
  effectiveFrom: optStr,
  remarks: optStr,
});

export const facultyAttendanceSchema = z.object({
  facultyId: z.string().uuid(),
  attendanceDate: z.string().min(4),
  academicYearId: optInt,
  status: z.enum(['Present', 'Absent', 'On Leave', 'Half Day', 'Late']),
  checkInTime: optStr,
  checkOutTime: optStr,
  isLate: z.boolean().optional().default(false),
  remarks: optStr,
});

export const facultyLeaveRequestSchema = z.object({
  facultyId: optStr,
  leaveTypeCode: z.string().trim().min(1).max(50),
  startDate: z.string().min(4),
  endDate: z.string().min(4),
  totalDays: z.coerce.number().positive(),
  reason: z.string().trim().min(3).max(1000),
  supportingDocUrl: optStr,
});

export const facultyLeaveDecisionSchema = z.object({
  decision: z.enum(['APPROVED', 'REJECTED', 'CANCELLED']),
  remarks: optStr,
});

export const facultyDocUploadSchema = z.object({
  documentType: z.string().trim().min(1).max(80),
  documentTitle: z.string().trim().min(1).max(200),
  originalFilename: z.string().trim().min(1).max(255),
  mimeType: z.string().trim().min(3).max(120),
  fileSizeBytes: z.coerce.number().int().min(1).max(10 * 1024 * 1024),
  dataBase64: optStr,
  externalUrl: optStr,
});

export const facultyDocVerifySchema = z.object({
  verificationStatus: z.enum(['VERIFIED', 'REJECTED', 'RESUBMISSION_REQUIRED', 'PENDING']),
  remarks: optStr,
});

export const facultyAccountSchema = z.object({
  action: z.enum(['CREATE', 'LINK', 'ACTIVATE', 'DEACTIVATE', 'SEND_INVITE', 'RESET_PASSWORD']),
  existingUserId: optStr,
  email: z.string().email().optional().or(z.literal('')).nullable(),
});

export const facultyPerformanceSchema = z.object({
  facultyId: z.string().uuid(),
  academicYearId: optInt,
  reviewPeriod: z.string().trim().min(2).max(100),
  reviewDate: optStr,
  indicators: z.record(z.any()).optional().default({}),
  remarks: z.string().trim().min(3),
  recommendations: optStr,
  reviewStatus: z.enum(['DRAFT', 'COMPLETED', 'ACKNOWLEDGED']).optional().default('COMPLETED'),
  isConfidential: z.boolean().optional().default(true),
});

export const facultySalaryProfileSchema = z.object({
  payGrade: optStr,
  basicPay: z.coerce.number().min(0),
  allowances: z.coerce.number().min(0).optional().default(0),
  deductions: z.coerce.number().min(0).optional().default(0),
  bankAccountMasked: optStr,
  panMasked: optStr,
});

export const facultySalaryPayoutSchema = z.object({
  facultyId: z.string().uuid(),
  payMonth: z.string().trim().min(4).max(20),
  amount: z.coerce.number().positive(),
  paymentMode: z.enum(['bank_transfer', 'neft', 'cheque', 'cash']).optional().default('bank_transfer'),
  voucherNumber: optStr,
  expenseDate: optStr,
});

export const facultyCustomFieldSchema = z.object({
  fieldKey: z.string().trim().min(2).max(100),
  fieldLabel: z.string().trim().min(1).max(150),
  description: optStr,
  fieldType: z.enum(['text', 'number', 'date', 'dropdown', 'multi_select', 'boolean', 'file']),
  options: z.array(z.string()).optional().default([]),
  isRequired: z.boolean().optional().default(false),
  isVisible: z.boolean().optional().default(true),
  isActive: z.boolean().optional().default(true),
  displayOrder: z.coerce.number().int().optional().default(0),
});

export const facultySettingsSchema = z.object({
  employmentTypes: z.array(z.string()).optional(),
  defaultMaxWeeklyPeriods: z.coerce.number().int().min(1).max(60).optional(),
  defaultMaxDailyPeriods: z.coerce.number().int().min(1).max(12).optional(),
  allowFacultySelfProfileEdit: z.boolean().optional(),
});
