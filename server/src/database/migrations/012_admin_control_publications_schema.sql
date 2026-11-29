-- =====================================================================
-- MODULE 14: PRINCIPAL & CHAIRMAN ADMIN CONTROL CENTER,
--            ADMISSION APPROVAL/REJECTION WORKFLOW, FEE GOVERNANCE,
--            FACULTY & STUDENT REGISTRATION, ACADEMIC STRUCTURE,
--            AND LIVE COLLEGE HOMEPAGE PUBLICATIONS ENGINE
-- TARGET: POSTGRESQL / NEON / SUPABASE
-- VERSION: 1.0.0
-- =====================================================================

-- 1. ADMISSION APPROVAL POLICIES & ADVANCED ADMISSION CONTROLS
CREATE TABLE IF NOT EXISTS admission_approval_policies (
    id SERIAL PRIMARY KEY,
    academic_year_id INT REFERENCES academic_years(id) ON DELETE CASCADE,
    branch_id INT REFERENCES branches(id) ON DELETE CASCADE,
    min_cutoff_percentage NUMERIC(5, 2) DEFAULT 60.00,
    auto_approval_enabled BOOLEAN DEFAULT FALSE,
    requires_principal_signoff BOOLEAN DEFAULT TRUE,
    requires_chairman_signoff BOOLEAN DEFAULT FALSE,
    max_seat_capacity INT DEFAULT 120,
    buffer_percentage NUMERIC(5, 2) DEFAULT 10.00,
    policy_notes TEXT,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(academic_year_id, branch_id)
);

