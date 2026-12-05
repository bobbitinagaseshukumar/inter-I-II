import { ApiResponse } from '../utils/apiResponse.js';
import { ChairmanControlService } from '../services/chairmanControl.service.js';

export class ChairmanControlController {
  static async getExecutiveOverview(req, res, next) {
    try {
      const data = await ChairmanControlService.getExecutiveOverview(req.query.academic_year_id);
      return ApiResponse.success(res, data, 'Executive overview retrieved');
    } catch (err) {
      next(err);
    }
  }

  // Students
  static async createFullStudent(req, res, next) {
    try {
      const data = await ChairmanControlService.createFullStudent(req.body, req.user);
      return ApiResponse.created(res, data, 'Student enrolled and account provisioned');
    } catch (err) {
      next(err);
    }
  }

  static async getStudentFullDossier(req, res, next) {
    try {
      const data = await ChairmanControlService.getStudentFullDossier(req.params.id);
      return ApiResponse.success(res, data, 'Student full dossier retrieved');
    } catch (err) {
      next(err);
    }
  }

  // Faculty & Staff
  static async listFacultyAndStaff(req, res, next) {
    try {
      const data = await ChairmanControlService.listFacultyAndStaff(req.query);
      return ApiResponse.success(res, data, 'Faculty directory retrieved');
    } catch (err) {
      next(err);
    }
  }

  static async createFacultyMember(req, res, next) {
    try {
      const data = await ChairmanControlService.createFacultyMember(req.body, req.user);
      return ApiResponse.created(res, data, 'Faculty member added and account created');
    } catch (err) {
      next(err);
    }
  }

  // Accountants
  static async listAccountants(req, res, next) {
    try {
      const data = await ChairmanControlService.listAccountants();
      return ApiResponse.success(res, data, 'Accountant profiles and activity loaded');
    } catch (err) {
      next(err);
    }
  }

  static async createAccountant(req, res, next) {
    try {
      const data = await ChairmanControlService.createAccountant(req.body, req.user);
      return ApiResponse.created(res, data, 'Accountant account created');
    } catch (err) {
      next(err);
    }
  }

  // Campaigns
  static async updateAdmissionCampaign(req, res, next) {
    try {
      const data = await ChairmanControlService.updateAdmissionCampaign(req.params.id, req.body, req.user);
      return ApiResponse.success(res, data, 'Admission campaign updated');
    } catch (err) {
      next(err);
    }
  }

  // Official Emails
  static async listEmailLogs(req, res, next) {
    try {
      const data = await ChairmanControlService.listEmailLogs();
      return ApiResponse.success(res, data, 'Email logs loaded');
    } catch (err) {
      next(err);
    }
  }

  static async sendOfficialEmail(req, res, next) {
    try {
      const data = await ChairmanControlService.sendOfficialEmail(req.body, req.user);
      return ApiResponse.created(res, data, `Email processed (${data.status})`);
    } catch (err) {
      next(err);
    }
  }

  static async retryEmailLog(req, res, next) {
    try {
      const data = await ChairmanControlService.retryEmailLog(req.params.id, req.user);
      return ApiResponse.success(res, data, `Email retry status: ${data.status}`);
    } catch (err) {
      next(err);
    }
  }

  // Complaints
  static async listComplaints(req, res, next) {
    try {
      const data = await ChairmanControlService.listComplaints(req.query, req.user);
      return ApiResponse.success(res, data, 'Complaints loaded');
    } catch (err) {
      next(err);
    }
  }

  static async createComplaint(req, res, next) {
    try {
      const data = await ChairmanControlService.createComplaint(req.body, req.user);
      return ApiResponse.created(res, data, 'Complaint / request submitted');
    } catch (err) {
      next(err);
    }
  }

  static async updateComplaint(req, res, next) {
    try {
      const data = await ChairmanControlService.updateComplaint(req.params.id, req.body, req.user);
      return ApiResponse.success(res, data, 'Complaint updated');
    } catch (err) {
      next(err);
    }
  }

  // Toppers
  static async listToppers(req, res, next) {
    try {
      const includeUnpublished = req.query.include_unpublished !== 'false';
      const data = await ChairmanControlService.listToppers({ includeUnpublished });
      return ApiResponse.success(res, data, 'Toppers loaded');
    } catch (err) {
      next(err);
    }
  }

