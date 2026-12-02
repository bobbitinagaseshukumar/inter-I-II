import { query } from '../../database/index.js';
import { LeaveMasterService, invalidateLeaveCaches } from '../../services/leave/leaveMaster.service.js';
import { LeaveWorkflowOpsService } from '../../services/leave/leaveWorkflowOps.service.js';
import { ApiResponse } from '../../utils/apiResponse.js';

const getActor = (req) => ({
  id: req.user?.userId || req.user?.id || null,
  email: req.user?.email || null,
  role: req.user?.role || 'student',
});

export const LeaveV2Controller = {
  async getReferenceOptions(req, res, next) {
    try {
      return ApiResponse.success(res, await LeaveMasterService.getReferenceOptions(), 'Leave management metadata loaded');
    } catch (err) {
      next(err);
    }
  },

  async getOverview(req, res, next) {
    try {
      return ApiResponse.success(res, await LeaveMasterService.getOverviewDashboard(req.query), 'Leave dashboard loaded');
    } catch (err) {
      next(err);
    }
  },

  async saveLeaveType(req, res, next) {
    try {
      return ApiResponse.created(res, await LeaveMasterService.saveLeaveType(req.body, getActor(req)), 'Leave type saved cleanly');
    } catch (err) {
      next(err);
    }
  },

  async updatePolicy(req, res, next) {
    try {
      return ApiResponse.created(res, await LeaveMasterService.updatePolicyWithVersion(req.body, getActor(req)), 'Versioned leave policy saved');
    } catch (err) {
      next(err);
    }
  },

  async listBalances(req, res, next) {
    try {
      return ApiResponse.success(res, await LeaveMasterService.listBalances(req.query, getActor(req)), 'Leave balances loaded');
    } catch (err) {
      next(err);
    }
  },

  async recordBalanceAdjustment(req, res, next) {
    try {
      return ApiResponse.created(res, await LeaveMasterService.recordBalanceAdjustment(req.body, getActor(req)), 'Leave balance transaction recorded');
    } catch (err) {
      next(err);
    }
  },

  async listLeaves(req, res, next) {
    try {
      return ApiResponse.success(res, await LeaveMasterService.listLeaveRequests(req.query, getActor(req)), 'Leave requests loaded');
    } catch (err) {
      next(err);
    }
  },

  async applyLeave(req, res, next) {
    try {
      return ApiResponse.created(res, await LeaveMasterService.applyLeave(req.body, getActor(req)), 'Leave application submitted cleanly');
    } catch (err) {
      next(err);
    }
  },

  async decideLeave(req, res, next) {
    try {
      const sourceTable = req.params.sourceTable === 'faculty' || req.params.sourceTable === 'faculty_leave_requests'
        ? 'faculty_leave_requests'
        : 'student_leave_requests';
      return ApiResponse.success(res, await LeaveMasterService.decideLeaveRequest(sourceTable, req.params.leaveId, req.body, getActor(req)), 'Leave decision recorded');
    } catch (err) {
      next(err);
    }
  },

  async listPermissions(req, res, next) {
    try {
      return ApiResponse.success(res, await LeaveWorkflowOpsService.listPermissions(req.query, getActor(req)), 'Permission requests loaded');
    } catch (err) {
      next(err);
    }
  },

  async submitPermission(req, res, next) {
    try {
      return ApiResponse.created(res, await LeaveWorkflowOpsService.submitPermission(req.body, getActor(req)), 'Permission request submitted');
    } catch (err) {
      next(err);
    }
  },

  async decidePermission(req, res, next) {
    try {
      return ApiResponse.success(res, await LeaveWorkflowOpsService.decidePermission(req.params.permId, req.body, getActor(req)), 'Permission decision saved');
    } catch (err) {
      next(err);
    }
  },

  async listOnDuty(req, res, next) {
    try {
      return ApiResponse.success(res, await LeaveWorkflowOpsService.listOnDuty(req.query, getActor(req)), 'On-Duty requests loaded');
    } catch (err) {
      next(err);
    }
  },

  async submitOnDuty(req, res, next) {
    try {
      return ApiResponse.created(res, await LeaveWorkflowOpsService.submitOnDuty(req.body, getActor(req)), 'On-Duty request submitted');
    } catch (err) {
      next(err);
    }
  },

  async decideOnDuty(req, res, next) {
    try {
      return ApiResponse.success(res, await LeaveWorkflowOpsService.decideOnDuty(req.params.odId, req.body, getActor(req)), 'On-Duty decision saved');
    } catch (err) {
      next(err);
    }
  },

  async listCancellationsAndExtensions(req, res, next) {
    try {
      return ApiResponse.success(res, await LeaveWorkflowOpsService.listCancellationsAndExtensions(), 'Cancellations & extensions loaded');
    } catch (err) {
      next(err);
    }
  },

  async submitCancellation(req, res, next) {
    try {
      return ApiResponse.created(res, await LeaveWorkflowOpsService.submitCancellation(req.body, getActor(req)), 'Cancellation request submitted');
    } catch (err) {
      next(err);
    }
  },

  async decideCancellation(req, res, next) {
    try {
      return ApiResponse.success(res, await LeaveWorkflowOpsService.decideCancellation(req.params.cxlId, req.body, getActor(req)), 'Cancellation decision applied');
    } catch (err) {
      next(err);
    }
  },

  async submitExtension(req, res, next) {
    try {
      return ApiResponse.created(res, await LeaveWorkflowOpsService.submitExtension(req.body, getActor(req)), 'Extension request submitted');
    } catch (err) {
      next(err);
    }
  },

  async decideExtension(req, res, next) {
    try {
      return ApiResponse.success(res, await LeaveWorkflowOpsService.decideExtension(req.params.extId, req.body, getActor(req)), 'Extension decision applied');
    } catch (err) {
      next(err);
    }
  },

  async listHolidays(req, res, next) {
    try {
      return ApiResponse.success(res, await LeaveWorkflowOpsService.listHolidays(req.query), 'Holiday calendar loaded');
    } catch (err) {
      next(err);
    }
  },

  async createHoliday(req, res, next) {
    try {
      return ApiResponse.created(res, await LeaveWorkflowOpsService.createOrPublishHoliday(req.body, getActor(req)), 'Holiday saved cleanly');
    } catch (err) {
      next(err);
    }
  },

  async cancelHoliday(req, res, next) {
    try {
      return ApiResponse.success(res, await LeaveWorkflowOpsService.cancelOrArchiveHoliday(req.params.holidayId, req.body?.reason, getActor(req)), 'Holiday archived cleanly');
    } catch (err) {
      next(err);
    }
  },

  async getCalendar(req, res, next) {
    try {
      return ApiResponse.success(res, await LeaveWorkflowOpsService.getLeaveCalendar(req.query, getActor(req)), 'Leave calendar loaded');
    } catch (err) {
      next(err);
    }
  },

  async getReports(req, res, next) {
    try {
      return ApiResponse.success(res, await LeaveWorkflowOpsService.generateReport(req.query.type, req.query, getActor(req)), 'Report generated');
    } catch (err) {
      next(err);
    }
  },

  async listNotifications(req, res, next) {
    try {
      const rows = (await query(`SELECT * FROM leave_notifications ORDER BY created_at DESC LIMIT 150`)).rows;
      return ApiResponse.success(res, rows, 'Leave notifications loaded');
    } catch (err) {
      next(err);
    }
  },

  async listActivity(req, res, next) {
    try {
      const [apr, act] = await Promise.all([
        query(`SELECT lah.*, COALESCE(u.email,'System') AS actor_email FROM leave_approval_history lah LEFT JOIN users u ON u.id = lah.actor_id ORDER BY lah.created_at DESC LIMIT 150`),
        query(`SELECT lal.*, COALESCE(u.email,'System') AS actor_email FROM leave_activity_logs lal LEFT JOIN users u ON u.id = lal.actor_id ORDER BY lal.created_at DESC LIMIT 100`),
      ]);
      return ApiResponse.success(res, { approvalHistory: apr.rows, activityLogs: act.rows }, 'Leave activity history loaded');
    } catch (err) {
      next(err);
    }
  },

  async updateSettings(req, res, next) {
    try {
      const s = req.body;
      const upd = (
        await query(
          `UPDATE leave_settings
           SET student_approval_route = COALESCE($1, student_approval_route),
               parent_approval_route = COALESCE($2, parent_approval_route),
               faculty_approval_route = COALESCE($3, faculty_approval_route),
               staff_approval_route = COALESCE($4, staff_approval_route),
               allow_self_approval = COALESCE($5, allow_self_approval),
               emergency_temp_approval_enabled = COALESCE($6, emergency_temp_approval_enabled),
               student_od_enabled = COALESCE($7, student_od_enabled),
               allow_student_leave_balance = COALESCE($8, allow_student_leave_balance),
               exclude_holidays_in_leave_days = COALESCE($9, exclude_holidays_in_leave_days),
               updated_by = $10, updated_at = CURRENT_TIMESTAMP
           WHERE institution_id = 1 RETURNING *`,
          [
            s.studentApprovalRoute ?? null,
            s.parentApprovalRoute ?? null,
            s.facultyApprovalRoute ?? null,
            s.staffApprovalRoute ?? null,
            s.allowSelfApproval ?? null,
            s.emergencyTempApprovalEnabled ?? null,
            s.studentOdEnabled ?? null,
            s.allowStudentLeaveBalance ?? null,
            s.excludeHolidaysInLeaveDays ?? null,
            getActor(req).id,
          ]
        )
      ).rows[0];
      invalidateLeaveCaches();
      return ApiResponse.success(res, upd, 'Leave workflow settings saved');
    } catch (err) {
      next(err);
    }
  },
};
