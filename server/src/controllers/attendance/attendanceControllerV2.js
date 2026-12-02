import { query } from '../../database/index.js';
import { AttendanceMasterService, invalidateAttendanceCaches } from '../../services/attendance/attendanceMaster.service.js';
import { AttendanceWorkflowService } from '../../services/attendance/attendanceWorkflow.service.js';
import { AttendanceDevicesService } from '../../services/attendance/attendanceDevices.service.js';
import { ApiResponse } from '../../utils/apiResponse.js';

const getActor = (req) => ({
  id: req.user?.userId || req.user?.id || null,
  email: req.user?.email || null,
  role: req.user?.role || 'student',
});

export const AttendanceV2Controller = {
  async getReferenceOptions(req, res, next) {
    try {
      return ApiResponse.success(res, await AttendanceMasterService.getReferenceOptions(), 'Attendance references loaded');
    } catch (err) {
      next(err);
    }
  },

  async getOverview(req, res, next) {
    try {
      return ApiResponse.success(res, await AttendanceMasterService.getOverviewDashboard(req.query), 'Attendance overview loaded');
    } catch (err) {
      next(err);
    }
  },

  async getRoster(req, res, next) {
    try {
      return ApiResponse.success(res, await AttendanceMasterService.getDailyOrPeriodRoster(req.query), 'Roster loaded cleanly');
    } catch (err) {
      next(err);
    }
  },

  async saveSession(req, res, next) {
    try {
      return ApiResponse.created(res, await AttendanceMasterService.saveAttendanceSession(req.body, getActor(req)), 'Attendance saved cleanly');
    } catch (err) {
      next(err);
    }
  },

  async generateQrToken(req, res, next) {
    try {
      return ApiResponse.created(res, await AttendanceMasterService.generateQrToken(req.body, getActor(req)), 'Time-limited QR attendance token issued');
    } catch (err) {
      next(err);
    }
  },

  async scanQr(req, res, next) {
    try {
      return ApiResponse.success(res, await AttendanceMasterService.scanQrAttendance({ tokenCode: req.body.tokenCode, ipAddress: req.ip }, getActor(req)), 'QR attendance verified cleanly');
    } catch (err) {
      next(err);
    }
  },

  async listFacultyAttendance(req, res, next) {
    try {
      const rows = (
        await query(
          `SELECT fa.*, fp.employee_code, TRIM(CONCAT(fp.first_name,' ',fp.last_name)) AS faculty_name,
                  d.name AS department_name
           FROM faculty_attendance fa
           JOIN faculty_profiles fp ON fp.id = fa.faculty_id
           LEFT JOIN departments d ON d.id = fp.department_id
           WHERE ($1::uuid IS NULL OR fa.faculty_id = $1)
             AND ($2::date IS NULL OR fa.attendance_date >= $2::date)
             AND ($3::date IS NULL OR fa.attendance_date <= $3::date)
           ORDER BY fa.attendance_date DESC LIMIT 250`,
          [req.query.facultyId || null, req.query.startDate || null, req.query.endDate || null]
        )
      ).rows;
      return ApiResponse.success(res, rows, 'Faculty attendance loaded');
    } catch (err) {
      next(err);
    }
  },

  async markFacultyAttendance(req, res, next) {
    try {
      return ApiResponse.success(res, await AttendanceMasterService.markFacultyAttendance(req.body, getActor(req)), 'Faculty attendance updated');
    } catch (err) {
      next(err);
    }
  },

  async listStudentsSummary(req, res, next) {
    try {
      return ApiResponse.success(res, await AttendanceWorkflowService.listStudentAttendanceSummary(req.query), 'Student attendance summary loaded');
    } catch (err) {
      next(err);
    }
  },

  async getStudentHistory(req, res, next) {
    try {
      return ApiResponse.success(res, await AttendanceWorkflowService.getStudentFullHistory(req.params.studentId === 'me' ? null : req.params.studentId, getActor(req)), 'Student attendance history loaded');
    } catch (err) {
      next(err);
    }
  },

  async listLeaves(req, res, next) {
    try {
      return ApiResponse.success(res, await AttendanceWorkflowService.listStudentLeaves(req.query, getActor(req)), 'Leave applications loaded');
    } catch (err) {
      next(err);
    }
  },

  async submitLeave(req, res, next) {
    try {
      return ApiResponse.created(res, await AttendanceWorkflowService.submitStudentLeave(req.body, getActor(req)), 'Leave application submitted (pending review)');
    } catch (err) {
      next(err);
    }
  },

  async reviewLeave(req, res, next) {
    try {
      return ApiResponse.success(res, await AttendanceWorkflowService.reviewStudentLeave(req.params.leaveId, req.body, getActor(req)), 'Leave decision saved');
    } catch (err) {
      next(err);
    }
  },

  async getFacultyLeaveImpact(req, res, next) {
    try {
      return ApiResponse.success(res, await AttendanceWorkflowService.getFacultyLeaveTimetableIntegration(), 'Faculty leave timetable impact loaded');
    } catch (err) {
      next(err);
    }
  },

  async listCorrections(req, res, next) {
    try {
      return ApiResponse.success(res, await AttendanceWorkflowService.listCorrections(req.query, getActor(req)), 'Correction requests loaded');
    } catch (err) {
      next(err);
    }
  },

  async submitCorrection(req, res, next) {
    try {
      return ApiResponse.created(res, await AttendanceWorkflowService.submitCorrection(req.body, getActor(req)), 'Correction request submitted cleanly');
    } catch (err) {
      next(err);
    }
  },

  async reviewCorrection(req, res, next) {
    try {
      return ApiResponse.success(res, await AttendanceWorkflowService.reviewCorrection(req.params.correctionId, req.body, getActor(req)), 'Correction decision applied cleanly');
    } catch (err) {
      next(err);
    }
  },

  async listApprovalQueue(req, res, next) {
    try {
      return ApiResponse.success(res, await AttendanceWorkflowService.listApprovalQueue(), 'Approval queue loaded');
    } catch (err) {
      next(err);
    }
  },

  async reviewSessionApproval(req, res, next) {
    try {
      return ApiResponse.success(res, await AttendanceWorkflowService.reviewSessionApproval(req.params.sessionId, req.body, getActor(req)), 'Session approval recorded');
    } catch (err) {
      next(err);
    }
  },

  async listAlerts(req, res, next) {
    try {
      const rows = (
        await query(
          `SELECT aah.*, TRIM(CONCAT(sp.first_name,' ',sp.last_name)) AS student_name, sp.admission_number
           FROM attendance_alert_history aah
           LEFT JOIN student_profiles sp ON sp.id = aah.student_id
           ORDER BY aah.created_at DESC LIMIT 150`
        )
      ).rows;
      return ApiResponse.success(res, rows, 'Alert history loaded');
    } catch (err) {
      next(err);
    }
  },

  async retryAlert(req, res, next) {
    try {
      return ApiResponse.success(res, await AttendanceWorkflowService.retryAlert(req.params.alertId), 'Alert retry executed');
    } catch (err) {
      next(err);
    }
  },

  async getCalendar(req, res, next) {
    try {
      return ApiResponse.success(res, await AttendanceWorkflowService.getCalendar(req.query, getActor(req)), 'Attendance calendar loaded');
    } catch (err) {
      next(err);
    }
  },

  async getReports(req, res, next) {
    try {
      return ApiResponse.success(res, await AttendanceWorkflowService.generateReport(req.query.type, req.query), 'Report generated');
    } catch (err) {
      next(err);
    }
  },

  async updatePolicyAndSettings(req, res, next) {
    try {
      const p = req.body;
      if (p.minimumPercentage !== undefined) {
        const cur = (await query('SELECT id FROM attendance_policies WHERE is_active = TRUE ORDER BY created_at DESC LIMIT 1')).rows[0];
        if (cur) {
          await query(
            `UPDATE attendance_policies
             SET policy_name = COALESCE($2, policy_name), minimum_percentage = $3, warning_percentage = $4, critical_percentage = $5,
                 count_approved_leaves_as_present = COALESCE($6, count_approved_leaves_as_present),
                 exclude_approved_leave_from_denominator = COALESCE($7, exclude_approved_leave_from_denominator),
                 late_grace_minutes = COALESCE($8, late_grace_minutes),
                 early_departure_grace_minutes = COALESCE($9, early_departure_grace_minutes),
                 require_daily_approval = COALESCE($10, require_daily_approval),
                 auto_absent_alert = COALESCE($11, auto_absent_alert),
                 subject_minimum_percentage = COALESCE($12, subject_minimum_percentage),
                 count_cancelled_classes_in_denominator = COALESCE($13, count_cancelled_classes_in_denominator),
                 half_day_credit = COALESCE($14, half_day_credit),
                 updated_at = CURRENT_TIMESTAMP
             WHERE id = $1`,
            [
              cur.id, p.policyName || null, p.minimumPercentage, p.warningPercentage, p.criticalPercentage,
              p.countApprovedLeavesAsPresent ?? null, p.excludeApprovedLeaveFromDenominator ?? null,
              p.lateGraceMinutes ?? null, p.earlyDepartureGraceMinutes ?? null, p.requireDailyApproval ?? null, p.autoAbsentAlert ?? null,
              p.subjectMinimumPercentage ?? null, p.countCancelledClassesInDenominator ?? null, p.halfDayCredit ?? null,
            ]
          );
        }
      }
      if (
        p.defaultMethod !== undefined || p.enableQrAttendance !== undefined || p.enableBiometricInterface !== undefined ||
        p.facultyShiftStart !== undefined || p.facultyShiftEnd !== undefined || p.submissionDeadlineTime !== undefined || p.autoLockAfterHours !== undefined
      ) {
        await query(
          `UPDATE attendance_settings
           SET default_method = COALESCE($1, default_method),
               enable_qr_attendance = COALESCE($2, enable_qr_attendance),
               enable_biometric_interface = COALESCE($3, enable_biometric_interface),
               allow_student_correction_request = COALESCE($4, allow_student_correction_request),
               allow_parent_leave_request = COALESCE($5, allow_parent_leave_request),
               faculty_shift_start = COALESCE($6::time, faculty_shift_start),
               faculty_shift_end = COALESCE($7::time, faculty_shift_end),
               submission_deadline_time = COALESCE($8::time, submission_deadline_time),
               auto_lock_after_hours = COALESCE($9, auto_lock_after_hours),
               updated_by = $10, updated_at = CURRENT_TIMESTAMP
           WHERE institution_id = 1`,
          [
            p.defaultMethod ?? null, p.enableQrAttendance ?? null, p.enableBiometricInterface ?? null,
            p.allowStudentCorrectionRequest ?? null, p.allowParentLeaveRequest ?? null,
            p.facultyShiftStart || null, p.facultyShiftEnd || null, p.submissionDeadlineTime || null, p.autoLockAfterHours ?? null,
            getActor(req).id,
          ]
        );
      }
      invalidateAttendanceCaches();
      return ApiResponse.success(res, await AttendanceMasterService.getReferenceOptions(), 'Policy and settings saved cleanly');
    } catch (err) {
      next(err);
    }
  },

  async listAuditLogs(req, res, next) {
    try {
      const rows = (
        await query(
          `SELECT aal.*, sp.admission_number, TRIM(CONCAT(sp.first_name,' ',sp.last_name)) AS student_name, COALESCE(u.email,'System') AS changed_by_email
           FROM attendance_audit_logs aal
           LEFT JOIN student_profiles sp ON sp.id = aal.student_id
           LEFT JOIN users u ON u.id = aal.changed_by
           ORDER BY aal.changed_at DESC LIMIT 150`
        )
      ).rows;
      return ApiResponse.success(res, rows, 'Attendance audit history loaded');
    } catch (err) {
      next(err);
    }
  },

  // --- Prompt 13 Endpoints ---
  async lockOrReopenSession(req, res, next) {
    try {
      return ApiResponse.success(res, await AttendanceMasterService.lockOrReopenSession(req.params.sessionId, req.body, getActor(req)), 'Session lock state updated cleanly');
    } catch (err) {
      next(err);
    }
  },

  async getSubjectWiseSummary(req, res, next) {
    try {
      return ApiResponse.success(res, await AttendanceWorkflowService.getSubjectWiseSummary(req.query), 'Subject-wise attendance summary loaded');
    } catch (err) {
      next(err);
    }
  },

  async getAllRecords(req, res, next) {
    try {
      return ApiResponse.success(res, await AttendanceWorkflowService.getAllAttendanceRecords(req.query), 'Attendance records loaded');
    } catch (err) {
      next(err);
    }
  },

  async getFacultyRecordsAndEvents(req, res, next) {
    try {
      return ApiResponse.success(res, await AttendanceWorkflowService.getFacultySummaryAndRecords(req.query), 'Faculty attendance records loaded');
    } catch (err) {
      next(err);
    }
  },

  async recordFacultyCheckEvent(req, res, next) {
    try {
      return ApiResponse.created(res, await AttendanceMasterService.recordFacultyCheckEvent(req.body, getActor(req)), 'Faculty check-in/out logged cleanly');
    } catch (err) {
      next(err);
    }
  },

  async listFacultyCorrections(req, res, next) {
    try {
      return ApiResponse.success(res, await AttendanceWorkflowService.listFacultyCorrections(req.query, getActor(req)), 'Faculty corrections loaded');
    } catch (err) {
      next(err);
    }
  },

  async submitFacultyCorrection(req, res, next) {
    try {
      return ApiResponse.created(res, await AttendanceWorkflowService.submitFacultyCorrection(req.body, getActor(req)), 'Faculty correction request submitted');
    } catch (err) {
      next(err);
    }
  },

  async reviewFacultyCorrection(req, res, next) {
    try {
      return ApiResponse.success(res, await AttendanceWorkflowService.reviewFacultyCorrection(req.params.correctionId, req.body, getActor(req)), 'Faculty correction decision saved');
    } catch (err) {
      next(err);
    }
  },

  async dispatchShortageAlerts(req, res, next) {
    try {
      return ApiResponse.created(res, await AttendanceWorkflowService.dispatchShortageAlerts(req.body, getActor(req)), 'Shortage alerts processed');
    } catch (err) {
      next(err);
    }
  },

  async listParentChildren(req, res, next) {
    try {
      return ApiResponse.success(res, await AttendanceWorkflowService.listParentChildrenForUser(getActor(req).id), 'Linked wards loaded');
    } catch (err) {
      next(err);
    }
  },

  async listDevices(req, res, next) {
    try {
      return ApiResponse.success(res, await AttendanceDevicesService.listDevices(), 'Biometric devices loaded');
    } catch (err) {
      next(err);
    }
  },

  async registerDevice(req, res, next) {
    try {
      return ApiResponse.created(res, await AttendanceDevicesService.registerDevice(req.body, getActor(req)), 'Biometric device registered cleanly');
    } catch (err) {
      next(err);
    }
  },

  async toggleDeviceStatus(req, res, next) {
    try {
      return ApiResponse.success(res, await AttendanceDevicesService.toggleDeviceStatus(req.params.deviceId, req.body.isActive, getActor(req)), 'Device status updated');
    } catch (err) {
      next(err);
    }
  },

  async ingestDeviceEvents(req, res, next) {
    try {
      return ApiResponse.created(res, await AttendanceDevicesService.ingestDeviceEvents(req.params.deviceId, req.body, getActor(req)), 'Biometric events processed cleanly');
    } catch (err) {
      next(err);
    }
  },

  async listDeviceEvents(req, res, next) {
    try {
      return ApiResponse.success(res, await AttendanceDevicesService.listDeviceEvents(req.query), 'Device events loaded');
    } catch (err) {
      next(err);
    }
  },

  async retryDeviceEvent(req, res, next) {
    try {
      return ApiResponse.success(res, await AttendanceDevicesService.retryFailedEvent(req.params.eventId, getActor(req)), 'Biometric event retried cleanly');
    } catch (err) {
      next(err);
    }
  },
};
