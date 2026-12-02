-- =====================================================================
-- MIGRATION 036: COMPLETE COMMUNICATION, MESSAGING, CIRCULARS,
-- COMPLAINTS, FEEDBACK, APPOINTMENTS, PTM & NOTIFICATION SYSTEM (PROMPT 16)
-- Reuses & extends complaints, complaint_replies, announcements,
-- notifications, email_dispatch_logs, academic_years, branches, sections,
-- faculty_profiles, student_profiles, parent_profiles, parent_student_links.
-- =====================================================================

-- 1. Extend Canonical Announcements (College + Class + Pinned + Expiry + Targets)
DO $$
BEGIN
  ALTER TABLE announcements DROP CONSTRAINT IF EXISTS announcements_audience_check;
EXCEPTION WHEN OTHERS THEN NULL;
END $$;

ALTER TABLE announcements
  ADD COLUMN IF NOT EXISTS academic_year_id INTEGER REFERENCES academic_years(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS category VARCHAR(80) NOT NULL DEFAULT 'general',
  ADD COLUMN IF NOT EXISTS announcement_scope VARCHAR(30) NOT NULL DEFAULT 'college', -- college | class
  ADD COLUMN IF NOT EXISTS is_pinned BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS department_id INTEGER REFERENCES departments(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS status VARCHAR(30) NOT NULL DEFAULT 'published';

CREATE TABLE IF NOT EXISTS announcement_targets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  announcement_id UUID NOT NULL REFERENCES announcements(id) ON DELETE CASCADE,
  target_type VARCHAR(40) NOT NULL, -- all | role | year | branch | section | department
  target_role VARCHAR(50),
  year_id INTEGER REFERENCES years(id) ON DELETE CASCADE,
  branch_id INTEGER REFERENCES branches(id) ON DELETE CASCADE,
  section_id INTEGER REFERENCES sections(id) ON DELETE CASCADE,
  department_id INTEGER REFERENCES departments(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_ann_targets_ann ON announcement_targets(announcement_id);

-- 2. Extend Canonical Notifications & Email Dispatch Logs (Idempotent Multi-Channel Delivery)
ALTER TABLE notifications
  ADD COLUMN IF NOT EXISTS channel VARCHAR(30) NOT NULL DEFAULT 'in_app',
  ADD COLUMN IF NOT EXISTS delivery_status VARCHAR(30) NOT NULL DEFAULT 'delivered',
  ADD COLUMN IF NOT EXISTS failure_reason TEXT,
  ADD COLUMN IF NOT EXISTS idempotency_key VARCHAR(160),
  ADD COLUMN IF NOT EXISTS related_entity_type VARCHAR(60),
  ADD COLUMN IF NOT EXISTS related_entity_id VARCHAR(100);

CREATE UNIQUE INDEX IF NOT EXISTS uq_notifications_idem_user
  ON notifications(idempotency_key, user_id)
  WHERE idempotency_key IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_notifications_user_read ON notifications(user_id, is_read, created_at DESC);

ALTER TABLE email_dispatch_logs
  ADD COLUMN IF NOT EXISTS template_id UUID,
  ADD COLUMN IF NOT EXISTS retry_count INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS idempotency_key VARCHAR(160),
  ADD COLUMN IF NOT EXISTS related_entity_type VARCHAR(60),
  ADD COLUMN IF NOT EXISTS related_entity_id VARCHAR(100);

CREATE UNIQUE INDEX IF NOT EXISTS uq_email_logs_idem ON email_dispatch_logs(idempotency_key) WHERE idempotency_key IS NOT NULL;

-- 3. Internal Messaging System (Threads, Participants, Messages, Attachments, Read Receipts, Groups)
CREATE TABLE IF NOT EXISTS communication_groups (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(160) NOT NULL,
  description TEXT,
  group_type VARCHAR(40) NOT NULL DEFAULT 'custom', -- faculty_group | class_section | parents_class | department | administrative | custom
  branch_id INTEGER REFERENCES branches(id) ON DELETE SET NULL,
  year_id INTEGER REFERENCES years(id) ON DELETE SET NULL,
  section_id INTEGER REFERENCES sections(id) ON DELETE SET NULL,
  created_by UUID REFERENCES users(id) ON DELETE SET NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS communication_group_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id UUID NOT NULL REFERENCES communication_groups(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  member_role VARCHAR(40) NOT NULL DEFAULT 'member',
  added_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(group_id, user_id)
);

CREATE TABLE IF NOT EXISTS communication_threads (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  subject VARCHAR(255) NOT NULL,
  thread_type VARCHAR(40) NOT NULL DEFAULT 'direct', -- direct | group | parent_faculty | student_faculty | administrative
  priority VARCHAR(20) NOT NULL DEFAULT 'normal', -- normal | important | urgent
  related_branch_id INTEGER REFERENCES branches(id) ON DELETE SET NULL,
  related_section_id INTEGER REFERENCES sections(id) ON DELETE SET NULL,
  related_student_id UUID REFERENCES student_profiles(id) ON DELETE SET NULL,
  group_id UUID REFERENCES communication_groups(id) ON DELETE SET NULL,
  created_by UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  last_message_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  is_locked BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_comm_threads_last_msg ON communication_threads(last_message_at DESC);

CREATE TABLE IF NOT EXISTS communication_thread_participants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  thread_id UUID NOT NULL REFERENCES communication_threads(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role_snapshot VARCHAR(50),
  is_archived BOOLEAN NOT NULL DEFAULT FALSE,
  is_starred BOOLEAN NOT NULL DEFAULT FALSE,
  is_deleted_for_user BOOLEAN NOT NULL DEFAULT FALSE,
  joined_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(thread_id, user_id)
);
CREATE INDEX IF NOT EXISTS idx_comm_part_user ON communication_thread_participants(user_id, is_archived, is_deleted_for_user);

CREATE TABLE IF NOT EXISTS communication_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  thread_id UUID NOT NULL REFERENCES communication_threads(id) ON DELETE CASCADE,
  sender_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  body TEXT NOT NULL,
  is_important BOOLEAN NOT NULL DEFAULT FALSE,
  idempotency_key VARCHAR(160),
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_comm_msg_idem ON communication_messages(thread_id, sender_id, idempotency_key) WHERE idempotency_key IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_comm_msg_thread ON communication_messages(thread_id, created_at ASC);

CREATE TABLE IF NOT EXISTS communication_message_attachments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  message_id UUID NOT NULL REFERENCES communication_messages(id) ON DELETE CASCADE,
  file_name VARCHAR(255) NOT NULL,
  file_type VARCHAR(120) DEFAULT 'application/pdf',
  file_size INTEGER DEFAULT 0,
  storage_path TEXT NOT NULL,
  file_url TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS communication_message_reads (
  message_id UUID NOT NULL REFERENCES communication_messages(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  read_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (message_id, user_id)
);

-- 4. Official Circulars, Approval Workflow & Version History
CREATE TABLE IF NOT EXISTS official_circulars (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  circular_number VARCHAR(80) NOT NULL UNIQUE,
  title VARCHAR(255) NOT NULL,
  category VARCHAR(80) NOT NULL DEFAULT 'General', -- Academic | Examination | Attendance | Fee-related | Admission | Holiday | Event | Administrative | Parent information | Emergency | General
  description TEXT NOT NULL,
  circular_date DATE NOT NULL DEFAULT CURRENT_DATE,
  effective_date DATE,
  expiry_date DATE,
  academic_year_id INTEGER REFERENCES academic_years(id) ON DELETE SET NULL,
  target_audience VARCHAR(60) NOT NULL DEFAULT 'all', -- all | students | parents | faculty | staff | branch | section
  branch_id INTEGER REFERENCES branches(id) ON DELETE SET NULL,
  year_id INTEGER REFERENCES years(id) ON DELETE SET NULL,
  section_id INTEGER REFERENCES sections(id) ON DELETE SET NULL,
  attachment_url TEXT,
  attachment_name VARCHAR(255),
  requires_approval BOOLEAN NOT NULL DEFAULT FALSE,
  status VARCHAR(40) NOT NULL DEFAULT 'draft', -- draft | pending_approval | approved | rejected | published | expired | archived
  version_number INTEGER NOT NULL DEFAULT 1,
  published_by UUID REFERENCES users(id) ON DELETE SET NULL,
  approved_by UUID REFERENCES users(id) ON DELETE SET NULL,
  approved_at TIMESTAMPTZ,
  published_at TIMESTAMPTZ,
  created_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_circulars_status ON official_circulars(status, circular_date DESC);

CREATE TABLE IF NOT EXISTS circular_approvals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  circular_id UUID NOT NULL REFERENCES official_circulars(id) ON DELETE CASCADE,
  action VARCHAR(40) NOT NULL, -- submitted | approved | rejected | published | archived
  acted_by UUID REFERENCES users(id) ON DELETE SET NULL,
  remarks TEXT,
  acted_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS circular_versions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  circular_id UUID NOT NULL REFERENCES official_circulars(id) ON DELETE CASCADE,
  version_number INTEGER NOT NULL,
  title VARCHAR(255) NOT NULL,
  description TEXT NOT NULL,
  snapshot_json JSONB NOT NULL,
  edited_by UUID REFERENCES users(id) ON DELETE SET NULL,
  edited_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS circular_acknowledgements (
  circular_id UUID NOT NULL REFERENCES official_circulars(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  acknowledged_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (circular_id, user_id)
);

-- 5. Emergency Notifications & Notice Bookmarks
CREATE TABLE IF NOT EXISTS emergency_notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title VARCHAR(255) NOT NULL,
  message TEXT NOT NULL,
  target_audience VARCHAR(60) NOT NULL DEFAULT 'all',
  branch_id INTEGER REFERENCES branches(id) ON DELETE SET NULL,
  section_id INTEGER REFERENCES sections(id) ON DELETE SET NULL,
  channels TEXT[] DEFAULT '{in_app,email}',
  publish_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  expires_at TIMESTAMPTZ,
  idempotency_key VARCHAR(160) UNIQUE,
  recipient_count INTEGER NOT NULL DEFAULT 0,
  issued_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS notice_bookmarks (
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  notice_kind VARCHAR(30) NOT NULL, -- circular | announcement
  notice_id UUID NOT NULL,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id, notice_kind, notice_id)
);

-- 6. Extend Canonical Complaints System (Ownership, Confidentiality, Assignments, Internal Notes, Resolution History)
DO $$
BEGIN
  ALTER TABLE complaints DROP CONSTRAINT IF EXISTS complaints_status_check;
EXCEPTION WHEN OTHERS THEN NULL;
END $$;

ALTER TABLE complaints
  ADD COLUMN IF NOT EXISTS related_department VARCHAR(120),
  ADD COLUMN IF NOT EXISTS related_branch_id INTEGER REFERENCES branches(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS related_section_id INTEGER REFERENCES sections(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS related_student_id UUID REFERENCES student_profiles(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS priority VARCHAR(30) NOT NULL DEFAULT 'normal', -- low | normal | high | urgent
  ADD COLUMN IF NOT EXISTS target_resolution_date DATE,
  ADD COLUMN IF NOT EXISTS submitted_for_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS resolution_summary TEXT,
  ADD COLUMN IF NOT EXISTS resolved_by UUID REFERENCES users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS resolved_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS closed_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS complainant_feedback TEXT,
  ADD COLUMN IF NOT EXISTS complainant_rating INTEGER;

CREATE TABLE IF NOT EXISTS complaint_assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  complaint_id UUID NOT NULL REFERENCES complaints(id) ON DELETE CASCADE,
  assigned_to UUID REFERENCES users(id) ON DELETE SET NULL,
  assigned_department VARCHAR(120),
  assigned_by UUID REFERENCES users(id) ON DELETE SET NULL,
  target_date DATE,
  assignment_note TEXT,
  assigned_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS complaint_status_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  complaint_id UUID NOT NULL REFERENCES complaints(id) ON DELETE CASCADE,
  previous_status VARCHAR(40),
  new_status VARCHAR(40) NOT NULL,
  changed_by UUID REFERENCES users(id) ON DELETE SET NULL,
  remarks TEXT,
  is_visible_to_complainant BOOLEAN NOT NULL DEFAULT TRUE,
  changed_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_comp_hist_comp ON complaint_status_history(complaint_id, changed_at ASC);

CREATE TABLE IF NOT EXISTS complaint_internal_notes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  complaint_id UUID NOT NULL REFERENCES complaints(id) ON DELETE CASCADE,
  author_id UUID REFERENCES users(id) ON DELETE SET NULL,
  note TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS complaint_resolutions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  complaint_id UUID NOT NULL REFERENCES complaints(id) ON DELETE CASCADE,
  resolution_text TEXT NOT NULL,
  action_taken TEXT,
  resolved_by UUID REFERENCES users(id) ON DELETE SET NULL,
  resolved_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 7. Separate Suggestions & Feedback System (Never Auto-Treated As Complaints)
CREATE TABLE IF NOT EXISTS suggestions_feedback (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  feedback_code VARCHAR(50) NOT NULL UNIQUE,
  submitted_by UUID REFERENCES users(id) ON DELETE SET NULL,
  category VARCHAR(80) NOT NULL, -- academic | teaching | facility | administrative | event | general
  title VARCHAR(220) NOT NULL,
  description TEXT NOT NULL,
  is_anonymous BOOLEAN NOT NULL DEFAULT FALSE,
  related_branch_id INTEGER REFERENCES branches(id) ON DELETE SET NULL,
  reviewer_id UUID REFERENCES users(id) ON DELETE SET NULL,
  status VARCHAR(30) NOT NULL DEFAULT 'submitted', -- submitted | under_review | reviewed | action_planned | closed
  internal_notes TEXT,
  published_response TEXT,
  action_taken TEXT,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS feedback_review_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  feedback_id UUID NOT NULL REFERENCES suggestions_feedback(id) ON DELETE CASCADE,
  action VARCHAR(40) NOT NULL,
  reviewer_id UUID REFERENCES users(id) ON DELETE SET NULL,
  notes TEXT,
  acted_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 8. Appointment Management & History
CREATE TABLE IF NOT EXISTS appointments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  appointment_code VARCHAR(50) NOT NULL UNIQUE,
  requester_user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  related_student_id UUID REFERENCES student_profiles(id) ON DELETE SET NULL,
  staff_user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  purpose VARCHAR(220) NOT NULL,
  description TEXT,
  preferred_date DATE NOT NULL,
  preferred_time TIME NOT NULL,
  proposed_date DATE,
  proposed_time TIME,
  confirmed_date DATE,
  confirmed_time TIME,
  location_or_link TEXT,
  attachment_url TEXT,
  status VARCHAR(40) NOT NULL DEFAULT 'requested', -- requested | under_review | time_proposed | confirmed | rescheduled | cancelled | completed | no_show
  staff_remarks TEXT,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_appointments_users ON appointments(staff_user_id, requester_user_id, status);

CREATE TABLE IF NOT EXISTS appointment_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  appointment_id UUID NOT NULL REFERENCES appointments(id) ON DELETE CASCADE,
  previous_status VARCHAR(40),
  new_status VARCHAR(40) NOT NULL,
  proposed_date DATE,
  proposed_time TIME,
  remarks TEXT,
  acted_by UUID REFERENCES users(id) ON DELETE SET NULL,
  acted_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 9. Parent-Teacher Meetings, Invites, Attendance & Restricted Notes
CREATE TABLE IF NOT EXISTS parent_teacher_meetings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  meeting_code VARCHAR(50) NOT NULL UNIQUE,
  title VARCHAR(220) NOT NULL,
  agenda TEXT,
  meeting_scope VARCHAR(40) NOT NULL DEFAULT 'section', -- institution | branch | section | individual
  academic_year_id INTEGER REFERENCES academic_years(id) ON DELETE SET NULL,
  branch_id INTEGER REFERENCES branches(id) ON DELETE SET NULL,
  section_id INTEGER REFERENCES sections(id) ON DELETE SET NULL,
  meeting_date DATE NOT NULL,
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  meeting_mode VARCHAR(30) NOT NULL DEFAULT 'physical', -- physical | online | hybrid
  physical_location TEXT,
  online_meeting_link TEXT,
  host_faculty_id UUID REFERENCES faculty_profiles(id) ON DELETE SET NULL,
  created_by UUID REFERENCES users(id) ON DELETE SET NULL,
  status VARCHAR(30) NOT NULL DEFAULT 'scheduled', -- scheduled | in_progress | completed | cancelled
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS parent_teacher_meeting_invites (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  meeting_id UUID NOT NULL REFERENCES parent_teacher_meetings(id) ON DELETE CASCADE,
  parent_id UUID NOT NULL REFERENCES parent_profiles(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES student_profiles(id) ON DELETE CASCADE,
  rsvp_status VARCHAR(30) NOT NULL DEFAULT 'invited', -- invited | confirmed | reschedule_requested | declined
  rsvp_note TEXT,
  invited_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  responded_at TIMESTAMPTZ,
  UNIQUE(meeting_id, parent_id, student_id)
);

CREATE TABLE IF NOT EXISTS parent_teacher_meeting_attendance (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  meeting_id UUID NOT NULL REFERENCES parent_teacher_meetings(id) ON DELETE CASCADE,
  parent_id UUID NOT NULL REFERENCES parent_profiles(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES student_profiles(id) ON DELETE CASCADE,
  attendance_status VARCHAR(30) NOT NULL DEFAULT 'present', -- present | absent | late
  remarks TEXT,
  recorded_by UUID REFERENCES users(id) ON DELETE SET NULL,
  recorded_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(meeting_id, parent_id, student_id)
);

CREATE TABLE IF NOT EXISTS meeting_notes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  meeting_id UUID NOT NULL REFERENCES parent_teacher_meetings(id) ON DELETE CASCADE,
  student_id UUID REFERENCES student_profiles(id) ON DELETE SET NULL,
  author_user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  note_text TEXT NOT NULL,
  follow_up_action TEXT,
  is_confidential BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 10. Email Templates, Institutional Settings & Audit Trail
CREATE TABLE IF NOT EXISTS communication_email_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  template_code VARCHAR(80) NOT NULL UNIQUE,
  template_name VARCHAR(160) NOT NULL,
  subject_template VARCHAR(300) NOT NULL,
  body_html_template TEXT NOT NULL,
  version_number INTEGER NOT NULL DEFAULT 1,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  updated_by UUID REFERENCES users(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

INSERT INTO communication_email_templates (template_code, template_name, subject_template, body_html_template) VALUES
  ('WELCOME_MESSAGE', 'Welcome Message', 'Welcome to {{institutionName}}', '<p>Dear {{recipientName}}, welcome to the academic portal.</p>'),
  ('OFFICIAL_CIRCULAR', 'Official Circular', '[Circular {{circularNumber}}] {{title}}', '<p>Official Circular: <strong>{{title}}</strong></p><p>{{description}}</p>'),
  ('PARENT_NOTIFICATION', 'Parent Notification', '{{institutionName}} — Important Parent Update', '<p>Dear Parent, {{message}}</p>'),
  ('ASSIGNMENT_ANNOUNCEMENT', 'Assignment Announcement', 'Classwork Update: {{title}}', '<p>{{message}}</p>'),
  ('COMPLAINT_ACKNOWLEDGEMENT', 'Complaint Acknowledgement', 'Complaint Registered ({{ticket}})', '<p>Your grievance {{ticket}} has been registered and queued for review.</p>'),
  ('COMPLAINT_RESOLUTION', 'Complaint Resolution', 'Complaint Resolved ({{ticket}})', '<p>Resolution for {{ticket}}: {{resolution}}</p>'),
  ('APPOINTMENT_CONFIRMATION', 'Appointment Confirmation', 'Appointment Status: {{code}}', '<p>Appointment {{code}} on {{date}} at {{time}}.</p>'),
  ('PTM_INVITATION', 'Parent-Teacher Meeting Invitation', 'PTM Invitation: {{title}}', '<p>You are invited to {{title}} on {{date}} ({{startTime}} - {{endTime}}).</p>'),
  ('EMERGENCY_ANNOUNCEMENT', 'Emergency Announcement', 'URGENT NOTICE: {{title}}', '<p><strong>Emergency Alert:</strong> {{message}}</p>')
ON CONFLICT (template_code) DO NOTHING;

CREATE TABLE IF NOT EXISTS communication_settings (
  institution_id INTEGER PRIMARY KEY DEFAULT 1,
  allow_anonymous_feedback BOOLEAN NOT NULL DEFAULT TRUE,
  allow_student_bulk_broadcast BOOLEAN NOT NULL DEFAULT FALSE,
  allow_parent_bulk_broadcast BOOLEAN NOT NULL DEFAULT FALSE,
  allow_faculty_emergency_alert BOOLEAN NOT NULL DEFAULT FALSE,
  require_circular_approval BOOLEAN NOT NULL DEFAULT TRUE,
  max_attachment_mb INTEGER NOT NULL DEFAULT 15,
  max_message_length INTEGER NOT NULL DEFAULT 5000,
  updated_by UUID REFERENCES users(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);
INSERT INTO communication_settings (institution_id) VALUES (1) ON CONFLICT DO NOTHING;

CREATE TABLE IF NOT EXISTS communication_audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  actor_role VARCHAR(50),
  module VARCHAR(60) NOT NULL,
  action VARCHAR(60) NOT NULL,
  entity_type VARCHAR(60) NOT NULL,
  entity_id VARCHAR(100),
  details JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_comm_audit_created ON communication_audit_logs(created_at DESC);
