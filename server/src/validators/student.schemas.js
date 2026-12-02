import { z } from 'zod';

const posInt = z.preprocess((v) => Number(v), z.number().int().positive());
const optInt = z.preprocess((v) => (v === '' || v === null || v === undefined ? null : Number(v)), z.number().int().positive().nullable().optional());
const optUuid = z.preprocess((v) => (v === '' || v === null || v === undefined ? null : String(v).trim()), z.string().uuid().nullable().optional());
const optDate = z.preprocess((v) => (v === '' || v === null || v === undefined ? null : String(v).slice(0, 10)), z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional());

export const studentCreateWizardSchema = z.object({
  body: z.object({
    // Step 1: Personal
    firstName: z.string().trim().min(1).max(100),
    lastName: z.string().trim().max(100).optional().default(''),
    dateOfBirth: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Valid date of birth (YYYY-MM-DD) required'),
    gender: z.string().trim().min(1).max(30),
    bloodGroup: z.string().max(10).optional().nullable(),
    nationality: z.string().max(60).optional().default('Indian'),
    motherTongue: z.string().max(60).optional().nullable(),
    category: z.string().max(40).optional().default('General'),
    personalEmail: z.string().email().optional().or(z.literal('')).nullable(),
    primaryPhone: z.string().trim().min(6).max(20),
    emergencyContact: z.string().max(20).optional().nullable(),
    presentAddress: z.string().max(1000).optional().default(''),
    permanentAddress: z.string().max(1000).optional().default(''),
    profilePhotoUrl: z.string().max(2000).optional().nullable(),
    aadhaarNumber: z.string().max(20).optional().nullable(),

    // Step 2: Parent / Guardian
    existingParentId: optUuid,
    fatherName: z.string().max(120).optional().default(''),
    fatherPhone: z.string().max(20).optional().default(''),
    fatherEmail: z.string().email().optional().or(z.literal('')).nullable(),
    motherName: z.string().max(120).optional().default(''),
    motherPhone: z.string().max(20).optional().default(''),
    motherEmail: z.string().email().optional().or(z.literal('')).nullable(),
    guardianName: z.string().max(120).optional().default(''),
    guardianRelation: z.string().max(60).optional().default('Father'),
    guardianPhone: z.string().max(20).optional().default(''),
    guardianEmail: z.string().email().optional().or(z.literal('')).nullable(),
    guardianAddress: z.string().max(500).optional().default(''),

    // Step 3: Academic
    admissionNumber: z.string().trim().min(2).max(60),
    academicYearId: posInt,
    yearId: posInt.default(1),
    branchId: posInt,
    sectionId: optInt,
    rollNumber: z.string().trim().max(50).optional().nullable(),
    admissionDate: optDate,
    previousSchool: z.string().max(200).optional().default(''),
    previousQualification: z.string().max(150).optional().default('SSC / 10th Standard'),
    previousBoard: z.string().max(120).optional().default(''),
    tenthGpaOrMarks: z.string().max(40).optional().default(''),
    admissionCategory: z.string().max(60).optional().default('Convenor / Merit'),

    // Step 4: Documents metadata
    documents: z
      .array(
        z.object({
          documentCategory: z.string().min(2).max(60),
          documentTitle: z.string().min(2).max(150),
          fileName: z.string().min(1).max(255),
          mimeType: z.string().min(3).max(100),
          fileSizeBytes: z.number().int().min(1).max(15 * 1024 * 1024),
          dataBase64: z.string().optional(),
          fileUrl: z.string().optional(),
          isRestricted: z.boolean().optional().default(true),
        })
      )
      .optional()
      .default([]),

    // Step 5: Login Account
    accountMode: z.enum(['none', 'create', 'link']).optional().default('none'),
    accountEmail: z.string().email().optional().or(z.literal('')).nullable(),
    accountUsername: z.string().trim().max(80).optional().nullable(),
    existingUserId: optUuid,
    sendActivationEmail: z.boolean().optional().default(true),

    // Custom fields
    customValues: z.record(z.string(), z.any()).optional().default({}),
  }),
});

export const studentUpdateSchema = z.object({
  body: z.object({
    firstName: z.string().trim().min(1).max(100).optional(),
    lastName: z.string().trim().max(100).optional(),
    dateOfBirth: optDate,
    gender: z.string().max(30).optional(),
    bloodGroup: z.string().max(10).optional().nullable(),
    nationality: z.string().max(60).optional(),
    motherTongue: z.string().max(60).optional().nullable(),
    category: z.string().max(40).optional(),
    primaryPhone: z.string().trim().min(6).max(20).optional(),
    emergencyContact: z.string().max(20).optional().nullable(),
    personalEmail: z.string().email().optional().or(z.literal('')).nullable(),
    collegeEmail: z.string().email().optional().or(z.literal('')).nullable(),
    presentAddress: z.string().max(1000).optional(),
    permanentAddress: z.string().max(1000).optional(),
    previousSchool: z.string().max(200).optional(),
    previousQualification: z.string().max(150).optional(),
    profilePhotoUrl: z.string().max(2000).optional().nullable(),
    reason: z.string().max(500).optional(),
  }),
});

