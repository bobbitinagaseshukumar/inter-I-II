import { AdmissionCampaignService } from '../../services/admission/admissionCampaign.service.js';
import { AdmissionLifecycleService } from '../../services/admission/admissionLifecycle.service.js';
import { AdmissionEnrollmentService } from '../../services/admission/admissionEnrollment.service.js';
import { ApiResponse } from '../../utils/apiResponse.js';

const getActor = (req) => ({
  id: req.user?.userId || req.user?.id || null,
  email: req.user?.email || null,
  role: req.user?.role || 'public',
  name: req.user?.name || req.user?.email || null,
});

export const AdmissionV2Controller = {
  // -------- Public Portal & Reference Options --------
  async getPublicAdmissions(req, res, next) {
    try {
      const data = await AdmissionCampaignService.getPublicActiveAdmissions();
      return ApiResponse.success(res, data, 'Public admissions loaded');
    } catch (err) {
      next(err);
    }
  },

  async getReferenceOptions(req, res, next) {
    try {
      const data = await AdmissionCampaignService.getReferenceOptions();
      return ApiResponse.success(res, data, 'Admission reference options loaded');
    } catch (err) {
      next(err);
    }
  },

  // -------- Dashboard & Campaigns --------
  async getDashboard(req, res, next) {
    try {
      const data = await AdmissionCampaignService.getDashboardAnalytics(req.query.academicYearId);
      return ApiResponse.success(res, data, 'Admission dashboard metrics loaded');
    } catch (err) {
      next(err);
    }
  },

  async listCampaigns(req, res, next) {
    try {
      const data = await AdmissionCampaignService.listCampaigns({
        status: req.query.status,
        academicYearId: req.query.academicYearId,
        includeArchived: req.query.includeArchived === 'true',
      });
      return ApiResponse.success(res, data, 'Admission campaigns loaded');
    } catch (err) {
      next(err);
    }
  },

  async getCampaignById(req, res, next) {
    try {
      const data = await AdmissionCampaignService.getCampaignById(req.params.id);
      return ApiResponse.success(res, data, 'Campaign details loaded');
    } catch (err) {
      next(err);
    }
  },

  async createCampaign(req, res, next) {
    try {
      const data = await AdmissionCampaignService.createCampaign(req.body, getActor(req));
      return ApiResponse.created(res, data, 'Admission campaign created');
    } catch (err) {
      next(err);
    }
  },

  async updateCampaign(req, res, next) {
    try {
      const data = await AdmissionCampaignService.updateCampaign(req.params.id, req.body, getActor(req));
      return ApiResponse.success(res, data, 'Admission campaign updated');
    } catch (err) {
      next(err);
    }
  },

  async publishCampaign(req, res, next) {
    try {
      const data = await AdmissionCampaignService.setCampaignStatus(req.params.id, 'PUBLISHED', getActor(req));
      return ApiResponse.success(res, data, 'Admission campaign published to public website');
    } catch (err) {
      next(err);
    }
  },

  async pauseCampaign(req, res, next) {
    try {
      const data = await AdmissionCampaignService.setCampaignStatus(req.params.id, 'PAUSED', getActor(req));
      return ApiResponse.success(res, data, 'Admission campaign paused');
    } catch (err) {
      next(err);
    }
  },

  async closeCampaign(req, res, next) {
    try {
      const data = await AdmissionCampaignService.setCampaignStatus(req.params.id, 'CLOSED', getActor(req));
      return ApiResponse.success(res, data, 'Admission campaign closed');
    } catch (err) {
      next(err);
    }
  },

  async archiveCampaign(req, res, next) {
    try {
      const data = await AdmissionCampaignService.setCampaignStatus(req.params.id, 'ARCHIVED', getActor(req));
      return ApiResponse.success(res, data, 'Admission campaign archived');
    } catch (err) {
      next(err);
    }
  },

  async getSeatAvailability(req, res, next) {
    try {
      const data = await AdmissionCampaignService.getSeatAvailability(req.query);
      return ApiResponse.success(res, data, 'Seat availability retrieved');
    } catch (err) {
      next(err);
    }
  },

  async upsertNumberSequence(req, res, next) {
    try {
      const data = await AdmissionCampaignService.upsertNumberSequence(req.body, getActor(req));
      return ApiResponse.success(res, data, 'Admission number format saved');
    } catch (err) {
      next(err);
    }
  },

  async updateSettings(req, res, next) {
    try {
      const data = await AdmissionCampaignService.updateSettings(req.body, getActor(req));
      return ApiResponse.success(res, data, 'Admission settings updated');
    } catch (err) {
      next(err);
    }
  },

  // -------- Applications & Review Workflow --------
  async submitApplication(req, res, next) {
    try {
      const data = await AdmissionLifecycleService.submitApplication(req.body, req.user ? getActor(req) : null);
      return ApiResponse.created(res, data, 'Application submitted successfully');
    } catch (err) {
      next(err);
    }
  },

  async listApplications(req, res, next) {
    try {
      const data = await AdmissionLifecycleService.listApplications({
        status: req.query.status,
        verificationStatus: req.query.verificationStatus,
        campaignId: req.query.campaignId,
        academicYearId: req.query.academicYearId,
        branchId: req.query.branchId,
        sectionId: req.query.sectionId,
        includeArchived: req.query.includeArchived === 'true',
        search: req.query.search,
        sortBy: req.query.sortBy,
        sortDir: req.query.sortDir,
        page: req.query.page,
        limit: req.query.limit,
      });
      return ApiResponse.success(res, data, 'Admission applications loaded');
    } catch (err) {
      next(err);
    }
  },

  async getApplicationDetail(req, res, next) {
    try {
      const data = await AdmissionLifecycleService.getApplicationDetail(req.params.id, getActor(req));
      return ApiResponse.success(res, data, 'Application dossier loaded');
    } catch (err) {
      next(err);
    }
  },

  applyDecision(action) {
    return async (req, res, next) => {
      try {
        const data = await AdmissionLifecycleService.applyDecision(req.params.id, action, req.body || {}, getActor(req));
        return ApiResponse.success(res, data, `Application updated: ${action}`);
      } catch (err) {
        next(err);
      }
    };
  },

  // -------- Documents --------
  async uploadDocument(req, res, next) {
    try {
      const data = await AdmissionLifecycleService.uploadApplicationDocument(
        req.params.id,
        req.body,
        req.user ? getActor(req) : null
      );
      return ApiResponse.created(res, data, 'Document uploaded for verification');
    } catch (err) {
      next(err);
    }
  },

  async getSignedDocumentDownload(req, res, next) {
    try {
      const data = await AdmissionLifecycleService.getSignedDocumentDownload(req.params.docId);
      return ApiResponse.success(res, data, 'Signed private download token generated');
    } catch (err) {
      next(err);
    }
  },

  async verifyDocument(req, res, next) {
    try {
      const data = await AdmissionLifecycleService.verifyDocument(req.params.docId, req.body, getActor(req));
      return ApiResponse.success(res, data, `Document marked ${req.body.verificationStatus}`);
    } catch (err) {
      next(err);
    }
  },

  // -------- Interviews --------
  async scheduleInterview(req, res, next) {
    try {
      const data = await AdmissionLifecycleService.scheduleInterview(req.params.id, req.body, getActor(req));
      return ApiResponse.created(res, data, 'Interview scheduled successfully');
    } catch (err) {
      next(err);
    }
  },

  async listInterviews(req, res, next) {
    try {
      const data = await AdmissionLifecycleService.listInterviews(req.query);
      return ApiResponse.success(res, data, 'Interviews list loaded');
    } catch (err) {
      next(err);
    }
  },

  async updateInterview(req, res, next) {
    try {
      const data = await AdmissionLifecycleService.updateInterview(req.params.id, req.body, getActor(req));
      return ApiResponse.success(res, data, 'Interview updated');
    } catch (err) {
      next(err);
    }
  },

  // -------- Atomic Enrollment --------
  async enrollStudent(req, res, next) {
    try {
      const data = await AdmissionEnrollmentService.confirmAndEnrollStudent(req.params.id, req.body, getActor(req));
      return ApiResponse.created(res, data, `Student enrolled cleanly (${data.admissionNumber})`);
    } catch (err) {
      next(err);
    }
  },

  async listEnrollments(req, res, next) {
    try {
      const data = await AdmissionEnrollmentService.listEnrollments(req.query);
      return ApiResponse.success(res, data, 'Admission enrollments loaded');
    } catch (err) {
      next(err);
    }
  },

  // -------- Payments --------
  async listPayments(req, res, next) {
    try {
      const data = await AdmissionEnrollmentService.listAdmissionPayments(req.query);
      return ApiResponse.success(res, data, 'Admission payment records loaded');
    } catch (err) {
      next(err);
    }
  },

  async createPaymentOrder(req, res, next) {
    try {
      const data = await AdmissionEnrollmentService.createPaymentOrder(req.body, req.user ? getActor(req) : null);
      return ApiResponse.created(res, data, 'Payment order initialized');
    } catch (err) {
      next(err);
    }
  },

  async verifyPayment(req, res, next) {
    try {
      const data = await AdmissionEnrollmentService.verifyPayment(req.body, req.user ? getActor(req) : null);
      return ApiResponse.success(res, data, 'Payment status updated');
    } catch (err) {
      next(err);
    }
  },

  // -------- Public OTP Tracking --------
  async requestTrackingOtp(req, res, next) {
    try {
      const data = await AdmissionLifecycleService.requestTrackingOtp(req.body);
      return ApiResponse.success(res, data, 'Verification OTP dispatched');
    } catch (err) {
      next(err);
    }
  },

  async verifyTrackingOtp(req, res, next) {
    try {
      const data = await AdmissionLifecycleService.verifyTrackingOtp(req.body);
      return ApiResponse.success(res, data, 'Tracking session verified');
    } catch (err) {
      next(err);
    }
  },

  async getTrackingStatus(req, res, next) {
    try {
      const token = req.headers['x-tracking-token'] || req.query.token;
      const data = await AdmissionLifecycleService.getPublicStatusByToken(token);
      return ApiResponse.success(res, data, 'Public application status retrieved');
    } catch (err) {
      next(err);
    }
  },

  // -------- Notifications & Reports --------
  async listNotifications(req, res, next) {
    try {
      const data = await AdmissionLifecycleService.listNotifications(req.query);
      return ApiResponse.success(res, data, 'Admission notifications loaded');
    } catch (err) {
      next(err);
    }
  },

  async retryNotification(req, res, next) {
    try {
      const data = await AdmissionLifecycleService.retryNotification(req.params.id, getActor(req));
      return ApiResponse.success(res, data, 'Notification delivery retried');
    } catch (err) {
      next(err);
    }
  },

  async getReports(req, res, next) {
    try {
      const data = await AdmissionLifecycleService.getReports(req.query);
      return ApiResponse.success(res, data, 'Admission report generated');
    } catch (err) {
      next(err);
    }
  },
};
