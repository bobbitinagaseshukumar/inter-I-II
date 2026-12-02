-- =====================================================================
-- Migration 045: Complete College Website, Public Portal & CMS Schema
-- Safely extends branches, faculty_profiles, college_settings,
-- homepage_section_settings, and media_assets while adding CMS tables
-- (pages, revisions, navigation, banners, gallery albums, documents,
--  contact enquiries, SEO redirects, activity audit logs).
-- =====================================================================

-- 1. Extend branches for rich public branch detail pages (reuses existing show_on_website)
ALTER TABLE branches
    ADD COLUMN IF NOT EXISTS public_slug VARCHAR(120),
    ADD COLUMN IF NOT EXISTS public_summary TEXT,
    ADD COLUMN IF NOT EXISTS career_outcomes TEXT,
    ADD COLUMN IF NOT EXISTS highlights JSONB DEFAULT '[]'::jsonb,
    ADD COLUMN IF NOT EXISTS brochure_url TEXT,
    ADD COLUMN IF NOT EXISTS seo_title VARCHAR(255),
    ADD COLUMN IF NOT EXISTS seo_description TEXT;

UPDATE branches
SET public_slug = LOWER(REGEXP_REPLACE(TRIM(code), '[^a-zA-Z0-9]+', '-', 'g'))
WHERE public_slug IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uq_branches_public_slug
    ON branches(LOWER(public_slug))
    WHERE public_slug IS NOT NULL AND is_deleted = FALSE;

-- 2. Extend faculty_profiles for privacy-safe public faculty showcase
ALTER TABLE faculty_profiles
    ADD COLUMN IF NOT EXISTS is_public_visible BOOLEAN DEFAULT TRUE,
    ADD COLUMN IF NOT EXISTS public_slug VARCHAR(150),
    ADD COLUMN IF NOT EXISTS public_bio TEXT,
    ADD COLUMN IF NOT EXISTS show_subjects_public BOOLEAN DEFAULT TRUE,
    ADD COLUMN IF NOT EXISTS public_display_order INT DEFAULT 0;

UPDATE faculty_profiles
SET public_slug = LOWER(REGEXP_REPLACE(TRIM(first_name || '-' || last_name || '-' || employee_code), '[^a-zA-Z0-9]+', '-', 'g'))
WHERE public_slug IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uq_faculty_public_slug
    ON faculty_profiles(LOWER(public_slug))
    WHERE public_slug IS NOT NULL AND is_deleted = FALSE;

