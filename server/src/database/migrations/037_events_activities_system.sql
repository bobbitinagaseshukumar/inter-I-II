-- =====================================================================
-- MIGRATION 037: COMPLETE COLLEGE EVENTS, ACTIVITIES, SPORTS, CULTURAL,
-- CALENDAR, VENUES, REGISTRATION, CLUBS, CERTIFICATES & BUDGET SYSTEM (PROMPT 17)
-- Reuses & extends college_events, classrooms, labs, college_holidays,
-- academic_years, branches, sections, departments, faculty_profiles,
-- student_profiles, parent_profiles, parent_student_links, expense_requests,
-- notifications, communication_audit_logs, file_metadata.
-- =====================================================================

-- 1. Configurable Event Categories
CREATE TABLE IF NOT EXISTS event_categories (
  id SERIAL PRIMARY KEY,
  code VARCHAR(50) NOT NULL UNIQUE,
  name VARCHAR(120) NOT NULL,
  description TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

INSERT INTO event_categories (code, name, description) VALUES
  ('ACADEMIC', 'Academic', 'Academic symposia and scholastic events'),
  ('CULTURAL', 'Cultural', 'Cultural festivals, dance, music, drama and arts'),
  ('SPORTS', 'Sports', 'Athletic meets and inter-section tournaments'),
  ('TECHNICAL', 'Technical', 'Coding, robotics and technical showcases'),
  ('LITERARY', 'Literary', 'Debate, elocution, essay and literary events'),
  ('SCIENCE', 'Science', 'Science fairs and laboratory exhibitions'),
  ('MATHEMATICS', 'Mathematics', 'Mathematics olympiads and quizzes'),
  ('ARTS', 'Arts', 'Fine arts, painting and photography contests'),
  ('SOCIAL_SERVICE', 'Social Service', 'Community outreach and NSS activities'),
  ('WORKSHOP', 'Workshop', 'Hands-on training workshops'),
  ('SEMINAR', 'Seminar', 'Topic seminars and symposiums'),
  ('GUEST_LECTURE', 'Guest Lecture', 'Expert talks and industry lectures'),
  ('INDUSTRIAL_VISIT', 'Industrial Visit', 'Field and industry study visits'),
  ('EDUCATIONAL_TOUR', 'Educational Tour', 'Curated academic tours'),
  ('CELEBRATION', 'College Celebration', 'Annual day, independence day and campus celebrations'),
  ('CLUB_ACTIVITY', 'Club Activity', 'Student club meetings and events'),
  ('OTHER', 'Other', 'Custom institutional activities')
ON CONFLICT (code) DO NOTHING;

-- 2. Venues (Reusing existing classrooms / labs where applicable)
CREATE TABLE IF NOT EXISTS event_venues (
  id SERIAL PRIMARY KEY,
  code VARCHAR(60) NOT NULL UNIQUE,
  name VARCHAR(160) NOT NULL,
  venue_type VARCHAR(60) NOT NULL DEFAULT 'auditorium', -- auditorium | classroom | seminar_hall | laboratory | sports_ground | outdoor | meeting_room
  location TEXT,
  capacity INTEGER NOT NULL DEFAULT 100,
  available_equipment TEXT[] DEFAULT '{}',
  classroom_id INTEGER REFERENCES classrooms(id) ON DELETE SET NULL,
  lab_id INTEGER REFERENCES labs(id) ON DELETE SET NULL,
  maintenance_status VARCHAR(30) NOT NULL DEFAULT 'operational', -- operational | maintenance | closed
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

INSERT INTO event_venues (code, name, venue_type, location, capacity, available_equipment) VALUES
  ('AUD-MAIN', 'College Main Auditorium', 'auditorium', 'Central Academic Block Ground Floor', 500, ARRAY['Projector','PA System','Microphones','Stage Lighting']),
  ('SEM-01', 'Executive Seminar Hall', 'seminar_hall', 'Block B 2nd Floor', 160, ARRAY['Smart Board','Projector','Podium Mic']),
  ('GRD-SPORTS', 'College Sports Ground', 'sports_ground', 'Campus Athletic Complex', 800, ARRAY['Scoreboard','First Aid Tent','PA Speakers'])
ON CONFLICT (code) DO NOTHING;

-- 3. Clubs (Canonical Student Club Profiles)
CREATE TABLE IF NOT EXISTS college_clubs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code VARCHAR(50) NOT NULL UNIQUE,
  name VARCHAR(160) NOT NULL,
  description TEXT,
  faculty_coordinator_id UUID REFERENCES faculty_profiles(id) ON DELETE SET NULL,
  leader_student_id UUID REFERENCES student_profiles(id) ON DELETE SET NULL,
  membership_open BOOLEAN NOT NULL DEFAULT TRUE,
  requires_approval BOOLEAN NOT NULL DEFAULT TRUE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS club_memberships (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  club_id UUID NOT NULL REFERENCES college_clubs(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES student_profiles(id) ON DELETE CASCADE,
  member_role VARCHAR(40) NOT NULL DEFAULT 'member', -- leader | coordinator | member
  status VARCHAR(30) NOT NULL DEFAULT 'pending', -- pending | approved | rejected | left
  applied_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  reviewed_by UUID REFERENCES users(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  UNIQUE(club_id, student_id)
);

-- 4. Extend Canonical college_events table cleanly
ALTER TABLE college_events
  ADD COLUMN IF NOT EXISTS event_code VARCHAR(60) UNIQUE,
  ADD COLUMN IF NOT EXISTS description TEXT,
  ADD COLUMN IF NOT EXISTS category_id INTEGER REFERENCES event_categories(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS event_subtype VARCHAR(50) NOT NULL DEFAULT 'general', -- general | sports | cultural | competition | workshop | seminar | guest_lecture | industrial_visit | tour | club
  ADD COLUMN IF NOT EXISTS academic_year_id INTEGER REFERENCES academic_years(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS department_id INTEGER REFERENCES departments(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS branch_id INTEGER REFERENCES branches(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS section_id INTEGER REFERENCES sections(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS venue_id INTEGER REFERENCES event_venues(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS coordinator_faculty_id UUID REFERENCES faculty_profiles(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS club_id UUID REFERENCES college_clubs(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS min_participants INTEGER DEFAULT 1,
  ADD COLUMN IF NOT EXISTS max_participants INTEGER,
  ADD COLUMN IF NOT EXISTS registration_open_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS registration_close_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS registration_type VARCHAR(30) NOT NULL DEFAULT 'individual', -- individual | team | both
  ADD COLUMN IF NOT EXISTS max_team_size INTEGER DEFAULT 11,
  ADD COLUMN IF NOT EXISTS participation_fee NUMERIC(10,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS eligibility_rules TEXT,
  ADD COLUMN IF NOT EXISTS requires_approval BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS requires_parent_consent BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS is_public BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS status VARCHAR(40) NOT NULL DEFAULT 'published', -- draft | pending_approval | changes_requested | approved | published | ongoing | completed | cancelled | archived
  ADD COLUMN IF NOT EXISTS speaker_name VARCHAR(180),
  ADD COLUMN IF NOT EXISTS speaker_profile TEXT,
  ADD COLUMN IF NOT EXISTS speaker_private_contact VARCHAR(160),
  ADD COLUMN IF NOT EXISTS online_meeting_link TEXT,
  ADD COLUMN IF NOT EXISTS visit_destination VARCHAR(255),
  ADD COLUMN IF NOT EXISTS visit_departure_time VARCHAR(60),
  ADD COLUMN IF NOT EXISTS visit_return_time VARCHAR(60),
  ADD COLUMN IF NOT EXISTS transport_ref TEXT,
  ADD COLUMN IF NOT EXISTS created_by UUID REFERENCES users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS approved_by UUID REFERENCES users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS approved_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS published_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP;

CREATE INDEX IF NOT EXISTS idx_ce_status_dates ON college_events(status, start_datetime);

CREATE TABLE IF NOT EXISTS event_targets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID NOT NULL REFERENCES college_events(id) ON DELETE CASCADE,
  branch_id INTEGER REFERENCES branches(id) ON DELETE CASCADE,
  year_id INTEGER REFERENCES years(id) ON DELETE CASCADE,
  section_id INTEGER REFERENCES sections(id) ON DELETE CASCADE,
  audience_role VARCHAR(40)
);

CREATE TABLE IF NOT EXISTS event_approval_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID NOT NULL REFERENCES college_events(id) ON DELETE CASCADE,
  action VARCHAR(40) NOT NULL,
  remarks TEXT,
  acted_by UUID REFERENCES users(id) ON DELETE SET NULL,
  acted_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS event_coordinator_assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID NOT NULL REFERENCES college_events(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  faculty_id UUID REFERENCES faculty_profiles(id) ON DELETE SET NULL,
  responsibility VARCHAR(80) NOT NULL DEFAULT 'Faculty Coordinator',
  status VARCHAR(30) NOT NULL DEFAULT 'ACTIVE',
  assigned_by UUID REFERENCES users(id) ON DELETE SET NULL,
  assigned_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(event_id, user_id, responsibility)
);

-- 5. Venue Bookings, Equipment Reservations, Schedule Sessions & Tasks
CREATE TABLE IF NOT EXISTS event_venue_bookings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID NOT NULL REFERENCES college_events(id) ON DELETE CASCADE,
  venue_id INTEGER NOT NULL REFERENCES event_venues(id) ON DELETE CASCADE,
  start_datetime TIMESTAMPTZ NOT NULL,
  end_datetime TIMESTAMPTZ NOT NULL,
  booking_status VARCHAR(30) NOT NULL DEFAULT 'confirmed', -- confirmed | overridden | cancelled
  conflict_override_reason TEXT,
  booked_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_evb_venue_time ON event_venue_bookings(venue_id, start_datetime, end_datetime);

CREATE TABLE IF NOT EXISTS event_resource_bookings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID NOT NULL REFERENCES college_events(id) ON DELETE CASCADE,
  resource_name VARCHAR(120) NOT NULL,
  quantity INTEGER NOT NULL DEFAULT 1,
  notes TEXT,
  booked_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS event_schedule_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID NOT NULL REFERENCES college_events(id) ON DELETE CASCADE,
  session_order INTEGER NOT NULL DEFAULT 1,
  session_title VARCHAR(200) NOT NULL,
  description TEXT,
  start_datetime TIMESTAMPTZ NOT NULL,
  end_datetime TIMESTAMPTZ NOT NULL,
  venue_label VARCHAR(160),
  speaker_or_lead VARCHAR(160),
  version_number INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS event_tasks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID NOT NULL REFERENCES college_events(id) ON DELETE CASCADE,
  task_title VARCHAR(200) NOT NULL,
  description TEXT,
  assigned_to_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  due_date DATE,
  priority VARCHAR(20) NOT NULL DEFAULT 'normal',
  status VARCHAR(30) NOT NULL DEFAULT 'not_started', -- not_started | in_progress | blocked | completed | cancelled
  completion_notes TEXT,
  created_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 6. Registrations, Teams & Parent Consents
CREATE TABLE IF NOT EXISTS event_teams (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID NOT NULL REFERENCES college_events(id) ON DELETE CASCADE,
  team_name VARCHAR(160) NOT NULL,
  leader_student_id UUID NOT NULL REFERENCES student_profiles(id) ON DELETE CASCADE,
  status VARCHAR(30) NOT NULL DEFAULT 'pending', -- pending | approved | rejected | cancelled
  created_by_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(event_id, team_name)
);

CREATE TABLE IF NOT EXISTS event_team_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  team_id UUID NOT NULL REFERENCES event_teams(id) ON DELETE CASCADE,
  event_id UUID NOT NULL REFERENCES college_events(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES student_profiles(id) ON DELETE CASCADE,
  role_in_team VARCHAR(40) NOT NULL DEFAULT 'Member',
  added_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(event_id, student_id)
);

CREATE TABLE IF NOT EXISTS event_registrations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID NOT NULL REFERENCES college_events(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES student_profiles(id) ON DELETE CASCADE,
  enrollment_id INTEGER REFERENCES student_enrollments(id) ON DELETE SET NULL,
  branch_id INTEGER REFERENCES branches(id) ON DELETE SET NULL,
  section_id INTEGER REFERENCES sections(id) ON DELETE SET NULL,
  participation_mode VARCHAR(20) NOT NULL DEFAULT 'individual', -- individual | team
  team_id UUID REFERENCES event_teams(id) ON DELETE SET NULL,
  contact_phone VARCHAR(30),
  document_url TEXT,
  notes TEXT,
  status VARCHAR(30) NOT NULL DEFAULT 'approved', -- pending | approved | waitlisted | rejected | cancelled | confirmed | attended | absent
  registered_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  reviewed_by UUID REFERENCES users(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  UNIQUE(event_id, student_id)
);

CREATE TABLE IF NOT EXISTS educational_visit_consents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID NOT NULL REFERENCES college_events(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES student_profiles(id) ON DELETE CASCADE,
  parent_id UUID NOT NULL REFERENCES parent_profiles(id) ON DELETE CASCADE,
  consent_status VARCHAR(30) NOT NULL DEFAULT 'pending', -- pending | granted | declined
  emergency_contact VARCHAR(100),
  remarks TEXT,
  responded_at TIMESTAMPTZ,
  UNIQUE(event_id, student_id, parent_id)
);

-- 7. Sports Tournaments, Matches & Score History
CREATE TABLE IF NOT EXISTS sports_tournaments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID NOT NULL REFERENCES college_events(id) ON DELETE CASCADE,
  sport_name VARCHAR(80) NOT NULL,
  tournament_format VARCHAR(40) NOT NULL DEFAULT 'knockout', -- knockout | league | round_robin | friendly
  status VARCHAR(30) NOT NULL DEFAULT 'scheduled',
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS sports_matches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tournament_id UUID NOT NULL REFERENCES sports_tournaments(id) ON DELETE CASCADE,
  round_name VARCHAR(80) NOT NULL DEFAULT 'Round 1',
  team_a_name VARCHAR(160) NOT NULL,
  team_b_name VARCHAR(160) NOT NULL,
  team_a_id UUID REFERENCES event_teams(id) ON DELETE SET NULL,
  team_b_id UUID REFERENCES event_teams(id) ON DELETE SET NULL,
  venue_label VARCHAR(160),
  match_datetime TIMESTAMPTZ NOT NULL,
  official_name VARCHAR(160),
  score_a NUMERIC(8,2),
  score_b NUMERIC(8,2),
  winner_name VARCHAR(160),
  match_status VARCHAR(30) NOT NULL DEFAULT 'scheduled', -- scheduled | in_progress | completed | cancelled
  updated_by UUID REFERENCES users(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS sports_match_score_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  match_id UUID NOT NULL REFERENCES sports_matches(id) ON DELETE CASCADE,
  previous_score_a NUMERIC(8,2),
  previous_score_b NUMERIC(8,2),
  new_score_a NUMERIC(8,2),
  new_score_b NUMERIC(8,2),
  reason TEXT,
  corrected_by UUID REFERENCES users(id) ON DELETE SET NULL,
  corrected_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 8. Competition Judging, Criteria, Evaluations & Results
CREATE TABLE IF NOT EXISTS event_judges (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID NOT NULL REFERENCES college_events(id) ON DELETE CASCADE,
  user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  judge_name VARCHAR(160) NOT NULL,
  expertise VARCHAR(120),
  assigned_by UUID REFERENCES users(id) ON DELETE SET NULL,
  UNIQUE(event_id, judge_name)
);

CREATE TABLE IF NOT EXISTS event_evaluation_criteria (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID NOT NULL REFERENCES college_events(id) ON DELETE CASCADE,
  criterion_name VARCHAR(160) NOT NULL,
  max_score NUMERIC(6,2) NOT NULL DEFAULT 25
);

CREATE TABLE IF NOT EXISTS event_evaluations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID NOT NULL REFERENCES college_events(id) ON DELETE CASCADE,
  student_id UUID REFERENCES student_profiles(id) ON DELETE CASCADE,
  team_id UUID REFERENCES event_teams(id) ON DELETE CASCADE,
  judge_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  total_score NUMERIC(8,2) NOT NULL,
  remarks TEXT,
  evaluated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS event_results (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID NOT NULL REFERENCES college_events(id) ON DELETE CASCADE,
  student_id UUID REFERENCES student_profiles(id) ON DELETE CASCADE,
  team_id UUID REFERENCES event_teams(id) ON DELETE CASCADE,
  participant_name VARCHAR(200) NOT NULL,
  position_label VARCHAR(80) NOT NULL, -- First Place | Second Place | Third Place | Special Award | Participation
  score NUMERIC(8,2),
  status VARCHAR(30) NOT NULL DEFAULT 'draft', -- draft | approved | published
  recorded_by UUID REFERENCES users(id) ON DELETE SET NULL,
  approved_by UUID REFERENCES users(id) ON DELETE SET NULL,
  published_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 9. Event Attendance & Certificates (Isolated from Academic Attendance)
CREATE TABLE IF NOT EXISTS event_attendance_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID NOT NULL REFERENCES college_events(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES student_profiles(id) ON DELETE CASCADE,
  attendance_status VARCHAR(30) NOT NULL DEFAULT 'present', -- present | absent | late
  check_in_method VARCHAR(30) NOT NULL DEFAULT 'manual', -- manual | qr | import
  remarks TEXT,
  recorded_by UUID REFERENCES users(id) ON DELETE SET NULL,
  recorded_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(event_id, student_id)
);

CREATE TABLE IF NOT EXISTS event_certificate_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  template_name VARCHAR(160) NOT NULL UNIQUE,
  heading TEXT NOT NULL DEFAULT 'Certificate of Achievement & Participation',
  body_text TEXT NOT NULL DEFAULT 'This is to certify that {{studentName}} actively participated in {{eventTitle}} on {{eventDate}}.',
  signatory_label VARCHAR(160) NOT NULL DEFAULT 'Principal / Chairman',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);
INSERT INTO event_certificate_templates (template_name) VALUES ('Standard Institutional Event Certificate') ON CONFLICT DO NOTHING;

CREATE TABLE IF NOT EXISTS event_certificates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  certificate_number VARCHAR(80) NOT NULL UNIQUE,
  verification_code VARCHAR(64) NOT NULL UNIQUE,
  event_id UUID NOT NULL REFERENCES college_events(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES student_profiles(id) ON DELETE CASCADE,
  student_name VARCHAR(200) NOT NULL,
  award_category VARCHAR(80) NOT NULL DEFAULT 'Participation',
  issued_by UUID REFERENCES users(id) ON DELETE SET NULL,
  issued_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  is_revoked BOOLEAN NOT NULL DEFAULT FALSE,
  UNIQUE(event_id, student_id, award_category)
);

-- 10. Gallery, Budget Proposals (Linked to expense_requests), Sponsorships, Feedback & Settings
CREATE TABLE IF NOT EXISTS event_gallery_albums (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID NOT NULL REFERENCES college_events(id) ON DELETE CASCADE,
  album_title VARCHAR(180) NOT NULL,
  is_published BOOLEAN NOT NULL DEFAULT FALSE,
  created_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS event_gallery_media (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  album_id UUID REFERENCES event_gallery_albums(id) ON DELETE CASCADE,
  event_id UUID NOT NULL REFERENCES college_events(id) ON DELETE CASCADE,
  media_type VARCHAR(30) NOT NULL DEFAULT 'photo', -- photo | poster | video
  file_url TEXT NOT NULL,
  caption TEXT,
  consent_verified BOOLEAN NOT NULL DEFAULT TRUE,
  is_published BOOLEAN NOT NULL DEFAULT FALSE,
  uploaded_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS event_budget_proposals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID NOT NULL REFERENCES college_events(id) ON DELETE CASCADE,
  category VARCHAR(80) NOT NULL, -- Venue | Decorations | Food | Equipment | Travel | Guest | Certificates | Printing | Sports | Other
  description TEXT,
  estimated_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  expense_request_id UUID REFERENCES expense_requests(id) ON DELETE SET NULL,
  status VARCHAR(30) NOT NULL DEFAULT 'proposed', -- proposed | principal_reviewed | approved | expense_submitted | rejected
  proposed_by UUID REFERENCES users(id) ON DELETE SET NULL,
  approved_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS event_sponsorships (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID NOT NULL REFERENCES college_events(id) ON DELETE CASCADE,
  sponsor_name VARCHAR(180) NOT NULL,
  sponsor_category VARCHAR(80) NOT NULL DEFAULT 'Corporate',
  contribution_type VARCHAR(30) NOT NULL DEFAULT 'monetary', -- monetary | non_monetary
  amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  contribution_date DATE DEFAULT CURRENT_DATE,
  recognition_commitments TEXT,
  confidential_agreement_notes TEXT,
  document_url TEXT,
  recorded_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS event_feedback (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID NOT NULL REFERENCES college_events(id) ON DELETE CASCADE,
  participant_user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  overall_rating INTEGER NOT NULL CHECK (overall_rating BETWEEN 1 AND 5),
  organization_rating INTEGER NOT NULL CHECK (organization_rating BETWEEN 1 AND 5),
  venue_rating INTEGER NOT NULL CHECK (venue_rating BETWEEN 1 AND 5),
  content_rating INTEGER NOT NULL CHECK (content_rating BETWEEN 1 AND 5),
  suggestions TEXT,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(event_id, participant_user_id)
);

CREATE TABLE IF NOT EXISTS event_settings (
  institution_id INTEGER PRIMARY KEY DEFAULT 1,
  require_event_approval BOOLEAN NOT NULL DEFAULT TRUE,
  require_result_approval BOOLEAN NOT NULL DEFAULT TRUE,
  require_attendance_for_certificate BOOLEAN NOT NULL DEFAULT TRUE,
  allow_single_feedback_only BOOLEAN NOT NULL DEFAULT TRUE,
  updated_by UUID REFERENCES users(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);
INSERT INTO event_settings (institution_id) VALUES (1) ON CONFLICT DO NOTHING;

CREATE TABLE IF NOT EXISTS event_activity_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  actor_role VARCHAR(50),
  event_id UUID REFERENCES college_events(id) ON DELETE SET NULL,
  action VARCHAR(80) NOT NULL,
  details JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_evt_act_created ON event_activity_logs(created_at DESC);
