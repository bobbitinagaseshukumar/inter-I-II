import { z } from 'zod';

const optionalPositiveInt = z.preprocess(
  (v) => (v === '' || v === null || v === undefined ? undefined : Number(v)),
  z.number().int().positive().optional()
);

const optionalNullableInt = z.preprocess(
  (v) => (v === '' || v === null || v === undefined ? null : Number(v)),
  z.number().int().positive().nullable().optional()
);

const nonNegativeInt = (fallback = 0) =>
  z.preprocess(
    (v) => (v === '' || v === null || v === undefined ? fallback : Number(v)),
    z.number().int().min(0)
  );

const optionalUuid = z.preprocess(
  (v) => (v === '' || v === null || v === undefined ? null : String(v).trim()),
  z.string().uuid().nullable().optional()
);

const optionalDateStr = z.preprocess(
  (v) => (v === '' || v === null || v === undefined ? null : String(v).slice(0, 10)),
  z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional()
);

export const branchCreateWizardSchema = z.object({
  body: z.object({
    institutionId: optionalPositiveInt,
    departmentId: optionalNullableInt,
    courseId: optionalNullableInt,
    code: z.string().trim().min(2).max(24).regex(/^[A-Za-z0-9_-]+$/, 'Branch code must be alphanumeric, dash, or underscore'),
    name: z.string().trim().min(2).max(150),
    displayName: z.string().trim().max(150).optional(),
    branchCategory: z.string().trim().max(100).optional(),
    description: z.string().max(4000).optional().default(''),
    eligibilityCriteria: z.string().max(2000).optional().default(''),
    durationYears: z.preprocess((v) => (v ? Number(v) : 2), z.number().int().min(1).max(10)).default(2),
    seatCapacity: nonNegativeInt(120),
    displayOrder: nonNegativeInt(0),
    iconUrl: z.string().max(1000).optional().nullable(),
    showOnWebsite: z.boolean().optional().default(true),
    status: z.enum(['ACTIVE', 'INACTIVE', 'UNDER_REVIEW']).optional().default('ACTIVE'),

    // Step 2: Academic Year Mapping & Capacity
    academicYearId: optionalNullableInt,
    isAvailableInYear: z.boolean().optional().default(true),
    isAdmissionOpen: z.boolean().optional().default(true),
    admissionCapacity: nonNegativeInt(120),
    reservedCapacity: nonNegativeInt(0),
    minTargetEnrollment: nonNegativeInt(0),
    minAttendancePercentage: z.preprocess((v) => (v === undefined || v === '' ? 75 : Number(v)), z.number().min(0).max(100)).default(75),
    examPattern: z.string().max(120).optional().default('Board Annual + Internal Assessments'),
    academicInstructions: z.string().max(4000).optional().default(''),
    admissionOpenDate: optionalDateStr,
    admissionCloseDate: optionalDateStr,

    // Step 3: Initial Coordinator
    coordinatorFacultyId: optionalUuid,
    coordinatorRoleTitle: z.string().max(100).optional().default('Head of Department / Coordinator'),

    // Step 4: Initial Subjects (existing IDs + optional inline subject definitions)
    subjectIds: z.array(z.preprocess((v) => Number(v), z.number().int().positive())).optional().default([]),
    newSubjects: z
      .array(
        z.object({
          code: z.string().trim().min(2).max(30),
          name: z.string().trim().min(2).max(150),
          yearId: optionalNullableInt,
          isPractical: z.boolean().optional().default(false),
          subjectType: z.enum(['core', 'elective', 'lab', 'competitive']).optional().default('core'),
          totalMarks: nonNegativeInt(100),
          passingMarks: nonNegativeInt(35),
          credits: nonNegativeInt(4),
          weeklyHours: nonNegativeInt(5),
        })
      )
      .optional()
      .default([]),

    // Step 5: Initial Sections
    sections: z
      .array(
        z.object({
          name: z.string().trim().min(1).max(80),
          code: z.string().trim().max(40).optional(),
          yearId: optionalNullableInt,
          capacity: nonNegativeInt(40),
          classroomId: optionalNullableInt,
          classTeacherId: optionalUuid,
        })
      )
      .optional()
      .default([]),

    // Step 6: Custom Values & Meta
    customValues: z.record(z.string(), z.any()).optional().default({}),
  }),
});

