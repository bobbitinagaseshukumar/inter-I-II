import { ApiResponse } from '../utils/apiResponse.js';
import { ControlCenterKpiService } from '../services/controlCenterKpi.service.js';
import { ControlCenterGovService } from '../services/controlCenterGov.service.js';

export class ControlCenterController {
  static async getKpiCatalog(req, res, next) {
    try {
      const data = await ControlCenterKpiService.getKpiCatalog(req.user.role);
      return ApiResponse.success(res, data, 'KPI catalog loaded');
    } catch (err) {
      next(err);
    }
  }

  static async getDashboard(req, res, next) {
    try {
      const data = await ControlCenterKpiService.computeDashboard(req.params.dashboardKey, req.user, req.query);
      return ApiResponse.success(res, data, 'Control Center dashboard computed');
    } catch (err) {
      next(err);
    }
  }

  static async getAnalytics(req, res, next) {
    try {
      const data = await ControlCenterKpiService.getAnalyticsSeries(req.user, req.query);
      return ApiResponse.success(res, data, 'Analytics series computed');
    } catch (err) {
      next(err);
    }
  }

  static async compareEntities(req, res, next) {
    try {
      const data = await ControlCenterKpiService.compareEntities(req.user, req.query);
      return ApiResponse.success(res, data, 'Comparative analysis computed');
    } catch (err) {
      next(err);
    }
  }

  static async getPreferences(req, res, next) {
    try {
      const data = await ControlCenterKpiService.getWidgetPreferences(req.params.dashboardKey, req.user);
      return ApiResponse.success(res, data, 'Widget preferences retrieved');
    } catch (err) {
      next(err);
    }
  }

  static async savePreferences(req, res, next) {
    try {
      const data = await ControlCenterKpiService.saveWidgetPreferences(req.params.dashboardKey, req.user, req.body);
      return ApiResponse.success(res, data, 'Widget preferences saved');
    } catch (err) {
      next(err);
    }
  }

  static async listApprovals(req, res, next) {
    try {
      const data = await ControlCenterGovService.listPendingApprovals(req.user, req.query);
      return ApiResponse.success(res, data, 'Pending approvals loaded');
    } catch (err) {
      next(err);
    }
  }

  static async executeApproval(req, res, next) {
    try {
      const data = await ControlCenterGovService.executeApprovalAction(
        req.params.category,
        req.params.entityId,
        req.body,
        req.user,
        req.ip
      );
      return ApiResponse.success(res, data, 'Approval decision recorded cleanly');
    } catch (err) {
      next(err);
    }
  }

  static async listAlerts(req, res, next) {
    try {
      const data = await ControlCenterGovService.listAlerts(req.user, req.query);
      return ApiResponse.success(res, data, 'Institutional alerts synchronized');
    } catch (err) {
      next(err);
    }
  }

  static async updateAlertStatus(req, res, next) {
    try {
      const data = await ControlCenterGovService.updateAlertStatus(req.params.alertId, req.body, req.user, req.ip);
      return ApiResponse.success(res, data, 'Alert status updated');
    } catch (err) {
      next(err);
    }
  }

  static async getReportsCatalog(req, res, next) {
    try {
      const data = ControlCenterGovService.getReportCatalog(req.user.role);
      return ApiResponse.success(res, data, 'Report catalog loaded');
    } catch (err) {
      next(err);
    }
  }

  static async generateReport(req, res, next) {
    try {
      const format = req.query.format || req.body?.format || 'json';
      const result = await ControlCenterGovService.generateReport(
        req.params.category,
        { ...req.query, ...(req.body || {}) },
        format,
        req.user,
        req.ip
      );
      if (result.format === 'csv') {
        res.set('Content-Type', 'text/csv; charset=utf-8');
        res.set('Content-Disposition', `attachment; filename="${result.filename}"`);
        return res.status(200).send(result.csv);
      }
      return ApiResponse.success(res, result, 'Executive report generated');
    } catch (err) {
      next(err);
    }
  }

  static async getReportHistory(req, res, next) {
    try {
      const data = await ControlCenterGovService.listReportHistory(req.user);
      return ApiResponse.success(res, data, 'Report generation history retrieved');
    } catch (err) {
      next(err);
    }
  }

  static async listAuditLogs(req, res, next) {
    try {
      const data = await ControlCenterGovService.listAuditLogs(req.user, req.query);
      return ApiResponse.success(res, data, 'Centralized audit logs retrieved');
    } catch (err) {
      next(err);
    }
  }

  static async getSystemHealth(req, res, next) {
    try {
      const data = await ControlCenterGovService.getSystemHealth(req.user);
      return ApiResponse.success(res, data, 'System health verified');
    } catch (err) {
      next(err);
    }
  }
}
