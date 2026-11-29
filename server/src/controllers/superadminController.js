import { SuperadminService } from '../services/superadmin.service.js';
import { ApiResponse } from '../utils/apiResponse.js';

export class SuperadminController {
  // 1. Dashboard metrics
  static async getDashboardOverview(req, res, next) {
    try {
      const data = await SuperadminService.getDashboardOverview();
      return res.status(200).json(new ApiResponse(200, data, 'Superadmin metrics loaded successfully.'));
    } catch (err) {
      next(err);
    }
  }

  // 2. User Accounts Management
  static async listAccounts(req, res, next) {
    try {
      const result = await SuperadminService.listAccounts(req.query);
      return res.status(200).json(new ApiResponse(200, result, 'User accounts loaded.'));
    } catch (err) {
      next(err);
    }
  }

  static async lockAccount(req, res, next) {
    try {
      const result = await SuperadminService.lockAccount(req.params.id, {
        reason: req.body.reason,
        actor: req.user,
      });
      return res.status(200).json(new ApiResponse(200, result, result.message));
    } catch (err) {
      next(err);
    }
  }

  static async unlockAccount(req, res, next) {
    try {
      const result = await SuperadminService.unlockAccount(req.params.id, {
        actor: req.user,
      });
      return res.status(200).json(new ApiResponse(200, result, result.message));
    } catch (err) {
      next(err);
    }
  }

  static async suspendAccount(req, res, next) {
    try {
      const result = await SuperadminService.suspendAccount(req.params.id, {
        reason: req.body.reason,
        actor: req.user,
      });
      return res.status(200).json(new ApiResponse(200, result, result.message));
    } catch (err) {
      next(err);
    }
  }

  static async reactivateAccount(req, res, next) {
    try {
      const result = await SuperadminService.reactivateAccount(req.params.id, {
        actor: req.user,
      });
      return res.status(200).json(new ApiResponse(200, result, result.message));
    } catch (err) {
      next(err);
    }
  }

  static async sendPasswordReset(req, res, next) {
    try {
      const result = await SuperadminService.sendPasswordReset(req.params.id, {
        actor: req.user,
        ipAddress: req.ip,
      });
      return res.status(200).json(new ApiResponse(200, result, result.message));
    } catch (err) {
      next(err);
    }
  }

  static async forcePasswordReset(req, res, next) {
    try {
      const result = await SuperadminService.forcePasswordReset(req.params.id, {
        actor: req.user,
      });
      return res.status(200).json(new ApiResponse(200, result, result.message));
    } catch (err) {
      next(err);
    }
  }

  static async revokeSessions(req, res, next) {
    try {
      const result = await SuperadminService.revokeSessions(req.params.id, {
        actor: req.user,
      });
      return res.status(200).json(new ApiResponse(200, result, result.message));
    } catch (err) {
      next(err);
    }
  }

  static async changeUserEmail(req, res, next) {
    try {
      const result = await SuperadminService.changeUserEmail(req.params.id, {
        newEmail: req.body.newEmail,
        adminReason: req.body.adminReason,
        actor: req.user,
      });
      return res.status(200).json(new ApiResponse(200, result, result.message));
    } catch (err) {
      next(err);
    }
  }

  // 3. College Website Settings
  static async getCollegeSettings(req, res, next) {
    try {
      const data = await SuperadminService.getCollegeSettings();
      return res.status(200).json(new ApiResponse(200, data, 'College settings fetched successfully.'));
    } catch (err) {
      next(err);
    }
  }

  static async updateCollegeSettings(req, res, next) {
    try {
      const result = await SuperadminService.updateCollegeSettings(req.body, {
        actor: req.user,
        ipAddress: req.ip,
      });
      return res.status(200).json(new ApiResponse(200, result.data, result.message));
    } catch (err) {
      next(err);
    }
  }

  // 4. Reviews Moderation
  static async listReviews(req, res, next) {
    try {
      const data = await SuperadminService.listReviews(req.query);
      return res.status(200).json(new ApiResponse(200, data, 'Reviews list fetched successfully.'));
    } catch (err) {
      next(err);
    }
  }

  static async moderateReview(req, res, next) {
    try {
      const result = await SuperadminService.moderateReview(req.params.id, {
        action: req.body.action,
        adminResponse: req.body.adminResponse,
        actor: req.user,
      });
      return res.status(200).json(new ApiResponse(200, result, result.message));
    } catch (err) {
      next(err);
    }
  }

  static async submitReview(req, res, next) {
    try {
      const data = await SuperadminService.submitReview(req.body);
      return res.status(201).json(new ApiResponse(201, data, 'Review submitted successfully and sent for moderation.'));
    } catch (err) {
      next(err);
    }
  }

  // 5. Audit Logs
  static async getAuditLogs(req, res, next) {
    try {
      const data = await SuperadminService.getAuditLogs(req.query);
      return res.status(200).json(new ApiResponse(200, data, 'Audit logs retrieved.'));
    } catch (err) {
      next(err);
    }
  }
}

export default SuperadminController;
