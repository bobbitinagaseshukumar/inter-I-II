import {
  SecurityOverviewService,
  SecurityPolicyService,
  MfaSecurityService,
  SessionSecurityService,
  PermissionAuditService,
  DataProtectionService,
} from '../services/security/securityOps.service.js';
import {
  SecurityIncidentService,
  VulnerabilityManagementService,
  BackupRecoveryService,
} from '../services/security/securityIncidentsBackup.service.js';
import { SystemAdminConfigService } from '../services/admin/systemAdminConfig.service.js';
import { SystemAdminGovService } from '../services/admin/systemAdminGov.service.js';

const getMeta = (req) => ({
  ipAddress: req.ip,
  userAgent: req.headers['user-agent'],
  requestId: req.id,
});

export const SecurityCenterController = {
  // ---- Overview & Events ----
  async getOverview(req, res, next) {
    try {
      const data = await SecurityOverviewService.getOverview(req.query);
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async listEvents(req, res, next) {
    try {
      const data = await SecurityOverviewService.listSecurityEvents(req.query);
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async getReportsSummary(req, res, next) {
    try {
      const [overview, rbac, accessEvents, auditChain, backupState] = await Promise.all([
        SecurityOverviewService.getOverview(req.query),
        PermissionAuditService.runRbacSecurityAudit(),
        DataProtectionService.listAccessEvents({ limit: 50 }),
        BackupRecoveryService.verifyAuditHashChain(),
        BackupRecoveryService.getBackupStatusAndHistory(),
      ]);
      res.json({
        success: true,
        data: {
          overview,
          rbac,
          recentAccessEvents: accessEvents,
          auditChain,
          backupSummary: backupState.providerStatus,
          lastVerifiedBackup: overview.lastVerifiedBackup,
          lastSuccessfulRestoreTest: overview.lastSuccessfulRestoreTest,
        },
      });
    } catch (err) {
      next(err);
    }
  },

  // ---- Policies ----
  async listPolicies(req, res, next) {
    try {
      const data = await SecurityPolicyService.listPolicies();
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async updatePolicy(req, res, next) {
    try {
      const data = await SecurityPolicyService.updatePolicy(req.params.id, req.body || {}, req.user, getMeta(req));
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async getPolicyHistory(req, res, next) {
    try {
      const data = await SecurityPolicyService.getPolicyHistory(req.params.id);
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  // ---- MFA & Self-Service ----
  async getMfaOverview(req, res, next) {
    try {
      const data = await MfaSecurityService.getMfaOverview();
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async enrollMyTotp(req, res, next) {
    try {
      const data = await MfaSecurityService.beginTotpEnrollment(req.user.id, req.user, getMeta(req));
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async verifyMyTotp(req, res, next) {
    try {
      const data = await MfaSecurityService.verifyTotpEnrollment(req.user.id, req.body?.code, req.user, getMeta(req));
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async generateMyRecoveryCodes(req, res, next) {
    try {
      const data = await MfaSecurityService.generateRecoveryCodes(req.user.id, req.user, getMeta(req));
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async resetUserMfa(req, res, next) {
    try {
      const data = await MfaSecurityService.resetUserMfa(req.params.userId, req.user, getMeta(req));
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  // ---- Sessions & Devices ----
  async listSessions(req, res, next) {
    try {
      const data = await SessionSecurityService.listSessions(req.query);
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async listMySessions(req, res, next) {
    try {
      const data = await SessionSecurityService.listSessions({ userId: req.user.id });
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async revokeSession(req, res, next) {
    try {
      const data = await SessionSecurityService.revokeSession(req.params.id, req.user, getMeta(req));
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async revokeAllUserSessions(req, res, next) {
    try {
      const data = await SessionSecurityService.revokeAllSessionsForUser(req.params.id, req.user, getMeta(req));
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  // ---- RBAC Permission Audit ----
  async getRbacAudit(req, res, next) {
    try {
      const data = await PermissionAuditService.runRbacSecurityAudit();
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  // ---- Data Classification, Access Monitoring & Retention ----
  async listClassifications(req, res, next) {
    try {
      const data = await DataProtectionService.listClassifications();
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async updateClassification(req, res, next) {
    try {
      const data = await DataProtectionService.updateClassification(req.params.id, req.body || {}, req.user, getMeta(req));
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async listAccessEvents(req, res, next) {
    try {
      const data = await DataProtectionService.listAccessEvents(req.query);
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async runRetentionCleanup(req, res, next) {
    try {
      const dryRun = req.body?.dryRun !== false;
      const data = await DataProtectionService.runSafeRetentionCleanup({ dryRun, actor: req.user, meta: getMeta(req) });
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async getGovernanceAndExports(req, res, next) {
    try {
      const data = await SystemAdminConfigService.listDataGovernance();
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  // ---- Incidents & Response ----
  async listIncidents(req, res, next) {
    try {
      const data = await SecurityIncidentService.listIncidents(req.query);
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async getIncident(req, res, next) {
    try {
      const data = await SecurityIncidentService.getIncidentDetail(req.params.id);
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async createIncident(req, res, next) {
    try {
      const data = await SecurityIncidentService.createIncident(req.body || {}, req.user, getMeta(req));
      res.status(201).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async updateIncident(req, res, next) {
    try {
      const data = await SecurityIncidentService.updateIncident(req.params.id, req.body || {}, req.user, getMeta(req));
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async executeIncidentAction(req, res, next) {
    try {
      const data = await SecurityIncidentService.executeContainmentAction(req.params.id, req.body || {}, req.user, getMeta(req));
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  // ---- Vulnerability & Dependency Inventory ----
  async listVulnerabilities(req, res, next) {
    try {
      const [findings, inventory] = await Promise.all([
        VulnerabilityManagementService.listFindings(req.query),
        VulnerabilityManagementService.getDependencyInventory(),
      ]);
      res.json({ success: true, data: { findings, inventory } });
    } catch (err) {
      next(err);
    }
  },

  async scanVulnerabilities(req, res, next) {
    try {
      const data = await VulnerabilityManagementService.runLiveSecurityScan(req.user, getMeta(req));
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async updateVulnerability(req, res, next) {
    try {
      const data = await VulnerabilityManagementService.updateRemediation(req.params.id, req.body || {}, req.user, getMeta(req));
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  // ---- Backups, Verification, Isolated Restore Tests & DR ----
  async getBackupsOverview(req, res, next) {
    try {
      const data = await BackupRecoveryService.getBackupStatusAndHistory();
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async createBackupCheckpoint(req, res, next) {
    try {
      const data = await BackupRecoveryService.createMetadataBackupCheckpoint(req.body || {}, req.user, getMeta(req));
      res.status(201).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async verifyBackup(req, res, next) {
    try {
      const data = await BackupRecoveryService.verifyBackup(req.params.id, req.user, getMeta(req));
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async runRestoreTest(req, res, next) {
    try {
      const data = await BackupRecoveryService.executeIsolatedRestoreTest(req.body || {}, req.user, getMeta(req));
      res.status(201).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async updateDrPlan(req, res, next) {
    try {
      const data = await BackupRecoveryService.updateDisasterRecoveryPlan(req.params.id, req.body || {}, req.user, getMeta(req));
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async verifyAuditChain(req, res, next) {
    try {
      const [chain, logs, configHistory] = await Promise.all([
        BackupRecoveryService.verifyAuditHashChain(),
        SystemAdminConfigService.listAuditLogs(req.query),
        SystemAdminConfigService.listConfigHistory(req.query),
      ]);
      res.json({ success: true, data: { chain, logs, configHistory } });
    } catch (err) {
      next(err);
    }
  },
};