-- 3. Extend college_settings for complete Website Branding, SEO, Footer & Homepage Builder
ALTER TABLE college_settings
    ADD COLUMN IF NOT EXISTS short_name VARCHAR(80) DEFAULT 'SPAM Junior College',
    ADD COLUMN IF NOT EXISTS campus_map_embed_url TEXT DEFAULT 'https://www.google.com/maps?q=Hyderabad+Telangana&output=embed',
    ADD COLUMN IF NOT EXISTS google_analytics_id VARCHAR(60),
    ADD COLUMN IF NOT EXISTS seo_default_title VARCHAR(255) DEFAULT 'Apex Junior College — Excellence in MPC, BiPC & Intermediate Education',
    ADD COLUMN IF NOT EXISTS seo_default_description TEXT DEFAULT 'Premier Intermediate (1st & 2nd Year) institution offering MPC, BiPC, MA and integrated competitive coaching with transparent digital governance.',
    ADD COLUMN IF NOT EXISTS seo_keywords TEXT DEFAULT 'Intermediate College, Junior College, MPC, BiPC, Admissions, IIT JEE, NEET Coaching',
    ADD COLUMN IF NOT EXISTS og_default_image_url TEXT DEFAULT 'https://images.unsplash.com/photo-1541339907198-e08756dedf3f?w=1200&auto=format&fit=crop&q=80',
    ADD COLUMN IF NOT EXISTS robots_indexable BOOLEAN DEFAULT TRUE,
    ADD COLUMN IF NOT EXISTS footer_columns JSONB DEFAULT '[
      {"title":"Academics & Campus","links":[{"label":"Academic Branches","url":"/academics/branches"},{"label":"Faculty Directory","url":"/faculty"},{"label":"Student Life","url":"/student-life"},{"label":"Campus Gallery","url":"/gallery"}]},
      {"title":"Admissions & Info","links":[{"label":"Admission Process","url":"/admissions"},{"label":"Apply Online","url":"/admissions/apply"},{"label":"Track Application","url":"/admissions/track"},{"label":"Prospectus & Downloads","url":"/downloads"}]},
      {"title":"Portals & Governance","links":[{"label":"Student Portal Login","url":"/login"},{"label":"Parent Portal Login","url":"/login?role=parent"},{"label":"Official Notices","url":"/announcements"},{"label":"Privacy Policy","url":"/privacy-policy"},{"label":"Terms & Conditions","url":"/terms-and-conditions"}]}
    ]'::jsonb,
    ADD COLUMN IF NOT EXISTS theme_config JSONB DEFAULT '{"headerStyle":"sticky","heroLayout":"split","showAnnouncementTicker":true,"borderRadius":"rounded"}'::jsonb,
    ADD COLUMN IF NOT EXISTS homepage_hero_slides JSONB DEFAULT '[]'::jsonb,
    ADD COLUMN IF NOT EXISTS admissions_banner_config JSONB DEFAULT '{"enabled":true,"badge":"Admissions Open 2026–27","headline":"Shape Your Future with Structured Excellence","subtext":"Enroll into 1st & 2nd Year MPC, BiPC, MEC & Arts programs with experienced mentorship and transparent digital tracking.","ctaLabel":"Apply Online Now","ctaUrl":"/admissions/apply","secondaryLabel":"Download Prospectus","secondaryUrl":"/downloads"}'::jsonb,
    ADD COLUMN IF NOT EXISTS leadership_profiles JSONB DEFAULT '[]'::jsonb,
    ADD COLUMN IF NOT EXISTS facilities_showcase JSONB DEFAULT '[
      {"title":"Physics, Chemistry & Biology Labs","category":"Laboratories","description":"Equipped intermediate science laboratories with dedicated apparatus for practical mastery and safety supervision.","metric":"6 Specialized Labs"},
      {"title":"Central Digital & Print Library","category":"Library","description":"12,000+ board and competitive reference volumes with silent reading halls and online study resources.","metric":"12,000+ Volumes"},
      {"title":"Smart Classrooms & Seminar Halls","category":"Classrooms","description":"Ventilated lecture halls with audiovisual aids, acoustic clarity, and CCTV-monitored safety.","metric":"32 Smart Rooms"},
      {"title":"Sports Ground & Campus Transport","category":"Student Life","description":"Supervised athletics, indoor games, hygienic dining, and GPS-tracked college bus routes.","metric":"GPS Routes"}
    ]'::jsonb,
    ADD COLUMN IF NOT EXISTS quick_stats JSONB DEFAULT '[
      {"label":"Years of Academic Legacy","value":"28+"},
      {"label":"Board Pass Percentage","value":"99.4%"},
      {"label":"Experienced Faculty Members","value":"65+"},
      {"label":"Smart Classrooms & Labs","value":"38"}
    ]'::jsonb;

-- 4. Extend homepage_section_settings with config metadata & seed Prompt 25 sections
ALTER TABLE homepage_section_settings
    ADD COLUMN IF NOT EXISTS section_config JSONB DEFAULT '{}'::jsonb;

