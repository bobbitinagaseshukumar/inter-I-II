import { ApiResponse } from '../../utils/apiResponse.js';
import { ApiError } from '../../utils/apiError.js';
import { BranchMasterService } from '../../services/branch/branchMaster.service.js';
import { ROLES } from '../../config/roles.js';

const getActor = (req) => ({
  id: req.user?.id || null,
  name: req.user?.name || req.user?.username || req.user?.email || 'Chairman',
  email: req.user?.email || null,
  role: req.user?.role || 'chairman',
});

export const BranchMasterController = {
  async getPublicBranches(req, res, next) {
    try {
      const result = await BranchMasterService.listBranches({
        academicYearId: req.query.academicYearId,
        search: req.query.search || '',
        publicOnly: !req.user || ![ROLES.CHAIRMAN, ROLES.SUPER_ADMIN, ROLES.PRINCIPAL, ROLES.ADMIN_STAFF].includes(req.user.role),
        limit: 100,
      });
      return ApiResponse.success(res, result.branches, 'Branches retrieved successfully');
    } catch (err) {
      next(err);
    }
  },

  async getDashboard(req, res, next) {
    try {
      const data = await BranchMasterService.getDashboard({ academicYearId: req.query.academicYearId });
      return ApiResponse.success(res, data, 'Branch management dashboard loaded');
    } catch (err) {
      next(err);
    }
  },

  async listManagedBranches(req, res, next) {
    try {
      const data = await BranchMasterService.listBranches({
        academicYearId: req.query.academicYearId,
        search: req.query.search,
        status: req.query.status,
        includeArchived: req.query.includeArchived === 'true',
        admissionOpen: req.query.admissionOpen,
        coordinatorId: req.query.coordinatorId,
        page: req.query.page,
        limit: req.query.limit,
        sortBy: req.query.sortBy,
        sortOrder: req.query.sortOrder,
      });
      return ApiResponse.success(res, data, 'Branches list retrieved');
    } catch (err) {
      next(err);
    }
  },

  async listArchives(req, res, next) {
    try {
      const data = await BranchMasterService.listArchives();
      return ApiResponse.success(res, data, 'Archived branches retrieved');
    } catch (err) {
      next(err);
    }
  },

  async getReferenceOptions(req, res, next) {
    try {
      const data = await BranchMasterService.listReferenceOptions();
      return ApiResponse.success(res, data, 'Branch reference options retrieved');
    } catch (err) {
      next(err);
    }
  },

  async createBranch(req, res, next) {
    try {
      const branch = await BranchMasterService.createBranchWizard(req.body, getActor(req));
      return ApiResponse.created(res, branch, 'Branch created successfully');
    } catch (err) {
      next(err);
    }
  },

  async getBranchOverview(req, res, next) {
    try {
      const data = await BranchMasterService.getBranchOverview(req.params.id, {
        academicYearId: req.query.academicYearId,
      });
      return ApiResponse.success(res, data, 'Branch details retrieved');
    } catch (err) {
      next(err);
    }
  },

  async updateBranch(req, res, next) {
    try {
      const branch = await BranchMasterService.updateBranch(req.params.id, req.body, getActor(req));
      return ApiResponse.success(res, branch, 'Branch updated successfully');
    } catch (err) {
      next(err);
    }
  },

  async activateBranch(req, res, next) {
    try {
      const data = await BranchMasterService.changeBranchLifecycle(req.params.id, 'ACTIVE', {
        reason: req.body?.reason,
        actor: getActor(req),
      });
      return ApiResponse.success(res, data, 'Branch activated successfully');
    } catch (err) {
      next(err);
    }
  },

  async deactivateBranch(req, res, next) {
    try {
      const data = await BranchMasterService.changeBranchLifecycle(req.params.id, 'INACTIVE', {
        reason: req.body?.reason,
        actor: getActor(req),
      });
      return ApiResponse.success(res, data, 'Branch deactivated safely (historical enrollments preserved)');
    } catch (err) {
      next(err);
    }
  },

  async archiveBranch(req, res, next) {
    try {
      const data = await BranchMasterService.changeBranchLifecycle(req.params.id, 'ARCHIVED', {
        reason: req.body?.reason,
        actor: getActor(req),
      });
      return ApiResponse.success(res, data, 'Branch archived safely');
    } catch (err) {
      next(err);
    }
  },

  async restoreBranch(req, res, next) {
    try {
      const data = await BranchMasterService.changeBranchLifecycle(req.params.id, 'RESTORE', {
        reason: req.body?.reason,
        actor: getActor(req),
      });
      return ApiResponse.success(res, data, 'Branch restored successfully');
    } catch (err) {
      next(err);
    }
  },

  async updateCapacity(req, res, next) {
    try {
      const data = await BranchMasterService.updateCapacity(req.params.id, req.body, getActor(req));
      return ApiResponse.success(res, data, 'Branch capacity updated and logged');
    } catch (err) {
      next(err);
    }
  },

  async getCapacityHistory(req, res, next) {
    try {
      const data = await BranchMasterService.getCapacityHistory(req.params.id, {
        academicYearId: req.query.academicYearId,
      });
      return ApiResponse.success(res, data, 'Branch capacity history retrieved');
    } catch (err) {
      next(err);
    }
  },

  async listCoordinators(req, res, next) {
    try {
      const data = await BranchMasterService.listCoordinators(req.params.id || null, {
        academicYearId: req.query.academicYearId,
      });
      return ApiResponse.success(res, data, 'Branch coordinators retrieved');
    } catch (err) {
      next(err);
    }
  },

  async assignCoordinator(req, res, next) {
    try {
      const data = await BranchMasterService.assignCoordinator(req.params.id, req.body, getActor(req));
      return ApiResponse.success(res, data, 'Coordinator assigned successfully');
    } catch (err) {
      next(err);
    }
  },

  async endCoordinator(req, res, next) {
    try {
      const data = await BranchMasterService.endCoordinatorAssignment(
        req.params.assignmentId,
        { reason: req.body?.reason },
        getActor(req)
      );
      return ApiResponse.success(res, data, 'Coordinator assignment ended');
    } catch (err) {
      next(err);
    }
  },

  async listCustomFields(req, res, next) {
    try {
      const data = await BranchMasterService.listCustomFields();
      return ApiResponse.success(res, data, 'Custom branch fields retrieved');
    } catch (err) {
      next(err);
    }
  },

  async createCustomField(req, res, next) {
    try {
      const data = await BranchMasterService.createCustomField(req.body, getActor(req));
      return ApiResponse.created(res, data, 'Custom branch field created');
    } catch (err) {
      next(err);
    }
  },

  async updateCustomField(req, res, next) {
    try {
      const data = await BranchMasterService.updateCustomField(req.params.fieldId, req.body, getActor(req));
      return ApiResponse.success(res, data, 'Custom branch field updated');
    } catch (err) {
      next(err);
    }
  },

  async saveCustomFieldValues(req, res, next) {
    try {
      const data = await BranchMasterService.upsertBranchCustomValues(req.params.id, req.body, getActor(req));
      return ApiResponse.success(res, data, 'Custom branch values saved');
    } catch (err) {
      next(err);
    }
  },

  async getBranchAuditLogs(req, res, next) {
    try {
      const data = await BranchMasterService.getBranchAuditLogs(req.params.id);
      return ApiResponse.success(res, data, 'Branch audit history retrieved');
    } catch (err) {
      next(err);
    }
  },
};

export { ApiError };
