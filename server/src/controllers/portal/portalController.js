import { ApiResponse } from '../../utils/apiResponse.js';
import { PortalService } from '../../services/portal/portal.service.js';
import { assertActorCanAccessStudentPortal, getVerifiedLinkedChildren } from '../../middleware/portalAccess.middleware.js';
import { AttendanceWorkflowService } from '../../services/attendance/attendanceWorkflow.service.js';
import { TimetableWorkflowService } from '../../services/timetable/timetableWorkflow.service.js';
import { PaymentLedgerService } from '../../services/fee/paymentLedger.service.js';
import { query } from '../../database/index.js';

const getActor = (req) => ({
  id: req.user?.id || req.user?.userId,
  email: req.user?.email || null,
  role: req.user?.role || 'student',
});

export const PortalController = {
  async getStudentDashboard(req, res, next) {
    try {
      return ApiResponse.success(res, await PortalService.getStudentPortalDashboard(getActor(req)), 'Student dashboard loaded');
    } catch (err) {
      next(err);
    }
  },

  async getParentDashboard(req, res, next) {
    try {
      return ApiResponse.success(res, await PortalService.getParentPortalDashboard(getActor(req), req.query.studentId || null), 'Parent dashboard loaded');
    } catch (err) {
      next(err);
    }
  },

  async listLinkedChildren(req, res, next) {
    try {
      const children = await getVerifiedLinkedChildren(getActor(req).id);
      return ApiResponse.success(res, children, 'Verified linked children retrieved');
    } catch (err) {
      next(err);
    }
  },

  async getParentChildDashboard(req, res, next) {
    try {
      const actor = getActor(req);
      const studentId = await assertActorCanAccessStudentPortal(actor, req.params.studentId);
      return ApiResponse.success(res, await PortalService.buildStudentDashboardMetrics(studentId, actor.id), 'Child dashboard loaded');
    } catch (err) {
      next(err);
    }
  },

  async getParentChildAttendance(req, res, next) {
    try {
      const actor = getActor(req);
      const studentId = await assertActorCanAccessStudentPortal(actor, req.params.studentId);
      return ApiResponse.success(res, await AttendanceWorkflowService.getStudentFullHistory(studentId, actor), 'Child attendance loaded');
    } catch (err) {
      next(err);
    }
  },

  async getParentChildTimetable(req, res, next) {
    try {
      const actor = getActor(req);
      const studentId = await assertActorCanAccessStudentPortal(actor, req.params.studentId);
      return ApiResponse.success(res, await TimetableWorkflowService.getStudentOrParentSchedule({ studentId, role: 'parent', userId: actor.id, date: req.query.date }), 'Child timetable loaded');
    } catch (err) {
      next(err);
    }
  },

  async getParentChildFees(req, res, next) {
    try {
      const actor = getActor(req);
      const studentId = await assertActorCanAccessStudentPortal(actor, req.params.studentId);
      return ApiResponse.success(res, await PaymentLedgerService.getStudentFinancialPortal(actor, studentId), 'Child fees loaded');
    } catch (err) {
      next(err);
    }
  },

  async getParentChildExams(req, res, next) {
    try {
      const actor = getActor(req);
      const studentId = await assertActorCanAccessStudentPortal(actor, req.params.studentId);
      const results = (
        await query(
          `SELECT ser.*, e.title AS examination_title, e.exam_type, e.published_at
           FROM student_exam_results ser
           JOIN examinations e ON e.id = ser.examination_id
           WHERE ser.student_id = $1 AND (e.results_published = TRUE OR e.is_published = TRUE)
           ORDER BY COALESCE(e.published_at, ser.created_at) DESC`,
          [studentId]
        )
      ).rows;
      return ApiResponse.success(res, results, 'Child published examination results loaded');
    } catch (err) {
      next(err);
    }
  },

  async getAcademicOverview(req, res, next) {
    try {
      return ApiResponse.success(res, await PortalService.getStudentAcademicOverview(getActor(req), req.query.studentId || req.params.studentId || null), 'Academic overview loaded');
    } catch (err) {
      next(err);
    }
  },

  async getProfileWorkspace(req, res, next) {
    try {
      return ApiResponse.success(res, await PortalService.getPortalProfileWorkspace(getActor(req), req.query.studentId || req.params.studentId || null), 'Portal profile loaded');
    } catch (err) {
      next(err);
    }
  },

  async listChangeRequests(req, res, next) {
    try {
      return ApiResponse.success(res, await PortalService.listAllProfileChangeRequests(req.query), 'Profile change requests loaded');
    } catch (err) {
      next(err);
    }
  },

  async submitProfileChangeRequest(req, res, next) {
    try {
      const saved = await PortalService.submitProfileChangeRequest(getActor(req), req.body);
      return ApiResponse.created(res, saved, 'Profile correction request submitted for review');
    } catch (err) {
      next(err);
    }
  },

  async reviewProfileChangeRequest(req, res, next) {
    try {
      const saved = await PortalService.reviewProfileChangeRequest(getActor(req), req.params.requestId, req.body);
      return ApiResponse.success(res, saved, `Profile correction ${saved.status.toLowerCase()}`);
    } catch (err) {
      next(err);
    }
  },

  async getSecurityAndActivity(req, res, next) {
    try {
      return ApiResponse.success(res, await PortalService.getPortalSecurityAndActivity(getActor(req)), 'Security & activity loaded');
    } catch (err) {
      next(err);
    }
  },

  async updatePreferences(req, res, next) {
    try {
      return ApiResponse.success(res, await PortalService.updatePortalPreferences(getActor(req), req.body), 'Preferences saved');
    } catch (err) {
      next(err);
    }
  },

  async revokeOtherSessions(req, res, next) {
    try {
      return ApiResponse.success(res, await PortalService.revokeAllSessions(getActor(req)), 'Active sessions revoked');
    } catch (err) {
      next(err);
    }
  },

  async listNotifications(req, res, next) {
    try {
      return ApiResponse.success(res, await PortalService.listPortalNotifications(getActor(req), req.query), 'Notifications loaded');
    } catch (err) {
      next(err);
    }
  },

  async markAllNotificationsRead(req, res, next) {
    try {
      return ApiResponse.success(res, await PortalService.markAllNotificationsRead(getActor(req)), 'All notifications marked as read');
    } catch (err) {
      next(err);
    }
  },
};
