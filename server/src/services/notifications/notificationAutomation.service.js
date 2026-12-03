import { query } from '../../database/index.js';
import { ApiError } from '../../utils/apiError.js';
import { AuditRepository } from '../../repositories/audit.repository.js';
import {
  NotificationService,
  NotificationTemplateService,
  RecipientResolverService,
} from './notificationEngine.service.js';

const DEFAULT_WORKER_ID = `worker-${process.pid}`;

function computeNextReminderDate(recurrence, from = new Date()) {
  const next = new Date(from.getTime());
  if (recurrence === 'weekly') {
    next.setDate(next.getDate() + 7);
    return next;
  }
  if (recurrence === 'daily') {
    next.setDate(next.getDate() + 1);
    return next;
  }
  return null;
}

function evaluateConditionItem(cond, payload = {}) {
  const field = cond?.field;
  if (!field) return true;
  const actual = payload[field];
  const expected = cond.value;
  switch (cond.op) {
    case 'equals':
      return String(actual ?? '').toLowerCase() === String(expected ?? '').toLowerCase();
    case 'not_equals':
      return String(actual ?? '').toLowerCase() !== String(expected ?? '').toLowerCase();
    case 'gt':
      return Number(actual) > Number(expected);
    case 'gte':
      return Number(actual) >= Number(expected);
    case 'lt':
      return Number(actual) < Number(expected);
    case 'lte':
      return Number(actual) <= Number(expected);
    case 'contains':
      return String(actual ?? '').toLowerCase().includes(String(expected ?? '').toLowerCase());
    default:
      return false;
  }
}

/**
 * Evaluates configured event & threshold alert rules against real PostgreSQL institutional records
 * with cooldown deduplication.
 */
