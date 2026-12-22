import { z } from 'zod';

const optInt = z.preprocess((v) => (v === '' || v === null || v === undefined ? null : Number(v)), z.number().int().nullable().optional());
const optStr = z.preprocess((v) => (v === undefined || v === null ? null : String(v)), z.string().nullable().optional());

export const saveSessionSchema = z.object({
  academicYearId: z.coerce.number().int().positive(),
  branchId: z.coerce.number().int().positive(),
  yearId: optInt,
  sectionId: z.coerce.number().int().positive(),
  subjectId: optInt,
  facultyId: optStr,
  timetableEntryId: optStr,
  periodId: optStr,
  sessionDate: z.string().min(4),
  sessionPeriod: optInt,
  sessionType: z.enum(['daily', 'period', 'practical']).optional().default('daily'),
  attendanceMode: z.enum(['manual', 'qr', 'biometric', 'correction']).optional().default('manual'),
  startTime: optStr,
  endTime: optStr,
  notes: optStr,
  allowUpdate: z.boolean().optional().default(false),
  bulkMarkConfirmed: z.boolean().optional().default(false),
  isCancelledClass: z.boolean().optional().default(false),
  cancellationReason: optStr,
  records: z
    .array(
      z.object({
        studentId: z.string().uuid(),
        enrollmentId: optInt,
        status: z.enum(['Present', 'Absent', 'On Leave', 'Late', 'Half Day', 'On Duty', 'Medical Leave', 'Not Marked', 'Holiday']),
        arrivalTime: optStr,
        departureTime: optStr,
        earlyDepartureReason: optStr,
        remarks: optStr,
      })
    )
    .optional()
    .default([]),
});

export const qrGenerateSchema = z.object({
  academicYearId: z.coerce.number().int().positive(),
  branchId: z.coerce.number().int().positive(),
  sectionId: z.coerce.number().int().positive(),
  subjectId: optInt,
  timetableEntryId: optStr,
  sessionDate: z.string().min(4),
  sessionPeriod: optInt,
  ttlSeconds: z.coerce.number().int().min(30).max(900).optional().default(180),
});

export const qrScanSchema = z.object({
  tokenCode: z.string().trim().min(8).max(160),
});

export const facultyAttendanceV2Schema = z.object({
  facultyId: z.string().uuid(),
  attendanceDate: z.string().min(4),
  academicYearId: optInt,
  branchId: optInt,
  status: z.enum(['Present', 'Absent', 'On Leave', 'Half Day', 'Late', 'On Duty', 'Work From Home', 'Holiday']),
  checkInTime: optStr,
  checkOutTime: optStr,
  earlyDepartureReason: optStr,
  remarks: optStr,
});

export const studentLeaveSchema = z.object({
  studentId: optStr,
  academicYearId: optInt,
  leaveType: z.enum(['Medical', 'Personal', 'Family Emergency', 'On Duty', 'Other']).or(z.string().trim().min(2).max(50)),
  startDate: z.string().min(4),
  endDate: z.string().min(4),
  reason: z.string().trim().min(3).max(1000),
  description: optStr,
  documentUrl: optStr,
  emergencyContact: optStr,
});

export const decisionSchema = z.object({
  decision: z.enum(['APPROVED', 'REJECTED', 'RETURNED', 'CANCELLED']),
  remarks: optStr,
});

export const correctionRequestSchema = z.object({
  studentId: z.string().uuid(),
  sessionId: z.string().uuid(),
  attendanceRecordId: optInt,
  requestedStatus: z.enum(['Present', 'Absent', 'On Leave', 'Late', 'Half Day', 'On Duty', 'Medical Leave']),
  reason: z.string().trim().min(3).max(1000),
  proofDocumentUrl: optStr,
});

export const lateEarlySchema = z.object({
  studentId: optStr,
  facultyId: optStr,
  sessionId: optStr,
  attendanceDate: z.string().min(4),
  timeValue: z.string().trim().min(4).max(10),
  scheduledTime: optStr,
  reason: optStr,
});