export const branchUpdateSchema = z.object({
  body: z
    .object({
      departmentId: optionalNullableInt,
      courseId: optionalNullableInt,
      code: z.string().trim().min(2).max(24).regex(/^[A-Za-z0-9_-]+$/).optional(),
      name: z.string().trim().min(2).max(150).optional(),
      displayName: z.string().trim().min(1).max(150).optional(),
      branchCategory: z.string().trim().max(100).optional(),
      description: z.string().max(4000).optional(),
      eligibilityCriteria: z.string().max(2000).optional(),
      durationYears: z.preprocess((v) => (v ? Number(v) : undefined), z.number().int().min(1).max(10)).optional(),
      seatCapacity: z.preprocess((v) => (v !== undefined ? Number(v) : undefined), z.number().int().min(0)).optional(),
      displayOrder: z.preprocess((v) => (v !== undefined ? Number(v) : undefined), z.number().int().min(0)).optional(),
      iconUrl: z.string().max(1000).optional().nullable(),
      showOnWebsite: z.boolean().optional(),
      status: z.enum(['ACTIVE', 'INACTIVE', 'UNDER_REVIEW', 'ARCHIVED']).optional(),
      reason: z.string().max(500).optional(),
    })
    .refine((data) => Object.keys(data).length > 0, { message: 'At least one field must be provided for update' }),
});

export const branchLifecycleSchema = z.object({
  body: z.object({
    reason: z.string().trim().min(3, 'A clear reason (at least 3 characters) is required').max(500).optional(),
  }),
});

export const branchYearConfigSchema = z.object({
  body: z.object({
    academicYearId: z.preprocess((v) => Number(v), z.number().int().positive()),
    isAvailable: z.boolean().optional().default(true),
    isAdmissionOpen: z.boolean().optional().default(true),
    totalCapacity: nonNegativeInt(120),
    admissionCapacity: nonNegativeInt(120),
    reservedCapacity: nonNegativeInt(0),
    minTargetEnrollment: nonNegativeInt(0),
    courseDuration: z.string().trim().max(50).optional().default('2 Years'),
    minAttendancePercentage: z.preprocess((v) => (v === undefined ? 75 : Number(v)), z.number().min(0).max(100)).default(75),
    examPattern: z.string().max(120).optional().default('Board Annual + Internal Assessments'),
    academicInstructions: z.string().max(4000).optional().default(''),
    admissionOpenDate: optionalDateStr,
    admissionCloseDate: optionalDateStr,
    configuration: z.record(z.string(), z.any()).optional().default({}),
    status: z.enum(['ACTIVE', 'INACTIVE', 'UNDER_REVIEW']).optional().default('ACTIVE'),
    reason: z.string().max(500).optional(),
  }),
});

export const branchCapacityUpdateSchema = z.object({
  body: z.object({
    academicYearId: optionalNullableInt,
    newCapacity: z.preprocess((v) => Number(v), z.number().int().min(0)),
    admissionCapacity: z.preprocess((v) => (v === undefined || v === '' ? undefined : Number(v)), z.number().int().min(0).optional()),
    reservedCapacity: z.preprocess((v) => (v === undefined || v === '' ? 0 : Number(v)), z.number().int().min(0)).default(0),
    overrideBelowEnrollment: z.boolean().optional().default(false),
    reason: z.string().trim().min(3, 'Mandatory reason is required for any branch capacity change').max(500),
  }),
});

export const branchAdmissionToggleSchema = z.object({
  body: z.object({
    academicYearId: z.preprocess((v) => Number(v), z.number().int().positive()),
    isAdmissionOpen: z.boolean(),
    admissionCapacity: z.preprocess((v) => (v === undefined || v === '' ? undefined : Number(v)), z.number().int().min(0).optional()),
    admissionOpenDate: optionalDateStr,
    admissionCloseDate: optionalDateStr,
    reason: z.string().max(500).optional(),
  }),
});

export const branchCoordinatorSchema = z.object({
  body: z.object({
    academicYearId: optionalNullableInt,
    facultyId: z.string().uuid('Valid coordinator faculty profile UUID is required'),
    roleTitle: z.string().trim().min(2).max(100).optional().default('Head of Department / Coordinator'),
    assignedFrom: optionalDateStr,
    isPrimary: z.boolean().optional().default(true),
    reason: z.string().max(500).optional(),
    remarks: z.string().max(1000).optional(),
  }),
});

