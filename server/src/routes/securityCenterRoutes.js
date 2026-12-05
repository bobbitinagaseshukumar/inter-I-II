import { Router } from 'express';
import { z } from 'zod';
import { ROLES } from '../config/roles.js';
import { authenticateToken, authorizeRole } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validate.js';
import { SecurityCenterController } from '../controllers/securityCenterController.js';

const wrapBody = (schema) => validateRequest(z.object({ body: schema }));
const requireExecutive = [authenticateToken, authorizeRole(ROLES.CHAIRMAN, ROLES.SUPER_ADMIN)];

const createIncidentSchema = z.object({
  title: z.string().min(3).max(220),
  incident_type: z.enum([
    'account_compromise',
    'suspicious_login',
    'unauthorized_access',
    'data_exposure',
    'malware_detection',
    'integration_credential_leak',
    'suspicious_file_upload',
    'database_security_issue',
    'backup_failure',
    'application_vulnerability',
  ]),
  severity: z.enum(['informational', 'low', 'medium', 'high', 'critical']).optional(),
  description: z.string().min(3),
  affected_module: z.string().max(80).nullable().optional(),
  affected_user_id: z.string().uuid().nullable().optional(),
  evidence_summary: z.string().max(1000).optional(),
});

const containmentSchema = z.object({
  actionType: z.enum([
    'revoke_sessions',
    'lock_account',
    'disable_integration',
    'pause_unsafe_jobs',
    'restrict_file_access',
    'notify_admins',
  ]),
  targetId: z.string().max(140).nullable().optional(),
  reason: z.string().max(500).optional(),
  confirmed: z.boolean(),
});

// 1. Authenticated User Self-Service Security (`/api/v1/security/me`)
export const userSecurityRouter = Router();
userSecurityRouter.use(authenticateToken);
userSecurityRouter.get('/sessions', SecurityCenterController.listMySessions);
userSecurityRouter.post('/sessions/:id/revoke', SecurityCenterController.revokeSession);
userSecurityRouter.post('/mfa/totp/enroll', SecurityCenterController.enrollMyTotp);
userSecurityRouter.post('/mfa/totp/verify', SecurityCenterController.verifyMyTotp);
userSecurityRouter.post('/mfa/recovery-codes', SecurityCenterController.generateMyRecoveryCodes);

// 2. Chairman & Security Admin Command Center (`/api/v1/admin/security`)
export const adminSecurityRouter = Router();
adminSecurityRouter.use(...requireExecutive);

adminSecurityRouter.get('/overview', SecurityCenterController.getOverview);
adminSecurityRouter.get('/events', SecurityCenterController.listEvents);
adminSecurityRouter.get('/reports', SecurityCenterController.getReportsSummary);

// Policies
adminSecurityRouter.get('/policies', SecurityCenterController.listPolicies);
adminSecurityRouter.put('/policies/:id', SecurityCenterController.updatePolicy);
adminSecurityRouter.get('/policies/:id/history', SecurityCenterController.getPolicyHistory);

// MFA Directory & Admin Reset
adminSecurityRouter.get('/mfa', SecurityCenterController.getMfaOverview);
adminSecurityRouter.post('/users/:userId/mfa-reset', SecurityCenterController.resetUserMfa);

// Sessions & Devices
adminSecurityRouter.get('/sessions', SecurityCenterController.listSessions);
adminSecurityRouter.post('/sessions/:id/revoke', SecurityCenterController.revokeSession);
adminSecurityRouter.post('/users/:id/revoke-all-sessions', SecurityCenterController.revokeAllUserSessions);

// RBAC Security Audit
adminSecurityRouter.get('/rbac-audit', SecurityCenterController.getRbacAudit);

// Data Protection, Access Monitoring, Retention & Export Governance
adminSecurityRouter.get('/classifications', SecurityCenterController.listClassifications);
adminSecurityRouter.put('/classifications/:id', SecurityCenterController.updateClassification);
adminSecurityRouter.get('/data-access', SecurityCenterController.listAccessEvents);
adminSecurityRouter.get('/governance', SecurityCenterController.getGovernanceAndExports);
adminSecurityRouter.post('/retention/run', SecurityCenterController.runRetentionCleanup);

// Security Incidents & Containment Actions
adminSecurityRouter.get('/incidents', SecurityCenterController.listIncidents);
adminSecurityRouter.post('/incidents', wrapBody(createIncidentSchema), SecurityCenterController.createIncident);
adminSecurityRouter.get('/incidents/:id', SecurityCenterController.getIncident);
adminSecurityRouter.put('/incidents/:id', SecurityCenterController.updateIncident);
adminSecurityRouter.post('/incidents/:id/actions', wrapBody(containmentSchema), SecurityCenterController.executeIncidentAction);

// Vulnerabilities & Dependency Security
adminSecurityRouter.get('/vulnerabilities', SecurityCenterController.listVulnerabilities);
adminSecurityRouter.post('/vulnerabilities/scan', SecurityCenterController.scanVulnerabilities);
adminSecurityRouter.post('/vulnerabilities/:id/remediation', SecurityCenterController.updateVulnerability);

// Backups, Verification, Isolated Restore Tests & Disaster Recovery
adminSecurityRouter.get('/backups', SecurityCenterController.getBackupsOverview);
adminSecurityRouter.post('/backups/checkpoint', SecurityCenterController.createBackupCheckpoint);
adminSecurityRouter.post('/backups/:id/verify', SecurityCenterController.verifyBackup);
adminSecurityRouter.get('/restore-tests', SecurityCenterController.getBackupsOverview);
adminSecurityRouter.post('/restore-tests', SecurityCenterController.runRestoreTest);
adminSecurityRouter.put('/disaster-recovery/:id', SecurityCenterController.updateDrPlan);

// Audit Chain Integrity & Configuration History
adminSecurityRouter.get('/audit-chain', SecurityCenterController.verifyAuditChain);
