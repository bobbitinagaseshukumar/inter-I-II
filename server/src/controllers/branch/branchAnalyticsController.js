import { ApiResponse } from '../../utils/apiResponse.js';
import { BranchAnalyticsService } from '../../services/branch/branchAnalytics.service.js';

export const BranchAnalyticsController = {
  async getStudentSummary(req, res, next) {
    try {
      const data = await BranchAnalyticsService.getStudentSummary({
        branchId: req.params.id || req.query.branchId || null,
        academicYearId: req.query.academicYearId || null,
        sectionId: req.query.sectionId || null,
        search: req.query.search || '',
        page: req.query.page,
        limit: req.query.limit,
      });
      return ApiResponse.success(res, data, 'Branch student summary retrieved');
    } catch (err) {
      next(err);
    }
  },

  async getAttendanceSummary(req, res, next) {
    try {
      const data = await BranchAnalyticsService.getAttendanceSummary({
        branchId: req.params.id || req.query.branchId || null,
        academicYearId: req.query.academicYearId || null,
      });
      return ApiResponse.success(res, data, 'Branch attendance summary retrieved');
    } catch (err) {
      next(err);
    }
  },

  async getExaminationSummary(req, res, next) {
    try {
      const data = await BranchAnalyticsService.getExaminationSummary({
        branchId: req.params.id || req.query.branchId || null,
        academicYearId: req.query.academicYearId || null,
      });
      return ApiResponse.success(res, data, 'Branch examination summary retrieved');
    } catch (err) {
      next(err);
    }
  },

  async getFeeOverview(req, res, next) {
    try {
      const data = await BranchAnalyticsService.getFeeOverview({
        branchId: req.params.id || req.query.branchId || null,
        academicYearId: req.query.academicYearId || null,
      });
      return ApiResponse.success(res, data, 'Branch fee overview retrieved');
    } catch (err) {
      next(err);
    }
  },

  async compareBranches(req, res, next) {
    try {
      const rawIds = req.query.branchIds ? String(req.query.branchIds).split(',').filter(Boolean) : [];
      const data = await BranchAnalyticsService.compareBranches({
        branchIds: rawIds,
        academicYearId: req.query.academicYearId || null,
      });
      return ApiResponse.success(res, data, 'Branch comparison data retrieved');
    } catch (err) {
      next(err);
    }
  },
};
