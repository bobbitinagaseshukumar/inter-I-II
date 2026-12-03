import { Router } from 'express';
import { SystemAdminController } from '../controllers/systemAdminController.js';
import { authenticateToken, authorizeRole, requirePermission } from '../middleware/auth.js';
import { ROLES } from '../config/roles.js';

const router = Router();
router.use(authenticateToken);

// Self permission lookup
router.get('/my-permissions', SystemAdminController.getMyPermissions);

// Overview
router.get('/overview', requirePermission('system.overview.view'), SystemAdminController.getOverview);

// Complete User Management & Governed Export
router.get('/users', requirePermission('users.view'), SystemAdminController.listUsers);
router.post('/users', requirePermission('users.create'), SystemAdminController.createUser);
router.patch('/users/:id/status', requirePermission('users.update'), SystemAdminController.updateUserStatus);
router.get('/users/export', requirePermission('users.export'), SystemAdminController.exportUsers);

// Roles & Granular Permissions
router.get('/roles', requirePermission('roles.view'), SystemAdminController.listRoles);
router.post('/roles', requirePermission('roles.manage'), SystemAdminController.createRole);
router.get('/permissions', requirePermission('roles.view'), SystemAdminController.listPermissions);
router.get('/roles/:id/permissions', requirePermission('roles.view'), SystemAdminController.getRolePermissions);
router.put('/roles/:id/permissions', requirePermission('roles.manage'), SystemAdminController.updateRolePermissions);
router.post('/roles/compare', requirePermission('roles.view'), SystemAdminController.compareRoles);

// Scope-Aware & Temporary Role Assignments
router.get('/role-assignments', requirePermission('roles.view'), SystemAdminController.listRoleAssignments);
router.post('/role-assignments', requirePermission('role_assignments.manage'), SystemAdminController.createRoleAssignment);
router.delete('/role-assignments/:id', requirePermission('role_assignments.manage'), SystemAdminController.revokeRoleAssignment);

// User Invitations & Onboarding
router.get('/invitations', requirePermission('invitations.manage', 'users.view'), SystemAdminController.listInvitations);
router.post('/invitations', requirePermission('invitations.manage'), SystemAdminController.createInvitation);
router.post('/invitations/:id/cancel', requirePermission('invitations.manage'), SystemAdminController.cancelInvitation);

// Sessions & Login Security Activity
router.get('/sessions', requirePermission('sessions.view'), SystemAdminController.listSessions);
router.post('/sessions/:id/revoke', requirePermission('sessions.revoke'), SystemAdminController.revokeSession);
router.get('/login-activity', requirePermission('sessions.view'), SystemAdminController.listLoginActivity);

// Institution Profile & Branding
router.get('/institution-profile', requirePermission('settings.institution.manage', 'system.overview.view'), SystemAdminController.getInstitutionProfile);
router.put('/institution-profile', requirePermission('settings.institution.manage'), SystemAdminController.updateInstitutionProfile);
router.post('/institution-profile/restore/:versionId', requirePermission('settings.institution.manage'), SystemAdminController.restoreProfileVersion);
router.put('/branding', requirePermission('settings.institution.manage'), SystemAdminController.updateBranding);

// System Settings & Preferences
router.get('/settings', requirePermission('system.overview.view', 'settings.general.manage'), SystemAdminController.listSettings);
router.put('/settings/:key', requirePermission('settings.general.manage', 'settings.security.manage'), SystemAdminController.updateSetting);

// Academic & Organization Structure Summaries
router.get('/academic-config', requirePermission('system.overview.view', 'settings.general.manage'), SystemAdminController.getAcademicConfig);
router.get('/organization', requirePermission('system.overview.view', 'users.view'), SystemAdminController.getOrganization);

// Atomic Identifier Numbering
router.get('/sequences', requirePermission('sequences.manage', 'system.overview.view'), SystemAdminController.listSequences);
router.put('/sequences/:key', requirePermission('sequences.manage'), SystemAdminController.updateSequence);
router.post('/sequences/:key/next', requirePermission('sequences.manage'), SystemAdminController.generateNextSequence);

// Integrations, Storage, Biometric & Module Feature Flags
router.get('/integrations', requirePermission('integrations.view', 'integrations.manage'), SystemAdminController.listIntegrations);
router.put('/integrations/:key', requirePermission('integrations.manage'), SystemAdminController.updateIntegration);
router.post('/integrations/:key/test', requirePermission('integrations.test', 'integrations.manage'), SystemAdminController.testIntegration);
router.post('/integrations/email/send-test', requirePermission('integrations.test', 'integrations.manage'), SystemAdminController.sendTestEmail);
router.get('/storage-summary', requirePermission('integrations.view', 'system.overview.view'), SystemAdminController.getStorageSummary);
router.get('/biometric-devices', requirePermission('integrations.view', 'system.overview.view'), SystemAdminController.getBiometricSummary);

router.get('/features', requirePermission('system.overview.view', 'features.manage'), SystemAdminController.listFeatures);
router.patch('/features/:moduleKey', requirePermission('features.manage'), SystemAdminController.toggleFeature);

// Data Governance, Backups, Audit & System Health
router.get('/data-governance', requirePermission('data_governance.view', 'data_governance.manage'), SystemAdminController.listDataGovernance);
router.put('/data-governance/policies/:id', requirePermission('data_governance.manage'), SystemAdminController.updateGovernancePolicy);
router.get('/backup-recovery', authorizeRole(ROLES.CHAIRMAN, ROLES.SUPER_ADMIN), SystemAdminController.getBackupRecovery);
router.get('/configuration-history', requirePermission('audit_logs.view'), SystemAdminController.listConfigHistory);
router.get('/audit-logs', requirePermission('audit_logs.view'), SystemAdminController.listAuditLogs);
router.get('/system-health', authorizeRole(ROLES.CHAIRMAN, ROLES.SUPER_ADMIN, ROLES.PRINCIPAL), SystemAdminController.getSystemHealth);

export default router;
