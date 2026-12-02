import { z } from 'zod';

const posInt = z.preprocess((v) => Number(v), z.number().int().positive());
const nonNegInt = (fallback = 0) =>
  z.preprocess((v) => (v === '' || v === null || v === undefined ? fallback : Number(v)), z.number().int().min(0));
const optNullableInt = z.preprocess(
  (v) => (v === '' || v === null || v === undefined ? null : Number(v)),
  z.number().int().positive().nullable().optional()
);
const optUuid = z.preprocess(
  (v) => (v === '' || v === null || v === undefined ? null : String(v).trim()),
  z.string().uuid().nullable().optional()
);
const optDate = z.preprocess(
  (v) => (v === '' || v === null || v === undefined ? null : String(v).slice(0, 10)),
  z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional()
);

export const sectionCreateWizardSchema = z.object({
  body: z.object({
    institutionId: optNullableInt,
    branchId: posInt,
    academicYearId: posInt,
    studyLevel: z.preprocess((v) => (v ? Number(v) : 1), z.number().int().min(1).max(10)).default(1),
    sectionName: z.string().trim().min(1).max(120),
    sectionCode: z.string().trim().min(2).max(80).regex(/^[A-Za-z0-9_-]+$/, 'Section code must use letters, numbers, dashes, or underscores'),
    displayName: z.string().trim().max(150).optional(),
    description: z.string().max(3000).optional().default(''),
    displayOrder: nonNegInt(0),
    status: z.enum(['ACTIVE', 'INACTIVE', 'DRAFT']).optional().default('ACTIVE'),

    // Step 2: Capacity Configuration
    maximumCapacity: nonNegInt(60),
    minimumEnrollmentTarget: nonNegInt(0),
    admissionSeatCapacity: nonNegInt(60),
    reservedSeatCapacity: nonNegInt(0),
    capacityWarningThreshold: z.preprocess((v) => (v ? Number(v) : 90), z.number().int().min(1).max(100)).default(90),

    // Step 3: Faculty Configuration
    classTeacherId: optUuid,
    assistantTeacherId: optUuid,
    coordinatorId: optUuid,

    // Step 4: Classroom Configuration
    classroomId: optNullableInt,
    allowClassroomOverride: z.boolean().optional().default(false),

    // Step 5: Subject Configuration
    subjects: z
      .array(
        z.object({
          subjectId: posInt,
          facultyId: optUuid,
          isCompulsory: z.boolean().optional().default(true),
          displayOrder: nonNegInt(0),
        })
      )
      .optional()
      .default([]),

    // Step 6: Custom Fields & Initial Roll Sequence
    rollPrefix: z.string().trim().max(50).optional(),
    rollSeparator: z.string().max(10).optional().default('-'),
    rollPadding: z.preprocess((v) => (v ? Number(v) : 3), z.number().int().min(1).max(8)).default(3),
    customValues: z.record(z.string(), z.any()).optional().default({}),
  }),
});

export const sectionUpdateSchema = z.object({
  body: z
    .object({
      sectionName: z.string().trim().min(1).max(120).optional(),
      sectionCode: z.string().trim().min(2).max(80).regex(/^[A-Za-z0-9_-]+$/).optional(),
      displayName: z.string().trim().max(150).optional(),
      description: z.string().max(3000).optional(),
      studyLevel: z.preprocess((v) => (v ? Number(v) : undefined), z.number().int().min(1).max(10)).optional(),
      displayOrder: nonNegInt(0).optional(),
      status: z.enum(['ACTIVE', 'INACTIVE', 'DRAFT', 'ARCHIVED']).optional(),
      reason: z.string().max(500).optional(),
    })
    .refine((d) => Object.keys(d).length > 0, { message: 'At least one field must be provided' }),
});

export const sectionLifecycleSchema = z.object({
  body: z.object({
    reason: z.string().trim().min(3, 'Reason (min 3 characters) is required').max(500).optional(),
  }),
});

export const sectionCapacitySchema = z.object({
  body: z.object({
    maximumCapacity: nonNegInt(60),
    minimumEnrollmentTarget: nonNegInt(0),
    admissionSeatCapacity: nonNegInt(60),
    reservedSeatCapacity: nonNegInt(0),
    capacityWarningThreshold: z.preprocess((v) => (v ? Number(v) : 90), z.number().int().min(1).max(100)).default(90),
    overrideBelowAllocation: z.boolean().optional().default(false),
    reason: z.string().trim().min(3, 'Mandatory reason is required for capacity updates').max(500),
  }),
});

export const sectionTeacherAssignSchema = z.object({
  body: z.object({
    facultyId: z.string().uuid('Valid faculty profile UUID required'),
    academicYearId: posInt.optional(),
    assignmentType: z.enum(['CLASS_TEACHER', 'ASSISTANT_TEACHER', 'SECTION_COORDINATOR']).default('CLASS_TEACHER'),
    effectiveFrom: optDate,
    effectiveUntil: optDate,
    remarks: z.string().max(500).optional(),
  }),
});

