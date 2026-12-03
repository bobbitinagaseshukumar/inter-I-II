-- =====================================================================
-- Migration 047: Complete Notification Center, Automated Alerts,
--                Reminders, Durable Scheduled Jobs & Workflow Automation
-- Safely extends canonical notifications & portal_notification_preferences
-- while adding multi-channel delivery attempts, templates, rules,
-- reminders, atomically-locked scheduled jobs & workflow automations.
-- =====================================================================

-- 1. Safely Extend Canonical notifications table (reusing 036 columns & idempotency index uq_notifications_idem_user)
ALTER TABLE notifications
  ADD COLUMN IF NOT EXISTS category VARCHAR(60) DEFAULT 'general',
  ADD COLUMN IF NOT EXISTS source_module VARCHAR(80) DEFAULT 'system',
  ADD COLUMN IF NOT EXISTS priority VARCHAR(20) NOT NULL DEFAULT 'normal' CHECK (priority IN ('low','normal','high','urgent')),
  ADD COLUMN IF NOT EXISTS scheduled_for TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS sent_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  ADD COLUMN IF NOT EXISTS is_archived BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS metadata JSONB DEFAULT '{}'::jsonb;

CREATE INDEX IF NOT EXISTS idx_notif_sched_status
  ON notifications(scheduled_for, delivery_status) WHERE scheduled_for IS NOT NULL;

-- 2. Extend existing portal_notification_preferences
ALTER TABLE portal_notification_preferences
  ADD COLUMN IF NOT EXISTS in_app_alerts BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS push_alerts BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS security_alerts BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS quiet_hours_start VARCHAR(10),
  ADD COLUMN IF NOT EXISTS quiet_hours_end VARCHAR(10),
  ADD COLUMN IF NOT EXISTS digest_frequency VARCHAR(20) NOT NULL DEFAULT 'instant' CHECK (digest_frequency IN ('instant','daily','weekly')),
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP;

-- 3. Multi-channel delivery tracking & retry classification
CREATE TABLE IF NOT EXISTS notification_delivery_attempts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  notification_id UUID REFERENCES notifications(id) ON DELETE CASCADE,
  user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  channel VARCHAR(30) NOT NULL CHECK (channel IN ('in_app','email','sms','push')),
  provider_name VARCHAR(60) NOT NULL,
  recipient_contact VARCHAR(255),
  status VARCHAR(30) NOT NULL DEFAULT 'queued'
    CHECK (status IN ('queued','processing','accepted','delivered','bounced','rejected','failed','not_configured','dead_letter')),
  provider_message_id VARCHAR(255),
  error_classification VARCHAR(60), -- 'temporary_network', 'provider_timeout', 'invalid_recipient', 'not_configured', 'permanent_rejection'
  error_message TEXT,
  is_retryable BOOLEAN NOT NULL DEFAULT FALSE,
  attempt_number INT NOT NULL DEFAULT 1,
  max_attempts INT NOT NULL DEFAULT 3,
  next_retry_at TIMESTAMPTZ,
  idempotency_key VARCHAR(200) UNIQUE,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_nda_status_retry ON notification_delivery_attempts(status, next_retry_at);
CREATE INDEX IF NOT EXISTS idx_nda_notif ON notification_delivery_attempts(notification_id);

