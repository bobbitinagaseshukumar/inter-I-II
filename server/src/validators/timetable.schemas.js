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
  maintenanceStatus: z.enum(['available', 'maintenance', 'reserved', 'inactive']).optional().default('available'),
  maintenanceReason: optStr,
  equipmentRequired: z.array(z.string()).optional().default([]),
  assignedBranchId: optInt,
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
  doublePeriod: z.boolean().optional().default(false),
  practicalGroup: optStr,
  assistantFacultyId: z.preprocess((v) => (v === '' || v === undefined ? null : v), z.string().uuid().nullable().optional()),
  allowBranchCrossSubject: z.boolean().optional().default(false),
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
  action: z.enum(['SUBMIT', 'APPROVE', 'REJECT', 'PUBLISH', 'UNPUBLISH', 'ARCHIVE', 'RESTORE']),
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
  blockSlotOnApprovedLeave: z.boolean().optional(),
  enforceDoublePeriodForLab: z.boolean().optional(),
  allowDraftPreviewForHOD: z.boolean().optional(),
  enforceRoomCapacity: z.boolean().optional(),
  blockExamDates: z.boolean().optional(),
  autoHomepageAnnouncementOnPublish: z.boolean().optional(),
});

export const workingSettingsSchema = z.object({
  academicYearId: optInt,
  branchId: optInt,
  openingTime: z.string().trim().min(4).max(10).default('08:30'),
  closingTime: z.string().trim().min(4).max(10).default('16:00'),
  workingDays: z.array(z.coerce.number().int().min(1).max(7)).min(1).default([1, 2, 3, 4, 5, 6]),
  weeklyHolidays: z.array(z.coerce.number().int().min(1).max(7)).default([7]),
  periodsPerDay: z.coerce.number().int().min(1).max(16).default(8),
  periodDurationMins: z.coerce.number().int().min(15).max(180).default(45),
  shortBreakDurationMins: z.coerce.number().int().min(0).max(90).default(15),
  lunchBreakDurationMins: z.coerce.number().int().min(0).max(120).default(45),
  afternoonBreakDurationMins: z.coerce.number().int().min(0).max(90).default(10),
  assemblyDurationMins: z.coerce.number().int().min(0).max(90).default(15),
  practicalDurationMins: z.coerce.number().int().min(30).max(240).default(90),
  specialActivityDurationMins: z.coerce.number().int().min(0).max(180).default(45),
  saturdayMode: z.enum(['REGULAR', 'HALF_DAY', 'HOLIDAY', 'ALTERNATE']).optional().default('REGULAR'),
  daySchedules: z.record(z.any()).optional().default({}),
});

export const labSchema = z.object({
  name: z.string().trim().min(2).max(150),
  code: z.string().trim().min(1).max(40),
  branchId: optInt,
  capacity: z.coerce.number().int().min(1).max(500).default(30),
  location: optStr,
  description: optStr,
  equipmentDetails: optStr,
  roomType: z.string().trim().max(40).optional().default('laboratory'),
  maintenanceStatus: z.enum(['available', 'maintenance', 'reserved', 'inactive']).optional().default('available'),
  maintenanceReason: optStr,
  equipmentRequired: z.array(z.string()).optional().default([]),
  isActive: z.boolean().optional().default(true),
});

export const facultyAvailabilitySchema = z.object({
  facultyId: z.string().uuid(),
  dayOfWeek: z.coerce.number().int().min(1).max(7),
  startTime: z.string().trim().min(4).max(10),
  endTime: z.string().trim().min(4).max(10),
  availabilityStatus: z.enum(['available', 'unavailable', 'preferred']).optional().default('unavailable'),
  ruleType: z.enum(['available', 'unavailable', 'preferred', 'max_consecutive', 'restriction']).optional().default('unavailable'),
  academicYearId: optInt,
  reason: optStr,
  isActive: z.boolean().optional().default(true),
});

export const roomAvailabilitySchema = z.object({
  classroomId: optInt,
  labId: optInt,
  dayOfWeek: z.coerce.number().int().min(1).max(7),
  startTime: z.string().trim().min(4).max(10),
  endTime: z.string().trim().min(4).max(10),
  availabilityStatus: z.enum(['available', 'unavailable', 'maintenance', 'reserved']).optional().default('unavailable'),
  academicYearId: optInt,
  reason: optStr,
  isActive: z.boolean().optional().default(true),
});

export const changeRequestSchema = z.object({
  timetableConfigId: z.string().uuid(),
  scheduleEntryId: z.preprocess((v) => (v === '' || v === undefined ? null : v), z.string().uuid().nullable().optional()),
  requestType: z.enum(['SLOT_SWAP', 'FACULTY_CHANGE', 'ROOM_CHANGE', 'TIME_ADJUSTMENT', 'SUBSTITUTION', 'NEW_SLOT', 'CANCEL_SLOT']).default('SLOT_SWAP'),
  branchId: optInt,
  sectionId: optInt,
  proposedChanges: z.record(z.any()).optional().default({}),
  reason: z.string().trim().min(5).max(1000),
  priority: z.enum(['LOW', 'NORMAL', 'HIGH', 'URGENT']).optional().default('NORMAL'),
});

export const changeDecisionSchema = z.object({
  action: z.enum(['SUBMIT', 'REVIEW', 'APPROVE', 'REJECT', 'APPLY', 'CANCEL']),
  comments: optStr,
});

export const copyDayTimetableSchema = z.object({
  timetableConfigId: z.string().uuid(),
  sectionId: z.coerce.number().int().positive(),
  sourceDayOfWeek: z.coerce.number().int().min(1).max(7),
  targetDayOfWeek: z.coerce.number().int().min(1).max(7),
  overwriteTarget: z.boolean().optional().default(false),
});
