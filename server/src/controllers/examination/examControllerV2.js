import { query } from '../../database/index.js';
import { ExamPlanningService } from '../../services/examination/examPlanning.service.js';
import { MarksWorkflowService } from '../../services/examination/marksWorkflow.service.js';
import { ResultsAnalyticsService } from '../../services/examination/resultsAnalytics.service.js';
import { ApiResponse } from '../../utils/apiResponse.js';

const getActor = (req) => ({
  id: req.user?.userId || req.user?.id || null,
  email: req.user?.email || null,
  role: req.user?.role || 'student',
});

export const ExamV2Controller = {
  async getReferenceOptions(req, res, next) {
    try {
      return ApiResponse.success(res, await ExamPlanningService.getReferenceOptions(), 'Examination metadata loaded');
    } catch (err) {
      next(err);
    }
  },

  async getOverview(req, res, next) {
    try {
      return ApiResponse.success(res, await ExamPlanningService.getOverviewDashboard(req.query), 'Examination dashboard loaded');
    } catch (err) {
      next(err);
    }
  },

  async listCategories(req, res, next) {
    try {
      return ApiResponse.success(res, await ExamPlanningService.listCategories(), 'Categories loaded');
    } catch (err) {
      next(err);
    }
  },

  async createCategory(req, res, next) {
    try {
      return ApiResponse.created(res, await ExamPlanningService.upsertCategory(null, req.body, getActor(req)), 'Category created');
    } catch (err) {
      next(err);
    }
  },

  async updateCategory(req, res, next) {
    try {
      return ApiResponse.success(res, await ExamPlanningService.upsertCategory(req.params.id, req.body, getActor(req)), 'Category updated');
    } catch (err) {
      next(err);
    }
  },

  async listExaminations(req, res, next) {
    try {
      return ApiResponse.success(res, await ExamPlanningService.listExaminations(req.query), 'Examinations loaded');
    } catch (err) {
      next(err);
    }
  },

  async createExamination(req, res, next) {
    try {
      return ApiResponse.created(res, await ExamPlanningService.createExamination(req.body, getActor(req)), 'Examination created');
    } catch (err) {
      next(err);
    }
  },

  async listSchedule(req, res, next) {
    try {
      const role = String(getActor(req).role || '').toLowerCase();
      const forcePublished = ['student', 'parent'].includes(role);
      return ApiResponse.success(
        res,
        await ExamPlanningService.listSchedule({ ...req.query, publishedOnly: forcePublished ? true : req.query.publishedOnly === 'true' }),
        'Examination schedule loaded'
      );
    } catch (err) {
      next(err);
    }
  },

  async addScheduleEntry(req, res, next) {
    try {
      return ApiResponse.created(res, await ExamPlanningService.addScheduleEntry(req.body, getActor(req)), 'Exam subject scheduled without conflict');
    } catch (err) {
      next(err);
    }
  },

  async publishSchedule(req, res, next) {
    try {
      return ApiResponse.success(res, await ExamPlanningService.publishSchedule(req.params.examId, getActor(req)), 'Exam timetable published');
    } catch (err) {
      next(err);
    }
  },

  async listRegistrations(req, res, next) {
    try {
      return ApiResponse.success(res, await ExamPlanningService.listRegistrations(req.query), 'Registrations loaded');
    } catch (err) {
      next(err);
    }
  },

  async registerStudents(req, res, next) {
    try {
      return ApiResponse.created(res, await ExamPlanningService.registerEligibleStudents(req.body, getActor(req)), 'Student registration completed');
    } catch (err) {
      next(err);
    }
  },

  async generateHallTickets(req, res, next) {
    try {
      return ApiResponse.created(res, await ExamPlanningService.generateHallTickets({ examinationId: req.params.examId, studentId: req.body?.studentId }, getActor(req)), 'Hall tickets issued cleanly');
    } catch (err) {
      next(err);
    }
  },

  async getMyHallTicket(req, res, next) {
    try {
      const actor = getActor(req);
      const role = String(actor.role).toLowerCase();
      let stuId = req.query.studentId || null;
      if (role === 'student') {
        stuId = (await query('SELECT id FROM student_profiles WHERE user_id = $1 LIMIT 1', [actor.id])).rows[0]?.id;
      } else if (role === 'parent') {
        const linked = (
          await query(
            `SELECT psl.student_id FROM parent_student_links psl JOIN parent_profiles pp ON pp.id = psl.parent_id
             WHERE pp.user_id = $1 AND ($2::uuid IS NULL OR psl.student_id = $2) LIMIT 1`,
            [actor.id, stuId || null]
          )
        ).rows[0];
        if (!linked) return ApiResponse.success(res, null, 'No linked ward found');
        stuId = linked.student_id;
      }
      if (!stuId) return ApiResponse.success(res, null, 'Hall ticket not available');
      const ht = (await query('SELECT * FROM hall_tickets WHERE examination_id = $1 AND student_id = $2 LIMIT 1', [req.params.examId, stuId])).rows[0];
      return ApiResponse.success(res, ht || null, 'Hall ticket retrieved');
    } catch (err) {
      next(err);
    }
  },

  async markExamAttendance(req, res, next) {
    try {
      return ApiResponse.created(res, await ExamPlanningService.markExamAttendance(req.body, getActor(req)), 'Examination attendance recorded');
    } catch (err) {
      next(err);
    }
  },

  async listAssessmentComponents(req, res, next) {
    try {
      return ApiResponse.success(res, await MarksWorkflowService.listAssessmentComponents(req.query), 'Assessment components loaded');
    } catch (err) {
      next(err);
    }
  },

  async createAssessmentComponent(req, res, next) {
    try {
      return ApiResponse.created(res, await MarksWorkflowService.createAssessmentComponent(req.body, getActor(req)), 'Assessment component created');
    } catch (err) {
      next(err);
    }
  },

  async getMarksSheet(req, res, next) {
    try {
      return ApiResponse.success(res, await MarksWorkflowService.getMarksSheet(req.query, getActor(req)), 'Marks sheet loaded');
    } catch (err) {
      next(err);
    }
  },

  async saveBulkMarks(req, res, next) {
    try {
      return ApiResponse.created(res, await MarksWorkflowService.saveBulkMarks(req.body, getActor(req)), 'Marks saved cleanly');
    } catch (err) {
      next(err);
    }
  },

  async validateMarksImport(req, res, next) {
    try {
      return ApiResponse.success(res, await MarksWorkflowService.validateMarksImport(req.body), 'Bulk marks validation preview ready');
    } catch (err) {
      next(err);
    }
  },

  async listMarksSessions(req, res, next) {
    try {
      return ApiResponse.success(res, await MarksWorkflowService.listSessions(req.query), 'Marks sessions loaded');
    } catch (err) {
      next(err);
    }
  },

  async submitSession(req, res, next) {
    try {
      return ApiResponse.success(res, await MarksWorkflowService.transitionSessionStatus(req.params.sessionId, 'SUBMIT', req.body?.remarks, getActor(req)), 'Marks submitted for verification');
    } catch (err) {
      next(err);
    }
  },

  async verifySession(req, res, next) {
    try {
      return ApiResponse.success(res, await MarksWorkflowService.transitionSessionStatus(req.params.sessionId, req.body?.decision || 'VERIFY', req.body?.remarks, getActor(req)), 'Marks verification updated');
    } catch (err) {
      next(err);
    }
  },

  async approveSession(req, res, next) {
    try {
      return ApiResponse.success(res, await MarksWorkflowService.transitionSessionStatus(req.params.sessionId, 'APPROVE', req.body?.remarks, getActor(req)), 'Marks approved and locked');
    } catch (err) {
      next(err);
    }
  },

  async correctApprovedMark(req, res, next) {
    try {
      return ApiResponse.success(res, await MarksWorkflowService.correctApprovedMark(req.body, getActor(req)), 'Authorized post-approval mark correction logged');
    } catch (err) {
      next(err);
    }
  },

  async listGradingSchemes(req, res, next) {
    try {
      return ApiResponse.success(res, await ResultsAnalyticsService.listGradingSchemes(), 'Grading schemes loaded');
    } catch (err) {
      next(err);
    }
  },

  async createGradingScheme(req, res, next) {
    try {
      return ApiResponse.created(res, await ResultsAnalyticsService.createGradingScheme(req.body, getActor(req)), 'Grading scheme saved cleanly');
    } catch (err) {
      next(err);
    }
  },

  async calculateResults(req, res, next) {
    try {
      return ApiResponse.success(res, await ResultsAnalyticsService.calculateResults(Number(req.params.examId), getActor(req)), 'Results calculated strictly from approved marks');
    } catch (err) {
      next(err);
    }
  },

  async publishResults(req, res, next) {
    try {
      return ApiResponse.success(res, await ResultsAnalyticsService.publishResults(Number(req.params.examId), req.body || {}, getActor(req)), 'Results published cleanly');
    } catch (err) {
      next(err);
    }
  },

  async listResults(req, res, next) {
    try {
      const rows = (
        await query(
          `SELECT ser.*, sp.admission_number, TRIM(CONCAT(sp.first_name,' ',sp.last_name)) AS student_name,
                  b.code AS branch_code, s.code AS section_code, e.title AS exam_title
           FROM student_exam_results ser
           JOIN student_profiles sp ON sp.id = ser.student_id
           JOIN examinations e ON e.id = ser.examination_id
           LEFT JOIN branches b ON b.id = ser.branch_id
           LEFT JOIN sections s ON s.id = ser.section_id
           WHERE ($1::int IS NULL OR ser.examination_id = $1)
             AND ($2::int IS NULL OR ser.branch_id = $2)
           ORDER BY ser.percentage DESC, sp.first_name ASC LIMIT 250`,
          [req.query.examinationId ? Number(req.query.examinationId) : null, req.query.branchId ? Number(req.query.branchId) : null]
        )
      ).rows;
      return ApiResponse.success(res, rows, 'Examination results loaded');
    } catch (err) {
      next(err);
    }
  },

  async getMyPublishedResults(req, res, next) {
    try {
      return ApiResponse.success(res, await ResultsAnalyticsService.getPublishedPortalResults(getActor(req), req.query), 'Published results retrieved');
    } catch (err) {
      next(err);
    }
  },

  async getRankings(req, res, next) {
    try {
      return ApiResponse.success(res, await ResultsAnalyticsService.getRankings(req.query, getActor(req)), 'Merit list rankings loaded');
    } catch (err) {
      next(err);
    }
  },

  async listRevaluations(req, res, next) {
    try {
      const actor = getActor(req);
      const role = String(actor.role).toLowerCase();
      let scopedIds = null;
      if (role === 'student') {
        const own = (await query('SELECT id FROM student_profiles WHERE user_id = $1 LIMIT 1', [actor.id])).rows[0];
        if (!own) return ApiResponse.success(res, [], 'Revaluation requests loaded');
        scopedIds = [own.id];
      } else if (role === 'parent') {
        const wards = (await query('SELECT psl.student_id FROM parent_student_links psl JOIN parent_profiles pp ON pp.id = psl.parent_id WHERE pp.user_id = $1', [actor.id])).rows;
        if (!wards.length) return ApiResponse.success(res, [], 'Revaluation requests loaded');
        scopedIds = wards.map((w) => w.student_id);
      }
      const rows = (
        await query(
          `SELECT rr.*, sp.admission_number, TRIM(CONCAT(sp.first_name,' ',sp.last_name)) AS student_name,
                  e.title AS exam_title, sub.name AS subject_name
           FROM revaluation_requests rr
           JOIN student_profiles sp ON sp.id = rr.student_id
           JOIN examinations e ON e.id = rr.examination_id
           LEFT JOIN examination_subjects es ON es.id = rr.examination_subject_id
           LEFT JOIN subjects sub ON sub.id = es.subject_id
           WHERE ($1::uuid[] IS NULL OR rr.student_id = ANY($1::uuid[]))
           ORDER BY rr.created_at DESC LIMIT 150`,
          [scopedIds]
        )
      ).rows;
      return ApiResponse.success(res, rows, 'Revaluation requests loaded');
    } catch (err) {
      next(err);
    }
  },

  async submitRevaluation(req, res, next) {
    try {
      return ApiResponse.created(res, await ResultsAnalyticsService.submitRevaluation(req.body, getActor(req)), 'Revaluation request submitted');
    } catch (err) {
      next(err);
    }
  },

  async reviewRevaluation(req, res, next) {
    try {
      return ApiResponse.success(res, await ResultsAnalyticsService.reviewRevaluation(req.params.id, req.body, getActor(req)), 'Revaluation updated');
    } catch (err) {
      next(err);
    }
  },

  async getReports(req, res, next) {
    try {
      return ApiResponse.success(res, await ResultsAnalyticsService.generateReport(req.query.type, req.query), 'Report generated');
    } catch (err) {
      next(err);
    }
  },

  async updateSettings(req, res, next) {
    try {
      const p = req.body;
      const upd = (
        await query(
          `UPDATE examination_settings
           SET require_attendance_for_hall_ticket = COALESCE($1, require_attendance_for_hall_ticket),
               default_min_attendance_percentage = COALESCE($2, default_min_attendance_percentage),
               require_all_subjects_pass = COALESCE($3, require_all_subjects_pass),
               enable_revaluation = COALESCE($4, enable_revaluation),
               revaluation_fee_amount = COALESCE($5, revaluation_fee_amount),
               tie_handling_rule = COALESCE($6, tie_handling_rule),
               hide_public_ranks = COALESCE($7, hide_public_ranks),
               revaluation_window_days = COALESCE($9, revaluation_window_days),
               require_fee_clearance_for_hall_ticket = COALESCE($10, require_fee_clearance_for_hall_ticket),
               auto_create_homepage_announcement = COALESCE($11, auto_create_homepage_announcement),
               notify_on_timetable_publish = COALESCE($12, notify_on_timetable_publish),
               notify_on_result_publish = COALESCE($13, notify_on_result_publish),
               updated_by = $8, updated_at = CURRENT_TIMESTAMP
           WHERE institution_id = 1 RETURNING *`,
          [
            p.requireAttendanceForHallTicket ?? null,
            p.defaultMinAttendancePercentage ?? null,
            p.requireAllSubjectsPass ?? null,
            p.enableRevaluation ?? null,
            p.revaluationFeeAmount ?? null,
            p.tieHandlingRule ?? null,
            p.hidePublicRanks ?? null,
            getActor(req).id,
            p.revaluationWindowDays ?? null,
            p.requireFeeClearanceForHallTicket ?? null,
            p.autoCreateHomepageAnnouncement ?? null,
            p.notifyOnTimetablePublish ?? null,
            p.notifyOnResultPublish ?? null,
          ]
        )
      ).rows[0];
      return ApiResponse.success(res, upd, 'Examination settings updated');
    } catch (err) {
      next(err);
    }
  },

  async reviewEligibility(req, res, next) {
    try {
      return ApiResponse.success(res, await ExamPlanningService.reviewEligibility(req.params.registrationId, req.body, getActor(req)), 'Eligibility review updated');
    } catch (err) {
      next(err);
    }
  },

  async listModerations(req, res, next) {
    try {
      return ApiResponse.success(res, await MarksWorkflowService.listModerations(req.query), 'Moderation requests loaded');
    } catch (err) {
      next(err);
    }
  },

  async createModeration(req, res, next) {
    try {
      return ApiResponse.created(res, await MarksWorkflowService.createModeration(req.body, getActor(req)), 'Moderation request submitted');
    } catch (err) {
      next(err);
    }
  },

  async reviewModeration(req, res, next) {
    try {
      return ApiResponse.success(res, await MarksWorkflowService.reviewModeration(req.params.moderationId, req.body, getActor(req)), 'Moderation decision recorded');
    } catch (err) {
      next(err);
    }
  },

  async listBacklogs(req, res, next) {
    try {
      return ApiResponse.success(res, await ResultsAnalyticsService.listBacklogs(req.query), 'Backlog records loaded');
    } catch (err) {
      next(err);
    }
  },

  async listSupplementary(req, res, next) {
    try {
      return ApiResponse.success(res, await ResultsAnalyticsService.listSupplementaryRegistrations(req.query), 'Supplementary registrations loaded');
    } catch (err) {
      next(err);
    }
  },

  async registerSupplementary(req, res, next) {
    try {
      return ApiResponse.created(res, await ResultsAnalyticsService.registerSupplementary(req.body, getActor(req)), 'Supplementary examination registered');
    } catch (err) {
      next(err);
    }
  },

  async listNotifications(req, res, next) {
    try {
      return ApiResponse.success(res, await ResultsAnalyticsService.listNotifications(req.query), 'Examination notifications loaded');
    } catch (err) {
      next(err);
    }
  },
};
