import { z } from 'zod';

const optInt = z.preprocess((v) => (v === '' || v === null || v === undefined ? null : Number(v)), z.number().int().nullable().optional());
const optStr = z.preprocess((v) => (v === undefined || v === null ? null : String(v)), z.string().nullable().optional());

export const leaveTypeSchema = z.object({
  code: z.string().trim().min(2).max(50),
  name: z.string().trim().min(2).max(120),
  description: optStr,
  applicablePersonTypes: z.array(z.enum(['student', 'parent', 'faculty', 'staff'])).min(1).default(['student', 'faculty', 'staff']),
  isPaid: z.boolean().optional().default(true),
  maxDaysPerYear: z.coerce.number().min(0).max(365).optional().default(12),
  maxConsecutiveDays: z.coerce.number().int().min(1).max(365).optional().default(15),
  advanceNoticeDays: z.coerce.number().int().min(0).max(90).optional().default(0),
  requiresDocument: z.boolean().optional().default(false),
  deductsBalance: z.boolean().optional().default(true),
  approvalWorkflow: z.string().trim().min(2).max(80).optional().default('PRINCIPAL_APPROVAL'),
  isEmergencyAllowed: z.boolean().optional().default(true),
  isActive: z.boolean().optional().default(true),
});

export const leavePolicySchema = z.object({
  personType: z.enum(['student', 'faculty', 'staff']),
  policyName: z.string().trim().min(2).max(160).optional(),
  academicYearId: optInt,
  maxLeaveDays: z.coerce.number().int().min(1).max(365),
  advanceNoticeDays: z.coerce.number().int().min(0).max(90).optional().default(0),
  requireParentApproval: z.boolean().optional().default(false),
  medicalCertAfterDays: z.coerce.number().int().min(0).max(60).optional().default(3),
  allowHalfDay: z.boolean().optional().default(true),
  allowCarryForward: z.boolean().optional().default(false),
  maxCarryForwardDays: z.coerce.number().min(0).max(100).optional().default(0),
  excludeHolidaysFromCount: z.boolean().optional().default(true),
  preventOverlappingRequests: z.boolean().optional().default(true),
  annualEntitlementDays: z.coerce.number().min(0).max(120).optional().default(12),
  accrualFrequency: z.enum(['YEARLY', 'MONTHLY', 'TERM']).optional().default('YEARLY'),
  attendanceClassification: z.string().trim().min(2).max(40).optional().default('On Leave'),
  changeReason: z.string().trim().min(3).max(500),
});

export const applyLeaveSchema = z.object({
  personType: z.enum(['student', 'parent', 'faculty', 'staff']).optional(),
  studentId: optStr,
  facultyId: optStr,
  academicYearId: optInt,
  leaveTypeCode: optStr,
  leaveTypeId: optStr,
  startDate: z.string().min(4),
  endDate: z.string().min(4),
  reason: z.string().trim().min(3).max(1500),
  description: optStr,
  documentUrl: optStr,
  emergencyContact: optStr,
  parentConfirmed: z.boolean().optional().default(false),
  isEmergency: z.boolean().optional().default(false),
  isHalfDay: z.boolean().optional().default(false),
  halfDaySession: optStr,
  substituteRequired: z.boolean().optional().default(false),
  isConfidentialMedical: z.boolean().optional().default(false),
});

export const leaveDecisionSchema = z.object({
  decision: z.enum(['APPROVED', 'REJECTED', 'RETURNED', 'DOCS_REQUESTED', 'FORWARDED', 'CANCELLED']),
  remarks: optStr,
  forwardToRole: optStr,
});

export const balanceAdjustmentSchema = z.object({
  personType: z.enum(['faculty', 'staff']),
  facultyId: optStr,
  staffUserId: optStr,
  leaveTypeId: z.string().uuid(),
  academicYearId: optInt,
  transactionType: z.enum(['OPENING', 'ACCRUAL', 'ADJUSTMENT', 'CARRY_FORWARD']).optional().default('ADJUSTMENT'),
  daysDelta: z.coerce.number().min(-365).max(365),
  reason: z.string().trim().min(3).max(500),
});

export const permissionRequestSchema = z.object({
  personType: z.enum(['student', 'faculty', 'staff']).optional(),
  studentId: optStr,
  permissionDate: z.string().min(4),
  fromTime: z.string().min(4).max(10),
  toTime: z.string().min(4).max(10),
  permissionCategory: z.string().trim().min(2).max(60).optional().default('Early Departure'),
  reason: z.string().trim().min(3).max(1000),
  contactDetails: optStr,
  documentUrl: optStr,
  isConfidentialMedical: z.boolean().optional().default(false),
});

export const onDutyRequestSchema = z.object({
  personType: z.enum(['student', 'faculty', 'staff']).optional(),
  studentId: optStr,
  odType: z.string().trim().min(2).max(80),
  eventName: z.string().trim().min(2).max(200),
  purpose: z.string().trim().min(3).max(1500),
  startDate: z.string().min(4),
  endDate: z.string().min(4),
  location: optStr,
  organizer: optStr,
  responsibleFacultyId: optStr,
  documentUrl: optStr,
});

export const cancellationRequestSchema = z.object({
  sourceTable: z.enum(['student_leave_requests', 'faculty_leave_requests']),
  leaveRequestId: z.string().uuid(),
  reason: z.string().trim().min(3).max(1000),
});

export const extensionRequestSchema = z.object({
  sourceTable: z.enum(['student_leave_requests', 'faculty_leave_requests']),
  leaveRequestId: z.string().uuid(),
  requestedNewEndDate: z.string().min(4),
  reason: z.string().trim().min(3).max(1000),
  documentUrl: optStr,
});

export const holidayV2Schema = z.object({
  holidayName: z.string().trim().min(2).max(200),
  holidayType: z.string().trim().min(2).max(100).optional().default('Institutional Holiday'),
  startDate: z.string().min(4),
  endDate: z.string().min(4).optional(),
  academicYearId: optInt,
  applicableBranchIds: z.array(z.coerce.number().int()).optional().default([]),
  applicableDepartmentIds: z.array(z.coerce.number().int()).optional().default([]),
  applicablePersonTypes: z.array(z.enum(['student', 'faculty', 'staff'])).optional().default(['student', 'faculty', 'staff']),
  description: optStr,
  status: z.enum(['draft', 'published', 'archived']).optional().default('published'),
  suspendNormalTimetable: z.boolean().optional().default(true),
  isHalfDay: z.boolean().optional().default(false),
  halfDaySession: optStr,
  dayCategory: optStr,
  repeatAnnually: z.boolean().optional().default(false),
});

export const leaveSettingsSchema = z.object({
  studentApprovalRoute: z.string().trim().min(3).max(80).optional(),
  parentApprovalRoute: z.string().trim().min(3).max(80).optional(),
  facultyApprovalRoute: z.string().trim().min(3).max(80).optional(),
  staffApprovalRoute: z.string().trim().min(3).max(80).optional(),
  allowSelfApproval: z.boolean().optional(),
  emergencyTempApprovalEnabled: z.boolean().optional(),
  studentOdEnabled: z.boolean().optional(),
  allowStudentLeaveBalance: z.boolean().optional(),
  excludeHolidaysInLeaveDays: z.boolean().optional(),
});
