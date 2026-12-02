import { query } from '../../database/index.js';
import { ClassroomMasterService, invalidateClassroomCaches } from '../../services/classroom/classroomMaster.service.js';
import { ClassroomResourcesService } from '../../services/classroom/classroomResources.service.js';
import { ApiResponse } from '../../utils/apiResponse.js';

const getActor = (req) => ({
  id: req.user?.userId || req.user?.id || null,
  email: req.user?.email || null,
  role: req.user?.role || 'student',
});

export const ClassroomV2Controller = {
  async getReferenceOptions(req, res, next) {
    try {
      return ApiResponse.success(res, await ClassroomMasterService.getReferenceOptions(getActor(req)), 'Digital classroom metadata loaded');
    } catch (err) {
      next(err);
    }
  },

  async getOverview(req, res, next) {
    try {
      return ApiResponse.success(res, await ClassroomMasterService.getOverviewDashboard(getActor(req)), 'Classroom dashboard loaded');
    } catch (err) {
      next(err);
    }
  },

  async listWork(req, res, next) {
    try {
      return ApiResponse.success(res, await ClassroomMasterService.listClassroomWork(req.query, getActor(req)), 'Classroom tasks loaded');
    } catch (err) {
      next(err);
    }
  },

  async createWork(req, res, next) {
    try {
      return ApiResponse.created(res, await ClassroomMasterService.createClassroomWork(req.body, getActor(req)), 'Classroom task saved cleanly');
    } catch (err) {
      next(err);
    }
  },

  async extendDeadline(req, res, next) {
    try {
      return ApiResponse.success(res, await ClassroomMasterService.extendWorkDeadline(req.params.homeworkId, req.body, getActor(req)), 'Deadline updated with version history');
    } catch (err) {
      next(err);
    }
  },

  async submitWork(req, res, next) {
    try {
      return ApiResponse.created(res, await ClassroomMasterService.submitStudentWork(req.params.homeworkId, req.body, getActor(req)), 'Submission saved cleanly');
    } catch (err) {
      next(err);
    }
  },

  async listSubmissions(req, res, next) {
    try {
      return ApiResponse.success(res, await ClassroomMasterService.listSubmissions(req.query, getActor(req)), 'Submissions loaded');
    } catch (err) {
      next(err);
    }
  },

  async evaluateSubmission(req, res, next) {
    try {
      return ApiResponse.success(res, await ClassroomMasterService.evaluateSubmission(req.params.submissionId, req.body, getActor(req)), 'Evaluation & feedback saved cleanly');
    } catch (err) {
      next(err);
    }
  },

  async saveCategory(req, res, next) {
    try {
      return ApiResponse.created(res, await ClassroomResourcesService.saveCategory(req.body, getActor(req)), 'Resource category saved');
    } catch (err) {
      next(err);
    }
  },

  async saveUnit(req, res, next) {
    try {
      return ApiResponse.created(res, await ClassroomResourcesService.saveSubjectUnit(req.body), 'Subject unit saved');
    } catch (err) {
      next(err);
    }
  },

  async listMaterials(req, res, next) {
    try {
      return ApiResponse.success(res, await ClassroomResourcesService.listMaterials(req.query, getActor(req)), 'Study materials loaded');
    } catch (err) {
      next(err);
    }
  },

  async publishMaterial(req, res, next) {
    try {
      return ApiResponse.created(res, await ClassroomResourcesService.publishMaterial(req.body, getActor(req)), 'Study material published');
    } catch (err) {
      next(err);
    }
  },

  async listProjects(req, res, next) {
    try {
      return ApiResponse.success(res, await ClassroomResourcesService.listProjects(getActor(req)), 'Projects loaded');
    } catch (err) {
      next(err);
    }
  },

  async createProject(req, res, next) {
    try {
      return ApiResponse.created(res, await ClassroomResourcesService.createProject(req.body, getActor(req)), 'Project created');
    } catch (err) {
      next(err);
    }
  },

  async createProjectGroup(req, res, next) {
    try {
      return ApiResponse.created(res, await ClassroomResourcesService.createProjectGroup(req.params.projectId, req.body, getActor(req)), 'Project group created');
    } catch (err) {
      next(err);
    }
  },

  async submitProjectGroup(req, res, next) {
    try {
      return ApiResponse.success(res, await ClassroomResourcesService.submitProjectGroupWork(req.params.groupId, req.body, getActor(req)), 'Project work submitted');
    } catch (err) {
      next(err);
    }
  },

  async evaluateProjectGroup(req, res, next) {
    try {
      return ApiResponse.success(res, await ClassroomResourcesService.evaluateProjectGroup(req.params.groupId, req.body, getActor(req)), 'Project evaluated');
    } catch (err) {
      next(err);
    }
  },

  async listQuestionPapers(req, res, next) {
    try {
      return ApiResponse.success(res, await ClassroomResourcesService.listQuestionPapers(req.query, getActor(req)), 'Question paper library loaded');
    } catch (err) {
      next(err);
    }
  },

  async publishQuestionPaper(req, res, next) {
    try {
      return ApiResponse.created(res, await ClassroomResourcesService.publishQuestionPaper(req.body, getActor(req)), 'Question paper resource published');
    } catch (err) {
      next(err);
    }
  },

  async listAnnouncements(req, res, next) {
    try {
      return ApiResponse.success(res, await ClassroomResourcesService.listAnnouncements(getActor(req)), 'Announcements loaded');
    } catch (err) {
      next(err);
    }
  },

  async createAnnouncement(req, res, next) {
    try {
      return ApiResponse.created(res, await ClassroomResourcesService.createAnnouncement(req.body, getActor(req)), 'Announcement published');
    } catch (err) {
      next(err);
    }
  },

  async listDoubts(req, res, next) {
    try {
      return ApiResponse.success(res, await ClassroomResourcesService.listDoubts(getActor(req)), 'Doubt threads loaded');
    } catch (err) {
      next(err);
    }
  },

  async submitDoubt(req, res, next) {
    try {
      return ApiResponse.created(res, await ClassroomResourcesService.submitDoubt(req.body, getActor(req)), 'Question submitted to subject faculty');
    } catch (err) {
      next(err);
    }
  },

  async replyDoubt(req, res, next) {
    try {
      return ApiResponse.created(res, await ClassroomResourcesService.replyToDoubt(req.params.doubtId, req.body, getActor(req)), 'Response recorded');
    } catch (err) {
      next(err);
    }
  },

  async getParentOverview(req, res, next) {
    try {
      return ApiResponse.success(res, await ClassroomResourcesService.getParentLearningOverview(req.query.studentId, getActor(req)), 'Parent learning overview loaded');
    } catch (err) {
      next(err);
    }
  },

  async getReports(req, res, next) {
    try {
      return ApiResponse.success(res, await ClassroomResourcesService.generateReport(req.query.type, req.query, getActor(req)), 'Digital classroom report generated');
    } catch (err) {
      next(err);
    }
  },

  async listActivity(req, res, next) {
    try {
      const rows = (
        await query(
          `SELECT al.*, COALESCE(u.email, al.user_name, 'System') AS actor_email
           FROM academic_document_audit_logs al
           LEFT JOIN users u ON u.id = al.user_id
           ORDER BY al.created_at DESC LIMIT 200`
        )
      ).rows;
      return ApiResponse.success(res, rows, 'Digital classroom audit history loaded');
    } catch (err) {
      next(err);
    }
  },

  async updateSettings(req, res, next) {
    try {
      const s = req.body;
      const upd = (
        await query(
          `UPDATE digital_classroom_settings
           SET max_upload_mb = COALESCE($1, max_upload_mb),
               allow_zip_uploads = COALESCE($2, allow_zip_uploads),
               allow_external_video_urls = COALESCE($3, allow_external_video_urls),
               parent_can_view_feedback = COALESCE($4, parent_can_view_feedback),
               parent_can_view_marks = COALESCE($5, parent_can_view_marks),
               default_late_penalty_percent = COALESCE($6, default_late_penalty_percent),
               updated_by = $7, updated_at = CURRENT_TIMESTAMP
           WHERE institution_id = 1 RETURNING *`,
          [
            s.maxUploadMb ?? null,
            s.allowZipUploads ?? null,
            s.allowExternalVideoUrls ?? null,
            s.parentCanViewFeedback ?? null,
            s.parentCanViewMarks ?? null,
            s.defaultLatePenaltyPercent ?? null,
            getActor(req).id,
          ]
        )
      ).rows[0];
      invalidateClassroomCaches();
      return ApiResponse.success(res, upd, 'Digital classroom settings saved');
    } catch (err) {
      next(err);
    }
  },
};