export const NotificationRuleService = {
  async listRules() {
    return (
      await query(
        `SELECT nr.*, nt.name AS template_name, nt.template_key
         FROM notification_rules nr
         LEFT JOIN notification_templates nt ON nt.id = nr.template_id
         ORDER BY nr.source_module ASC, nr.rule_name ASC`
      )
    ).rows;
  },

  async createRule(payload, actor, meta = {}) {
    const {
      rule_key,
      rule_name,
      description = '',
      source_module,
      event_key,
      condition_json = {},
      threshold_value = null,
      target_scope = 'student_and_verified_parent',
      template_id = null,
      channels = ['in_app'],
      priority = 'normal',
      cooldown_minutes = 60,
      is_active = true,
    } = payload;

    const key = String(rule_key || `RULE_${Date.now()}`).toUpperCase().replace(/[^A-Z0-9_]/g, '_');
    const row = (
      await query(
        `INSERT INTO notification_rules
         (rule_key, rule_name, description, source_module, event_key, condition_json, threshold_value, target_scope, template_id, channels, priority, cooldown_minutes, is_active, created_by)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)
         RETURNING *`,
        [
          key,
          rule_name,
          description,
          source_module,
          event_key,
          JSON.stringify(condition_json),
          threshold_value,
          target_scope,
          template_id,
          channels,
          priority,
          Number(cooldown_minutes) || 60,
          is_active,
          actor?.id || null,
        ]
      )
    ).rows[0];

    await AuditRepository.record({
      userId: actor?.id,
      actorRole: actor?.role,
      module: 'notifications',
      action: 'NOTIFICATION_RULE_CREATED',
      entityType: 'notification_rule',
      entityId: row.id,
      newValues: { rule_key: row.rule_key, event_key: row.event_key },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      requestId: meta.requestId,
    });
    return row;
  },

  async toggleRule(ruleId, isActive, actor, meta = {}) {
    const row = (
      await query(
        `UPDATE notification_rules SET is_active = $2, updated_at = CURRENT_TIMESTAMP WHERE id = $1 RETURNING *`,
        [ruleId, Boolean(isActive)]
      )
    ).rows[0];
    if (!row) throw ApiError.notFound('Notification rule not found');
    await AuditRepository.record({
      userId: actor?.id,
      actorRole: actor?.role,
      module: 'notifications',
      action: isActive ? 'NOTIFICATION_RULE_ENABLED' : 'NOTIFICATION_RULE_DISABLED',
      entityType: 'notification_rule',
      entityId: ruleId,
      newValues: { is_active: Boolean(isActive) },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      requestId: meta.requestId,
    });
    return row;
  },

  async evaluateRule(ruleIdOrKey, actor = null, { bypassCooldown = false } = {}) {
    const rule = (
      await query(
        `SELECT * FROM notification_rules WHERE id::text = $1 OR rule_key = $1 LIMIT 1`,
        [String(ruleIdOrKey)]
      )
    ).rows[0];
    if (!rule) throw ApiError.notFound('Notification rule not found');

    if (!bypassCooldown && rule.last_triggered_at && Number(rule.cooldown_minutes || 0) > 0) {
      const nextAllowedMs = new Date(rule.last_triggered_at).getTime() + Number(rule.cooldown_minutes) * 60000;
      if (Date.now() < nextAllowedMs) {
        await query(`UPDATE notification_rules SET last_evaluated_at = CURRENT_TIMESTAMP WHERE id = $1`, [rule.id]);
        return { ruleKey: rule.rule_key, skippedCooldown: true, notificationsCreated: 0, recordsMatched: 0 };
      }
    }

    const todayKey = new Date().toISOString().slice(0, 10);
    let notificationsCreated = 0;
    let recordsMatched = 0;

    if (rule.event_key === 'fee_overdue') {
      const threshold = Number(rule.threshold_value || 0);
      const dueRows = (
        await query(
          `SELECT fi.id AS installment_id, fi.balance_amount, fi.due_date,
                  sfa.student_id, sp.admission_number, TRIM(CONCAT(sp.first_name,' ',sp.last_name)) AS student_name
           FROM fee_installments fi
           JOIN student_fee_accounts sfa ON sfa.id = fi.student_fee_account_id
           JOIN student_profiles sp ON sp.id = sfa.student_id AND sp.is_deleted = FALSE
           WHERE fi.balance_amount > $1 AND fi.due_date < CURRENT_DATE
           LIMIT 100`,
          [threshold]
        )
      ).rows;
      recordsMatched = dueRows.length;
      for (const row of dueRows) {
        const recipients = await RecipientResolverService.resolveRecipients(
          { studentId: row.student_id, includeParents: true },
          actor,
          { enforceScope: false }
        );
        if (recipients.length === 0) continue;
        const res = await NotificationService.dispatchToUsers({
          title: `Overdue Fee Installment Notice — ${row.student_name}`,
          message: `Fee installment balance of ₹${Number(row.balance_amount).toFixed(2)} for ${row.student_name} (${row.admission_number}) was due on ${new Date(row.due_date).toLocaleDateString()}.`,
          category: 'Fees',
          sourceModule: 'Fee Management',
          priority: rule.priority || 'high',
          channels: rule.channels || ['in_app'],
          recipients,
          relatedEntityType: 'fee_installment',
          relatedEntityId: row.installment_id,
          idempotencyPrefix: `rule:${rule.rule_key}:${row.installment_id}:${todayKey}`,
        });
        notificationsCreated += res.createdCount;
      }
    } else if (rule.event_key === 'library_overdue') {
      const overdue = (
        await query(
          `SELECT ll.id AS loan_id, ll.loan_number, ll.due_date, ll.user_id, u.email, u.phone, LOWER(r.name) AS role
           FROM library_loans ll
           JOIN users u ON u.id = ll.user_id AND u.is_active = TRUE
           JOIN roles r ON r.id = u.role_id
           WHERE ll.status = 'issued' AND ll.returned_at IS NULL AND ll.due_date < CURRENT_DATE
           LIMIT 100`
        )
      ).rows;
      recordsMatched = overdue.length;
      for (const loan of overdue) {
        const res = await NotificationService.dispatchToUsers({
          title: `Overdue Library Loan ${loan.loan_number}`,
          message: `Your issued library book (${loan.loan_number}) passed due date ${new Date(loan.due_date).toLocaleDateString()}. Please return it promptly.`,
          category: 'Library',
          sourceModule: 'Library Management',
          priority: rule.priority || 'normal',
          channels: rule.channels || ['in_app'],
          recipients: [{ id: loan.user_id, email: loan.email, phone: loan.phone, role: loan.role }],
          relatedEntityType: 'library_loan',
          relatedEntityId: loan.loan_id,
          idempotencyPrefix: `rule:${rule.rule_key}:${loan.loan_id}:${todayKey}`,
        });
        notificationsCreated += res.createdCount;
      }
    } else if (rule.event_key === 'expense_submitted') {
      const pending = (
        await query(
          `SELECT id, request_number, title, estimated_amount
           FROM expense_requests
           WHERE approval_status IN ('submitted','pending','pending_principal','pending_chairman')
           LIMIT 50`
        )
      ).rows;
      recordsMatched = pending.length;
      if (pending.length > 0) {
        const approvers = await RecipientResolverService.resolveRecipients(
          { roles: ['chairman', 'principal'] },
          actor,
          { enforceScope: false }
        );
        for (const exp of pending.slice(0, 10)) {
          const res = await NotificationService.dispatchToUsers({
            title: `Expense Approval Pending: ${exp.request_number}`,
            message: `${exp.title} (₹${Number(exp.estimated_amount || 0).toFixed(2)}) requires administrative signoff.`,
            category: 'Finance',
            sourceModule: 'Expense Management',
            priority: rule.priority || 'high',
            channels: rule.channels || ['in_app'],
            recipients: approvers,
            relatedEntityType: 'expense_request',
            relatedEntityId: exp.id,
            idempotencyPrefix: `rule:${rule.rule_key}:${exp.id}:${todayKey}`,
          });
          notificationsCreated += res.createdCount;
        }
      }
    } else if (rule.event_key === 'attendance_shortage') {
      const threshold = Number(rule.threshold_value || 75);
      const lowRows = (
        await query(
          `SELECT ar.student_id, sp.admission_number, TRIM(CONCAT(sp.first_name,' ',sp.last_name)) AS student_name,
                  COUNT(*)::int AS total_classes,
                  ROUND(100.0 * COUNT(*) FILTER (WHERE LOWER(ar.status) IN ('present','late')) / NULLIF(COUNT(*), 0), 1) AS pct
           FROM attendance_records ar
           JOIN student_profiles sp ON sp.id = ar.student_id AND sp.is_deleted = FALSE
           GROUP BY ar.student_id, sp.admission_number, sp.first_name, sp.last_name
           HAVING COUNT(*) >= 3 AND (100.0 * COUNT(*) FILTER (WHERE LOWER(ar.status) IN ('present','late')) / COUNT(*)) < $1
           LIMIT 100`,
          [threshold]
        )
      ).rows;
      recordsMatched = lowRows.length;
      for (const stu of lowRows) {
        const recipients = await RecipientResolverService.resolveRecipients(
          { studentId: stu.student_id, includeParents: true },
          actor,
          { enforceScope: false }
        );
        if (recipients.length === 0) continue;
        const res = await NotificationService.dispatchToUsers({
          title: `Attendance Shortage Alert — ${stu.student_name}`,
          message: `Attendance for ${stu.student_name} (${stu.admission_number}) is ${stu.pct}%, below the ${threshold}% requirement.`,
          category: 'Attendance',
          sourceModule: 'Attendance Management',
          priority: 'high',
          channels: rule.channels || ['in_app'],
          recipients,
          relatedEntityType: 'student_profile',
          relatedEntityId: stu.student_id,
          idempotencyPrefix: `rule:${rule.rule_key}:${stu.student_id}:${todayKey}`,
        });
        notificationsCreated += res.createdCount;
      }
    }

    await query(
      `UPDATE notification_rules
       SET last_evaluated_at = CURRENT_TIMESTAMP,
           last_triggered_at = CASE WHEN $2 > 0 THEN CURRENT_TIMESTAMP ELSE last_triggered_at END,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $1`,
      [rule.id, notificationsCreated]
    );

    return { ruleKey: rule.rule_key, skippedCooldown: false, recordsMatched, notificationsCreated };
  },
};