-- 4. Multi-channel Notification Templates & Version History
CREATE TABLE IF NOT EXISTS notification_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  template_key VARCHAR(100) UNIQUE NOT NULL,
  name VARCHAR(180) NOT NULL,
  category VARCHAR(60) NOT NULL DEFAULT 'general',
  channel VARCHAR(30) NOT NULL DEFAULT 'in_app' CHECK (channel IN ('in_app','email','sms','all')),
  subject_template VARCHAR(300) NOT NULL,
  body_template TEXT NOT NULL,
  allowed_variables TEXT[] NOT NULL DEFAULT ARRAY['student_name','parent_name','college_name','amount','due_date','receipt_number','exam_name','assignment_title','branch_name','academic_year'],
  language VARCHAR(20) NOT NULL DEFAULT 'en',
  status VARCHAR(30) NOT NULL DEFAULT 'published' CHECK (status IN ('draft','pending_approval','published','archived')),
  version_number INT NOT NULL DEFAULT 1,
  created_by UUID REFERENCES users(id) ON DELETE SET NULL,
  updated_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS notification_template_versions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  template_id UUID NOT NULL REFERENCES notification_templates(id) ON DELETE CASCADE,
  version_number INT NOT NULL,
  subject_template VARCHAR(300) NOT NULL,
  body_template TEXT NOT NULL,
  changed_by UUID REFERENCES users(id) ON DELETE SET NULL,
  change_note TEXT,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(template_id, version_number)
);

-- 5. Event & Automated Alert Rules
CREATE TABLE IF NOT EXISTS notification_rules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  rule_key VARCHAR(100) UNIQUE NOT NULL,
  rule_name VARCHAR(180) NOT NULL,
  description TEXT,
  source_module VARCHAR(80) NOT NULL,
  event_key VARCHAR(100) NOT NULL,
  condition_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  threshold_value NUMERIC(12,2),
  target_scope VARCHAR(60) NOT NULL DEFAULT 'affected_user_and_parent',
  template_id UUID REFERENCES notification_templates(id) ON DELETE SET NULL,
  channels TEXT[] NOT NULL DEFAULT ARRAY['in_app'],
  priority VARCHAR(20) NOT NULL DEFAULT 'normal',
  cooldown_minutes INT NOT NULL DEFAULT 60,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  last_evaluated_at TIMESTAMPTZ,
  last_triggered_at TIMESTAMPTZ,
  created_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 6. Source-Verified Reminders (Stops cleanly when condition satisfied)
CREATE TABLE IF NOT EXISTS notification_reminders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title VARCHAR(200) NOT NULL,
  source_module VARCHAR(80) NOT NULL,
  source_entity_type VARCHAR(80) NOT NULL,
  source_entity_id VARCHAR(120) NOT NULL,
  recipient_user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  stop_condition VARCHAR(60) NOT NULL DEFAULT 'none' CHECK (stop_condition IN ('none','fee_paid','assignment_submitted','book_returned','leave_decided')),
  recurrence VARCHAR(30) NOT NULL DEFAULT 'once' CHECK (recurrence IN ('once','daily','weekly')),
  channel VARCHAR(30) NOT NULL DEFAULT 'in_app',
  message TEXT NOT NULL,
  priority VARCHAR(20) NOT NULL DEFAULT 'normal',
  status VARCHAR(30) NOT NULL DEFAULT 'active' CHECK (status IN ('active','paused','completed','stopped_by_rule','cancelled')),
  next_run_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  last_sent_at TIMESTAMPTZ,
  sent_count INT NOT NULL DEFAULT 0,
  created_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_nr_status_next ON notification_reminders(status, next_run_at);

-- 7. Durable Scheduled Jobs with Distributed Atomic Locks & Dead-Letter Tracking
CREATE TABLE IF NOT EXISTS scheduled_jobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  job_key VARCHAR(100) UNIQUE NOT NULL,
  job_name VARCHAR(180) NOT NULL,
  description TEXT,
  job_type VARCHAR(60) NOT NULL, -- 'fee_reminders', 'attendance_alerts', 'library_overdue', 'scheduled_notifications', 'reminder_evaluator', 'retry_dispatcher'
  cron_expression VARCHAR(60) NOT NULL DEFAULT '*/15 * * * *',
  timezone VARCHAR(60) NOT NULL DEFAULT 'Asia/Kolkata',
  max_attempts INT NOT NULL DEFAULT 3,
  timeout_ms INT NOT NULL DEFAULT 30000,
  is_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  locked_by VARCHAR(120),
  locked_until TIMESTAMPTZ,
  last_run_at TIMESTAMPTZ,
  next_run_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  last_status VARCHAR(30) DEFAULT 'idle',
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS scheduled_job_executions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  job_id UUID NOT NULL REFERENCES scheduled_jobs(id) ON DELETE CASCADE,
  worker_id VARCHAR(120) NOT NULL,
  status VARCHAR(30) NOT NULL DEFAULT 'running'
    CHECK (status IN ('queued','running','completed','partially_completed','failed','dead_letter','cancelled')),
  started_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  finished_at TIMESTAMPTZ,
  duration_ms INT,
  records_processed INT NOT NULL DEFAULT 0,
  notifications_generated INT NOT NULL DEFAULT 0,
  attempt_number INT NOT NULL DEFAULT 1,
  error_message TEXT,
  metadata JSONB DEFAULT '{}'::jsonb
);

