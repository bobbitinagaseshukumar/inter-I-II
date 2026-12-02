import { Router } from 'express';
import { z } from 'zod';
import { ROLES } from '../config/roles.js';
import { LeaveV2Controller } from '../controllers/leave/leaveControllerV2.js';
import { authenticateToken, authorizeRole } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validate.js';
import { enforceIdempotency } from '../middleware/idempotency.js';
import {
  leaveTypeSchema,
  leavePolicySchema,
  applyLeaveSchema,
  leaveDecisionSchema,
  balanceAdjustmentSchema,
  permissionRequestSchema,
  onDutyRequestSchema,
  cancellationRequestSchema,
  extensionRequestSchema,
  holidayV2Schema,
  leaveSettingsSchema,
} from '../validators/leave.schemas.js';

const router = Router();
const wrapBody = (schema) => validateRequest(z.object({ body: schema }));

const requireExecutive = [authenticateToken, authorizeRole(ROLES.CHAIRMAN, ROLES.SUPER_ADMIN, ROLES.PRINCIPAL)];
const requireChairman = [authenticateToken, authorizeRole(ROLES.CHAIRMAN, ROLES.SUPER_ADMIN)];
const requireAllAuthenticated = [authenticateToken];

// Metadata & Dashboard
router.get('/v2/reference-options', ...requireAllAuthenticated, LeaveV2Controller.getReferenceOptions);
router.get('/v2/overview', ...requireExecutive, LeaveV2Controller.getOverview);

// Leave Types, Policies & Settings
router.post('/v2/types', ...requireExecutive, wrapBody(leaveTypeSchema), LeaveV2Controller.saveLeaveType);
router.post('/v2/policies', ...requireChairman, wrapBody(leavePolicySchema), LeaveV2Controller.updatePolicy);
router.put('/v2/settings', ...requireChairman, wrapBody(leaveSettingsSchema), LeaveV2Controller.updateSettings);

// Balances (Restricted to Eligible Employees + Executive + Accountant summary)
router.get('/v2/balances', authenticateToken, authorizeRole(ROLES.CHAIRMAN, ROLES.SUPER_ADMIN, ROLES.PRINCIPAL, ROLES.FACULTY, ROLES.ADMIN_STAFF, ROLES.ACCOUNTANT, ROLES.LIBRARIAN, ROLES.ADMISSION_STAFF), LeaveV2Controller.listBalances);
router.post('/v2/balances/adjust', ...requireExecutive, wrapBody(balanceAdjustmentSchema), LeaveV2Controller.recordBalanceAdjustment);

// Unified Leave Applications & Approval Queue
router.get('/v2/requests', ...requireAllAuthenticated, LeaveV2Controller.listLeaves);
router.post('/v2/requests', ...requireAllAuthenticated, enforceIdempotency(), wrapBody(applyLeaveSchema), LeaveV2Controller.applyLeave);
router.post('/v2/requests/:sourceTable/:leaveId/decision', authenticateToken, authorizeRole(ROLES.CHAIRMAN, ROLES.SUPER_ADMIN, ROLES.PRINCIPAL, ROLES.FACULTY), wrapBody(leaveDecisionSchema), LeaveV2Controller.decideLeave);

// Short-Duration Permission Requests
router.get('/v2/permissions', ...requireAllAuthenticated, LeaveV2Controller.listPermissions);
router.post('/v2/permissions', ...requireAllAuthenticated, enforceIdempotency(), wrapBody(permissionRequestSchema), LeaveV2Controller.submitPermission);
router.post('/v2/permissions/:permId/decision', ...requireExecutive, wrapBody(leaveDecisionSchema), LeaveV2Controller.decidePermission);

// On-Duty (OD) Requests
router.get('/v2/on-duty', ...requireAllAuthenticated, LeaveV2Controller.listOnDuty);
router.post('/v2/on-duty', ...requireAllAuthenticated, enforceIdempotency(), wrapBody(onDutyRequestSchema), LeaveV2Controller.submitOnDuty);
router.post('/v2/on-duty/:odId/decision', ...requireExecutive, wrapBody(leaveDecisionSchema), LeaveV2Controller.decideOnDuty);

// Cancellations & Extensions
router.get('/v2/cancellations-extensions', ...requireAllAuthenticated, LeaveV2Controller.listCancellationsAndExtensions);
router.post('/v2/cancellations', ...requireAllAuthenticated, wrapBody(cancellationRequestSchema), LeaveV2Controller.submitCancellation);
router.post('/v2/cancellations/:cxlId/decision', ...requireExecutive, wrapBody(leaveDecisionSchema), LeaveV2Controller.decideCancellation);
router.post('/v2/extensions', ...requireAllAuthenticated, wrapBody(extensionRequestSchema), LeaveV2Controller.submitExtension);
router.post('/v2/extensions/:extId/decision', ...requireExecutive, wrapBody(leaveDecisionSchema), LeaveV2Controller.decideExtension);

// Holiday Management & Unified Calendar
router.get('/v2/holidays', ...requireAllAuthenticated, LeaveV2Controller.listHolidays);
router.post('/v2/holidays', ...requireExecutive, wrapBody(holidayV2Schema), LeaveV2Controller.createHoliday);
router.post('/v2/holidays/:holidayId/cancel', ...requireExecutive, LeaveV2Controller.cancelHoliday);
router.get('/v2/calendar', ...requireAllAuthenticated, LeaveV2Controller.getCalendar);

// Reports, Notifications & Audit History
router.get('/v2/reports', authenticateToken, authorizeRole(ROLES.CHAIRMAN, ROLES.SUPER_ADMIN, ROLES.PRINCIPAL, ROLES.ACCOUNTANT, ROLES.FACULTY), LeaveV2Controller.getReports);
router.get('/v2/notifications', ...requireExecutive, LeaveV2Controller.listNotifications);
router.get('/v2/activity', ...requireExecutive, LeaveV2Controller.listActivity);

export default router;
