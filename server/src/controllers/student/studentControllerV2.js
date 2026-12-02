import { ApiResponse } from '../../utils/apiResponse.js';
import { ApiError } from '../../utils/apiError.js';
import { StudentMasterService, assertActorCanAccessStudent } from '../../services/student/studentMaster.service.js';
import { StudentLifecycleService } from '../../services/student/studentLifecycle.service.js';
import { StudentServicesModule } from '../../services/student/studentServices.service.js';

const getActor = (req) => ({
  id: req.user?.id || null,
  name: req.user?.name || req.user?.username || req.user?.email || 'Admin',
  email: req.user?.email || null,
  role: req.user?.role || 'chairman',
});

export const StudentV2Controller = {
  // Overview & Directory
  async getOverview(req, res, next) {
    try {
      const data = await StudentMasterService.getOverviewDashboard(req.query);
      return ApiResponse.success(res, data, 'Student overview dashboard loaded');
    } catch (err) {
      next(err);
    }
  },

  async listStudents(req, res, next) {
    try {
      const data = await StudentMasterService.listStudentsDirectory(req.query, getActor(req));
      return ApiResponse.success(res, data, 'Student directory retrieved');
    } catch (err) {
      next(err);
    }
  },

  async searchParents(req, res, next) {
    try {
      const data = await StudentMasterService.searchParents(req.query.search || '');
      return ApiResponse.success(res, data, 'Parents directory queried');
    } catch (err) {
      next(err);
    }
  },

  async registerStudent(req, res, next) {
    try {
      const data = await StudentMasterService.registerStudentWizard(req.body, getActor(req));
      return ApiResponse.created(res, data, 'Student registered cleanly into canonical database');
    } catch (err) {
      next(err);
    }
  },

  // Profile & Tabs
  async getProfileOverview(req, res, next) {
    try {
      const data = await StudentMasterService.getStudentProfileOverview(req.params.studentId, getActor(req));
      return ApiResponse.success(res, data, 'Student profile retrieved');
    } catch (err) {
      next(err);
    }
  },

  async updateProfile(req, res, next) {
    try {
      const data = await StudentMasterService.updateStudentProfile(req.params.studentId, req.body, getActor(req));
      return ApiResponse.success(res, data, 'Student profile updated');
    } catch (err) {
      next(err);
    }
  },

  async getTabParents(req, res, next) {
    try {
      const data = await StudentMasterService.getStudentTabParents(req.params.studentId, getActor(req));
      return ApiResponse.success(res, data, 'Student parents loaded');
    } catch (err) {
      next(err);
    }
  },

  async linkParent(req, res, next) {
    try {
      const data = await StudentMasterService.linkParentToStudent(req.params.studentId, req.body, getActor(req));
      return ApiResponse.created(res, data, 'Parent linked to student without duplication');
    } catch (err) {
      next(err);
    }
  },

  async getTabAcademics(req, res, next) {
    try {
      const data = await StudentMasterService.getStudentTabAcademics(req.params.studentId, getActor(req));
      return ApiResponse.success(res, data, 'Academic enrollment history loaded');
    } catch (err) {
      next(err);
    }
  },

  async addEnrollment(req, res, next) {
    try {
      const data = await StudentMasterService.addAcademicEnrollment(req.params.studentId, req.body, getActor(req));
      return ApiResponse.created(res, data, 'Academic enrollment added');
    } catch (err) {
      next(err);
    }
  },

  async getTabAttendance(req, res, next) {
    try {
      const data = await StudentMasterService.getStudentTabAttendance(req.params.studentId, getActor(req));
      return ApiResponse.success(res, data, 'Student attendance integration loaded');
    } catch (err) {
      next(err);
    }
  },

  async getTabExams(req, res, next) {
    try {
      const data = await StudentMasterService.getStudentTabExams(req.params.studentId, getActor(req));
      return ApiResponse.success(res, data, 'Student examination marks loaded');
    } catch (err) {
      next(err);
    }
  },

  async getTabFees(req, res, next) {
    try {
      const data = await StudentMasterService.getStudentTabFees(req.params.studentId, getActor(req));
      return ApiResponse.success(res, data, 'Student fee account loaded');
    } catch (err) {
      next(err);
    }
  },

  async getTabActivity(req, res, next) {
    try {
      const data = await StudentMasterService.getStudentTabActivity(req.params.studentId, getActor(req));
      return ApiResponse.success(res, data, 'Student activity logs loaded');
    } catch (err) {
      next(err);
    }
  },

  // Promotion, Transfers, Status, Reports, Global Activity
  async getPromotionPolicy(req, res, next) {
    try {
      const data = await StudentLifecycleService.getPromotionPolicy();
      return ApiResponse.success(res, data, 'Promotion policy loaded');
    } catch (err) {
      next(err);
    }
  },

  async previewPromotion(req, res, next) {
    try {
      const data = await StudentLifecycleService.previewPromotion(req.body);
      return ApiResponse.success(res, data, 'Promotion eligibility preview ready');
    } catch (err) {
      next(err);
    }
  },

  async executePromotion(req, res, next) {
    try {
      const data = await StudentLifecycleService.executePromotion(req.body, getActor(req));
      return ApiResponse.success(res, data, 'Student promotion batch executed safely');
    } catch (err) {
      next(err);
    }
  },

  async listTransfers(req, res, next) {
    try {
      const data = await StudentLifecycleService.listTransfers(req.query);
      return ApiResponse.success(res, data, 'Student transfers loaded');
    } catch (err) {
      next(err);
    }
  },

  async createTransfer(req, res, next) {
    try {
      const data = await StudentLifecycleService.createTransferRequest(req.body, getActor(req));
      return ApiResponse.created(res, data, data.executed ? 'Student transfer executed' : 'Transfer request submitted');
    } catch (err) {
      next(err);
    }
  },

  async approveTransfer(req, res, next) {
    try {
      const data = await StudentLifecycleService.reviewTransferRequest(req.params.requestId, 'approved', req.body, getActor(req));
      return ApiResponse.success(res, data, 'Transfer approved and executed');
    } catch (err) {
      next(err);
    }
  },

  async rejectTransfer(req, res, next) {
    try {
      const data = await StudentLifecycleService.reviewTransferRequest(req.params.requestId, 'rejected', req.body, getActor(req));
      return ApiResponse.success(res, data, 'Transfer request rejected');
    } catch (err) {
      next(err);
    }
  },

  async updateStatus(req, res, next) {
    try {
      const data = await StudentLifecycleService.updateStudentStatus(req.params.studentId, req.body, getActor(req));
      return ApiResponse.success(res, data, `Student status changed to ${data.newStatus}`);
    } catch (err) {
      next(err);
    }
  },

  async getReports(req, res, next) {
    try {
      const data = await StudentLifecycleService.generateReport(req.query.type, req.query);
      return ApiResponse.success(res, data, 'Report generated from live DB');
    } catch (err) {
      next(err);
    }
  },

  async getGlobalActivity(req, res, next) {
    try {
      const data = await StudentLifecycleService.listGlobalActivity(req.query);
      return ApiResponse.success(res, data, 'Student activity logs loaded');
    } catch (err) {
      next(err);
    }
  },

  // Documents, ID Cards, Accounts, Import/Export, Custom Fields
  async listDocuments(req, res, next) {
    try {
      const actor = getActor(req);
      const targetStudentId = req.params.studentId || req.query.studentId;
      if (targetStudentId) {
        await assertActorCanAccessStudent(actor, targetStudentId);
      } else if (['student', 'parent'].includes(String(actor.role || '').toLowerCase())) {
        throw ApiError.forbidden('Students and parents must query only their own verified student documents');
      }
      const data = await StudentServicesModule.listDocuments({ ...req.query, studentId: targetStudentId });
      return ApiResponse.success(res, data, 'Student documents retrieved');
    } catch (err) {
      next(err);
    }
  },

  async uploadDocument(req, res, next) {
    try {
      const actor = getActor(req);
      await assertActorCanAccessStudent(actor, req.params.studentId);
      const data = await StudentServicesModule.uploadDocument(req.params.studentId, req.body, actor);
      return ApiResponse.created(res, data, 'Private student document metadata stored');
    } catch (err) {
      next(err);
    }
  },

  async verifyDocument(req, res, next) {
    try {
      const data = await StudentServicesModule.verifyDocument(req.params.documentId, req.body, getActor(req));
      return ApiResponse.success(res, data, 'Document verification status updated');
    } catch (err) {
      next(err);
    }
  },

  async getSignedDocumentDownload(req, res, next) {
    try {
      const data = await StudentServicesModule.getSignedDocumentDownload(req.params.documentId, getActor(req));
      return ApiResponse.success(res, data, 'Short-lived download link issued');
    } catch (err) {
      next(err);
    }
  },

  async listIdCards(req, res, next) {
    try {
      const data = await StudentServicesModule.listIdCards(req.query);
      return ApiResponse.success(res, data, 'Student ID cards loaded');
    } catch (err) {
      next(err);
    }
  },

  async generateIdCards(req, res, next) {
    try {
      const data = await StudentServicesModule.generateIdCards(req.body, getActor(req));
      return ApiResponse.created(res, data, 'Student ID cards generated cleanly');
    } catch (err) {
      next(err);
    }
  },

  async updateIdCardStatus(req, res, next) {
    try {
      const data = await StudentServicesModule.updateIdCardStatus(req.params.cardId, req.body, getActor(req));
      return ApiResponse.success(res, data, 'ID card status updated');
    } catch (err) {
      next(err);
    }
  },

  async verifyIdCardQr(req, res, next) {
    try {
      const data = await StudentServicesModule.verifyIdCardQrToken(req.params.token);
      return ApiResponse.success(res, data, 'QR token verified cleanly');
    } catch (err) {
      next(err);
    }
  },

  async updateIdCardTemplate(req, res, next) {
    try {
      const data = await StudentServicesModule.updateIdCardTemplate(req.body);
      return ApiResponse.success(res, data, 'ID card template settings saved');
    } catch (err) {
      next(err);
    }
  },

  async listAccounts(req, res, next) {
    try {
      const data = await StudentServicesModule.listStudentAccounts(req.query);
      return ApiResponse.success(res, data, 'Student login accounts retrieved');
    } catch (err) {
      next(err);
    }
  },

  async manageAccount(req, res, next) {
    try {
      const data = await StudentServicesModule.manageStudentAccount(req.params.studentId, req.body, getActor(req));
      return ApiResponse.success(res, data, 'Student portal account operation completed');
    } catch (err) {
      next(err);
    }
  },

  async previewImport(req, res, next) {
    try {
      const data = await StudentServicesModule.previewBulkImport(req.body.rows);
      return ApiResponse.success(res, data, 'Bulk import preview validated');
    } catch (err) {
      next(err);
    }
  },

  async executeImport(req, res, next) {
    try {
      const data = await StudentServicesModule.executeBulkImport(req.body, getActor(req));
      return ApiResponse.created(res, data, 'Bulk student import job completed');
    } catch (err) {
      next(err);
    }
  },

  async listCustomFields(req, res, next) {
    try {
      const data = await StudentServicesModule.listCustomFields();
      return ApiResponse.success(res, data, 'Student custom fields retrieved');
    } catch (err) {
      next(err);
    }
  },

  async createCustomField(req, res, next) {
    try {
      const data = await StudentServicesModule.createCustomField(req.body, getActor(req));
      return ApiResponse.created(res, data, 'Student custom field created');
    } catch (err) {
      next(err);
    }
  },

  async updateCustomField(req, res, next) {
    try {
      const data = await StudentServicesModule.updateCustomField(req.params.fieldId, req.body, getActor(req));
      return ApiResponse.success(res, data, 'Student custom field updated');
    } catch (err) {
      next(err);
    }
  },
};
