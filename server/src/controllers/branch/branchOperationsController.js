import { ApiResponse } from '../../utils/apiResponse.js';
import { BranchOperationsService } from '../../services/branch/branchOperations.service.js';

const getActor = (req) => ({
  id: req.user?.id || null,
  name: req.user?.name || req.user?.username || req.user?.email || 'Chairman',
  email: req.user?.email || null,
  role: req.user?.role || 'chairman',
});

export const BranchOperationsController = {
  async listYearConfigurations(req, res, next) {
    try {
      const data = await BranchOperationsService.listYearConfigurations({
        branchId: req.params.id || req.query.branchId || null,
        academicYearId: req.query.academicYearId || null,
      });
      return ApiResponse.success(res, data, 'Branch year configurations retrieved');
    } catch (err) {
      next(err);
    }
  },

  async upsertYearConfiguration(req, res, next) {
    try {
      const data = await BranchOperationsService.upsertYearConfiguration(req.params.id, req.body, getActor(req));
      return ApiResponse.success(res, data, 'Branch year configuration saved');
    } catch (err) {
      next(err);
    }
  },

  async listAdmissionAvailability(req, res, next) {
    try {
      const data = await BranchOperationsService.listAdmissionAvailability({
        academicYearId: req.query.academicYearId,
      });
      return ApiResponse.success(res, data, 'Branch admission availability retrieved');
    } catch (err) {
      next(err);
    }
  },

  async toggleAdmissionAvailability(req, res, next) {
    try {
      const data = await BranchOperationsService.toggleAdmissionAvailability(req.params.id, req.body, getActor(req));
      return ApiResponse.success(res, data, 'Branch admission availability updated');
    } catch (err) {
      next(err);
    }
  },

  async listBranchSubjects(req, res, next) {
    try {
      const data = await BranchOperationsService.listBranchSubjects(req.params.id || req.query.branchId || null, {
        academicYearId: req.query.academicYearId,
      });
      return ApiResponse.success(res, data, 'Branch subjects retrieved');
    } catch (err) {
      next(err);
    }
  },

  async assignSubject(req, res, next) {
    try {
      const data = await BranchOperationsService.assignSubjectToBranch(req.params.id, req.body, getActor(req));
      return ApiResponse.created(res, data, 'Subject assigned to branch');
    } catch (err) {
      next(err);
    }
  },

  async removeSubject(req, res, next) {
    try {
      const data = await BranchOperationsService.removeBranchSubject(req.params.mappingId, getActor(req));
      return ApiResponse.success(res, data, 'Subject mapping removed');
    } catch (err) {
      next(err);
    }
  },

  async listBranchSections(req, res, next) {
    try {
      const data = await BranchOperationsService.listBranchSections(req.params.id || req.query.branchId || null, {
        academicYearId: req.query.academicYearId,
      });
      return ApiResponse.success(res, data, 'Branch sections retrieved');
    } catch (err) {
      next(err);
    }
  },

  async upsertBranchSection(req, res, next) {
    try {
      const data = await BranchOperationsService.upsertBranchSection(req.params.id, req.body, getActor(req));
      return ApiResponse.success(res, data, 'Branch section saved');
    } catch (err) {
      next(err);
    }
  },

  async transferSectionStudents(req, res, next) {
    try {
      const data = await BranchOperationsService.transferSectionStudents(req.params.id, req.body, getActor(req));
      return ApiResponse.success(res, data, 'Section students transferred safely');
    } catch (err) {
      next(err);
    }
  },

  async listBranchFaculty(req, res, next) {
    try {
      const data = await BranchOperationsService.listBranchFaculty(req.params.id || req.query.branchId || null, {
        academicYearId: req.query.academicYearId,
      });
      return ApiResponse.success(res, data, 'Branch faculty assignments retrieved');
    } catch (err) {
      next(err);
    }
  },

  async assignFaculty(req, res, next) {
    try {
      const data = await BranchOperationsService.assignFacultyToBranch(req.params.id, req.body, getActor(req));
      return ApiResponse.created(res, data, 'Faculty assigned to branch');
    } catch (err) {
      next(err);
    }
  },

  async removeFacultyAssignment(req, res, next) {
    try {
      const data = await BranchOperationsService.removeFacultyAssignment(
        req.params.assignmentId,
        { reason: req.body?.reason },
        getActor(req)
      );
      return ApiResponse.success(res, data, 'Faculty assignment ended');
    } catch (err) {
      next(err);
    }
  },
};