/**
 * Manages source-verified recurring & scheduled reminders that automatically stop
 * once the underlying academic/financial/library obligation is resolved.
 */
export const ReminderService = {
  async listReminders({ status } = {}) {
    const clauses = [];
    const params = [];
    if (status) {
      params.push(status);
      clauses.push(`nr.status = $${params.length}`);
    }
    const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
    return (
      await query(
        `SELECT nr.*, u.email AS recipient_email
         FROM notification_reminders nr
         JOIN users u ON u.id = nr.recipient_user_id
         ${where}
         ORDER BY nr.next_run_at ASC`,
        params
      )
    ).rows;
  },

  async createReminder(payload, actor, meta = {}) {
    const {
      title,
      source_module,
      source_entity_type,
      source_entity_id,
      recipient_user_id,
      stop_condition = 'none',
      recurrence = 'once',
      channel = 'in_app',
      message,
      priority = 'normal',
      next_run_at = new Date(),
    } = payload;

    const row = (
      await query(
        `INSERT INTO notification_reminders
         (title, source_module, source_entity_type, source_entity_id, recipient_user_id, stop_condition, recurrence, channel, message, priority, status, next_run_at, created_by)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,'active',$11,$12)
         RETURNING *`,
        [
          title,
          source_module,
          source_entity_type,
          String(source_entity_id),
          recipient_user_id,
          stop_condition,
          recurrence,
          channel,
          message,
          priority,
          new Date(next_run_at),
          actor?.id || null,
        ]
      )
    ).rows[0];

    await AuditRepository.record({
      userId: actor?.id,
      actorRole: actor?.role,
      module: 'notifications',
      action: 'REMINDER_CREATED',
      entityType: 'notification_reminder',
      entityId: row.id,
      newValues: { title, stop_condition, source_entity_type, source_entity_id },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      requestId: meta.requestId,
    });
    return row;
  },

  async updateReminderStatus(reminderId, status, actor, meta = {}) {
    const row = (
      await query(
        `UPDATE notification_reminders SET status = $2, updated_at = CURRENT_TIMESTAMP WHERE id = $1 RETURNING *`,
        [reminderId, status]
      )
    ).rows[0];
    if (!row) throw ApiError.notFound('Reminder not found');
    await AuditRepository.record({
      userId: actor?.id,
      actorRole: actor?.role,
      module: 'notifications',
      action: `REMINDER_STATUS_${String(status).toUpperCase()}`,
      entityType: 'notification_reminder',
      entityId: reminderId,
      newValues: { status },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      requestId: meta.requestId,
    });
    return row;
  },

  async checkStopCondition(reminder) {
    const cond = reminder.stop_condition;
    const entityId = String(reminder.source_entity_id || '');
    if (!cond || cond === 'none' || !entityId) return false;

    if (cond === 'fee_paid') {
      const res = await query(
        `SELECT (
           COALESCE((SELECT balance_amount <= 0 OR LOWER(status) = 'paid' FROM fee_installments WHERE id::text = $1 LIMIT 1), FALSE)
           OR COALESCE((SELECT balance_due <= 0 OR LOWER(payment_status) = 'paid' FROM student_fee_accounts WHERE id::text = $1 LIMIT 1), FALSE)
         ) AS resolved`,
        [entityId]
      );
      return Boolean(res.rows[0]?.resolved);
    }

    if (cond === 'assignment_submitted') {
      const res = await query(
        `SELECT EXISTS (
           SELECT 1 FROM student_homework_submissions shs
           LEFT JOIN student_profiles sp ON sp.id = shs.student_id
           WHERE (shs.id::text = $1 OR shs.homework_id::text = $1)
             AND (sp.user_id = $2 OR shs.student_id::text = $1)
             AND LOWER(shs.submission_status) IN ('submitted','evaluated')
         ) AS resolved`,
        [entityId, reminder.recipient_user_id]
      );
      return Boolean(res.rows[0]?.resolved);
    }

    if (cond === 'book_returned') {
      const res = await query(
        `SELECT EXISTS (
           SELECT 1 FROM library_loans WHERE id::text = $1 AND (LOWER(status) = 'returned' OR returned_at IS NOT NULL)
         ) AS resolved`,
        [entityId]
      );
      return Boolean(res.rows[0]?.resolved);
    }

    if (cond === 'leave_decided') {
      const res = await query(
        `SELECT (
           EXISTS (SELECT 1 FROM student_leave_requests WHERE id::text = $1 AND LOWER(status) <> 'pending')
           OR EXISTS (SELECT 1 FROM faculty_leave_requests WHERE id::text = $1 AND LOWER(status) <> 'pending')
         ) AS resolved`,
        [entityId]
      );
      return Boolean(res.rows[0]?.resolved);
    }

    return false;
  },

  async processDueReminders({ reminderId = null } = {}) {
    const dueRows = (
      await query(
        `SELECT nr.*, u.email, u.phone, LOWER(r.name) AS role
         FROM notification_reminders nr
         JOIN users u ON u.id = nr.recipient_user_id AND u.is_active = TRUE
         JOIN roles r ON r.id = u.role_id
         WHERE nr.status = 'active'
           AND nr.next_run_at <= CURRENT_TIMESTAMP
           ${reminderId ? 'AND nr.id = $1' : ''}
         ORDER BY nr.next_run_at ASC
         LIMIT 100`,
        reminderId ? [reminderId] : []
      )
    ).rows;

    let sentCount = 0;
    let stoppedCount = 0;
    const processed = [];

    for (const rem of dueRows) {
      const resolved = await this.checkStopCondition(rem);
      if (resolved) {
        const updated = (
          await query(
            `UPDATE notification_reminders SET status = 'stopped_by_rule', updated_at = CURRENT_TIMESTAMP WHERE id = $1 RETURNING *`,
            [rem.id]
          )
        ).rows[0];
        stoppedCount++;
        processed.push(updated);
        continue;
      }

      const cycleKey = `rem:${rem.id}:cycle:${Number(rem.sent_count || 0) + 1}`;
      const dispatch = await NotificationService.dispatchToUsers({
        title: rem.title,
        message: rem.message,
        category: rem.source_module,
        sourceModule: rem.source_module,
        priority: rem.priority,
        channels: [rem.channel || 'in_app'],
        recipients: [{ id: rem.recipient_user_id, email: rem.email, phone: rem.phone, role: rem.role }],
        relatedEntityType: rem.source_entity_type,
        relatedEntityId: rem.source_entity_id,
        idempotencyPrefix: cycleKey,
      });

      const nextDate = computeNextReminderDate(rem.recurrence);
      const nextStatus = rem.recurrence === 'once' || !nextDate ? 'completed' : 'active';
      const updated = (
        await query(
          `UPDATE notification_reminders
           SET sent_count = sent_count + 1,
               last_sent_at = CURRENT_TIMESTAMP,
               status = $2,
               next_run_at = COALESCE($3, next_run_at),
               updated_at = CURRENT_TIMESTAMP
           WHERE id = $1 RETURNING *`,
          [rem.id, nextStatus, nextDate]
        )
      ).rows[0];
      sentCount += dispatch.createdCount;
      processed.push(updated);
    }

    return { checked: dueRows.length, sentCount, stoppedCount, processed };
  },
};

