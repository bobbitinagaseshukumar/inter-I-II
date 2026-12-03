import { Router } from 'express';
import { z } from 'zod';
import { ROLES } from '../config/roles.js';
import { authenticateToken, authorizeRole, optionalAuth } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validate.js';
import { NotificationSystemController } from '../controllers/notificationSystemController.js';

const wrapBody = (schema) => validateRequest(z.object({ body: schema }));

const requireExecutive = [
  authenticateToken,
  authorizeRole(ROLES.CHAIRMAN, ROLES.SUPER_ADMIN, ROLES.PRINCIPAL),
];

const requireAdminOrStaff = [
  authenticateToken,
  authorizeRole(
    ROLES.CHAIRMAN,
    ROLES.SUPER_ADMIN,
    ROLES.PRINCIPAL,
    ROLES.ADMIN_STAFF,
    ROLES.ACCOUNTANT,
    ROLES.LIBRARIAN,
    ROLES.FACULTY
  ),
];

const manualNotificationSchema = z.object({
  title: z.string().max(250).optional(),
  message: z.string().min(1).optional(),
  template_key: z.string().optional(),
  variables: z.record(z.unknown()).optional(),
  category: z.string().max(60).optional(),
  source_module: z.string().max(80).optional(),
  priority: z.enum(['low', 'normal', 'high', 'urgent']).optional(),
  channels: z.array(z.enum(['in_app', 'email', 'sms', 'push'])).optional(),
  action_url: z.string().max(500).nullable().optional(),
  scheduled_for: z.string().nullable().optional(),
  recipient_filter: z.record(z.unknown()).default({}),
  preview_only: z.boolean().optional(),
  force_critical: z.boolean().optional(),
  idempotency_key: z.string().max(180).nullable().optional(),
});

const bulkNotificationSchema = z.object({
  title: z.string().min(2).max(200),
  message: z.string().min(2),
  category: z.string().max(60).optional(),
  channels: z.array(z.enum(['in_app', 'email', 'sms', 'push'])).optional(),
  audience_filter: z.record(z.unknown()).default({}),
  scheduled_for: z.string().nullable().optional(),
  priority: z.enum(['low', 'normal', 'high', 'urgent']).optional(),
  action_url: z.string().max(500).nullable().optional(),
});

const templateSchema = z.object({
  id: z.string().uuid().optional(),
  template_key: z.string().min(2).max(100).optional(),
  name: z.string().min(2).max(180),
  category: z.string().max(60).optional(),
  channel: z.enum(['in_app', 'email', 'sms', 'all']).optional(),
  subject_template: z.string().min(1).max(300),
  body_template: z.string().min(1),
  allowed_variables: z.array(z.string()).optional(),
  language: z.string().max(20).optional(),
  status: z.enum(['draft', 'pending_approval', 'published', 'archived']).optional(),
  change_note: z.string().max(300).optional(),
});

const reminderSchema = z.object({
  title: z.string().min(2).max(200),
  source_module: z.string().min(2).max(80),
  source_entity_type: z.string().min(2).max(80),
  source_entity_id: z.string().min(1).max(120),
  recipient_user_id: z.string().uuid(),
  stop_condition: z.enum(['none', 'fee_paid', 'assignment_submitted', 'book_returned', 'leave_decided']).optional(),
  recurrence: z.enum(['once', 'daily', 'weekly']).optional(),
  channel: z.enum(['in_app', 'email', 'sms', 'push']).optional(),
  message: z.string().min(2),
  priority: z.enum(['low', 'normal', 'high', 'urgent']).optional(),
  next_run_at: z.string().optional(),
});

const workflowSchema = z.object({
  name: z.string().min(2).max(180),
  description: z.string().max(500).optional(),
  trigger_event: z.string().min(2).max(100),
  conditions_json: z.array(z.record(z.unknown())).optional(),
  actions_json: z.array(z.record(z.unknown())).min(1),
  is_active: z.boolean().optional(),
  requires_approval: z.boolean().optional(),
});

// 1. Authenticated User Notification Center (`/api/v1/notifications`)
export const userNotificationRouter = Router();
userNotificationRouter.use(authenticateToken);

userNotificationRouter.get('/unread-count', NotificationSystemController.getUnreadCount);
userNotificationRouter.get('/', NotificationSystemController.listMyNotifications);
userNotificationRouter.patch('/read-all', NotificationSystemController.markAllRead);
userNotificationRouter.patch('/:id/read', NotificationSystemController.markRead);
userNotificationRouter.patch('/:id/unread', NotificationSystemController.markUnread);
userNotificationRouter.patch('/:id/archive', NotificationSystemController.archiveMine);
userNotificationRouter.get('/preferences', NotificationSystemController.getMyPreferences);
userNotificationRouter.put('/preferences', NotificationSystemController.updateMyPreferences);