export const studentParentLinkSchema = z.object({
  body: z.object({
    existingParentId: optUuid,
    relationshipType: z.string().trim().min(2).max(50).default('Father'),
    isPrimaryContact: z.boolean().optional().default(true),
    fatherName: z.string().max(120).optional(),
    fatherPhone: z.string().max(20).optional(),
    fatherEmail: z.string().email().optional().or(z.literal('')).nullable(),
    motherName: z.string().max(120).optional(),
    motherPhone: z.string().max(20).optional(),
    motherEmail: z.string().email().optional().or(z.literal('')).nullable(),
    guardianName: z.string().max(120).optional(),
    guardianPhone: z.string().max(20).optional(),
    guardianEmail: z.string().email().optional().or(z.literal('')).nullable(),
    address: z.string().max(500).optional(),
  }),
});

export const studentEnrollmentCreateSchema = z.object({
  body: z.object({
    academicYearId: posInt,
    yearId: posInt.default(1),
    branchId: posInt,
    sectionId: optInt,
    rollNumber: z.string().trim().max(50).optional().nullable(),
    enrollmentDate: optDate,
    remarks: z.string().max(500).optional(),
  }),
});

export const studentPromotionPreviewSchema = z.object({
  body: z.object({
    sourceAcademicYearId: posInt,
    targetAcademicYearId: posInt,
    branchId: optInt,
    sectionId: optInt,
  }),
});

export const studentPromotionExecuteSchema = z.object({
  body: z.object({
    sourceAcademicYearId: posInt,
    targetAcademicYearId: posInt,
    targetBranchId: optInt,
    targetSectionId: optInt,
    targetYearId: posInt.default(2),
    decisions: z
      .array(
        z.object({
          studentId: z.string().uuid(),
          action: z.enum(['PROMOTE', 'RETAIN', 'EXCLUDE']),
          targetBranchId: optInt,
          targetSectionId: optInt,
          remarks: z.string().max(300).optional(),
        })
      )
      .min(1),
  }),
});

export const studentTransferCreateSchema = z.object({
  body: z.object({
    studentId: z.string().uuid(),
    transferType: z.enum(['SECTION_CHANGE', 'BRANCH_CHANGE', 'INTERNAL_TRANSFER', 'EXTERNAL_INSTITUTION']),
    academicYearId: posInt.optional(),
    targetBranchId: optInt,
    targetSectionId: optInt,
    targetYearId: optInt,
    targetInstitution: z.string().max(250).optional().nullable(),
    transferDate: optDate,
    reason: z.string().trim().min(3).max(1000),
    remarks: z.string().max(500).optional(),
    autoApprove: z.boolean().optional().default(false),
  }),
});

export const studentStatusChangeSchema = z.object({
  body: z.object({
    newStatus: z.enum([
      'Active',
      'Pending Verification',
      'On Leave',
      'Transferred',
      'Discontinued',
      'Completed',
      'Suspended',
    ]),
    effectiveDate: optDate,
    reason: z.string().trim().min(3, 'Mandatory reason required for status changes').max(500),
    remarks: z.string().max(500).optional(),
  }),
});

export const studentDocVerifySchema = z.object({
  body: z.object({
    verificationStatus: z.enum(['pending', 'verified', 'rejected', 'resubmission_required']),
    remarks: z.string().max(500).optional().default(''),
  }),
});

export const studentIdCardGenerateSchema = z.object({
  body: z.object({
    studentIds: z.array(z.string().uuid()).optional(),
    branchId: optInt,
    sectionId: optInt,
    academicYearId: optInt,
    validityMonths: z.preprocess((v) => (v ? Number(v) : 12), z.number().int().min(1).max(60)).default(12),
    replaceReason: z.string().max(300).optional(),
  }),
});

export const studentAccountManageSchema = z.object({
  body: z.object({
    action: z.enum(['create', 'link', 'activate', 'deactivate', 'reset_password', 'resend_invite']),
    email: z.string().email().optional().or(z.literal('')).nullable(),
    username: z.string().trim().min(3).max(80).optional(),
    existingUserId: optUuid,
    reason: z.string().max(400).optional(),
  }),
});

export const studentCustomFieldSchema = z.object({
  body: z.object({
    fieldKey: z.string().trim().min(2).max(80).regex(/^[a-z][a-z0-9_]*$/),
    fieldLabel: z.string().trim().min(2).max(150),
    description: z.string().max(500).optional().default(''),
    fieldType: z.enum(['text', 'number', 'date', 'dropdown', 'multiselect', 'boolean', 'file']).default('text'),
    optionsJson: z.array(z.string()).optional().default([]),
    defaultValue: z.string().max(300).optional().default(''),
    isRequired: z.boolean().optional().default(false),
    isVisible: z.boolean().optional().default(true),
    isActive: z.boolean().optional().default(true),
    displayOrder: z.preprocess((v) => (v ? Number(v) : 0), z.number().int().min(0)).default(0),
  }),
});