export const branchFacultyAssignSchema = z.object({
  body: z.object({
    academicYearId: z.preprocess((v) => Number(v), z.number().int().positive()),
    facultyId: z.string().uuid('Valid faculty profile UUID is required'),
    sectionId: optionalNullableInt,
    subjectId: optionalNullableInt,
    yearId: optionalNullableInt,
    isClassTeacher: z.boolean().optional().default(false),
    assignmentRole: z.string().trim().min(2).max(60).optional().default('subject_faculty'),
    assignmentStart: optionalDateStr,
    assignmentEnd: optionalDateStr,
    remarks: z.string().max(500).optional(),
  }),
});

export const branchSubjectAssignSchema = z.object({
  body: z
    .object({
      academicYearId: z.preprocess((v) => Number(v), z.number().int().positive()),
      subjectId: optionalNullableInt,
      newSubject: z
        .object({
          code: z.string().trim().min(2).max(30),
          name: z.string().trim().min(2).max(150),
          yearId: optionalNullableInt,
          isPractical: z.boolean().optional().default(false),
          totalMarks: nonNegativeInt(100),
          passingMarks: nonNegativeInt(35),
          credits: nonNegativeInt(4),
          weeklyHours: nonNegativeInt(5),
        })
        .optional(),
      yearId: optionalNullableInt,
      subjectType: z.enum(['core', 'elective', 'lab', 'competitive']).optional().default('core'),
      isMandatory: z.boolean().optional().default(true),
      credits: nonNegativeInt(4),
      weeklyHours: nonNegativeInt(5),
      maxMarks: nonNegativeInt(100),
      passMarks: nonNegativeInt(35),
      syllabusSummary: z.string().max(2000).optional().default(''),
    })
    .refine((d) => Boolean(d.subjectId || d.newSubject), {
      message: 'Either existing subjectId or newSubject details must be provided',
    }),
});

export const branchSectionSchema = z.object({
  body: z.object({
    academicYearId: z.preprocess((v) => Number(v), z.number().int().positive()),
    sectionId: optionalNullableInt,
    sectionName: z.string().trim().min(1).max(100),
    sectionCode: z.string().trim().max(40).optional(),
    yearId: optionalNullableInt,
    classroomId: optionalNullableInt,
    capacity: nonNegativeInt(40),
    classTeacherId: optionalUuid,
    isActive: z.boolean().optional().default(true),
  }),
});

export const branchSectionTransferSchema = z.object({
  body: z.object({
    academicYearId: z.preprocess((v) => Number(v), z.number().int().positive()),
    sourceSectionId: z.preprocess((v) => Number(v), z.number().int().positive()),
    targetSectionId: z.preprocess((v) => Number(v), z.number().int().positive()),
    studentIds: z.array(z.string().uuid()).optional(),
    reason: z.string().trim().min(3).max(500).optional().default('Administrative section reallocation'),
  }),
});

export const branchCustomFieldSchema = z.object({
  body: z.object({
    institutionId: optionalPositiveInt,
    fieldKey: z
      .string()
      .trim()
      .min(2)
      .max(80)
      .regex(/^[a-z][a-z0-9_]*$/, 'Field key must be lowercase snake_case starting with a letter'),
    fieldLabel: z.string().trim().min(2).max(150),
    fieldType: z.enum(['text', 'number', 'boolean', 'date', 'select', 'textarea']).default('text'),
    placeholder: z.string().max(250).optional().default(''),
    helpText: z.string().max(500).optional().default(''),
    optionsJson: z.array(z.string()).optional().default([]),
    defaultValue: z.string().max(500).optional().default(''),
    isRequired: z.boolean().optional().default(false),
    isVisible: z.boolean().optional().default(true),
    isActive: z.boolean().optional().default(true),
    sortOrder: nonNegativeInt(0),
  }),
});

export const branchCustomValuesSchema = z.object({
  body: z.object({
    academicYearId: optionalNullableInt,
    values: z.record(z.string().uuid(), z.any()),
  }),
});
