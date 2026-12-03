import {
  NotificationService,
  NotificationTemplateService,
  RecipientResolverService,
} from '../services/notifications/notificationEngine.service.js';
import {
  NotificationRuleService,
  ReminderService,
  ScheduledJobService,
  WorkflowAutomationService,
} from '../services/notifications/notificationAutomation.service.js';
import { ApiError } from '../utils/apiError.js';

const getMeta = (req) => ({
  ipAddress: req.ip,
  userAgent: req.headers['user-agent'],
  requestId: req.id,
});

export const NotificationSystemController = {
  // ---- User Notification Center Endpoints ----
  async getUnreadCount(req, res, next) {
    try {
      const unreadCount = await NotificationService.getUserUnreadCount(req.user.id);
      res.json({ success: true, data: { unreadCount } });
    } catch (err) {
      next(err);
    }
  },

  async listMyNotifications(req, res, next) {
    try {
      const { filter, category, channel, search, page, limit } = req.query;
      const data = await NotificationService.listUserNotifications(req.user.id, {
        filter,
        category,
        channel,
        search,
        page,
        limit,
      });
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async markRead(req, res, next) {
    try {
      const row = await NotificationService.markAsRead(req.user.id, req.params.id);
      const unreadCount = await NotificationService.getUserUnreadCount(req.user.id);
      res.json({ success: true, data: { notification: row, unreadCount } });
    } catch (err) {
      next(err);
    }
  },

  async markUnread(req, res, next) {
    try {
      const row = await NotificationService.markAsUnread(req.user.id, req.params.id);
      const unreadCount = await NotificationService.getUserUnreadCount(req.user.id);
      res.json({ success: true, data: { notification: row, unreadCount } });
    } catch (err) {
      next(err);
    }
  },

  async markAllRead(req, res, next) {
    try {
      const result = await NotificationService.markAllAsRead(req.user.id);
      res.json({ success: true, data: { ...result, unreadCount: 0 } });
    } catch (err) {
      next(err);
    }
  },

  async archiveMine(req, res, next) {
    try {
      const row = await NotificationService.archiveNotification(req.user.id, req.params.id);
      const unreadCount = await NotificationService.getUserUnreadCount(req.user.id);
      res.json({ success: true, data: { notification: row, unreadCount } });
    } catch (err) {
      next(err);
    }
  },

  async getMyPreferences(req, res, next) {
    try {
      const preferences = await NotificationService.getPreferences(req.user.id);
      res.json({ success: true, data: { preferences, capabilities: NotificationService.getCapabilities() } });
    } catch (err) {
      next(err);
    }
  },

  async updateMyPreferences(req, res, next) {
    try {
      const preferences = await NotificationService.updatePreferences(req.user.id, req.body || {}, req.user, getMeta(req));
      res.json({ success: true, data: { preferences } });
    } catch (err) {
      next(err);
    }
  },

  // ---- Admin Center & Telemetry ----
  async getOverview(req, res, next) {
    try {
      const overview = await NotificationService.getOverviewStats();
      res.json({ success: true, data: overview });
    } catch (err) {
      next(err);
    }
  },

  async listAdminNotifications(req, res, next) {
    try {
      const data = await NotificationService.listAdminNotifications(req.query);
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async createManualNotification(req, res, next) {
    try {
      const data = await NotificationService.createManualNotification(req.body, req.user, getMeta(req));
      res.status(201).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async previewRecipients(req, res, next) {
    try {
      const recipients = await RecipientResolverService.resolveRecipients(req.body || {}, req.user);
      res.json({
        success: true,
        data: { count: recipients.length, recipients: recipients.slice(0, 50) },
      });
    } catch (err) {
      next(err);
    }
  },

  async createBulkNotification(req, res, next) {
    try {
      const job = await NotificationService.createBulkNotification(req.body, req.user, getMeta(req));
      res.status(201).json({ success: true, data: job });
    } catch (err) {
      next(err);
    }
  },

  async listBulkJobs(req, res, next) {
    try {
      const jobs = await NotificationService.listBulkJobs();
      res.json({ success: true, data: jobs });
    } catch (err) {
      next(err);
    }
  },

  // ---- Templates & Rendering ----
  async listTemplates(req, res, next) {
    try {
      const [templates, categories] = await Promise.all([
        NotificationTemplateService.listTemplates(req.query),
        NotificationTemplateService.getCategories(),
      ]);
      res.json({ success: true, data: { templates, categories } });
    } catch (err) {
      next(err);
    }
  },

  async getTemplate(req, res, next) {
    try {
      const template = await NotificationTemplateService.getTemplateDetail(req.params.id);
      res.json({ success: true, data: template });
    } catch (err) {
      next(err);
    }
  },

  async saveTemplate(req, res, next) {
    try {
      const template = await NotificationTemplateService.createOrUpdateTemplate(req.body, req.user, getMeta(req));
      res.status(201).json({ success: true, data: template });
    } catch (err) {
      next(err);
    }
  },

  async previewTemplate(req, res, next) {
    try {
      const { template_key, subject_template, body_template, variables = {} } = req.body || {};
      let tpl;
      if (template_key) {
        tpl = await NotificationTemplateService.getTemplateDetail(template_key);
      } else {
        NotificationTemplateService.validateTemplatePlaceholders(subject_template, body_template);
        tpl = { subject_template, body_template };
      }
      const rendered = NotificationTemplateService.renderTemplate(tpl, variables);
      res.json({ success: true, data: rendered });
    } catch (err) {
      next(err);
    }
  },

  // ---- Delivery Tracking, Retry & Webhooks ----
  async listDeliveryAttempts(req, res, next) {
    try {
      const attempts = await NotificationService.listDeliveryAttempts(req.query);
      res.json({ success: true, data: attempts });
    } catch (err) {
      next(err);
    }
  },

  async getDeliveryReports(req, res, next) {
    try {
      const reports = await NotificationService.getDeliveryReports(req.query);
      res.json({ success: true, data: reports });
    } catch (err) {
      next(err);
    }
  },

  async retryDeliveryAttempt(req, res, next) {
    try {
      const result = await NotificationService.retryDeliveryAttempt(req.params.id, req.user, getMeta(req));
      res.json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  },

  async deliveryWebhook(req, res, next) {
    try {
      const expected = process.env.NOTIFICATION_WEBHOOK_SECRET || process.env.BREVO_WEBHOOK_SECRET;
      const provided = req.headers['x-webhook-secret'];
      if (!req.user && (!expected || provided !== expected)) {
        throw ApiError.forbidden('Authentication or valid webhook secret required');
      }
      const row = await NotificationService.handleDeliveryWebhook(req.body || {});
      res.json({ success: true, data: row });
    } catch (err) {
      next(err);
    }
  },

  // ---- Automated Rules ----
  async listRules(req, res, next) {
    try {
      const rules = await NotificationRuleService.listRules();
      res.json({ success: true, data: rules });
    } catch (err) {
      next(err);
    }
  },

  async createRule(req, res, next) {
    try {
      const rule = await NotificationRuleService.createRule(req.body, req.user, getMeta(req));
      res.status(201).json({ success: true, data: rule });
    } catch (err) {
      next(err);
    }
  },

  async toggleRule(req, res, next) {
    try {
      const rule = await NotificationRuleService.toggleRule(req.params.id, req.body?.is_active, req.user, getMeta(req));
      res.json({ success: true, data: rule });
    } catch (err) {
      next(err);
    }
  },

  async evaluateRule(req, res, next) {
    try {
      const result = await NotificationRuleService.evaluateRule(req.params.id, req.user, {
        bypassCooldown: Boolean(req.body?.bypassCooldown),
      });
      res.json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  },

  // ---- Source-Verified Reminders ----
  async listReminders(req, res, next) {
    try {
      const reminders = await ReminderService.listReminders(req.query);
      res.json({ success: true, data: reminders });
    } catch (err) {
      next(err);
    }
  },

  async createReminder(req, res, next) {
    try {
      const reminder = await ReminderService.createReminder(req.body, req.user, getMeta(req));
      res.status(201).json({ success: true, data: reminder });
    } catch (err) {
      next(err);
    }
  },

  async updateReminderStatus(req, res, next) {
    try {
      const reminder = await ReminderService.updateReminderStatus(req.params.id, req.body?.status, req.user, getMeta(req));
      res.json({ success: true, data: reminder });
    } catch (err) {
      next(err);
    }
  },

  async runDueReminders(req, res, next) {
    try {
      const result = await ReminderService.processDueReminders({ reminderId: req.body?.reminderId || null });
      res.json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  },

  // ---- Durable Scheduled Jobs ----
  async listScheduledJobs(req, res, next) {
    try {
      const jobs = await ScheduledJobService.listJobs();
      res.json({ success: true, data: jobs });
    } catch (err) {
      next(err);
    }
  },

  async listJobExecutions(req, res, next) {
    try {
      const executions = await ScheduledJobService.listExecutions(req.query);
      res.json({ success: true, data: executions });
    } catch (err) {
      next(err);
    }
  },

  async toggleJob(req, res, next) {
    try {
      const job = await ScheduledJobService.toggleJob(req.params.id, req.body?.is_enabled, req.user, getMeta(req));
      res.json({ success: true, data: job });
    } catch (err) {
      next(err);
    }
  },

  async runJobNow(req, res, next) {
    try {
      const result = await ScheduledJobService.claimAndRunJob(req.params.id, {
        workerId: `admin-manual-${req.user.id}`,
        force: true,
        actor: req.user,
      });
      res.json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  },

  async retryJobExecution(req, res, next) {
    try {
      const result = await ScheduledJobService.retryExecution(req.params.executionId, req.user, getMeta(req));
      res.json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  },

  // ---- Workflow Automations ----
  async listWorkflows(req, res, next) {
    try {
      const [automations, history] = await Promise.all([
        WorkflowAutomationService.listAutomations(),
        WorkflowAutomationService.listHistory(req.query),
      ]);
      res.json({ success: true, data: { automations, history } });
    } catch (err) {
      next(err);
    }
  },

  async createWorkflow(req, res, next) {
    try {
      const workflow = await WorkflowAutomationService.createAutomation(req.body, req.user, getMeta(req));
      res.status(201).json({ success: true, data: workflow });
    } catch (err) {
      next(err);
    }
  },

  async toggleWorkflow(req, res, next) {
    try {
      const workflow = await WorkflowAutomationService.toggleAutomation(req.params.id, req.body?.is_active, req.user);
      res.json({ success: true, data: workflow });
    } catch (err) {
      next(err);
    }
  },

  async executeWorkflow(req, res, next) {
    try {
      const { payload = {}, isTestMode = false } = req.body || {};
      const result = await WorkflowAutomationService.executeAutomation(req.params.id, payload, {
        isTestMode: Boolean(isTestMode),
        actor: req.user,
      });
      res.json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  },

  async listAuditHistory(req, res, next) {
    try {
      const logs = await NotificationService.listAuditHistory(req.query);
      res.json({ success: true, data: logs });
    } catch (err) {
      next(err);
    }
  },
};