// 2. Administrative Notification Control, Automation & Scheduler (`/api/v1/admin/notifications`)
export const adminNotificationRouter = Router();

// Webhook accepts either verified webhook secret or authenticated executive
adminNotificationRouter.post('/webhooks/delivery', optionalAuth, NotificationSystemController.deliveryWebhook);

adminNotificationRouter.get('/overview', ...requireAdminOrStaff, NotificationSystemController.getOverview);
adminNotificationRouter.get('/feed', ...requireAdminOrStaff, NotificationSystemController.listAdminNotifications);
adminNotificationRouter.post('/preview-recipients', ...requireAdminOrStaff, NotificationSystemController.previewRecipients);
adminNotificationRouter.post('/send', ...requireAdminOrStaff, wrapBody(manualNotificationSchema), NotificationSystemController.createManualNotification);
adminNotificationRouter.get('/bulk', ...requireExecutive, NotificationSystemController.listBulkJobs);
adminNotificationRouter.post('/bulk', ...requireExecutive, wrapBody(bulkNotificationSchema), NotificationSystemController.createBulkNotification);

// Templates
adminNotificationRouter.get('/templates', ...requireAdminOrStaff, NotificationSystemController.listTemplates);
adminNotificationRouter.get('/templates/:id', ...requireAdminOrStaff, NotificationSystemController.getTemplate);
adminNotificationRouter.post('/templates', ...requireExecutive, wrapBody(templateSchema), NotificationSystemController.saveTemplate);
adminNotificationRouter.post('/templates/preview', ...requireAdminOrStaff, NotificationSystemController.previewTemplate);

// Delivery & Retries
adminNotificationRouter.get('/delivery-attempts', ...requireAdminOrStaff, NotificationSystemController.listDeliveryAttempts);
adminNotificationRouter.get('/delivery-reports', ...requireAdminOrStaff, NotificationSystemController.getDeliveryReports);
adminNotificationRouter.post('/delivery-attempts/:id/retry', ...requireExecutive, NotificationSystemController.retryDeliveryAttempt);

// Automated Rules
adminNotificationRouter.get('/rules', ...requireAdminOrStaff, NotificationSystemController.listRules);
adminNotificationRouter.post('/rules', ...requireExecutive, NotificationSystemController.createRule);
adminNotificationRouter.patch('/rules/:id/toggle', ...requireExecutive, NotificationSystemController.toggleRule);
adminNotificationRouter.post('/rules/:id/evaluate', ...requireExecutive, NotificationSystemController.evaluateRule);

// Source-Verified Reminders
adminNotificationRouter.get('/reminders', ...requireAdminOrStaff, NotificationSystemController.listReminders);
adminNotificationRouter.post('/reminders', ...requireAdminOrStaff, wrapBody(reminderSchema), NotificationSystemController.createReminder);
adminNotificationRouter.patch('/reminders/:id/status', ...requireExecutive, NotificationSystemController.updateReminderStatus);
adminNotificationRouter.post('/reminders/run-due', ...requireExecutive, NotificationSystemController.runDueReminders);

// Scheduled Jobs & Distributed Locking
adminNotificationRouter.get('/jobs', ...requireExecutive, NotificationSystemController.listScheduledJobs);
adminNotificationRouter.get('/jobs/executions', ...requireExecutive, NotificationSystemController.listJobExecutions);
adminNotificationRouter.patch('/jobs/:id/toggle', ...requireExecutive, NotificationSystemController.toggleJob);
adminNotificationRouter.post('/jobs/:id/run', ...requireExecutive, NotificationSystemController.runJobNow);
adminNotificationRouter.post('/jobs/executions/:executionId/retry', ...requireExecutive, NotificationSystemController.retryJobExecution);

// Workflow Automation Builder
adminNotificationRouter.get('/workflows', ...requireExecutive, NotificationSystemController.listWorkflows);
adminNotificationRouter.post('/workflows', ...requireExecutive, wrapBody(workflowSchema), NotificationSystemController.createWorkflow);
adminNotificationRouter.patch('/workflows/:id/toggle', ...requireExecutive, NotificationSystemController.toggleWorkflow);
adminNotificationRouter.post('/workflows/:id/execute', ...requireExecutive, NotificationSystemController.executeWorkflow);

// Audit History
adminNotificationRouter.get('/audit-logs', ...requireExecutive, NotificationSystemController.listAuditHistory);