INSERT INTO homepage_section_settings (section_key, display_name, is_visible, display_order, heading, subheading, max_items, layout_style)
VALUES
    ('hero', 'Hero Banner', TRUE, 1, 'Excellence in Intermediate Higher Secondary Education', 'Empowering aspiring leaders in Science, Mathematics, Medicine, and Humanities.', 3, 'split'),
    ('announcement_bar', 'Top Announcement Bar', TRUE, 2, 'Live Institutional Announcements', 'Admissions open & board examination updates.', 5, 'ticker'),
    ('stats', 'Institution Quick Statistics', TRUE, 3, 'Our Academic Footprint', 'Consistent board excellence and student mentorship.', 4, 'grid'),
    ('about', 'Welcome & Leadership Messages', TRUE, 4, 'Principal & Chairman Desk', 'Committed to clarity, discipline, and scientific temper.', 2, 'split'),
    ('branches', 'Academic Branches Overview', TRUE, 5, 'Explore Our Academic Branches', '1st & 2nd Year Intermediate Streams with dedicated faculty.', 6, 'grid'),
    ('admissions_cta', 'Admissions Open Banner', TRUE, 6, 'Admissions Open for 2026–2027', 'Transparent merit admissions, fee guidance, and online tracking.', 1, 'banner'),
    ('faculty_highlights', 'Featured Faculty & Mentors', TRUE, 7, 'Distinguished Faculty Directory', 'Dedicated subject experts guiding first and second-year cohorts.', 6, 'grid'),
    ('facilities', 'Campus Facilities & Labs', TRUE, 8, 'Infrastructure & Student Facilities', 'Designed for focused learning, experimentation, and safety.', 4, 'grid'),
    ('notices', 'Official Circulars & Notices', TRUE, 9, 'Official Notices & Circulars', 'Real-time circulars and institutional notices.', 6, 'list'),
    ('events', 'Upcoming Events & Activities', TRUE, 10, 'Upcoming Campus Events', 'Academic workshops, science fairs, and cultural programs.', 4, 'grid'),
    ('news', 'Latest College News', TRUE, 11, 'Campus News & Dispatches', 'Dispatches from campus life and student achievements.', 4, 'grid'),
    ('achievements', 'Toppers & Results Showcase', TRUE, 12, 'Academic Excellence & Toppers', 'Celebrating merit ranks and board distinctions.', 6, 'grid'),
    ('gallery', 'Campus Photo & Media Gallery', TRUE, 13, 'Life on Campus', 'Glimpses of classrooms, labs, and annual celebrations.', 8, 'grid'),
    ('reviews', 'Student & Parent Testimonials', TRUE, 14, 'Parent & Student Reflections', 'Verified community feedback.', 4, 'carousel'),
    ('contact_cta', 'Contact & Campus Visit CTA', TRUE, 15, 'Visit Campus or Reach Admissions Desk', 'Speak with our counselors or schedule a campus tour.', 1, 'split')
ON CONFLICT (section_key) DO NOTHING;

-- 5. Website Pages (Visual Builder + Workflow Approval + Draft/Publish)
CREATE TABLE IF NOT EXISTS website_pages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title VARCHAR(255) NOT NULL,
    slug VARCHAR(180) UNIQUE NOT NULL,
    page_type VARCHAR(60) NOT NULL DEFAULT 'custom', -- 'custom', 'about', 'academics', 'admissions', 'student_life', 'legal'
    template VARCHAR(60) NOT NULL DEFAULT 'standard', -- 'standard', 'landing', 'full_width', 'legal'
    status VARCHAR(30) NOT NULL DEFAULT 'DRAFT' CHECK (status IN ('DRAFT', 'SUBMITTED', 'APPROVED', 'PUBLISHED', 'SCHEDULED', 'ARCHIVED')),
    summary TEXT,
    content_html TEXT,
    sections_json JSONB NOT NULL DEFAULT '[]'::jsonb,
    seo_title VARCHAR(255),
    seo_description TEXT,
    seo_keywords TEXT,
    og_image_url TEXT,
    no_index BOOLEAN NOT NULL DEFAULT FALSE,
    is_homepage BOOLEAN NOT NULL DEFAULT FALSE,
    show_in_menu BOOLEAN NOT NULL DEFAULT FALSE,
    is_system BOOLEAN NOT NULL DEFAULT FALSE,
    version_number INT NOT NULL DEFAULT 1,
    publish_at TIMESTAMPTZ,
    scheduled_for TIMESTAMPTZ,
    author_id UUID REFERENCES users(id) ON DELETE SET NULL,
    author_name VARCHAR(255),
    approved_by UUID REFERENCES users(id) ON DELETE SET NULL,
    approved_at TIMESTAMPTZ,
    published_by UUID REFERENCES users(id) ON DELETE SET NULL,
    published_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_website_pages_slug ON website_pages(LOWER(slug));
CREATE INDEX IF NOT EXISTS idx_website_pages_status ON website_pages(status);

-- 6. Page Version Revisions (Immutable snapshots for diff & rollback)
CREATE TABLE IF NOT EXISTS website_page_revisions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    page_id UUID NOT NULL REFERENCES website_pages(id) ON DELETE CASCADE,
    version_number INT NOT NULL,
    title VARCHAR(255) NOT NULL,
    slug VARCHAR(180) NOT NULL,
    status_snapshot VARCHAR(30) NOT NULL,
    summary TEXT,
    content_html TEXT,
    sections_json JSONB NOT NULL DEFAULT '[]'::jsonb,
    seo_title VARCHAR(255),
    seo_description TEXT,
    change_note TEXT,
    created_by UUID REFERENCES users(id) ON DELETE SET NULL,
    created_by_name VARCHAR(255),
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(page_id, version_number)
);