export const policyUpdateSchema = z.object({
  policyName: z.string().trim().min(2).max(180).optional(),
  academicYearId: optInt,
  branchId: optInt,
  yearId: optInt,
  minimumPercentage: z.coerce.number().min(1).max(100),
  warningPercentage: z.coerce.number().min(1).max(100),
  criticalPercentage: z.coerce.number().min(1).max(100),
  countApprovedLeavesAsPresent: z.boolean().optional(),
  excludeApprovedLeaveFromDenominator: z.boolean().optional(),
  countOdAsPresent: z.boolean().optional(),
  countMedicalLeaveAsPresent: z.boolean().optional(),
  countLateAsPresentRatio: z.coerce.number().min(0).max(1).optional(),
  lateGraceMinutes: z.coerce.number().int().min(0).max(120).optional(),
  earlyDepartureGraceMinutes: z.coerce.number().int().min(0).max(120).optional(),
  requireDailyApproval: z.boolean().optional(),
  autoAbsentAlert: z.boolean().optional(),
  consecutiveAbsenceAlertDays: z.coerce.number().int().min(1).max(30).optional(),
  qrTokenTtlSeconds: z.coerce.number().int().min(30).max(900).optional(),
  subjectMinimumPercentage: z.coerce.number().min(1).max(100).optional(),
  countCancelledClassesInDenominator: z.boolean().optional(),
  halfDayCredit: z.coerce.number().min(0).max(1).optional(),
  calculationMethod: z.enum(['daily', 'period', 'hybrid']).optional(),
});

export const attendanceSettingsSchema = z.object({
  defaultMethod: z.enum(['manual', 'qr', 'biometric']).optional(),
  enableQrAttendance: z.boolean().optional(),
  enableBiometricInterface: z.boolean().optional(),
  biometricDeviceNote: optStr,
  allowStudentCorrectionRequest: z.boolean().optional(),
  allowParentLeaveRequest: z.boolean().optional(),
  requireBulkPresentConfirmation: z.boolean().optional(),
  facultyShiftStart: optStr,
  facultyShiftEnd: optStr,
  submissionDeadlineTime: optStr,
  autoLockAfterHours: z.coerce.number().int().min(1).max(720).optional(),
  notifyOnAbsent: z.boolean().optional(),
  notifyOnLate: z.boolean().optional(),
  notifyOnLeaveDecision: z.boolean().optional(),
  notifyOnCorrectionDecision: z.boolean().optional(),
  notifyOnShortage: z.boolean().optional(),
  notifyChannelInApp: z.boolean().optional(),
  notifyChannelEmail: z.boolean().optional(),
  notifyChannelSms: z.boolean().optional(),
  notifyChannelWhatsapp: z.boolean().optional(),
});

export const sessionLockSchema = z.object({
  action: z.enum(['LOCK', 'REOPEN']),
  reason: optStr,
});

export const facultyCheckEventSchema = z.object({
  facultyId: optStr,
  eventType: z.enum(['CHECK_IN', 'CHECK_OUT']),
  remarks: optStr,
});

export const facultyCorrectionSchema = z.object({
  facultyId: optStr,
  facultyAttendanceId: optStr,
  attendanceDate: z.string().min(4),
  requestedStatus: z.enum(['Present', 'Absent', 'On Leave', 'Half Day', 'Late', 'On Duty', 'Work From Home', 'Holiday']),
  requestedCheckIn: optStr,
  requestedCheckOut: optStr,
  reason: z.string().trim().min(3).max(1000),
});

export const deviceCreateSchema = z.object({
  deviceCode: z.string().trim().min(2).max(80),
  deviceName: z.string().trim().min(2).max(150),
  deviceType: z.enum(['fingerprint', 'rfid', 'face', 'qr_kiosk', 'smart_card']),
  branchId: optInt,
  location: z.string().trim().min(2).max(150),
  connectionMethod: z.enum(['webhook', 'push_api', 'agent_poll']).optional().default('webhook'),
  endpointUrl: optStr,
  isActive: z.boolean().optional().default(true),
});

export const deviceIngestSchema = z.object({
  events: z
    .array(
      z.object({
        externalEventId: z.string().trim().min(2).max(150),
        personType: z.enum(['student', 'faculty']),
        personIdentifier: z.string().trim().min(2).max(120),
        eventTimestamp: z.string().min(8),
        direction: z.enum(['IN', 'OUT']).optional().default('IN'),
      })
    )
    .min(1)
    .max(200),
});

export const shortageAlertDispatchSchema = z.object({
  academicYearId: optInt,
  branchId: optInt,
  sectionId: optInt,
  maxPercentage: z.coerce.number().min(1).max(100).optional(),
  studentIds: z.array(z.string().uuid()).optional(),
  messageOverride: optStr,
});