/**
 * Durable scheduled jobs with atomic PostgreSQL lock claiming (`locked_by`/`locked_until`),
 * failure retry tracking, dead-letter handling, and execution history.
 */
export const ScheduledJobService = {
  async listJobs() {
    return (
      await query(
        `SELECT sj.*,
                (SELECT COUNT(*)::int FROM scheduled_job_executions e WHERE e.job_id = sj.id) AS total_executions,
                (SELECT COUNT(*)::int FROM scheduled_job_executions e WHERE e.job_id = sj.id AND e.status = 'failed') AS failed_executions
         FROM scheduled_jobs sj
         ORDER BY sj.job_name ASC`
      )
    ).rows;
  },

  async listExecutions({ jobId, status, limit = 60 } = {}) {
    const clauses = [];
    const params = [];
    if (jobId) {
      params.push(jobId);
      clauses.push(`e.job_id = $${params.length}`);
    }
    if (status) {
      params.push(status);
      clauses.push(`e.status = $${params.length}`);
    }
    const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
    return (
      await query(
        `SELECT e.*, sj.job_key, sj.job_name, sj.job_type
         FROM scheduled_job_executions e
         JOIN scheduled_jobs sj ON sj.id = e.job_id
         ${where}
         ORDER BY e.started_at DESC
         LIMIT ${Math.min(200, Number(limit) || 60)}`,
        params
      )
    ).rows;
  },

  async toggleJob(jobId, isEnabled, actor, meta = {}) {
    const row = (
      await query(
        `UPDATE scheduled_jobs SET is_enabled = $2, updated_at = CURRENT_TIMESTAMP WHERE id = $1 RETURNING *`,
        [jobId, Boolean(isEnabled)]
      )
    ).rows[0];
    if (!row) throw ApiError.notFound('Scheduled job not found');
    await AuditRepository.record({
      userId: actor?.id,
      actorRole: actor?.role,
      module: 'notifications',
      action: isEnabled ? 'SCHEDULED_JOB_RESUMED' : 'SCHEDULED_JOB_PAUSED',
      entityType: 'scheduled_job',
      entityId: jobId,
      newValues: { is_enabled: Boolean(isEnabled) },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      requestId: meta.requestId,
    });
    return row;
  },

  async runDueScheduledNotifications() {
    const due = (
      await query(
        `SELECT n.*, u.email, u.phone, LOWER(r.name) AS role
         FROM notifications n
         JOIN users u ON u.id = n.user_id AND u.is_active = TRUE
         JOIN roles r ON r.id = u.role_id
         WHERE n.delivery_status = 'scheduled'
           AND n.scheduled_for IS NOT NULL
           AND n.scheduled_for <= CURRENT_TIMESTAMP
         LIMIT 100`
      )
    ).rows;

    let delivered = 0;
    for (const notif of due) {
      const channels = Array.isArray(notif.metadata?.requestedChannels)
        ? notif.metadata.requestedChannels
        : [notif.channel || 'in_app'];
      for (const ch of channels) {
        await NotificationService.executeChannelDelivery(
          notif,
          { id: notif.user_id, email: notif.email, phone: notif.phone, role: notif.role },
          ch,
          { idempotencyKey: `sched:${notif.id}` }
        );
      }
      await query(
        `UPDATE notifications SET delivery_status = 'delivered', sent_at = CURRENT_TIMESTAMP WHERE id = $1`,
        [notif.id]
      );
      delivered++;
    }
    return { recordsProcessed: due.length, notificationsGenerated: delivered };
  },

  async processRetryableDeliveryAttempts() {
    const pending = (
      await query(
        `SELECT id FROM notification_delivery_attempts
         WHERE status = 'failed' AND is_retryable = TRUE
           AND (next_retry_at IS NULL OR next_retry_at <= CURRENT_TIMESTAMP)
         LIMIT 50`
      )
    ).rows;

    let retried = 0;
    for (const row of pending) {
      try {
        await NotificationService.retryDeliveryAttempt(row.id);
        retried++;
      } catch {
        // Attempt state already updated or dead-lettered cleanly
      }
    }
    return { recordsProcessed: pending.length, notificationsGenerated: retried };
  },

  async claimAndRunJob(jobIdOrKey, { workerId = DEFAULT_WORKER_ID, force = false, actor = null, simulatedError = null, attemptNumber = 1 } = {}) {
    const claimRes = await query(
      `UPDATE scheduled_jobs
       SET locked_by = $2,
           locked_until = CURRENT_TIMESTAMP + (GREATEST(timeout_ms, 5000) || ' milliseconds')::interval,
           last_status = 'running',
           updated_at = CURRENT_TIMESTAMP
       WHERE (id::text = $1 OR job_key = $1)
         AND ($3::boolean = TRUE OR is_enabled = TRUE)
         AND (locked_until IS NULL OR locked_until < CURRENT_TIMESTAMP)
       RETURNING *`,
      [String(jobIdOrKey), workerId, Boolean(force)]
    );

    const job = claimRes.rows[0];
    if (!job) {
      return { acquired: false, reason: 'locked_or_disabled' };
    }

    const startedAt = Date.now();
    const exec = (
      await query(
        `INSERT INTO scheduled_job_executions (job_id, worker_id, status, attempt_number)
         VALUES ($1,$2,'running',$3) RETURNING *`,
        [job.id, workerId, attemptNumber]
      )
    ).rows[0];

    try {
      if (simulatedError) {
        throw new Error(simulatedError);
      }

      let stats = { recordsProcessed: 0, notificationsGenerated: 0, metadata: {} };
      if (job.job_type === 'reminder_evaluator') {
        const res = await ReminderService.processDueReminders();
        stats = { recordsProcessed: res.checked, notificationsGenerated: res.sentCount, metadata: { stoppedByRule: res.stoppedCount } };
      } else if (job.job_type === 'scheduled_notifications') {
        const res = await this.runDueScheduledNotifications();
        stats = { ...res, metadata: {} };
      } else if (job.job_type === 'retry_dispatcher') {
        const res = await this.processRetryableDeliveryAttempts();
        stats = { ...res, metadata: {} };
      } else if (job.job_type === 'library_overdue') {
        const res = await NotificationRuleService.evaluateRule('LIBRARY_BOOK_OVERDUE', actor, { bypassCooldown: true });
        stats = { recordsProcessed: res.recordsMatched || 0, notificationsGenerated: res.notificationsCreated || 0, metadata: res };
      } else if (job.job_type === 'fee_reminders') {
        const res = await NotificationRuleService.evaluateRule('FEE_OVERDUE_PARENT_REMINDER', actor, { bypassCooldown: true });
        stats = { recordsProcessed: res.recordsMatched || 0, notificationsGenerated: res.notificationsCreated || 0, metadata: res };
      } else if (job.job_type === 'attendance_alerts') {
        const res = await NotificationRuleService.evaluateRule('ATTENDANCE_BELOW_75', actor, { bypassCooldown: true });
        stats = { recordsProcessed: res.recordsMatched || 0, notificationsGenerated: res.notificationsCreated || 0, metadata: res };
      }

      const durationMs = Math.max(1, Date.now() - startedAt);
      const finishedExec = (
        await query(
          `UPDATE scheduled_job_executions
           SET status = 'completed', finished_at = CURRENT_TIMESTAMP, duration_ms = $2,
               records_processed = $3, notifications_generated = $4, metadata = $5
           WHERE id = $1 RETURNING *`,
          [exec.id, durationMs, stats.recordsProcessed, stats.notificationsGenerated, JSON.stringify(stats.metadata || {})]
        )
      ).rows[0];

      await query(
        `UPDATE scheduled_jobs
         SET locked_by = NULL, locked_until = NULL, last_run_at = CURRENT_TIMESTAMP,
             next_run_at = CURRENT_TIMESTAMP + interval '15 minutes', last_status = 'completed', updated_at = CURRENT_TIMESTAMP
         WHERE id = $1`,
        [job.id]
      );

      if (actor?.id) {
        await AuditRepository.record({
          userId: actor.id,
          actorRole: actor.role,
          module: 'notifications',
          action: 'SCHEDULED_JOB_EXECUTED',
          entityType: 'scheduled_job',
          entityId: job.id,
          newValues: { job_key: job.job_key, recordsProcessed: stats.recordsProcessed, notificationsGenerated: stats.notificationsGenerated },
        });
      }

      return { acquired: true, execution: finishedExec };
    } catch (err) {
      const durationMs = Math.max(1, Date.now() - startedAt);
      const isDead = attemptNumber >= Number(job.max_attempts || 3);
      const failStatus = isDead ? 'dead_letter' : 'failed';
      const failedExec = (
        await query(
          `UPDATE scheduled_job_executions
           SET status = $2, finished_at = CURRENT_TIMESTAMP, duration_ms = $3, error_message = $4
           WHERE id = $1 RETURNING *`,
          [exec.id, failStatus, durationMs, err.message]
        )
      ).rows[0];

      await query(
        `UPDATE scheduled_jobs SET locked_by = NULL, locked_until = NULL, last_status = $2, updated_at = CURRENT_TIMESTAMP WHERE id = $1`,
        [job.id, failStatus]
      );

      return { acquired: true, execution: failedExec, error: err.message };
    }
  },

  async retryExecution(executionId, actor, meta = {}) {
    const prev = (await query(`SELECT * FROM scheduled_job_executions WHERE id = $1`, [executionId])).rows[0];
    if (!prev) throw ApiError.notFound('Execution record not found');
    if (prev.status === 'completed' || prev.status === 'running') {
      throw ApiError.badRequest(`Execution in status "${prev.status}" does not need retry`);
    }
    const res = await this.claimAndRunJob(prev.job_id, {
      workerId: `manual-retry-${actor?.id || 'admin'}`,
      force: true,
      actor,
      attemptNumber: Number(prev.attempt_number || 1) + 1,
    });
    await AuditRepository.record({
      userId: actor?.id,
      actorRole: actor?.role,
      module: 'notifications',
      action: 'SCHEDULED_JOB_RETRIED',
      entityType: 'scheduled_job_execution',
      entityId: executionId,
      newValues: { acquired: res.acquired, nextStatus: res.execution?.status },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      requestId: meta.requestId,
    });
    return res;
  },

  async runDueJobs({ workerId = DEFAULT_WORKER_ID } = {}) {
    const dueJobs = (
      await query(
        `SELECT id, job_key FROM scheduled_jobs
         WHERE is_enabled = TRUE
           AND (locked_until IS NULL OR locked_until < CURRENT_TIMESTAMP)
           AND (next_run_at IS NULL OR next_run_at <= CURRENT_TIMESTAMP)
         ORDER BY next_run_at ASC
         LIMIT 10`
      )
    ).rows;
    const results = [];
    for (const j of dueJobs) {
      results.push(await this.claimAndRunJob(j.id, { workerId }));
    }
    return results;
  },
};