CREATE INDEX IF NOT EXISTS idx_sje_job_started ON scheduled_job_executions(job_id, started_at DESC);

-- 8. Workflow Automation Definitions & Execution Audit History
CREATE TABLE IF NOT EXISTS workflow_automations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(180) NOT NULL,
  description TEXT,
  trigger_event VARCHAR(100) NOT NULL,
  conditions_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  actions_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  requires_approval BOOLEAN NOT NULL DEFAULT FALSE,
  execution_count INT NOT NULL DEFAULT 0,
  last_executed_at TIMESTAMPTZ,
  created_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS workflow_execution_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  automation_id UUID NOT NULL REFERENCES workflow_automations(id) ON DELETE CASCADE,
  trigger_payload JSONB DEFAULT '{}'::jsonb,
  is_test_mode BOOLEAN NOT NULL DEFAULT FALSE,
  status VARCHAR(30) NOT NULL DEFAULT 'completed' CHECK (status IN ('completed','skipped_condition','failed','test_passed')),
  notifications_created INT NOT NULL DEFAULT 0,
  summary TEXT,
  executed_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 9. Bulk Notification Batches
CREATE TABLE IF NOT EXISTS notification_bulk_jobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title VARCHAR(200) NOT NULL,
  message TEXT NOT NULL,
  category VARCHAR(60) NOT NULL DEFAULT 'announcement',
  audience_filter JSONB NOT NULL DEFAULT '{}'::jsonb,
  channels TEXT[] NOT NULL DEFAULT ARRAY['in_app'],
  total_recipients INT NOT NULL DEFAULT 0,
  processed_count INT NOT NULL DEFAULT 0,
  failed_count INT NOT NULL DEFAULT 0,
  status VARCHAR(30) NOT NULL DEFAULT 'queued' CHECK (status IN ('draft','scheduled','queued','processing','completed','partial','cancelled')),
  scheduled_for TIMESTAMPTZ,
  created_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- =====================================================================
-- SEED INITIAL TEMPLATES, RULES, SCHEDULED JOBS & SAFE AUTOMATIONS
-- =====================================================================

INSERT INTO notification_templates (template_key, name, category, channel, subject_template, body_template)
VALUES
  ('FEE_INSTALLMENT_REMINDER', 'Fee Installment Reminder', 'Fees', 'all', 'Fee Payment Reminder — {{college_name}}', 'Dear {{parent_name}}, fee installment of ₹{{amount}} for {{student_name}} ({{admission_number}}) is due by {{due_date}}.'),
  ('FEE_RECEIPT_CONFIRMED', 'Verified Fee Receipt', 'Fees', 'all', 'Payment Verified (Receipt {{receipt_number}})', 'Thank you! Payment of ₹{{amount}} for {{student_name}} has been verified. Receipt #{{receipt_number}} is ready in your portal.'),
  ('ATTENDANCE_SHORTAGE_ALERT', 'Attendance Shortage Alert', 'Attendance', 'all', 'Attendance Alert — {{student_name}}', 'Important: Attendance for {{student_name}} ({{branch_name}}) is currently below the required threshold. Please check the Attendance portal.'),
  ('EXAM_RESULT_PUBLISHED', 'Examination Results Published', 'Examinations', 'in_app', '{{exam_name}} Results Published', 'Results for {{exam_name}} have been officially published. Log in to view your marksheet.'),
  ('LEAVE_DECISION_NOTICE', 'Leave Request Decision', 'Leave', 'in_app', 'Leave Application Update', 'Your leave request has been updated. Open Leave Management for full details.'),
  ('LIBRARY_OVERDUE_REMINDER', 'Library Overdue Reminder', 'Library', 'in_app', 'Overdue Library Return Notice', 'Please return overdue library book(s) promptly to avoid additional daily late fines.')