-- Admission Decision History (Immutable Audit Log for every approval/rejection/status change)
CREATE TABLE IF NOT EXISTS admission_decision_history (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    application_id UUID NOT NULL REFERENCES admission_applications(id) ON DELETE CASCADE,
    action VARCHAR(50) NOT NULL, -- 'approve', 'reject', 'waitlist', 'request_correction', 'issue_offer', 'enroll'
    from_status VARCHAR(50) NOT NULL,
    to_status VARCHAR(50) NOT NULL,
    decided_by UUID REFERENCES users(id) ON DELETE SET NULL,
    decided_by_role VARCHAR(50),
    decided_by_name VARCHAR(255),
    reason TEXT,
    rejection_category VARCHAR(100), -- 'ineligible_marks', 'seat_full', 'incomplete_documents', 'document_fraud', 'other'
    correction_instructions TEXT,
    allocated_branch_id INT REFERENCES branches(id),
    allocated_section_id INT REFERENCES sections(id),
    scholarship_percentage NUMERIC(5, 2) DEFAULT 0.00,
    metadata JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_adh_app_id ON admission_decision_history(application_id);
CREATE INDEX IF NOT EXISTS idx_adh_action ON admission_decision_history(action);

-- Admission Document Verification Logs
CREATE TABLE IF NOT EXISTS admission_document_verification_history (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    document_id UUID REFERENCES admission_document_uploads(id) ON DELETE CASCADE,
    application_id UUID NOT NULL REFERENCES admission_applications(id) ON DELETE CASCADE,
    document_type VARCHAR(100) NOT NULL,
    verification_status VARCHAR(50) NOT NULL, -- 'verified', 'rejected', 'replacement_requested'
    verified_by UUID REFERENCES users(id) ON DELETE SET NULL,
    verified_by_name VARCHAR(255),
    rejection_reason TEXT,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- Admission Waitlist Entries
CREATE TABLE IF NOT EXISTS admission_waitlist_entries (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    application_id UUID NOT NULL REFERENCES admission_applications(id) ON DELETE CASCADE UNIQUE,
    branch_id INT NOT NULL REFERENCES branches(id) ON DELETE CASCADE,
    position INT NOT NULL,
    score NUMERIC(5, 2),
    valid_until DATE,
    status VARCHAR(50) DEFAULT 'active', -- 'active', 'converted', 'expired', 'cancelled'
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_awe_branch_pos ON admission_waitlist_entries(branch_id, position);

-- 2. FEE STRUCTURE GOVERNANCE & VERSIONING
CREATE TABLE IF NOT EXISTS fee_structure_versions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    fee_structure_id INT NOT NULL REFERENCES fee_structures(id) ON DELETE CASCADE,
    version_number INT NOT NULL,
    title VARCHAR(255) NOT NULL,
    academic_year_id INT REFERENCES academic_years(id) ON DELETE RESTRICT,
    branch_id INT REFERENCES branches(id) ON DELETE RESTRICT,
    year_id INT REFERENCES years(id) ON DELETE RESTRICT,
    total_amount NUMERIC(10, 2) NOT NULL DEFAULT 0.00,
    status VARCHAR(50) DEFAULT 'draft', -- 'draft', 'pending_approval', 'approved', 'published', 'superseded', 'rejected'
    effective_from DATE NOT NULL DEFAULT CURRENT_DATE,
    effective_until DATE,
    change_summary TEXT,
    created_by UUID REFERENCES users(id) ON DELETE SET NULL,
    approved_by UUID REFERENCES users(id) ON DELETE SET NULL,
    approved_at TIMESTAMPTZ,
    published_by UUID REFERENCES users(id) ON DELETE SET NULL,
    published_at TIMESTAMPTZ,
    item_breakdown JSONB NOT NULL DEFAULT '[]'::jsonb, -- snapshot of fee heads and amounts
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(fee_structure_id, version_number)
);

CREATE TABLE IF NOT EXISTS fee_structure_approval_requests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    version_id UUID NOT NULL REFERENCES fee_structure_versions(id) ON DELETE CASCADE,
    fee_structure_id INT NOT NULL REFERENCES fee_structures(id) ON DELETE CASCADE,
    requested_by UUID REFERENCES users(id) ON DELETE SET NULL,
    requested_by_name VARCHAR(255),
    reviewer_role VARCHAR(50) DEFAULT 'principal', -- 'principal' or 'chairman'
    status VARCHAR(50) DEFAULT 'pending', -- 'pending', 'approved', 'rejected'
    reviewer_id UUID REFERENCES users(id) ON DELETE SET NULL,
    review_comments TEXT,
    reviewed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS fee_structure_change_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    fee_structure_id INT NOT NULL REFERENCES fee_structures(id) ON DELETE CASCADE,
    version_id UUID REFERENCES fee_structure_versions(id) ON DELETE SET NULL,
    changed_by UUID REFERENCES users(id) ON DELETE SET NULL,
    changed_by_name VARCHAR(255),
    previous_total NUMERIC(10, 2),
    new_total NUMERIC(10, 2),
    diff_details JSONB DEFAULT '{}'::jsonb,
    reason TEXT NOT NULL,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 3. FACULTY REGISTRATION & CHANGE MANAGEMENT
CREATE TABLE IF NOT EXISTS faculty_registration_requests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    first_name VARCHAR(100) NOT NULL,
    last_name VARCHAR(100) NOT NULL,
    email VARCHAR(255) NOT NULL UNIQUE,
    phone VARCHAR(20) NOT NULL,
    gender VARCHAR(20),
    designation VARCHAR(100) DEFAULT 'Lecturer',
    qualification VARCHAR(255) NOT NULL,
    experience_years INT DEFAULT 0,
    specialization VARCHAR(255),
    primary_branch_id INT REFERENCES branches(id) ON DELETE RESTRICT,
    proposed_employee_id VARCHAR(50),
    assigned_subjects JSONB DEFAULT '[]'::jsonb, -- Array of subject_ids
    status VARCHAR(50) DEFAULT 'pending', -- 'pending', 'approved', 'rejected'
    approved_by UUID REFERENCES users(id) ON DELETE SET NULL,
    rejected_reason TEXT,
    created_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    created_faculty_id UUID REFERENCES faculty_profiles(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS faculty_change_requests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    faculty_id UUID NOT NULL REFERENCES faculty_profiles(id) ON DELETE CASCADE,
    change_type VARCHAR(50) NOT NULL, -- 'subject_allocation', 'branch_transfer', 'designation_update', 'workload_adjustment'
    requested_by UUID REFERENCES users(id) ON DELETE SET NULL,
    details JSONB NOT NULL,
    status VARCHAR(50) DEFAULT 'pending', -- 'pending', 'approved', 'rejected'
    approved_by UUID REFERENCES users(id) ON DELETE SET NULL,
    decision_reason TEXT,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS faculty_assignment_history (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    faculty_id UUID NOT NULL REFERENCES faculty_profiles(id) ON DELETE CASCADE,
    subject_id INT REFERENCES subjects(id) ON DELETE SET NULL,
    section_id INT REFERENCES sections(id) ON DELETE SET NULL,
    academic_year_id INT REFERENCES academic_years(id) ON DELETE SET NULL,
    assignment_action VARCHAR(50) NOT NULL, -- 'assigned', 'unassigned', 'transferred'
    assigned_by UUID REFERENCES users(id) ON DELETE SET NULL,
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 4. STUDENT REGISTRATION & PLACEMENT MANAGEMENT
CREATE TABLE IF NOT EXISTS student_registration_requests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    first_name VARCHAR(100) NOT NULL,
    last_name VARCHAR(100) NOT NULL,
    email VARCHAR(255) NOT NULL UNIQUE,
    phone VARCHAR(20) NOT NULL,
    date_of_birth DATE NOT NULL,
    gender VARCHAR(20),
    branch_id INT NOT NULL REFERENCES branches(id) ON DELETE RESTRICT,
    year_id INT NOT NULL REFERENCES years(id) ON DELETE RESTRICT,
    academic_year_id INT NOT NULL REFERENCES academic_years(id) ON DELETE RESTRICT,
    admission_number VARCHAR(100),
    roll_number VARCHAR(50),
    guardian_name VARCHAR(150),
    guardian_phone VARCHAR(20),
    guardian_email VARCHAR(255),
    address TEXT,
    tenth_board VARCHAR(100),
    tenth_percentage NUMERIC(5, 2),
    status VARCHAR(50) DEFAULT 'pending', -- 'pending', 'approved', 'rejected'
    approved_by UUID REFERENCES users(id) ON DELETE SET NULL,
    rejection_reason TEXT,
    created_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    created_student_id UUID REFERENCES student_profiles(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS student_placement_history (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id UUID NOT NULL REFERENCES student_profiles(id) ON DELETE CASCADE,
    from_branch_id INT REFERENCES branches(id) ON DELETE SET NULL,
    to_branch_id INT REFERENCES branches(id) ON DELETE SET NULL,
    from_section_id INT REFERENCES sections(id) ON DELETE SET NULL,
    to_section_id INT REFERENCES sections(id) ON DELETE SET NULL,
    from_year_id INT REFERENCES years(id) ON DELETE SET NULL,
    to_year_id INT REFERENCES years(id) ON DELETE SET NULL,
    academic_year_id INT REFERENCES academic_years(id) ON DELETE SET NULL,
    change_type VARCHAR(50) NOT NULL, -- 'initial_placement', 'section_change', 'branch_transfer', 'promotion'
    authorized_by UUID REFERENCES users(id) ON DELETE SET NULL,
    reason TEXT,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 5. CENTRAL PUBLICATIONS REGISTRY & SPECIALIZED CONTENT TABLES
CREATE TABLE IF NOT EXISTS college_publications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title VARCHAR(300) NOT NULL,
    slug VARCHAR(350) UNIQUE NOT NULL,
    content_type VARCHAR(50) NOT NULL, -- 'news', 'timetable', 'exam', 'holiday', 'notice', 'academic', 'event', 'admission', 'achievement', 'calendar'
    source_module VARCHAR(50) DEFAULT 'admin', -- 'admin', 'academics', 'examinations', 'admissions', 'principal', 'chairman'
    summary TEXT NOT NULL,
    content_body TEXT,
    featured_image_url TEXT,
    target_audience VARCHAR(50) DEFAULT 'all', -- 'all', 'students', 'faculty', 'parents', 'public'
    is_featured BOOLEAN DEFAULT FALSE,
    is_pinned BOOLEAN DEFAULT FALSE,
    priority INT DEFAULT 0,
    status VARCHAR(50) DEFAULT 'published', -- 'draft', 'pending_approval', 'published', 'archived'
    publish_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    expires_at TIMESTAMPTZ,
    author_id UUID REFERENCES users(id) ON DELETE SET NULL,
    author_name VARCHAR(255) DEFAULT 'College Administration',
    approved_by UUID REFERENCES users(id) ON DELETE SET NULL,
    view_count INT DEFAULT 0,
    metadata JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_pub_type_status ON college_publications(content_type, status);
CREATE INDEX IF NOT EXISTS idx_pub_pinned ON college_publications(is_pinned, priority DESC);
CREATE INDEX IF NOT EXISTS idx_pub_slug ON college_publications(slug);

-- Specialized Table: College News Articles
CREATE TABLE IF NOT EXISTS college_news_articles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    publication_id UUID REFERENCES college_publications(id) ON DELETE CASCADE,
    title VARCHAR(300) NOT NULL,
    category VARCHAR(100) DEFAULT 'Campus News',
    author VARCHAR(255) DEFAULT 'Editorial Board',
    read_time VARCHAR(20) DEFAULT '3 min read',
    tags TEXT[] DEFAULT ARRAY['Campus', 'Academics'],
    gallery_urls JSONB DEFAULT '[]'::jsonb,
    is_breaking BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- Specialized Table: College Notices
CREATE TABLE IF NOT EXISTS college_notices (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    publication_id UUID REFERENCES college_publications(id) ON DELETE CASCADE,
    notice_number VARCHAR(100) UNIQUE,
    title VARCHAR(300) NOT NULL,
    category VARCHAR(100) DEFAULT 'General', -- 'Academic', 'Examination', 'Administration', 'Fee Payment', 'Holiday'
    is_urgent BOOLEAN DEFAULT FALSE,
    file_attachment_url TEXT,
    valid_until DATE,
    issued_by VARCHAR(255) DEFAULT 'Principal Office',
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- Specialized Table: College Holidays
CREATE TABLE IF NOT EXISTS college_holidays (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    publication_id UUID REFERENCES college_publications(id) ON DELETE CASCADE,
    holiday_name VARCHAR(200) NOT NULL,
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    total_days INT DEFAULT 1,
    holiday_type VARCHAR(100) DEFAULT 'National Holiday', -- 'National Holiday', 'Festival Holiday', 'Vacation', 'Institutional'
    applies_to VARCHAR(100) DEFAULT 'All Students and Faculty',
    description TEXT,
    academic_year_id INT REFERENCES academic_years(id) ON DELETE SET NULL,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- Specialized Table: College Events & Activities
CREATE TABLE IF NOT EXISTS college_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    publication_id UUID REFERENCES college_publications(id) ON DELETE CASCADE,
    event_title VARCHAR(300) NOT NULL,
    start_datetime TIMESTAMPTZ NOT NULL,
    end_datetime TIMESTAMPTZ NOT NULL,
    venue VARCHAR(255) NOT NULL DEFAULT 'College Main Auditorium',
    organizer VARCHAR(255) DEFAULT 'Student Affairs & Cultural Committee',
    registration_link TEXT,
    capacity INT,
    event_category VARCHAR(100) DEFAULT 'Academic / Cultural',
    banner_url TEXT,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- Specialized Table: College Achievements
CREATE TABLE IF NOT EXISTS college_achievements (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    publication_id UUID REFERENCES college_publications(id) ON DELETE CASCADE,
    recipient_name VARCHAR(255) NOT NULL,
    recipient_role VARCHAR(50) DEFAULT 'Student', -- 'Student', 'Faculty', 'Department', 'Institution'
    achievement_title VARCHAR(300) NOT NULL,
    category VARCHAR(100) DEFAULT 'IIT-JEE / NEET Excellence',
    rank_or_score VARCHAR(100),
    description TEXT,
    photo_url TEXT,
    award_date DATE DEFAULT CURRENT_DATE,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- Specialized Table: College Academic Calendar Events
CREATE TABLE IF NOT EXISTS college_calendar_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    publication_id UUID REFERENCES college_publications(id) ON DELETE CASCADE,
    academic_year_id INT REFERENCES academic_years(id) ON DELETE CASCADE,
    event_title VARCHAR(255) NOT NULL,
    event_type VARCHAR(50) NOT NULL, -- 'exam', 'holiday', 'instruction', 'results', 'admissions', 'cultural'
    date_from DATE NOT NULL,
    date_to DATE NOT NULL,
    applies_to_branches TEXT[] DEFAULT ARRAY['All'],
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 6. HOMEPAGE SECTION SETTINGS & FEATURED CONTENT
CREATE TABLE IF NOT EXISTS homepage_section_settings (
    id SERIAL PRIMARY KEY,
    section_key VARCHAR(100) UNIQUE NOT NULL, -- 'hero', 'notices', 'programs', 'news', 'timetables', 'exams', 'holidays', 'events', 'achievements', 'calendar', 'reviews', 'stats'
    display_name VARCHAR(150) NOT NULL,
    is_visible BOOLEAN DEFAULT TRUE,
    display_order INT NOT NULL,
    heading VARCHAR(255),
    subheading TEXT,
    max_items INT DEFAULT 6,
    layout_style VARCHAR(50) DEFAULT 'grid', -- 'grid', 'list', 'carousel', 'split'
    updated_by UUID REFERENCES users(id) ON DELETE SET NULL,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- Seed Default Homepage Sections
INSERT INTO homepage_section_settings (section_key, display_name, is_visible, display_order, heading, subheading, max_items, layout_style) VALUES
('hero', 'Hero Banner & Admissions Callout', TRUE, 1, 'Excellence in Intermediate Higher Secondary Education', 'Empowering aspiring leaders in Science, Mathematics, Medicine, and Humanities.', 1, 'split'),
('notices', 'Live Official Notices & Circulars', TRUE, 2, 'Official Notices & Circulars', 'Real-time administrative announcements, exam schedules, and collegiate circulars.', 6, 'list'),
('news', 'Latest College News & Announcements', TRUE, 3, 'Campus News & Dispatches', 'Stay informed with academic updates, guest lectures, and student achievements.', 4, 'grid'),
('timetables', 'Class Timetables & Academic Schedules', TRUE, 4, 'Academic Timetables & Schedules', 'Daily period allocations, practical lab schedules, and weekly revisions.', 4, 'grid'),
('exams', 'Examination Schedules & Hall Tickets', TRUE, 5, 'Examinations & Results Portal', 'Upcoming terminal exams, practical assessments, hall ticket downloads, and results.', 4, 'grid'),
('holidays', 'Upcoming Holidays & Vacations', TRUE, 6, 'Holidays & Academic Recesses', 'State board recognized holidays, festival vacations, and seasonal recesses.', 4, 'list'),
('events', 'Upcoming Events & Cultural Festivals', TRUE, 7, 'Events, Workshops & Seminars', 'Participate in collegiate science symposiums, hackathons, and sports tournaments.', 3, 'grid'),
('achievements', 'Student & Faculty Hall of Fame', TRUE, 8, 'Excellence & Achievements', 'Celebrating state toppers, national Olympiad medalists, and university ranks.', 4, 'grid'),
('calendar', 'Annual Academic Calendar & Key Dates', TRUE, 9, 'Academic Calendar 2026–2027', 'Critical institutional milestones, instruction commencement, and vacation schedules.', 6, 'list'),
('reviews', 'Testimonials & Reviews', TRUE, 10, 'Student & Parent Reflections', 'Voices from our thriving educational community.', 3, 'carousel')
ON CONFLICT (section_key) DO NOTHING;

-- 7. SEED INITIAL PUBLICATIONS & LIVE DATA FOR HOMEPAGE
DO $$
DECLARE
    admin_user_id UUID;
    pub_notice_1 UUID;
    pub_notice_2 UUID;
    pub_news_1 UUID;
    pub_news_2 UUID;
    pub_tt_1 UUID;
    pub_exam_1 UUID;
    pub_holiday_1 UUID;
    pub_event_1 UUID;
    pub_achieve_1 UUID;
    pub_achieve_2 UUID;
BEGIN
    SELECT id INTO admin_user_id FROM users WHERE email IN ('chairman@collegeportal.edu', 'principal@collegeportal.edu') LIMIT 1;
    IF admin_user_id IS NULL THEN
        SELECT id INTO admin_user_id FROM users LIMIT 1;
    END IF;

    -- 1. Official Notice 1
    INSERT INTO college_publications (id, title, slug, content_type, source_module, summary, is_pinned, is_featured, priority, status, author_id)
    VALUES (
        'a1b2c3d4-1111-4000-a000-000000000001',
        'Submission of Examination Application Forms for Annual Board Exams 2027',
        'submission-examination-application-forms-annual-board-2027',
        'notice', 'examinations',
        'All Intermediate 1st and 2nd year students are directed to submit their board examination fee receipts and verified nominal rolls by May 30, 2026.',
        TRUE, TRUE, 10, 'published', admin_user_id
    ) ON CONFLICT (slug) DO UPDATE SET is_pinned = TRUE RETURNING id INTO pub_notice_1;

    INSERT INTO college_notices (publication_id, notice_number, title, category, is_urgent, valid_until, issued_by)
    VALUES (pub_notice_1, 'NOT/EXAM/2026/042', 'Submission of Examination Application Forms for Annual Board Exams 2027', 'Examination', TRUE, '2026-06-30', 'Controller of Examinations')
    ON CONFLICT (notice_number) DO NOTHING;

    -- 2. Official Notice 2
    INSERT INTO college_publications (id, title, slug, content_type, source_module, summary, is_pinned, is_featured, priority, status, author_id)
    VALUES (
        'a1b2c3d4-1111-4000-a000-000000000002',
        'Merit Scholarship Schemes for MPC & BiPC High Achievers 2026–27',
        'merit-scholarship-schemes-mpc-bipc-2026',
        'notice', 'admissions',
        'Institutional 100% and 50% tuition fee waiver scholarships announced for students scoring above 98% in SSC / 10th standard examinations.',
        FALSE, TRUE, 5, 'published', admin_user_id
    ) ON CONFLICT (slug) DO NOTHING RETURNING id INTO pub_notice_2;

    INSERT INTO college_notices (publication_id, notice_number, title, category, is_urgent, valid_until, issued_by)
    VALUES (pub_notice_2, 'NOT/ADM/2026/015', 'Merit Scholarship Schemes for MPC & BiPC High Achievers 2026–27', 'Academic', FALSE, '2026-07-31', 'Admissions Directorate')
    ON CONFLICT (notice_number) DO NOTHING;

    -- 3. News Article 1
    INSERT INTO college_publications (id, title, slug, content_type, source_module, summary, featured_image_url, is_featured, priority, status, author_id)
    VALUES (
        'a1b2c3d4-2222-4000-a000-000000000001',
        'State-of-the-Art AI & Data Analytics Science Wing Inaugurated by Honorable Education Minister',
        'ai-data-analytics-science-wing-inaugurated-2026',
        'news', 'admin',
        'Apex College unveils 150-workstation advanced robotics and physics simulation lab to empower junior collegiate researchers in modern computing.',
        'https://images.unsplash.com/photo-1562774053-701939374585?w=1200&auto=format&fit=crop&q=80',
        TRUE, 8, 'published', admin_user_id
    ) ON CONFLICT (slug) DO NOTHING RETURNING id INTO pub_news_1;

    INSERT INTO college_news_articles (publication_id, title, category, author, read_time, tags)
    VALUES (pub_news_1, 'State-of-the-Art AI & Data Analytics Science Wing Inaugurated by Honorable Education Minister', 'Infrastructure', 'Campus Communications', '4 min read', ARRAY['Science', 'Inauguration', 'Robotics'])
    ON CONFLICT DO NOTHING;

    -- 4. News Article 2
    INSERT INTO college_publications (id, title, slug, content_type, source_module, summary, featured_image_url, is_featured, priority, status, author_id)
    VALUES (
        'a1b2c3d4-2222-4000-a000-000000000002',
        'Apex College Students Sweep Top 10 Ranks in Regional Mathematics Olympiad',
        'apex-students-sweep-top-10-ranks-regional-math-olympiad',
        'news', 'academics',
        'Our senior intermediate mathematicians secured first, second, and fourth positions at the Inter-State Mathematics Invitational.',
        'https://images.unsplash.com/photo-1523240795612-9a054b0db644?w=1200&auto=format&fit=crop&q=80',
        TRUE, 7, 'published', admin_user_id
    ) ON CONFLICT (slug) DO NOTHING RETURNING id INTO pub_news_2;

    INSERT INTO college_news_articles (publication_id, title, category, author, read_time, tags)
    VALUES (pub_news_2, 'Apex College Students Sweep Top 10 Ranks in Regional Mathematics Olympiad', 'Academics', 'Faculty of Mathematics', '3 min read', ARRAY['Olympiad', 'Mathematics', 'Awards'])
    ON CONFLICT DO NOTHING;

    -- 5. Timetable Publication
    INSERT INTO college_publications (id, title, slug, content_type, source_module, summary, is_featured, priority, status, author_id, metadata)
    VALUES (
        'a1b2c3d4-3333-4000-a000-000000000001',
        'Master Timetable Revision: Term 1 Academic Year 2026–27',
        'master-timetable-revision-term-1-2026-27',
        'timetable', 'academics',
        'Updated daily timetable schedule for 1st & 2nd Year MPC, BiPC, and MA streams including laboratory session rotations.',
        TRUE, 6, 'published', admin_user_id,
        '{"effective_date":"2026-06-01","branches":["MPC","BiPC","MA"],"batches":["Section A","Section B"]}'::jsonb
    ) ON CONFLICT (slug) DO NOTHING;

    -- 6. Examination Publication
    INSERT INTO college_publications (id, title, slug, content_type, source_module, summary, is_featured, priority, status, author_id, metadata)
    VALUES (
        'a1b2c3d4-4444-4000-a000-000000000001',
        'Pre-Final Theory & Practical Examination Time-Table Release',
        'pre-final-theory-practical-examination-timetable-2026',
        'exam', 'examinations',
        'Detailed schedule of pre-final assessments commencing July 15, 2026. Hall tickets available for download through student login.',
        TRUE, 9, 'published', admin_user_id,
        '{"exam_name":"Pre-Final Examination 2026","start_date":"2026-07-15","end_date":"2026-07-28","hall_tickets_live":true}'::jsonb
    ) ON CONFLICT (slug) DO NOTHING;

    -- 7. Holiday Publication
    INSERT INTO college_publications (id, title, slug, content_type, source_module, summary, is_featured, priority, status, author_id)
    VALUES (
        'a1b2c3d4-5555-4000-a000-000000000001',
        'Declaration of Independence Day Recess & National Celebrations',
        'declaration-independence-day-recess-2026',
        'holiday', 'admin',
        'College will observe holiday on August 15, 2026. Flag hoisting ceremony commences at 8:00 AM on the main campus parade grounds.',
        TRUE, 5, 'published', admin_user_id
    ) ON CONFLICT (slug) DO NOTHING RETURNING id INTO pub_holiday_1;

    INSERT INTO college_holidays (publication_id, holiday_name, start_date, end_date, total_days, holiday_type, applies_to, description)
    VALUES (pub_holiday_1, 'Independence Day & National Celebration', '2026-08-15', '2026-08-15', 1, 'National Holiday', 'All Students and Faculty', 'Observance of 80th Independence Day with mandatory flag hoisting for resident scholars.')
    ON CONFLICT DO NOTHING;

    -- 8. Event Publication
    INSERT INTO college_publications (id, title, slug, content_type, source_module, summary, featured_image_url, is_featured, priority, status, author_id)
    VALUES (
        'a1b2c3d4-6666-4000-a000-000000000001',
        'IGNITE 2026: Annual Inter-Collegiate Science & Technology Fest',
        'ignite-2026-annual-science-technology-fest',
        'event', 'admin',
        'Three days of competitive robotics, mathematical cipher challenges, live chemistry demonstrations, and keynote address by ISRO scientists.',
        'https://images.unsplash.com/photo-1540575467063-178a50c2df87?w=1200&auto=format&fit=crop&q=80',
        TRUE, 9, 'published', admin_user_id
    ) ON CONFLICT (slug) DO NOTHING RETURNING id INTO pub_event_1;

    INSERT INTO college_events (publication_id, event_title, start_datetime, end_datetime, venue, organizer, capacity, banner_url)
    VALUES (pub_event_1, 'IGNITE 2026: Annual Science Fest', '2026-09-18 09:30:00+05:30', '2026-09-20 18:00:00+05:30', 'Apex Central Auditorium & Science Lawns', 'Science Club & Faculty of Sciences', 500, 'https://images.unsplash.com/photo-1540575467063-178a50c2df87?w=1200&auto=format&fit=crop&q=80')
    ON CONFLICT DO NOTHING;

    -- 9. Achievement Publication 1
    INSERT INTO college_publications (id, title, slug, content_type, source_module, summary, featured_image_url, is_featured, priority, status, author_id)
    VALUES (
        'a1b2c3d4-7777-4000-a000-000000000001',
        'K. Harshitha Secures All India Rank 14 in JEE Advanced 2026',
        'k-harshitha-secures-air-14-jee-advanced-2026',
        'achievement', 'academics',
        'Apex Intermediate College celebrates the spectacular accomplishment of K. Harshitha from MPC Senior Batch in bagging AIR 14.',
        'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=800&auto=format&fit=crop&q=80',
        TRUE, 10, 'published', admin_user_id
    ) ON CONFLICT (slug) DO NOTHING RETURNING id INTO pub_achieve_1;

    INSERT INTO college_achievements (publication_id, recipient_name, recipient_role, achievement_title, category, rank_or_score, photo_url)
    VALUES (pub_achieve_1, 'K. Harshitha', 'Student', 'All India Rank 14 in JEE Advanced', 'IIT-JEE Excellence', 'AIR 14 (342/360 Marks)', 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=800&auto=format&fit=crop&q=80')
    ON CONFLICT DO NOTHING;

    -- 10. Achievement Publication 2
    INSERT INTO college_publications (id, title, slug, content_type, source_module, summary, featured_image_url, is_featured, priority, status, author_id)
    VALUES (
        'a1b2c3d4-7777-4000-a000-000000000002',
        'R. Varun Kumar Secures State 1st Rank in NEET-UG 2026 with 715/720',
        'r-varun-kumar-secures-state-1st-rank-neet-ug-2026',
        'achievement', 'academics',
        'BiPC Senior scholar sets collegiate benchmark with near-perfect 715 score in National Eligibility cum Entrance Test.',
        'https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?w=800&auto=format&fit=crop&q=80',
        TRUE, 9, 'published', admin_user_id
    ) ON CONFLICT (slug) DO NOTHING RETURNING id INTO pub_achieve_2;

    INSERT INTO college_achievements (publication_id, recipient_name, recipient_role, achievement_title, category, rank_or_score, photo_url)
    VALUES (pub_achieve_2, 'R. Varun Kumar', 'Student', 'State 1st Rank & AIR 28 in NEET-UG', 'NEET-UG Excellence', '715 / 720 Score', 'https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?w=800&auto=format&fit=crop&q=80')
    ON CONFLICT DO NOTHING;

END $$;