CREATE INDEX IF NOT EXISTS idx_wpr_page ON website_page_revisions(page_id, version_number DESC);

-- 7. Website Navigation Menus & Dropdowns
CREATE TABLE IF NOT EXISTS website_navigation_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    menu_location VARCHAR(50) NOT NULL DEFAULT 'header', -- 'header', 'footer', 'utility'
    parent_id UUID REFERENCES website_navigation_items(id) ON DELETE CASCADE,
    label VARCHAR(120) NOT NULL,
    url VARCHAR(255) NOT NULL,
    page_slug VARCHAR(180),
    description VARCHAR(255),
    target VARCHAR(20) DEFAULT '_self',
    badge_text VARCHAR(40),
    display_order INT NOT NULL DEFAULT 0,
    is_visible BOOLEAN NOT NULL DEFAULT TRUE,
    is_cta BOOLEAN NOT NULL DEFAULT FALSE,
    created_by UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_wni_loc_order ON website_navigation_items(menu_location, display_order);

-- 8. Website Hero & Announcement Banners
CREATE TABLE IF NOT EXISTS website_banners (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title VARCHAR(255) NOT NULL,
    subtitle TEXT,
    badge_text VARCHAR(80),
    image_url TEXT,
    mobile_image_url TEXT,
    cta_text VARCHAR(80),
    cta_url VARCHAR(255),
    secondary_cta_text VARCHAR(80),
    secondary_cta_url VARCHAR(255),
    placement VARCHAR(40) NOT NULL DEFAULT 'hero', -- 'hero', 'admissions', 'announcement_bar', 'campus_banner'
    status VARCHAR(30) NOT NULL DEFAULT 'published' CHECK (status IN ('draft', 'published', 'archived')),
    starts_at TIMESTAMPTZ,
    ends_at TIMESTAMPTZ,
    display_order INT NOT NULL DEFAULT 0,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_by UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_wb_placement ON website_banners(placement, status, display_order);

-- 9. Gallery Albums & Media Integration
CREATE TABLE IF NOT EXISTS website_gallery_albums (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title VARCHAR(255) NOT NULL,
    slug VARCHAR(180) UNIQUE NOT NULL,
    description TEXT,
    category VARCHAR(80) NOT NULL DEFAULT 'Campus Life',
    cover_image_url TEXT,
    event_date DATE DEFAULT CURRENT_DATE,
    status VARCHAR(30) NOT NULL DEFAULT 'published' CHECK (status IN ('draft', 'published', 'archived')),
    is_featured BOOLEAN NOT NULL DEFAULT FALSE,
    display_order INT NOT NULL DEFAULT 0,
    created_by UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

ALTER TABLE media_assets
    ADD COLUMN IF NOT EXISTS album_id UUID REFERENCES website_gallery_albums(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS is_featured BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS display_order INT NOT NULL DEFAULT 0;

CREATE INDEX IF NOT EXISTS idx_media_album ON media_assets(album_id, is_published);

-- 10. Downloadable Public Documents (Prospectus, Syllabus, Forms, Circulars)
CREATE TABLE IF NOT EXISTS website_public_documents (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title VARCHAR(255) NOT NULL,
    slug VARCHAR(180) UNIQUE NOT NULL,
    category VARCHAR(60) NOT NULL DEFAULT 'prospectus', -- 'prospectus', 'admission_form', 'academic_calendar', 'syllabus', 'scholarship_form', 'circular', 'handbook'
    description TEXT,
    file_url TEXT NOT NULL,
    storage_key VARCHAR(255),
    file_size_label VARCHAR(40) DEFAULT 'PDF',
    academic_year VARCHAR(30) DEFAULT '2026-2027',
    branch_code VARCHAR(30),
    download_count INT NOT NULL DEFAULT 0,
    status VARCHAR(30) NOT NULL DEFAULT 'published' CHECK (status IN ('draft', 'published', 'archived')),
    is_featured BOOLEAN NOT NULL DEFAULT FALSE,
    display_order INT NOT NULL DEFAULT 0,
    created_by UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_wpd_cat_status ON website_public_documents(category, status);

-- 11. Public Contact & Enquiry Submissions
CREATE TABLE IF NOT EXISTS website_contact_enquiries (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    reference_number VARCHAR(40) UNIQUE NOT NULL,
    full_name VARCHAR(150) NOT NULL,
    email VARCHAR(200) NOT NULL,
    phone VARCHAR(30) NOT NULL,
    enquiry_type VARCHAR(50) NOT NULL DEFAULT 'general', -- 'admission', 'academic', 'fee', 'general', 'callback', 'feedback'
    branch_interested VARCHAR(80),
    academic_year_interested VARCHAR(30),
    subject VARCHAR(255) NOT NULL,
    message TEXT NOT NULL,
    status VARCHAR(30) NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'in_review', 'responded', 'closed', 'spam')),
    priority VARCHAR(20) NOT NULL DEFAULT 'normal' CHECK (priority IN ('normal', 'high', 'urgent')),
    assigned_to UUID REFERENCES users(id) ON DELETE SET NULL,
    assigned_name VARCHAR(200),
    admin_notes TEXT,
    response_text TEXT,
    responded_by UUID REFERENCES users(id) ON DELETE SET NULL,
    responded_at TIMESTAMPTZ,
    source_ip VARCHAR(64),
    user_agent TEXT,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_wce_status ON website_contact_enquiries(status, created_at DESC);

-- 12. SEO Redirects & CMS Activity Audit Logs
CREATE TABLE IF NOT EXISTS website_redirects (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    from_path VARCHAR(255) UNIQUE NOT NULL,
    to_path VARCHAR(255) NOT NULL,
    status_code INT NOT NULL DEFAULT 301 CHECK (status_code IN (301, 302)),
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    hit_count INT NOT NULL DEFAULT 0,
    created_by UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS website_activity_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    actor_id UUID REFERENCES users(id) ON DELETE SET NULL,
    actor_name VARCHAR(200),
    actor_role VARCHAR(60),
    entity_type VARCHAR(60) NOT NULL, -- 'page', 'banner', 'navigation', 'album', 'document', 'enquiry', 'seo', 'settings'
    entity_id VARCHAR(120),
    action VARCHAR(80) NOT NULL,
    summary TEXT NOT NULL,
    metadata JSONB DEFAULT '{}'::jsonb,
    ip_address VARCHAR(64),
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_wal_created ON website_activity_logs(created_at DESC);

-- =====================================================================
-- SEED INITIAL CMS PAGES, NAVIGATION, BANNERS, ALBUMS & DOCUMENTS
-- =====================================================================

-- Default Top-Level Navigation Menus (header)
DO $$
DECLARE
    about_id UUID;
    acad_id UUID;
    adm_id UUID;
BEGIN
    IF NOT EXISTS (SELECT 1 FROM website_navigation_items WHERE menu_location = 'header') THEN
        INSERT INTO website_navigation_items (id, menu_location, label, url, display_order, is_visible)
        VALUES
            (gen_random_uuid(), 'header', 'Home', '/', 1, TRUE);

        INSERT INTO website_navigation_items (menu_location, label, url, display_order, is_visible)
        VALUES ('header', 'About', '/about', 2, TRUE) RETURNING id INTO about_id;

        INSERT INTO website_navigation_items (menu_location, parent_id, label, url, description, display_order, is_visible) VALUES
            ('header', about_id, 'Overview & Heritage', '/about', 'Our college legacy and academic mission', 1, TRUE),
            ('header', about_id, 'Vision & Mission', '/about/vision-mission', 'Guiding principles and values', 2, TRUE),
            ('header', about_id, 'Leadership Desk', '/about/leadership', 'Chairman and Principal messages', 3, TRUE),
            ('header', about_id, 'Campus Facilities', '/about/facilities', 'Laboratories, library, smart rooms, and sports', 4, TRUE);

        INSERT INTO website_navigation_items (menu_location, label, url, display_order, is_visible)
        VALUES ('header', 'Academics', '/academics', 3, TRUE) RETURNING id INTO acad_id;

        INSERT INTO website_navigation_items (menu_location, parent_id, label, url, description, display_order, is_visible) VALUES
            ('header', acad_id, 'Academic Overview', '/academics', '1st & 2nd Year Intermediate structure', 1, TRUE),
            ('header', acad_id, 'All Academic Branches', '/academics/branches', 'Explore MPC, BiPC, MA & electives', 2, TRUE),
            ('header', acad_id, 'Student Life & Mentoring', '/student-life', 'Clubs, mentoring, and co-curricular culture', 3, TRUE),
            ('header', acad_id, 'Downloads & Syllabus', '/downloads', 'Prospectus, calendars, and academic circulars', 4, TRUE);

        INSERT INTO website_navigation_items (menu_location, label, url, display_order, is_visible)
        VALUES ('header', 'Faculty', '/faculty', 4, TRUE);

        INSERT INTO website_navigation_items (menu_location, label, url, display_order, is_visible)
        VALUES ('header', 'Admissions', '/admissions', 5, TRUE) RETURNING id INTO adm_id;

        INSERT INTO website_navigation_items (menu_location, parent_id, label, url, description, display_order, is_visible) VALUES
            ('header', adm_id, 'Admissions Portal', '/admissions', 'Eligibility, dates, and guidelines', 1, TRUE),
            ('header', adm_id, 'Apply Online Now', '/admissions/apply', 'Submit your intermediate admission application', 2, TRUE),
            ('header', adm_id, 'Track Application', '/admissions/track', 'Check live application verification status', 3, TRUE);

        INSERT INTO website_navigation_items (menu_location, label, url, display_order, is_visible) VALUES
            ('header', 'Events & News', '/events', 6, TRUE),
            ('header', 'Gallery', '/gallery', 7, TRUE),
            ('header', 'Contact', '/contact', 8, TRUE);
    END IF;
END $$;

-- Seed Starter Published CMS Pages
INSERT INTO website_pages (title, slug, page_type, template, status, summary, content_html, sections_json, seo_title, seo_description, is_system, published_at)
VALUES
(
    'About Our College',
    'about',
    'about',
    'standard',
    'PUBLISHED',
    'Built on academic integrity, disciplined mentorship, and accessible quality education for 1st & 2nd Year Intermediate students.',
    '<p>Our institution brings together structured State Board instruction, dedicated laboratory practice, and personal faculty mentorship so every intermediate student builds strong conceptual foundations.</p>',
    '[{"id":"sec-hero","type":"hero_banner","title":"Heritage & Educational Mission","subtitle":"Fostering scientific temper, analytical clarity, and personal character across 1st and 2nd Year cohorts."},{"id":"sec-stats","type":"stats_strip","title":"Institutional Highlights"},{"id":"sec-values","type":"feature_cards","title":"Core Institutional Pillars","items":[{"title":"Structured Pedagogy","description":"Daily concept classes reinforced by weekly problem-solving clinics and unit tests."},{"title":"Transparent Governance","description":"Live attendance, fee ledgers, and academic progress shared securely with parents."},{"title":"Faculty Mentorship","description":"Experienced subject lecturers guiding small sections with personalized feedback."}]}]'::jsonb,
    'About Us | Premier Junior College',
    'Learn about our institution history, educational mission, academic governance, and intermediate student support.',
    TRUE,
    CURRENT_TIMESTAMP
),
(
    'Vision, Mission & Core Values',
    'about-vision-mission',
    'about',
    'standard',
    'PUBLISHED',
    'Guiding principles driving student outcomes in Science, Mathematics, and Humanities.',
    '<p>We believe disciplined effort, curiosity, and supportive mentorship prepare young learners for both State Board excellence and lifelong ethical leadership.</p>',
    '[{"id":"vm-cards","type":"feature_cards","title":"Vision & Mission","items":[{"title":"Our Vision","description":"To emerge as a benchmark intermediate institution cultivating scientific curiosity, critical reasoning, and social responsibility."},{"title":"Our Mission","description":"Deliver accessible, high-rigor 1st and 2nd year education supported by laboratories, continuous assessment, and parent partnership."}]}]'::jsonb,
    'Vision & Mission | Premier Junior College',
    'Explore the vision, mission, and core academic values of our intermediate institution.',
    TRUE,
    CURRENT_TIMESTAMP
),
(
    'Leadership & Administration',
    'about-leadership',
    'about',
    'standard',
    'PUBLISHED',
    'Messages from the Chairman and Principal guiding institutional quality.',
    '<p>Our leadership team oversees curriculum standards, faculty development, student welfare, and transparent digital operations across every academic department.</p>',
    '[{"id":"lead-desk","type":"leadership_showcase","title":"From the Leadership Desk"}]'::jsonb,
    'Leadership Desk | Premier Junior College',
    'Meet the Chairman, Principal, and Academic Administration leading the college.',
    TRUE,
    CURRENT_TIMESTAMP
),
(
    'Campus Infrastructure & Facilities',
    'about-facilities',
    'about',
    'standard',
    'PUBLISHED',
    'Dedicated science laboratories, library halls, smart classrooms, and safe student amenities.',
    '<p>Every campus facility is purposefully maintained to create a calm, stimulating, and safe learning environment.</p>',
    '[{"id":"fac-grid","type":"facilities_showcase","title":"Campus Facilities & Laboratories"}]'::jsonb,
    'Campus Facilities | Premier Junior College',
    'Tour our science laboratories, digital library, smart classrooms, and student amenities.',
    TRUE,
    CURRENT_TIMESTAMP
),
(
    'Academic Structure & Curriculum',
    'academics',
    'academics',
    'standard',
    'PUBLISHED',
    'Two-year Intermediate (1st & 2nd Year) curriculum aligned with State Board standards and competitive readiness.',
    '<p>Academic programs are structured across configurable branches with balanced theory lectures, laboratory hours, weekly assessments, and parent progress reviews.</p>',
    '[{"id":"acad-branches","type":"branches_showcase","title":"Academic Branches"}]'::jsonb,
    'Academics & Branches | Premier Junior College',
    'Discover 1st & 2nd Year Intermediate branches, curriculum plans, and lab training.',
    TRUE,
    CURRENT_TIMESTAMP
),
(
    'Student Life & Holistic Development',
    'student-life',
    'student_life',
    'standard',
    'PUBLISHED',
    'Clubs, science exhibitions, athletics, career counseling, and peer mentorship beyond textbooks.',
    '<p>Students thrive through science symposiums, literary clubs, annual sports tournaments, and guided career workshops.</p>',
    '[{"id":"sl-pillars","type":"feature_cards","title":"Campus Activities & Welfare","items":[{"title":"Science & Innovation Clubs","description":"Hands-on model expos, Olympiad prep groups, and seminar presentations."},{"title":"Sports & Physical Wellness","description":"Inter-section athletics, yoga mornings, and supervised playground facilities."},{"title":"Counseling & Welfare","description":"Dedicated mentoring, attendance check-ins, and parent-faculty review meetings."}]}]'::jsonb,
    'Student Life | Premier Junior College',
    'Explore student clubs, sports, mentoring, and co-curricular life on campus.',
    TRUE,
    CURRENT_TIMESTAMP
),
(
    'Privacy Policy',
    'privacy-policy',
    'legal',
    'legal',
    'PUBLISHED',
    'How institutional website, admission, student, and parent records are protected.',
    '<h3>1. Institutional Data Collection</h3><p>We collect personal information strictly required for admission enquiries, student academic administration, guardian communication, and statutory board compliance.</p><h3>2. Security & Access Control</h3><p>Student, parent, faculty, and financial records are accessible only through authenticated role-based portals and never published on public pages.</p><h3>3. Contact Privacy Officer</h3><p>For record corrections or privacy questions, contact our college administrative office via the Contact page.</p>',
    '[]'::jsonb,
    'Privacy Policy | Premier Junior College',
    'Institutional privacy policy governing public website enquiries and academic portal data.',
    TRUE,
    CURRENT_TIMESTAMP
),
(
    'Terms & Conditions',
    'terms-and-conditions',
    'legal',
    'legal',
    'PUBLISHED',
    'Terms governing website access, online applications, and institutional circulars.',
    '<h3>1. Acceptance of Terms</h3><p>By accessing the official college website and online admission portal, visitors agree to provide accurate enquiry and application details.</p><h3>2. Official Communications</h3><p>Published circulars, examination schedules, and fee notices on the portal represent official institutional notifications.</p><h3>3. Academic Integrity</h3><p>Submission of forged marksheets or identity records results in immediate application cancellation.</p>',
    '[]'::jsonb,
    'Terms & Conditions | Premier Junior College',
    'Official website terms and conditions for prospective students, parents, and visitors.',
    TRUE,
    CURRENT_TIMESTAMP
)
ON CONFLICT (slug) DO NOTHING;

-- Initial revisions for seeded pages
INSERT INTO website_page_revisions (page_id, version_number, title, slug, status_snapshot, summary, content_html, sections_json, seo_title, seo_description, change_note, created_by_name)
SELECT p.id, p.version_number, p.title, p.slug, p.status, p.summary, p.content_html, p.sections_json, p.seo_title, p.seo_description, 'Initial CMS baseline publication', 'System Seed'
FROM website_pages p
WHERE NOT EXISTS (
    SELECT 1 FROM website_page_revisions r WHERE r.page_id = p.id
);

-- Seed Hero & Announcement Banners
INSERT INTO website_banners (title, subtitle, badge_text, image_url, cta_text, cta_url, secondary_cta_text, secondary_cta_url, placement, status, display_order)
SELECT 'Admissions Open 2026–2027',
       'Join 1st & 2nd Year Intermediate cohorts across MPC, BiPC, and Arts with dedicated faculty mentorship and digital parent visibility.',
       'Admissions 2026–27',
       'https://images.unsplash.com/photo-1541339907198-e08756dedf3f?w=1600&auto=format&fit=crop&q=80',
       'Apply Online',
       '/admissions/apply',
       'Explore Branches',
       '/academics/branches',
       'hero',
       'published',
       1
WHERE NOT EXISTS (SELECT 1 FROM website_banners WHERE placement = 'hero');

INSERT INTO website_banners (title, subtitle, badge_text, cta_text, cta_url, placement, status, display_order)
SELECT 'Merit Scholarship & Fee Guidance Desk Open',
       'Prospective parents can book a counseling walkthrough or track applications online in real time.',
       'Live Notice',
       'Track Application',
       '/admissions/track',
       'announcement_bar',
       'published',
       1
WHERE NOT EXISTS (SELECT 1 FROM website_banners WHERE placement = 'announcement_bar');

-- Seed Gallery Albums
INSERT INTO website_gallery_albums (title, slug, description, category, cover_image_url, status, is_featured, display_order)
VALUES
    ('Campus & Smart Classrooms', 'campus-smart-classrooms', 'Main academic block, ventilated lecture rooms, and student study zones.', 'Campus Infrastructure', 'https://images.unsplash.com/photo-1562774053-701939374585?w=1200&auto=format&fit=crop&q=80', 'published', TRUE, 1),
    ('Science & Practical Laboratories', 'science-practical-laboratories', 'Physics, Chemistry, and Biology laboratories prepared for board practicals.', 'Laboratories', 'https://images.unsplash.com/photo-1532094349884-543bc11b234d?w=1200&auto=format&fit=crop&q=80', 'published', TRUE, 2),
    ('Annual Convocation & Meritorious Felicitation', 'annual-felicitation-2026', 'Honoring State Board toppers and Olympiad qualifiers with parents and faculty.', 'Events & Toppers', 'https://images.unsplash.com/photo-1523050854058-8df90110c9f1?w=1200&auto=format&fit=crop&q=80', 'published', TRUE, 3)
ON CONFLICT (slug) DO NOTHING;

-- Seed Downloadable Public Documents
INSERT INTO website_public_documents (title, slug, category, description, file_url, file_size_label, academic_year, status, is_featured, display_order)
VALUES
    ('Institutional Admissions Prospectus 2026–2027', 'prospectus-2026-2027', 'prospectus', 'Complete guide covering branch combinations, laboratory curriculum, campus rules, and admission timeline.', '/admissions', 'Digital Guide', '2026-2027', 'published', TRUE, 1),
    ('Academic Calendar & Examination Schedule 2026–2027', 'academic-calendar-2026-2027', 'academic_calendar', 'Term commencement dates, unit test windows, public holidays, and annual board exam milestones.', '/announcements', 'Official Schedule', '2026-2027', 'published', TRUE, 2),
    ('Intermediate 1st & 2nd Year Branch Curriculum Guide', 'branch-curriculum-guide-2026', 'syllabus', 'Subject breakdown and practical requirements for MPC, BiPC, and Humanities streams.', '/academics/branches', 'Curriculum Spec', '2026-2027', 'published', TRUE, 3),
    ('Merit Scholarship & Fee Concession Application Guidelines', 'scholarship-guidelines-2026', 'scholarship_form', 'Eligibility cutoffs and required verification documents for board merit fee concessions.', '/admissions/apply', 'Guidelines', '2026-2027', 'published', FALSE, 4)
ON CONFLICT (slug) DO NOTHING;