/**
 * Structured trigger -> condition -> safe action workflow builder and event publisher.
 */
export const WorkflowAutomationService = {
  async listAutomations() {
    return (await query(`SELECT * FROM workflow_automations ORDER BY created_at DESC`)).rows;
  },

  async listHistory({ automationId, limit = 80 } = {}) {
    const clauses = [];
    const params = [];
    if (automationId) {
      params.push(automationId);
      clauses.push(`weh.automation_id = $${params.length}`);
    }
    const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
    return (
      await query(
        `SELECT weh.*, wa.name AS automation_name, wa.trigger_event
         FROM workflow_execution_history weh
         JOIN workflow_automations wa ON wa.id = weh.automation_id
         ${where}
         ORDER BY weh.created_at DESC
         LIMIT ${Math.min(200, Number(limit) || 80)}`,
        params
      )
    ).rows;
  },

  async createAutomation(payload, actor, meta = {}) {
    const {
      name,
      description = '',
      trigger_event,
      conditions_json = [],
      actions_json = [],
      is_active = true,
      requires_approval = false,
    } = payload;

    const allowedActions = new Set(['notify_student_and_parent', 'notify_roles', 'notify_user']);
    for (const act of actions_json) {
      if (!allowedActions.has(act?.type)) {
        throw ApiError.badRequest(`Unsupported workflow action type: ${act?.type || 'unknown'}`);
      }
    }

    const row = (
      await query(
        `INSERT INTO workflow_automations
         (name, description, trigger_event, conditions_json, actions_json, is_active, requires_approval, created_by)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
         RETURNING *`,
        [
          name,
          description,
          trigger_event,
          JSON.stringify(conditions_json),
          JSON.stringify(actions_json),
          Boolean(is_active),
          Boolean(requires_approval),
          actor?.id || null,
        ]
      )
    ).rows[0];

    await AuditRepository.record({
      userId: actor?.id,
      actorRole: actor?.role,
      module: 'notifications',
      action: 'WORKFLOW_AUTOMATION_CREATED',
      entityType: 'workflow_automation',
      entityId: row.id,
      newValues: { name: row.name, trigger_event: row.trigger_event },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      requestId: meta.requestId,
    });
    return row;
  },

  async toggleAutomation(automationId, isActive, actor) {
    const row = (
      await query(
        `UPDATE workflow_automations SET is_active = $2, updated_at = CURRENT_TIMESTAMP WHERE id = $1 RETURNING *`,
        [automationId, Boolean(isActive)]
      )
    ).rows[0];
    if (!row) throw ApiError.notFound('Workflow automation not found');
    return row;
  },

  async executeAutomation(automationId, payload = {}, { isTestMode = false, actor = null, idempotencyKey = null } = {}) {
    const auto = (await query(`SELECT * FROM workflow_automations WHERE id = $1`, [automationId])).rows[0];
    if (!auto) throw ApiError.notFound('Workflow automation not found');

    const conditions = Array.isArray(auto.conditions_json) ? auto.conditions_json : [];
    const passed = conditions.every((c) => evaluateConditionItem(c, payload));
    if (!passed) {
      const skipped = (
        await query(
          `INSERT INTO workflow_execution_history (automation_id, trigger_payload, is_test_mode, status, notifications_created, summary, executed_by)
           VALUES ($1,$2,$3,'skipped_condition',0,$4,$5) RETURNING *`,
          [auto.id, JSON.stringify(payload), Boolean(isTestMode), 'Trigger conditions did not match payload.', actor?.id || null]
        )
      ).rows[0];
      return { matched: false, execution: skipped, previewRecipients: [] };
    }

    const actions = Array.isArray(auto.actions_json) ? auto.actions_json : [];
    let totalCreated = 0;
    const previewRecipients = [];

    for (const act of actions) {
      let recipients = [];
      if (act.type === 'notify_student_and_parent' && payload.studentId) {
        recipients = await RecipientResolverService.resolveRecipients(
          { studentId: payload.studentId, includeParents: true },
          actor,
          { enforceScope: false }
        );
      } else if (act.type === 'notify_roles' && Array.isArray(act.roles)) {
        recipients = await RecipientResolverService.resolveRecipients({ roles: act.roles }, actor, { enforceScope: false });
      } else if (act.type === 'notify_user' && payload.userId) {
        recipients = await RecipientResolverService.resolveRecipients({ userIds: [payload.userId] }, actor, { enforceScope: false });
      }

      previewRecipients.push(...recipients);

      if (!isTestMode && recipients.length > 0) {
        let title = act.title || auto.name;
        let message = act.message || auto.description || 'Workflow event notification';
        if (act.template_key) {
          const tpl = await NotificationTemplateService.getTemplateDetail(act.template_key).catch(() => null);
          if (tpl) {
            const rendered = NotificationTemplateService.renderTemplate(tpl, payload);
            title = rendered.subject;
            message = rendered.body;
          }
        }
        const dispatch = await NotificationService.dispatchToUsers({
          title,
          message,
          category: act.category || 'Workflow',
          sourceModule: auto.trigger_event,
          priority: act.priority || 'normal',
          channels: act.channels || ['in_app'],
          recipients,
          idempotencyPrefix: idempotencyKey ? `wf:${auto.id}:${idempotencyKey}` : `wf:${auto.id}:${Date.now()}`,
        });
        totalCreated += dispatch.createdCount;
      }
    }

    const status = isTestMode ? 'test_passed' : 'completed';
    const summary = isTestMode
      ? `Dry-run test matched ${previewRecipients.length} eligible recipient(s) across ${actions.length} action(s) without mutating live records.`
      : `Executed ${actions.length} action(s) and created ${totalCreated} notification(s).`;

    const history = (
      await query(
        `INSERT INTO workflow_execution_history (automation_id, trigger_payload, is_test_mode, status, notifications_created, summary, executed_by)
         VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
        [auto.id, JSON.stringify(payload), Boolean(isTestMode), status, totalCreated, summary, actor?.id || null]
      )
    ).rows[0];

    if (!isTestMode) {
      await query(
        `UPDATE workflow_automations SET execution_count = execution_count + 1, last_executed_at = CURRENT_TIMESTAMP WHERE id = $1`,
        [auto.id]
      );
    }

    return { matched: true, execution: history, previewRecipients };
  },

  /**
   * Unified event publication entry point invoked safely after module transactions commit.
   */
  async emitEvent({ eventKey, payload = {}, actor = null, idempotencyKey = null }) {
    const automations = (
      await query(`SELECT id FROM workflow_automations WHERE is_active = TRUE AND trigger_event = $1`, [eventKey])
    ).rows;
    const results = [];
    for (const auto of automations) {
      const res = await this.executeAutomation(auto.id, payload, { isTestMode: false, actor, idempotencyKey });
      results.push(res);
    }
    return results;
  },
};
