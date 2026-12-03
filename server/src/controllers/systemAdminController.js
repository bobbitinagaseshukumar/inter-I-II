import { ApiResponse } from '../utils/apiResponse.js';
import { getEffectivePermissionsForUser } from '../middleware/auth.js';
import { SystemAdminGovService } from '../services/admin/systemAdminGov.service.js';
import { SystemAdminConfigService } from '../services/admin/systemAdminConfig.service.js';

export const SystemAdminController = {
  async getMyPermissions(req, res, next) {
    try {
      const permissions = await getEffectivePermissionsForUser(req.user);
      return ApiResponse.success(res, { role: req.user.role, permissions }, 'Effective permissions loaded');
    } catch (err) { next(err); }
  },

  async getOverview(req, res, next) {
    try {
      return ApiResponse.success(res, await SystemAdminGovService.getSystemOverview(req.query), 'System overview loaded');
    } catch (err) { next(err); }
  },

  // Users
  async listUsers(req, res, next) {
    try {
      return ApiResponse.success(res, await SystemAdminGovService.listUsers(req.query), 'Users loaded');
    } catch (err) { next(err); }
  },
  async createUser(req, res, next) {
    try {
      return ApiResponse.created(res, await SystemAdminGovService.createUser(req.body, req.user, req.ip), 'User account provisioned');
    } catch (err) { next(err); }
  },
  async updateUserStatus(req, res, next) {
    try {
      return ApiResponse.success(res, await SystemAdminGovService.updateUserStatus(req.params.id, req.body, req.user, req.ip), 'User account status updated');
    } catch (err) { next(err); }
  },
  async exportUsers(req, res, next) {
    try {
      const rows = await SystemAdminConfigService.exportGovernedUsers(req.user, req.query, req.ip);
      return ApiResponse.success(res, { count: rows.length, rows }, 'Governed users export generated');
    } catch (err) { next(err); }
  },

  // Roles & Granular Permissions
  async listRoles(req, res, next) {
    try {
      return ApiResponse.success(res, await SystemAdminGovService.listRoles(), 'Roles loaded');
    } catch (err) { next(err); }
  },
  async createRole(req, res, next) {
    try {
      return ApiResponse.created(res, await SystemAdminGovService.createRole(req.body, req.user, req.ip), 'Role created');
    } catch (err) { next(err); }
  },
  async listPermissions(req, res, next) {
    try {
      return ApiResponse.success(res, await SystemAdminGovService.listPermissions(), 'Permission directory loaded');
    } catch (err) { next(err); }
  },
  async getRolePermissions(req, res, next) {
    try {
      return ApiResponse.success(res, await SystemAdminGovService.getRolePermissions(req.params.id), 'Role permissions loaded');
    } catch (err) { next(err); }
  },
  async updateRolePermissions(req, res, next) {
    try {
      return ApiResponse.success(res, await SystemAdminGovService.updateRolePermissions(req.params.id, req.body.permissionKeys, req.user, req.ip), 'Role permissions updated');
    } catch (err) { next(err); }
  },
  async compareRoles(req, res, next) {
    try {
      return ApiResponse.success(res, await SystemAdminGovService.compareRoles(req.body.leftRoleId, req.body.rightRoleId), 'Role comparison loaded');
    } catch (err) { next(err); }
  },

  // Role Assignments & Scopes
  async listRoleAssignments(req, res, next) {
    try {
      return ApiResponse.success(res, await SystemAdminGovService.listRoleAssignments(req.query), 'Role assignments loaded');
    } catch (err) { next(err); }
  },
  async createRoleAssignment(req, res, next) {
    try {
      return ApiResponse.created(res, await SystemAdminGovService.createRoleAssignment(req.body, req.user, req.ip), 'Role assignment granted');
    } catch (err) { next(err); }
  },
  async revokeRoleAssignment(req, res, next) {
    try {
      return ApiResponse.success(res, await SystemAdminGovService.revokeRoleAssignment(req.params.id, req.user, req.ip), 'Role assignment revoked');
    } catch (err) { next(err); }
  },

  // Invitations & Onboarding
  async listInvitations(req, res, next) {
    try {
      return ApiResponse.success(res, await SystemAdminGovService.listInvitations(req.query), 'Invitations loaded');
    } catch (err) { next(err); }
  },
  async createInvitation(req, res, next) {
    try {
      return ApiResponse.created(res, await SystemAdminGovService.createInvitation(req.body, req.user, req.ip), 'Onboarding invitation created');
    } catch (err) { next(err); }
  },
  async cancelInvitation(req, res, next) {
    try {
      return ApiResponse.success(res, await SystemAdminGovService.cancelInvitation(req.params.id, req.user, req.ip), 'Invitation cancelled');
    } catch (err) { next(err); }
  },
  async validateInvitationPublic(req, res, next) {
    try {
      return ApiResponse.success(res, await SystemAdminGovService.validateInvitationToken(req.params.token), 'Invitation valid');
    } catch (err) { next(err); }
  },
  async acceptInvitationPublic(req, res, next) {
    try {
      return ApiResponse.success(res, await SystemAdminGovService.acceptInvitationToken(req.params.token, req.body, req.ip), 'Account activated cleanly');
    } catch (err) { next(err); }
  },

  // Sessions & Security Events
  async listSessions(req, res, next) {
    try {
      return ApiResponse.success(res, await SystemAdminGovService.listActiveSessions(), 'Sessions loaded');
    } catch (err) { next(err); }
  },
  async revokeSession(req, res, next) {
    try {
      return ApiResponse.success(res, await SystemAdminGovService.revokeSingleSession(req.params.id, req.user, req.ip), 'Session revoked');
    } catch (err) { next(err); }
  },
  async listLoginActivity(req, res, next) {
    try {
      return ApiResponse.success(res, await SystemAdminGovService.listLoginActivity(req.query), 'Login activity loaded');
    } catch (err) { next(err); }
  },

  // Institution Profile, Settings & Branding
  async getInstitutionProfile(req, res, next) {
    try {
      return ApiResponse.success(res, await SystemAdminConfigService.getInstitutionProfile(), 'Institutional profile loaded');
    } catch (err) { next(err); }
  },
  async updateInstitutionProfile(req, res, next) {
    try {
      return ApiResponse.success(res, await SystemAdminConfigService.updateInstitutionProfile(req.body, req.user, req.ip), 'Institutional profile saved');
    } catch (err) { next(err); }
  },
  async restoreProfileVersion(req, res, next) {
    try {
      return ApiResponse.success(res, await SystemAdminConfigService.restoreProfileVersion(req.params.versionId, req.user, req.ip), 'Profile version restored');
    } catch (err) { next(err); }
  },
  async listSettings(req, res, next) {
    try {
      return ApiResponse.success(res, await SystemAdminConfigService.listSystemSettings(req.query), 'System settings loaded');
    } catch (err) { next(err); }
  },
  async updateSetting(req, res, next) {
    try {
      return ApiResponse.success(res, await SystemAdminConfigService.updateSystemSetting(req.params.key, req.body, req.user, req.ip), 'System setting updated');
    } catch (err) { next(err); }
  },
  async updateBranding(req, res, next) {
    try {
      return ApiResponse.success(res, await SystemAdminConfigService.updateBranding(req.body, req.user, req.ip), 'Branding updated');
    } catch (err) { next(err); }
  },

  // Academic, Organization & Sequences
  async getAcademicConfig(req, res, next) {
    try {
      return ApiResponse.success(res, await SystemAdminConfigService.getAcademicConfigSummary(), 'Academic configuration summary loaded');
    } catch (err) { next(err); }
  },
  async getOrganization(req, res, next) {
    try {
      return ApiResponse.success(res, await SystemAdminConfigService.getOrganizationSummary(), 'Organization hierarchy loaded');
    } catch (err) { next(err); }
  },
  async listSequences(req, res, next) {
    try {
      return ApiResponse.success(res, await SystemAdminConfigService.listSequences(), 'Identifier sequences loaded');
    } catch (err) { next(err); }
  },
  async updateSequence(req, res, next) {
    try {
      return ApiResponse.success(res, await SystemAdminConfigService.updateSequenceConfig(req.params.key, req.body, req.user, req.ip), 'Sequence configuration updated');
    } catch (err) { next(err); }
  },
  async generateNextSequence(req, res, next) {
    try {
      return ApiResponse.created(res, await SystemAdminConfigService.generateNextSequenceId(req.params.key, { branchCode: req.body?.branchCode, actor: req.user, ip: req.ip }), 'Atomic sequence generated');
    } catch (err) { next(err); }
  },

  // Integrations, Storage, Biometric & Features
  async listIntegrations(req, res, next) {
    try {
      return ApiResponse.success(res, await SystemAdminConfigService.listIntegrations(), 'Integrations loaded');
    } catch (err) { next(err); }
  },
  async updateIntegration(req, res, next) {
    try {
      return ApiResponse.success(res, await SystemAdminConfigService.updateIntegration(req.params.key, req.body, req.user, req.ip), 'Integration configuration saved');
    } catch (err) { next(err); }
  },
  async testIntegration(req, res, next) {
    try {
      return ApiResponse.success(res, await SystemAdminConfigService.testIntegrationConnection(req.params.key, req.user, req.ip), 'Live connectivity diagnostic completed');
    } catch (err) { next(err); }
  },
  async sendTestEmail(req, res, next) {
    try {
      return ApiResponse.success(res, await SystemAdminConfigService.sendTestEmail(req.body.email, req.user, req.ip), 'Diagnostic email dispatch attempted');
    } catch (err) { next(err); }
  },
  async getStorageSummary(req, res, next) {
    try {
      return ApiResponse.success(res, await SystemAdminConfigService.getStorageSummary(), 'Storage summary loaded');
    } catch (err) { next(err); }
  },
  async getBiometricSummary(req, res, next) {
    try {
      return ApiResponse.success(res, await SystemAdminConfigService.getBiometricDevicesSummary(), 'Biometric devices loaded');
    } catch (err) { next(err); }
  },
  async listFeatures(req, res, next) {
    try {
      return ApiResponse.success(res, await SystemAdminConfigService.listFeatureFlags(), 'Module feature flags loaded');
    } catch (err) { next(err); }
  },
  async toggleFeature(req, res, next) {
    try {
      return ApiResponse.success(res, await SystemAdminConfigService.toggleFeatureFlag(req.params.moduleKey, req.body, req.user, req.ip), 'Module feature status processed');
    } catch (err) { next(err); }
  },

  // Governance, Backups, Audit & Health
  async listDataGovernance(req, res, next) {
    try {
      return ApiResponse.success(res, await SystemAdminConfigService.listDataGovernance(), 'Data governance loaded');
    } catch (err) { next(err); }
  },
  async updateGovernancePolicy(req, res, next) {
    try {
      return ApiResponse.success(res, await SystemAdminConfigService.updateGovernancePolicy(req.params.id, req.body, req.user, req.ip), 'Governance policy updated');
    } catch (err) { next(err); }
  },
  async getBackupRecovery(req, res, next) {
    try {
      return ApiResponse.success(res, await SystemAdminConfigService.getBackupAndRecoveryStatus(), 'Backup and recovery status loaded');
    } catch (err) { next(err); }
  },
  async listConfigHistory(req, res, next) {
    try {
      return ApiResponse.success(res, await SystemAdminConfigService.listConfigHistory(req.query), 'Configuration change history loaded');
    } catch (err) { next(err); }
  },
  async listAuditLogs(req, res, next) {
    try {
      return ApiResponse.success(res, await SystemAdminConfigService.listAuditLogs(req.query), 'Administrative audit logs loaded');
    } catch (err) { next(err); }
  },
  async getSystemHealth(req, res, next) {
    try {
      return ApiResponse.success(res, await SystemAdminConfigService.getSystemHealthDiagnostics(), 'System health diagnostics loaded');
    } catch (err) { next(err); }
  },
};
