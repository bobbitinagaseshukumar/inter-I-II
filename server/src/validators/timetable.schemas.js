import { z } from 'zod';

const optInt = z.preprocess((v) => (v === '' || v === null || v === undefined ? null : Number(v)), z.number().int().nullable().optional());
const optStr = z.preprocess((v) => (v === undefined || v === null ? null : String(v)), z.string().nullable().optional());

export const timetableConfigSchema = z.object({
  academicYearId: z.coerce.number().int().positive(),
  branchId: optInt,
  yearId: optInt,
  sectionId: optInt,
  name: z.string().trim().min(3).max(160),
  description: optStr,
  workingDays: z.array(z.coerce.number().int().min(1).max(7)).min(1).default([1, 2, 3, 4, 5, 6]),
  periodsPerDay: z.coerce.number().int().min(1).max(16).default(7),
  effectiveFrom: z.string().min(4),
  effectiveTo: z.string().min(4),
});

export const periodSchema = z.object({
  timetableConfigId: optStr,
  periodNumber: z.coerce.number().int().min(1).max(20),
  periodName: z.string().trim().min(1).max(120),
  startTime: z.string().trim().min(4).max(10),
  endTime: z.string().trim().min(4).max(10),
  durationMinutes: optInt,
  periodType: z.enum(['lecture', 'break', 'lunch', 'practical', 'assembly', 'special', 'study', 'sports']).optional().default('lecture'),
  breakType: optStr,
  sessionMode: z.enum(['regular', 'morning', 'afternoon', 'practical', 'special', 'saturday', 'break']).optional().default('regular'),
  isBreak: z.boolean().optional().default(false),
  isActive: z.boolean().optional().default(true),
  daySpecific: optInt,
  confirmPublishedImpact: z.boolean().optional().default(false),
});

export const holidayEventSchema = z.object({
  holidayName: z.string().trim().min(2).max(180),
  startDate: z.string().min(4),
  endDate: z.string().min(4),
  dayCategory: z.enum(['Holiday', 'Public Holiday', 'College Holiday', 'Exam Day', 'Special Working Day', 'Half Day', 'Vacation']).optional().default('Holiday'),
  academicYearId: optInt,
  applicableBranches: z.array(z.coerce.number().int().positive()).optional().default([]),
  description: optStr,
  suspendNormalTimetable: z.boolean().optional().default(true),
  isHalfDay: z.boolean().optional().default(false),
  halfDaySession: optStr,
  status: z.enum(['DRAFT', 'PUBLISHED']).optional().default('PUBLISHED'),
});

export const classroomSchema = z.object({
  roomNumber: z.string().trim().min(1).max(50),
  classroomName: optStr,
  building: optStr,
  floor: optStr,
  roomType: z.enum(['Regular Classroom', 'Laboratory', 'Computer Lab', 'Seminar Hall', 'Library', 'Other']).optional().default('Regular Classroom'),
  capacity: z.coerce.number().int().min(1).max(1000).default(60),
  facilities: optStr,
  isActive: z.boolean().optional().default(true),
  confirmDeactivateWithAssignments: z.boolean().optional().default(false),
});

export const slotAssignSchema = z.object({
  timetableConfigId: z.string().uuid(),
  branchId: z.coerce.number().int().positive(),
  yearId: optInt,
  sectionId: z.coerce.number().int().positive(),
  subjectId: z.coerce.number().int().positive(),
  facultyId: z.string().uuid(),
  classroomId: optInt,
  labId: optInt,
  dayOfWeek: z.coerce.number().int().min(1).max(7),
  periodId: z.string().uuid(),
  classType: z.enum(['THEORY', 'PRACTICAL', 'LAB', 'SPECIAL', 'REVISION', 'SPORTS']).optional().default('THEORY'),
  remarks: optStr,
});

export const subjectRequirementSchema = z.object({
  academicYearId: z.coerce.number().int().positive(),
  branchId: z.coerce.number().int().positive(),
  yearId: optInt,
  sectionId: z.coerce.number().int().positive(),
  subjectId: z.coerce.number().int().positive(),
  facultyId: z.string().uuid(),
  weeklyPeriodCount: z.coerce.number().int().min(1).max(20).default(5),
  maxPeriodsPerDay: z.coerce.number().int().min(1).max(6).default(2),
  requiresConsecutivePeriods: z.boolean().optional().default(false),
  practicalRequired: z.boolean().optional().default(false),
  labId: optInt,
  classroomId: optInt,
});

export const generateScheduleSchema = z.object({
  timetableConfigId: z.string().uuid(),
  academicYearId: optInt,
  branchId: optInt,
  sectionId: z.coerce.number().int().positive(),
  maxConsecutivePeriods: z.coerce.number().int().min(1).max(4).optional().default(2),
  overwriteDraftEntries: z.boolean().optional().default(true),
});

export const roomAllocationSchema = z.object({
  scheduleEntryId: optStr,
  timetableConfigId: z.string().uuid(),
  classroomId: z.coerce.number().int().positive(),
  sectionId: z.coerce.number().int().positive(),
  dayOfWeek: z.coerce.number().int().min(1).max(7),
  periodId: z.string().uuid(),
  purpose: optStr,
});

export const substitutionSchema = z.object({
  scheduleEntryId: z.string().uuid(),
  originalFacultyId: z.string().uuid(),
  substituteFacultyId: z.string().uuid(),
  effectiveDate: z.string().min(4),
  reason: z.string().trim().min(3).max(500),
  requireApproval: z.boolean().optional().default(false),
});

export const templateSchema = z.object({
  templateName: z.string().trim().min(2).max(160),
  description: optStr,
  academicYearId: optInt,
  branchId: optInt,
  workingDays: z.array(z.coerce.number().int().min(1).max(7)).optional().default([1, 2, 3, 4, 5, 6]),
  sourceConfigId: optStr,
  sourceSectionId: optInt,
});

export const publishWorkflowSchema = z.object({
  action: z.enum(['SUBMIT', 'APPROVE', 'REJECT', 'PUBLISH', 'ARCHIVE', 'RESTORE']),
  remarks: optStr,
  versionId: optStr,
});

export const timetableSettingsSchema = z.object({
  defaultMaxConsecutivePeriods: z.coerce.number().int().min(1).max(6).optional(),
  defaultMaxDailyFacultyPeriods: z.coerce.number().int().min(1).max(12).optional(),
  requireApprovalBeforePublish: z.boolean().optional(),
  allowCrossBranchFaculty: z.boolean().optional(),
  enforceLabRoomForPractical: z.boolean().optional(),
  notifyOnPublish: z.boolean().optional(),
  notifyOnSubstitution: z.boolean().optional(),
});