export const sectionSubjectAssignSchema = z.object({
  body: z.object({
    subjectId: posInt,
    academicYearId: posInt.optional(),
    facultyId: optUuid,
    isCompulsory: z.boolean().optional().default(true),
    displayOrder: nonNegInt(0),
  }),
});

export const classroomSchema = z.object({
  body: z.object({
    institutionId: optNullableInt,
    roomNumber: z.string().trim().min(1).max(50),
    building: z.string().trim().min(1).max(150),
    floor: z.string().trim().max(40).optional().default('Ground Floor'),
    classroomName: z.string().trim().max(150).optional(),
    capacity: z.preprocess((v) => Number(v), z.number().int().min(1).max(500)).default(60),
    roomType: z.string().trim().max(60).optional().default('lecture_hall'),
    facilitiesJson: z.array(z.string()).optional().default([]),
    photoUrl: z.string().max(1000).optional().nullable(),
    status: z.enum(['ACTIVE', 'INACTIVE', 'MAINTENANCE']).optional().default('ACTIVE'),
  }),
});

export const sectionClassroomAssignSchema = z.object({
  body: z.object({
    classroomId: posInt,
    academicYearId: posInt.optional(),
    effectiveFrom: optDate,
    effectiveUntil: optDate,
    notes: z.string().max(500).optional(),
    allowOverlapOverride: z.boolean().optional().default(false),
  }),
});

export const studentAllocateSchema = z.object({
  body: z.object({
    studentId: z.string().uuid('Valid student profile UUID required'),
    rollNumber: z.string().trim().max(50).optional().nullable(),
    enrollmentDate: optDate,
    autoGenerateRoll: z.boolean().optional().default(true),
    remarks: z.string().max(500).optional(),
  }),
});

export const studentBulkAllocateSchema = z.object({
  body: z.object({
    studentIds: z.array(z.string().uuid()).min(1, 'Select at least one student to allocate').max(500),
    autoGenerateRoll: z.boolean().optional().default(true),
    remarks: z.string().max(500).optional(),
  }),
});

export const studentTransferSchema = z.object({
  body: z.object({
    studentId: z.string().uuid('Valid student UUID required'),
    academicYearId: posInt.optional(),
    targetBranchId: posInt,
    targetSectionId: posInt,
    targetYearId: optNullableInt,
    newRollNumber: z.string().trim().max(50).optional().nullable(),
    preserveRoll: z.boolean().optional().default(false),
    reason: z.string().trim().min(3, 'Transfer reason is required').max(1000),
    autoApprove: z.boolean().optional().default(false),
  }),
});

export const rollNumberSettingsSchema = z.object({
  body: z.object({
    prefix: z.string().trim().max(50).optional().default(''),
    suffix: z.string().trim().max(30).optional().default(''),
    separator: z.string().max(10).optional().default('-'),
    startNumber: z.preprocess((v) => Number(v), z.number().int().min(1)).default(1),
    nextNumber: z.preprocess((v) => (v ? Number(v) : undefined), z.number().int().min(1).optional()),
    numberPadding: z.preprocess((v) => Number(v), z.number().int().min(1).max(8)).default(3),
    autoGenerateOnAllocation: z.boolean().optional().default(true),
    allowManualOverride: z.boolean().optional().default(true),
  }),
});

export const rollNumberManualSchema = z.object({
  body: z.object({
    studentId: z.string().uuid(),
    rollNumber: z.string().trim().min(1).max(50),
    reason: z.string().max(500).optional().default('Authorized roll number assignment'),
  }),
});

export const sectionCustomFieldSchema = z.object({
  body: z.object({
    institutionId: optNullableInt,
    fieldName: z.string().trim().min(2).max(150),
    fieldKey: z.string().trim().min(2).max(80).regex(/^[a-z][a-z0-9_]*$/, 'Key must be lowercase snake_case'),
    fieldType: z.enum(['text', 'number', 'date', 'dropdown', 'multiselect', 'boolean', 'url']).default('text'),
    placeholder: z.string().max(250).optional().default(''),
    helpText: z.string().max(500).optional().default(''),
    isRequired: z.boolean().optional().default(false),
    options: z.array(z.string()).optional().default([]),
    displayOrder: nonNegInt(0),
    isActive: z.boolean().optional().default(true),
  }),
});

export const sectionCustomValuesSchema = z.object({
  body: z.object({
    values: z.record(z.string().uuid(), z.any()),
  }),
});

export const sectionSettingsSchema = z.object({
  body: z.object({
    defaultMaxCapacity: nonNegInt(60),
    defaultWarningThreshold: z.preprocess((v) => Number(v), z.number().int().min(1).max(100)).default(90),
    requireTransferApproval: z.boolean().optional().default(true),
    autoGenerateRollOnAllocation: z.boolean().optional().default(true),
    preventClassroomConflict: z.boolean().optional().default(true),
    preserveRollOnTransfer: z.boolean().optional().default(false),
  }),
});
