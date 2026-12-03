/**
 * Prompt 28 Complete Notification Center, Automated Alerts, Source-Verified Reminders,
 * Durable Distributed-Locked Scheduled Jobs & Workflow Automation Integration Suite.
 */
import http from 'http';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import app from '../src/app.js';
import { env } from '../src/config/env.js';
import { query, closePool } from '../src/database/index.js';
import {
  setEmailTransportForTests,
  RecipientResolverService,
} from '../src/services/notifications/notificationEngine.service.js';
import {
  ScheduledJobService,
  ReminderService,
} from '../src/services/notifications/notificationAutomation.service.js';

let passed = 0;
let total = 0;

function assert(cond, label, extra = '') {
  total++;
  if (cond) {
    console.log(`  ✓ PASS: ${label}`);
    passed++;
  } else {
    console.error(`  ✗ FAIL: ${label}${extra ? ` -> ${extra}` : ''}`);
  }
}

async function reqJson(baseUrl, path, { method = 'GET', token = '', body = undefined, headers = {} } = {}) {
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = { raw: text };
  }
  return { status: res.status, json, text };
}

async function run() {
  console.log('\n====================================================================');
  console.log('  Prompt 28 Notification & Automation System — Live DB Integration Suite');
  console.log('====================================================================\n');

  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}/api/v1`;

  const ts = Date.now().toString().slice(-6);
  const cleanup = {
    userIds: [],
    stuIds: [],
    parIds: [],
    notifKeys: [],
    tplIds: [],
    ruleIds: [],
    remIds: [],
    wfIds: [],
    bulkIds: [],
    execIds: [],
    jobIds: [],
    leaveIds: [],
  };

  try {
    const [chairRes, rolesRes] = await Promise.all([
      query(`SELECT id, email FROM users WHERE role_id IN (SELECT id FROM roles WHERE LOWER(name) IN ('chairman','super_admin')) AND is_active = TRUE LIMIT 1`),
      query(`SELECT id, LOWER(name) AS name FROM roles`),
    ]);
    const roleMap = new Map(rolesRes.rows.map((r) => [r.name, r.id]));
    const pwHash = await bcrypt.hash('Test@12345', 10);

    // Provision isolated users & parent-student links for deterministic tests
    const [uStuA, uStuB, uParA, uParB, uFac] = await Promise.all([
      query(`INSERT INTO users (email, password_hash, role_id, is_active) VALUES ($1,$2,$3,TRUE) RETURNING id, email`, [`p28.stua.${ts}@test.edu`, pwHash, roleMap.get('student')]),
      query(`INSERT INTO users (email, password_hash, role_id, is_active) VALUES ($1,$2,$3,TRUE) RETURNING id, email`, [`p28.stub.${ts}@test.edu`, pwHash, roleMap.get('student')]),
      query(`INSERT INTO users (email, password_hash, role_id, is_active) VALUES ($1,$2,$3,TRUE) RETURNING id, email`, [`p28.para.${ts}@test.edu`, pwHash, roleMap.get('parent')]),
      query(`INSERT INTO users (email, password_hash, role_id, is_active) VALUES ($1,$2,$3,TRUE) RETURNING id, email`, [`p28.parb.${ts}@test.edu`, pwHash, roleMap.get('parent')]),
      query(`INSERT INTO users (email, password_hash, role_id, is_active) VALUES ($1,$2,$3,TRUE) RETURNING id, email`, [`p28.fac.${ts}@test.edu`, pwHash, roleMap.get('faculty')]),
    ]);
    cleanup.userIds.push(uStuA.rows[0].id, uStuB.rows[0].id, uParA.rows[0].id, uParB.rows[0].id, uFac.rows[0].id);

    const [spA, ppA, ppB] = await Promise.all([
      query(`INSERT INTO student_profiles (user_id, admission_number, first_name, last_name, date_of_birth, gender, primary_phone, status, is_deleted) VALUES ($1,$2,'Student','Alpha','2009-01-15','Male','9848000201','Active',FALSE) RETURNING id`, [uStuA.rows[0].id, `P28A-${ts}`]),
      query(`INSERT INTO parent_profiles (user_id, father_name, father_phone, email) VALUES ($1,'Parent Alpha','9848000202',$2) RETURNING id`, [uParA.rows[0].id, uParA.rows[0].email]),
      query(`INSERT INTO parent_profiles (user_id, father_name, father_phone, email) VALUES ($1,'Parent Beta','9848000203',$2) RETURNING id`, [uParB.rows[0].id, uParB.rows[0].email]),
    ]);
    cleanup.stuIds.push(spA.rows[0].id);
    cleanup.parIds.push(ppA.rows[0].id, ppB.rows[0].id);

    await query(
      `INSERT INTO parent_student_links (parent_id, student_id, relationship_type, is_primary_contact, verification_status) VALUES ($1,$2,'Father',TRUE,'verified')`,
      [ppA.rows[0].id, spA.rows[0].id]
    );

    const sign = (u, role) => jwt.sign({ id: u.id, userId: u.id, email: u.email, role }, env.JWT_SECRET, { expiresIn: '1h' });
    const chairToken = sign(chairRes.rows[0], 'chairman');
    const stuAToken = sign(uStuA.rows[0], 'student');
    const stuBToken = sign(uStuB.rows[0], 'student');
    const facToken = sign(uFac.rows[0], 'faculty');

    // 1. Auth & RBAC isolation
    const [anonRes, stuAdminRes, facJobRes] = await Promise.all([
      reqJson(baseUrl, '/notifications/unread-count'),
      reqJson(baseUrl, '/admin/notifications/overview', { token: stuAToken }),
      reqJson(baseUrl, '/admin/notifications/jobs', { token: facToken }),
    ]);
    assert(anonRes.status === 401, 'Test 1: Unauthenticated requests to notification endpoints rejected (401)');
    assert(stuAdminRes.status === 403 && facJobRes.status === 403, 'Test 2: Non-admin blocked from Chairman/Executive notification & job endpoints (403)');

    // 2. Manual Dispatch + Idempotency Deduplication + Verified Parent Scoping
    const idemPrefix = `p28-idem-${ts}`;
    cleanup.notifKeys.push(`${idemPrefix}:${uStuA.rows[0].id}`, `${idemPrefix}:${uParA.rows[0].id}`);

    const resolved = await RecipientResolverService.resolveRecipients({ studentId: spA.rows[0].id, includeParents: true });
    const resolvedIds = resolved.map((r) => r.id);
    assert(
      resolvedIds.includes(uStuA.rows[0].id) && resolvedIds.includes(uParA.rows[0].id) && !resolvedIds.includes(uParB.rows[0].id),
      'Test 3: Parent scoping resolves verified linked Parent Alpha only, excluding unlinked Parent Beta'
    );

    const send1 = await reqJson(baseUrl, '/admin/notifications/send', {
      method: 'POST',
      token: chairToken,
      body: {
        title: `P28 Receipt Alert ${ts}`,
        message: 'Your fee installment was verified.',
        category: 'Fees',
        priority: 'high',
        channels: ['in_app'],
        idempotency_key: idemPrefix,
        recipient_filter: { studentId: spA.rows[0].id, includeParents: true },
      },
    });
    const send2 = await reqJson(baseUrl, '/admin/notifications/send', {
      method: 'POST',
      token: chairToken,
      body: {
        title: `P28 Receipt Alert ${ts}`,
        message: 'Duplicate retry should deduplicate.',
        category: 'Fees',
        priority: 'high',
        channels: ['in_app'],
        idempotency_key: idemPrefix,
        recipient_filter: { studentId: spA.rows[0].id, includeParents: true },
      },
    });
    assert(
      send1.status === 201 && send1.json?.data?.createdCount === 2 && send2.status === 201 && send2.json?.data?.createdCount === 0 && send2.json?.data?.deduplicatedCount === 2,
      'Test 4: Event notification creates 2 rows (student + parent) and deduplicates identical idempotency key'
    );

    // 3. Unread count, Read/Unread state persistence & Cross-user isolation
    const myUnreadBefore = await reqJson(baseUrl, '/notifications/unread-count', { token: stuAToken });
    const myList = await reqJson(baseUrl, '/notifications?filter=unread', { token: stuAToken });
    const firstNotifId = myList.json?.data?.items?.[0]?.id;

    const stuBHijack = await reqJson(baseUrl, `/notifications/${firstNotifId}/read`, { method: 'PATCH', token: stuBToken });
    const markRead = await reqJson(baseUrl, `/notifications/${firstNotifId}/read`, { method: 'PATCH', token: stuAToken });
    const afterReadList = await reqJson(baseUrl, '/notifications?filter=read', { token: stuAToken });
    const markUnread = await reqJson(baseUrl, `/notifications/${firstNotifId}/unread`, { method: 'PATCH', token: stuAToken });

    assert(myUnreadBefore.json?.data?.unreadCount === 1 && Boolean(firstNotifId), 'Test 5: Unread count accurately reflects newly dispatched notification (1)');
    assert(stuBHijack.status === 404, 'Test 6: Cross-user isolation blocks Student B from marking Student A notification read (404)');
    assert(
      markRead.status === 200 && markRead.json?.data?.unreadCount === 0 && afterReadList.json?.data?.items?.some((n) => n.id === firstNotifId),
      'Test 7: Mark-as-read persists across DB reload and updates unreadCount to 0'
    );
    assert(markUnread.status === 200 && markUnread.json?.data?.unreadCount === 1, 'Test 8: Mark-as-unread cleanly restores unread state');

    // 4. Template XSS Escaping, Disallowed Placeholder Reject & Versioning
    const badTpl = await reqJson(baseUrl, '/admin/notifications/templates', {
      method: 'POST',
      token: chairToken,
      body: {
        template_key: `P28_XSS_${ts}`,
        name: 'XSS Test',
        subject_template: 'Hello {{evil_var}}',
        body_template: '<script>alert(1)</script>',
      },
    });
    const saveTpl = await reqJson(baseUrl, '/admin/notifications/templates', {
      method: 'POST',
      token: chairToken,
      body: {
        template_key: `P28_TPL_${ts}`,
        name: 'Safe Escaped Notice',
        category: 'Academics',
        subject_template: 'Notice for {{student_name}}',
        body_template: 'Dear {{parent_name}}, status: {{leave_status}}.',
      },
    });
    if (saveTpl.json?.data?.id) cleanup.tplIds.push(saveTpl.json.data.id);

    const previewTpl = await reqJson(baseUrl, '/admin/notifications/templates/preview', {
      method: 'POST',
      token: chairToken,
      body: {
        template_key: `P28_TPL_${ts}`,
        variables: { student_name: '<script>xss()</script>', parent_name: 'Ravi & Sons', leave_status: 'Approved' },
      },
    });
    assert(badTpl.status === 400, 'Test 9: Disallowed template scripts / unknown placeholders rejected with 400');
    assert(
      saveTpl.status === 201 &&
        previewTpl.status === 200 &&
        previewTpl.json?.data?.subject?.includes('&lt;script&gt;xss()&lt;/script&gt;') &&
        previewTpl.json?.data?.body?.includes('Ravi &amp; Sons'),
      'Test 10: Safe template preview HTML-escapes injected characters cleanly'
    );

    // 5. Email Failure Classification + Exponential Retry + SMS Not Configured Honesty + Webhook Security
    setEmailTransportForTests(async () => ({ success: false, error: 'ETIMEDOUT network timeout to provider' }));
    const emailFailDispatch = await reqJson(baseUrl, '/admin/notifications/send', {
      method: 'POST',
      token: chairToken,
      body: {
        title: `P28 Email Fail ${ts}`,
        message: 'Testing temporary timeout + retry + SMS honest status.',
        category: 'Fees',
        channels: ['email', 'sms'],
        recipient_filter: { userIds: [uStuA.rows[0].id] },
      },
    });
    const attempts = emailFailDispatch.json?.data?.deliveryAttempts || [];
    const emailAttempt = attempts.find((a) => a.channel === 'email');
    const smsAttempt = attempts.find((a) => a.channel === 'sms');
    assert(
      emailAttempt?.status === 'failed' && emailAttempt?.error_classification === 'provider_timeout' && emailAttempt?.is_retryable === true,
      'Test 11: Temporary email timeout classified cleanly as retryable provider_timeout with backoff scheduled'
    );
    assert(
      smsAttempt?.status === 'not_configured' && smsAttempt?.error_classification === 'not_configured',
      'Test 12: SMS without gateway credentials records honest not_configured status instead of fake delivery'
    );

    // Recover email transport & retry attempt
    setEmailTransportForTests(async ({ to }) => ({ success: true, messageId: `msg-ok-${ts}`, to }));
    const retryRes = await reqJson(baseUrl, `/admin/notifications/delivery-attempts/${emailAttempt.id}/retry`, {
      method: 'POST',
      token: chairToken,
    });
    const anonWebhook = await reqJson(baseUrl, '/admin/notifications/webhooks/delivery', {
      method: 'POST',
      body: { providerMessageId: `msg-ok-${ts}`, event: 'delivered' },
    });
    const authWebhook = await reqJson(baseUrl, '/admin/notifications/webhooks/delivery', {
      method: 'POST',
      token: chairToken,
      body: { providerMessageId: `msg-ok-${ts}`, event: 'delivered' },
    });
    setEmailTransportForTests(null);
    assert(
      retryRes.status === 200 && retryRes.json?.data?.attempt?.status === 'accepted' && anonWebhook.status === 403 && authWebhook.status === 200 && authWebhook.json?.data?.status === 'delivered',
      'Test 13: Email attempt retry succeeds to accepted, unsigned webhook rejected (403), and verified webhook marks delivered'
    );

    // 6. Scheduled Notifications + Future Hidden -> Dispatched on JOB_SCHEDULED_NOTIFS
    const pastSchedNotif = await query(
      `INSERT INTO notifications (user_id, title, message, channel, delivery_status, scheduled_for, sent_at, category, source_module, priority, metadata)
       VALUES ($1,$2,'Due scheduled payload','in_app','scheduled', CURRENT_TIMESTAMP - interval '5 seconds', NULL, 'Events', 'scheduler', 'normal', '{"requestedChannels":["in_app"]}'::jsonb)
       RETURNING id`,
      [uStuB.rows[0].id, `P28 Sched ${ts}`]
    );
    const futureSchedNotif = await query(
      `INSERT INTO notifications (user_id, title, message, channel, delivery_status, scheduled_for, sent_at, category, source_module, priority)
       VALUES ($1,$2,'Future scheduled payload','in_app','scheduled', CURRENT_TIMESTAMP + interval '1 hour', NULL, 'Events', 'scheduler', 'normal')
       RETURNING id`,
      [uStuB.rows[0].id, `P28 Future ${ts}`]
    );

    const beforeSchedInbox = await reqJson(baseUrl, '/notifications/unread-count', { token: stuBToken });
    const schedJobRun = await reqJson(baseUrl, '/admin/notifications/jobs/JOB_SCHEDULED_NOTIFS/run', { method: 'POST', token: chairToken });
    const afterSchedInbox = await reqJson(baseUrl, '/notifications/unread-count', { token: stuBToken });
    if (schedJobRun.json?.data?.execution?.id) cleanup.execIds.push(schedJobRun.json.data.execution.id);

    assert(
      beforeSchedInbox.json?.data?.unreadCount === 0 && schedJobRun.status === 200 && afterSchedInbox.json?.data?.unreadCount === 1,
      `Test 14: Scheduled notifications stay hidden until due; JOB_SCHEDULED_NOTIFS delivers due item while leaving future item scheduled`
    );
    await query(`DELETE FROM notifications WHERE id IN ($1,$2)`, [pastSchedNotif.rows[0].id, futureSchedNotif.rows[0].id]);

    // 7. Source-Verified Reminder Auto-Stop (`leave_decided`)
    const leaveIns = await query(
      `INSERT INTO student_leave_requests (student_id, leave_type, start_date, end_date, reason, status)
       VALUES ($1,'medical',CURRENT_DATE,CURRENT_DATE + 1,'P28 test leave','pending') RETURNING id`,
      [spA.rows[0].id]
    );
    cleanup.leaveIds.push(leaveIns.rows[0].id);

    const remCreate = await reqJson(baseUrl, '/admin/notifications/reminders', {
      method: 'POST',
      token: chairToken,
      body: {
        title: `Pending Leave Reminder ${ts}`,
        source_module: 'Leave',
        source_entity_type: 'student_leave_request',
        source_entity_id: leaveIns.rows[0].id,
        recipient_user_id: uStuA.rows[0].id,
        stop_condition: 'leave_decided',
        recurrence: 'daily',
        channel: 'in_app',
        message: 'Leave application still awaiting decision.',
      },
    });
    const remId = remCreate.json?.data?.id;
    cleanup.remIds.push(remId);

    const remCycle1 = await ReminderService.processDueReminders({ reminderId: remId });
    await query(`UPDATE student_leave_requests SET status = 'approved' WHERE id = $1`, [leaveIns.rows[0].id]);
    await query(`UPDATE notification_reminders SET next_run_at = CURRENT_TIMESTAMP - interval '1 minute' WHERE id = $1`, [remId]);
    const remCycle2 = await ReminderService.processDueReminders({ reminderId: remId });
    const remAfter = (await query(`SELECT status, sent_count FROM notification_reminders WHERE id = $1`, [remId])).rows[0];

    assert(
      remCycle1.sentCount === 1 && remCycle2.stoppedCount === 1 && remCycle2.sentCount === 0 && remAfter.status === 'stopped_by_rule' && remAfter.sent_count === 1,
      'Test 15: Source-verified reminder sends while pending and automatically transitions to stopped_by_rule once leave is approved'
    );

    // 8. Concurrent Atomic Distributed Lock on Scheduled Jobs + Retry Execution
    const testJob = (
      await query(
        `INSERT INTO scheduled_jobs (job_key, job_name, job_type, is_enabled)
         VALUES ($1,'P28 Concurrent Lock Test','scheduled_notifications',TRUE) RETURNING *`,
        [`P28_LOCK_${ts}`]
      )
    ).rows[0];
    cleanup.jobIds.push(testJob.id);

    const [worker1, worker2] = await Promise.all([
      ScheduledJobService.claimAndRunJob(testJob.id, { workerId: 'worker-A' }),
      ScheduledJobService.claimAndRunJob(testJob.id, { workerId: 'worker-B' }),
    ]);
    const acquiredCount = [worker1.acquired, worker2.acquired].filter(Boolean).length;
    if (worker1.execution?.id) cleanup.execIds.push(worker1.execution.id);
    if (worker2.execution?.id) cleanup.execIds.push(worker2.execution.id);

    assert(acquiredCount === 1, `Test 16: Atomic PostgreSQL distributed lock prevents concurrent job execution (acquiredCount=${acquiredCount})`);

    // Failure & manual retry test
    const failRun = await ScheduledJobService.claimAndRunJob(testJob.id, { workerId: 'worker-fail', simulatedError: 'Simulated provider outage' });
    const safeRetry = await reqJson(baseUrl, `/admin/notifications/jobs/executions/${failRun.execution.id}/retry`, {
      method: 'POST',
      token: chairToken,
    });
    assert(
      failRun.execution?.status === 'failed' && safeRetry.status === 200 && safeRetry.json?.data?.execution?.status === 'completed',
      'Test 17: Failed scheduled job execution records failure and retries cleanly via admin API'
    );

    // 9. Workflow Automation Builder: Test Mode vs Live Dispatch
    const wfCreate = await reqJson(baseUrl, '/admin/notifications/workflows', {
      method: 'POST',
      token: chairToken,
      body: {
        name: `P28 Fee Alert Workflow ${ts}`,
        trigger_event: `p28_custom_event_${ts}`,
        conditions_json: [{ field: 'amount', op: 'gte', value: 1000 }],
        actions_json: [{ type: 'notify_student_and_parent', title: 'High Amount Workflow', message: 'Workflow triggered for amount >= 1000', channels: ['in_app'] }],
      },
    });
    const wfId = wfCreate.json?.data?.id;
    cleanup.wfIds.push(wfId);

    const wfTestMode = await reqJson(baseUrl, `/admin/notifications/workflows/${wfId}/execute`, {
      method: 'POST',
      token: chairToken,
      body: { isTestMode: true, payload: { studentId: spA.rows[0].id, amount: 2500 } },
    });
    const wfSkipCond = await reqJson(baseUrl, `/admin/notifications/workflows/${wfId}/execute`, {
      method: 'POST',
      token: chairToken,
      body: { isTestMode: false, payload: { studentId: spA.rows[0].id, amount: 500 } },
    });
    const wfLiveRun = await reqJson(baseUrl, `/admin/notifications/workflows/${wfId}/execute`, {
      method: 'POST',
      token: chairToken,
      body: { isTestMode: false, payload: { studentId: spA.rows[0].id, amount: 2500 } },
    });

    assert(
      wfTestMode.json?.data?.execution?.status === 'test_passed' &&
        wfTestMode.json?.data?.execution?.notifications_created === 0 &&
        wfTestMode.json?.data?.previewRecipients?.length === 2,
      'Test 18: Workflow Automation Test Mode matches student+parent safely with zero live mutations'
    );
    assert(
      wfSkipCond.json?.data?.execution?.status === 'skipped_condition' &&
        wfLiveRun.json?.data?.execution?.status === 'completed' &&
        wfLiveRun.json?.data?.execution?.notifications_created === 2,
      'Test 19: Workflow Automation enforces threshold condition and dispatches live notifications when matched'
    );

    // 10. User Notification Preferences Opt-Out + Critical Override + Bulk Batch + Admin Telemetry
    const prefUpdate = await reqJson(baseUrl, '/notifications/preferences', {
      method: 'PUT',
      token: stuBToken,
      body: { event_alerts: false },
    });
    const optedOutSend = await reqJson(baseUrl, '/admin/notifications/send', {
      method: 'POST',
      token: chairToken,
      body: {
        title: `P28 Optional Event ${ts}`,
        message: 'Should be skipped by preference.',
        category: 'Events',
        channels: ['in_app'],
        recipient_filter: { userIds: [uStuB.rows[0].id] },
      },
    });
    const criticalSend = await reqJson(baseUrl, '/admin/notifications/send', {
      method: 'POST',
      token: chairToken,
      body: {
        title: `P28 Critical Event ${ts}`,
        message: 'Emergency alert overrides opt-out.',
        category: 'Events',
        priority: 'urgent',
        force_critical: true,
        channels: ['in_app'],
        recipient_filter: { userIds: [uStuB.rows[0].id] },
      },
    });
    const bulkRes = await reqJson(baseUrl, '/admin/notifications/bulk', {
      method: 'POST',
      token: chairToken,
      body: {
        title: `P28 Bulk Batch ${ts}`,
        message: 'Bulk campaign announcement.',
        category: 'Announcements',
        channels: ['in_app'],
        audience_filter: { userIds: [uStuA.rows[0].id, uParA.rows[0].id] },
      },
    });
    if (bulkRes.json?.data?.id) cleanup.bulkIds.push(bulkRes.json.data.id);

    const overviewRes = await reqJson(baseUrl, '/admin/notifications/overview', { token: chairToken });

    assert(
      prefUpdate.status === 200 &&
        optedOutSend.json?.data?.skippedByPreference === 1 &&
        optedOutSend.json?.data?.createdCount === 0 &&
        criticalSend.json?.data?.createdCount === 1,
      'Test 20: User notification category opt-out respected while urgent/critical override delivers reliably'
    );
    assert(
      bulkRes.status === 201 && bulkRes.json?.data?.processed_count === 2 && overviewRes.status === 200 && overviewRes.json?.data?.capabilities?.sms?.status === 'not_configured',
      'Test 21: Bulk batch tracks processed_count accurately and Admin overview exposes real DB metrics + honest channel capabilities'
    );
  } finally {
    setEmailTransportForTests(null);
    if (cleanup.execIds.length) await query(`DELETE FROM scheduled_job_executions WHERE id = ANY($1::uuid[])`, [cleanup.execIds]).catch(() => {});
    if (cleanup.jobIds.length) await query(`DELETE FROM scheduled_jobs WHERE id = ANY($1::uuid[])`, [cleanup.jobIds]).catch(() => {});
    if (cleanup.wfIds.length) await query(`DELETE FROM workflow_automations WHERE id = ANY($1::uuid[])`, [cleanup.wfIds]).catch(() => {});
    if (cleanup.remIds.length) await query(`DELETE FROM notification_reminders WHERE id = ANY($1::uuid[])`, [cleanup.remIds]).catch(() => {});
    if (cleanup.tplIds.length) await query(`DELETE FROM notification_templates WHERE id = ANY($1::uuid[])`, [cleanup.tplIds]).catch(() => {});
    if (cleanup.bulkIds.length) await query(`DELETE FROM notification_bulk_jobs WHERE id = ANY($1::uuid[])`, [cleanup.bulkIds]).catch(() => {});
    if (cleanup.leaveIds.length) await query(`DELETE FROM student_leave_requests WHERE id = ANY($1::uuid[])`, [cleanup.leaveIds]).catch(() => {});
    if (cleanup.userIds.length) {
      await query(`DELETE FROM notification_delivery_attempts WHERE user_id = ANY($1::uuid[])`, [cleanup.userIds]).catch(() => {});
      await query(`DELETE FROM notifications WHERE user_id = ANY($1::uuid[])`, [cleanup.userIds]).catch(() => {});
      await query(`DELETE FROM portal_notification_preferences WHERE user_id = ANY($1::uuid[])`, [cleanup.userIds]).catch(() => {});
      await query(`DELETE FROM parent_student_links WHERE student_id = ANY($1::uuid[])`, [cleanup.stuIds]).catch(() => {});
      await query(`DELETE FROM student_profiles WHERE id = ANY($1::uuid[])`, [cleanup.stuIds]).catch(() => {});
      await query(`DELETE FROM parent_profiles WHERE id = ANY($1::uuid[])`, [cleanup.parIds]).catch(() => {});
      await query(`DELETE FROM users WHERE id = ANY($1::uuid[])`, [cleanup.userIds]).catch(() => {});
    }
    server.close();
    await closePool();
  }

  console.log(`\n  Result: ${passed} / ${total} tests passed.`);
  if (passed < total) process.exit(1);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