  static async createTopper(req, res, next) {
    try {
      const data = await ChairmanControlService.createTopper(req.body, req.user);
      return ApiResponse.created(res, data, 'Topper added');
    } catch (err) {
      next(err);
    }
  }

  static async updateTopper(req, res, next) {
    try {
      const data = await ChairmanControlService.updateTopper(req.params.id, req.body);
      return ApiResponse.success(res, data, 'Topper updated');
    } catch (err) {
      next(err);
    }
  }

  // Media Library
  static async listMediaAssets(req, res, next) {
    try {
      const data = await ChairmanControlService.listMediaAssets(req.query);
      return ApiResponse.success(res, data, 'Media assets loaded');
    } catch (err) {
      next(err);
    }
  }

  static async createMediaAsset(req, res, next) {
    try {
      const data = await ChairmanControlService.createMediaAsset(req.body, req.user);
      return ApiResponse.created(res, data, 'Media asset saved');
    } catch (err) {
      next(err);
    }
  }

  static async updateMediaAsset(req, res, next) {
    try {
      const data = await ChairmanControlService.updateMediaAsset(req.params.id, req.body);
      return ApiResponse.success(res, data, 'Media asset updated');
    } catch (err) {
      next(err);
    }
  }

  static async deleteMediaAsset(req, res, next) {
    try {
      const data = await ChairmanControlService.deleteMediaAsset(req.params.id, req.user);
      return ApiResponse.success(res, data, 'Media asset removed');
    } catch (err) {
      next(err);
    }
  }

  // Role Permissions & Reports
  static async getRolePermissions(req, res, next) {
    try {
      const data = await ChairmanControlService.getRolePermissions();
      return ApiResponse.success(res, data, 'Role permissions matrix retrieved');
    } catch (err) {
      next(err);
    }
  }

  static async upsertRolePermission(req, res, next) {
    try {
      const data = await ChairmanControlService.upsertRolePermission(req.body, req.user);
      return ApiResponse.success(res, data, 'Role permission updated');
    } catch (err) {
      next(err);
    }
  }

  static async generateExecutiveReport(req, res, next) {
    try {
      const data = await ChairmanControlService.generateExecutiveReport(req.params.type);
      return ApiResponse.success(res, data, 'Executive report generated');
    } catch (err) {
      next(err);
    }
  }

  // Custom Dynamic Modules
  static async listCustomModules(req, res, next) {
    try {
      const data = await ChairmanControlService.listCustomModules(req.user?.role || 'chairman');
      return ApiResponse.success(res, data, 'Custom modules retrieved');
    } catch (err) {
      next(err);
    }
  }

  static async createCustomModule(req, res, next) {
    try {
      const data = await ChairmanControlService.createCustomModule(req.body, req.user);
      return ApiResponse.created(res, data, 'Custom module created');
    } catch (err) {
      next(err);
    }
  }

  static async addCustomModuleField(req, res, next) {
    try {
      const data = await ChairmanControlService.addCustomModuleField(req.params.moduleId, req.body, req.user);
      return ApiResponse.created(res, data, 'Custom field added');
    } catch (err) {
      next(err);
    }
  }

  static async listCustomModuleRecords(req, res, next) {
    try {
      const data = await ChairmanControlService.listCustomModuleRecords(
        req.params.slug,
        req.query.include_archived === 'true',
        req.user
      );
      return ApiResponse.success(res, data, 'Custom module records loaded');
    } catch (err) {
      next(err);
    }
  }

  static async createCustomModuleRecord(req, res, next) {
    try {
      const data = await ChairmanControlService.createCustomModuleRecord(req.params.slug, req.body, req.user);
      return ApiResponse.created(res, data, 'Record added');
    } catch (err) {
      next(err);
    }
  }

  static async updateCustomModuleRecord(req, res, next) {
    try {
      const data = await ChairmanControlService.updateCustomModuleRecord(req.params.recordId, req.body, req.user);
      return ApiResponse.success(res, data, 'Record updated');
    } catch (err) {
      next(err);
    }
  }
}