ON CONFLICT (template_key) DO NOTHING;

INSERT INTO notification_rules (rule_key, rule_name, description, source_module, event_key, threshold_value, target_scope, channels, priority, cooldown_minutes)
VALUES
  ('FEE_OVERDUE_PARENT_REMINDER', 'Overdue Fee Installment Alert', 'Alerts student and verified parent when fee balance exceeds threshold past due window.', 'Fee Management', 'fee_overdue', 500, 'student_and_verified_parent', ARRAY['in_app','email'], 'high', 1440),
  ('ATTENDANCE_BELOW_75', 'Low Student Attendance Threshold', 'Triggers parent & student notice when attendance drops below 75%.', 'Attendance Management', 'attendance_shortage', 75, 'student_and_verified_parent', ARRAY['in_app'], 'high', 720),
  ('LIBRARY_BOOK_OVERDUE', 'Library Return Overdue Rule', 'Notifies borrower when active loan passes due_date without return.', 'Library Management', 'library_overdue', 1, 'borrower_user', ARRAY['in_app'], 'normal', 1440),
  ('EXPENSE_APPROVAL_ALERT', 'Expense Approval Pending Alert', 'Notifies Chairman/Principal when an expense awaits signoff.', 'Expense Management', 'expense_submitted', 0, 'authorized_approver', ARRAY['in_app'], 'high', 120)
ON CONFLICT (rule_key) DO NOTHING;

INSERT INTO scheduled_jobs (job_key, job_name, description, job_type, cron_expression, is_enabled)
VALUES
  ('JOB_DUE_REMINDERS', 'Source-Verified Reminders Processor', 'Evaluates active fee, assignment, and library reminders and stops automatically once source condition resolves.', 'reminder_evaluator', '*/10 * * * *', TRUE),
  ('JOB_SCHEDULED_NOTIFS', 'Scheduled Notifications Dispatcher', 'Delivers queued scheduled notifications whose scheduled_for timestamp has arrived.', 'scheduled_notifications', '*/5 * * * *', TRUE),
  ('JOB_RETRY_FAILED_DELIVERIES', 'Retry Failed Channel Deliveries', 'Retries retryable temporary channel delivery failures with exponential backoff and moves exhausted items to dead-letter.', 'retry_dispatcher', '*/15 * * * *', TRUE),
  ('JOB_LIBRARY_OVERDUE_CHECK', 'Library Overdue Notification Scanner', 'Identifies unreturned overdue books and notifies borrowers with deduplication.', 'library_overdue', '0 9 * * *', TRUE)
ON CONFLICT (job_key) DO NOTHING;

INSERT INTO workflow_automations (name, description, trigger_event, conditions_json, actions_json, is_active)
SELECT 'Payment Verified Receipt Workflow',
       'When payment is verified in PostgreSQL -> Resolve student & verified parent -> Dispatch In-App Receipt Notification.',
       'payment_verified',
       '[{"field":"status","op":"equals","value":"verified"}]'::jsonb,
       '[{"type":"notify_student_and_parent","template_key":"FEE_RECEIPT_CONFIRMED","channels":["in_app"]}]'::jsonb,
       TRUE
WHERE NOT EXISTS (SELECT 1 FROM workflow_automations WHERE trigger_event = 'payment_verified');
