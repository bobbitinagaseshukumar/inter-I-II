-- =====================================================================
-- Migration 054: Expanded Homepage Sections, Custom Block Builder,
-- Section Items/Media/Revisions, Public FAQs & Newsletter (Prompt 6)
-- Reuses homepage_section_settings, website_homepage_configurations,
-- college_settings, media_assets, faculty_profiles, branches, events,
-- academic_calendar_events, website_public_documents, admission_campaigns.
-- =====================================================================

-- 1. Normalized Custom Section Blocks
CREATE TABLE IF NOT EXISTS website_homepage_section_blocks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    section_id INT NOT NULL REFERENCES homepage_section_settings(id) ON DELETE CASCADE,
    block_type VARCHAR(60) NOT NULL,
    content JSONB NOT NULL DEFAULT '{}'::jsonb,
    display_order INT NOT NULL DEFAULT 0,
    is_visible BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_whsb_section_order ON website_homepage_section_blocks(section_id, display_order);

-- 2. Normalized Linked Module Items per Homepage Section
CREATE TABLE IF NOT EXISTS website_homepage_section_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    section_id INT NOT NULL REFERENCES homepage_section_settings(id) ON DELETE CASCADE,
    source_module VARCHAR(60) NOT NULL,
    source_entity_type VARCHAR(60) NOT NULL,
    source_entity_id VARCHAR(120) NOT NULL,
    content_override JSONB NOT NULL DEFAULT '{}'::jsonb,
    media_asset_id UUID REFERENCES media_assets(id) ON DELETE SET NULL,
    display_order INT NOT NULL DEFAULT 0,
    is_visible BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_whsi_section_order ON website_homepage_section_items(section_id, display_order);

-- 3. Normalized Section Media Placements & Crop Settings
CREATE TABLE IF NOT EXISTS website_homepage_section_media (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    section_id INT NOT NULL REFERENCES homepage_section_settings(id) ON DELETE CASCADE,
    content_block_id UUID REFERENCES website_homepage_section_blocks(id) ON DELETE CASCADE,
    media_asset_id UUID NOT NULL REFERENCES media_assets(id) ON DELETE CASCADE,
    placement_key VARCHAR(80) NOT NULL DEFAULT 'primary',
    crop_configuration JSONB NOT NULL DEFAULT '{}'::jsonb,
    display_order INT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_whsm_section ON website_homepage_section_media(section_id, placement_key);

-- 4. Dedicated Per-Section Revision History
CREATE TABLE IF NOT EXISTS website_homepage_section_revisions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    section_id INT NOT NULL REFERENCES homepage_section_settings(id) ON DELETE CASCADE,
    previous_configuration JSONB,
    new_configuration JSONB,
    version_number INT NOT NULL DEFAULT 1,
    changed_by UUID REFERENCES users(id) ON DELETE SET NULL,
    changed_by_name VARCHAR(200),
    changed_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_whsr_section ON website_homepage_section_revisions(section_id, changed_at DESC);

-- 5. Public Website Frequently Asked Questions (FAQ Section)
CREATE TABLE IF NOT EXISTS website_faqs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    category VARCHAR(80) NOT NULL DEFAULT 'Admissions',
    question VARCHAR(500) NOT NULL,
    answer_html TEXT NOT NULL,
    link_url VARCHAR(500),
    link_label VARCHAR(120),
    is_featured BOOLEAN NOT NULL DEFAULT FALSE,
    display_order INT NOT NULL DEFAULT 0,
    is_visible BOOLEAN NOT NULL DEFAULT TRUE,
    created_by UUID REFERENCES users(id) ON DELETE SET NULL,
    updated_by UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_wfaq_visible ON website_faqs(is_visible, category, display_order);

-- Seed starter institutionally neutral FAQs if table is empty
INSERT INTO website_faqs (category, question, answer_html, link_url, link_label, is_featured, display_order)
SELECT v.category, v.question, v.answer_html, v.link_url, v.link_label, v.is_featured, v.display_order
FROM (VALUES
    ('Admissions', 'How do students apply for 1st Year Intermediate streams (MPC, BiPC, CEC)?', '<p>Prospective students can submit the online application through our official Admissions Portal or visit the campus Admissions Desk during working hours with SSC / 10th marks memo and transfer documentation.</p>', '/admissions', 'Open Admissions Portal', TRUE, 1),
    ('Academics', 'Which Intermediate streams and subject combinations are offered?', '<p>The institution offers 2-Year Board-accredited MPC (Mathematics, Physics, Chemistry), BiPC (Biology, Physics, Chemistry), and CEC / Arts tracks supported by practical laboratories.</p>', '/academics/branches', 'Explore Academic Streams', TRUE, 2),
    ('Examinations', 'How are examination schedules and official results communicated?', '<p>Verified public circulars and examination timetables are published on the Homepage Updates & Circulars hub, while individual marks and hall tickets are accessed privately after Student or Parent portal sign-in.</p>', '/announcements', 'View Official Circulars', FALSE, 3),
    ('Campus Facilities', 'What library and laboratory facilities are available to students?', '<p>Students have supervised access to dedicated Physics, Chemistry, Biology, and Computer laboratories alongside the Central Reference & Reading Library.</p>', '/about/facilities', 'Explore Campus Facilities', FALSE, 4)
) AS v(category, question, answer_html, link_url, link_label, is_featured, display_order)
WHERE NOT EXISTS (SELECT 1 FROM website_faqs LIMIT 1);

-- 6. Newsletter / College Updates Subscribers (Consent + Rate-limit + Unsubscribe)
CREATE TABLE IF NOT EXISTS website_newsletter_subscribers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email VARCHAR(255) NOT NULL UNIQUE,
    consent_given BOOLEAN NOT NULL DEFAULT TRUE,
    consent_ip VARCHAR(100),
    consent_timestamp TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    unsubscribe_token VARCHAR(120) NOT NULL UNIQUE,
    status VARCHAR(30) NOT NULL DEFAULT 'active', -- 'active' | 'unsubscribed'
    source_section VARCHAR(80) DEFAULT 'homepage_newsletter',
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    unsubscribed_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_wns_status ON website_newsletter_subscribers(status, created_at DESC);

-- 7. Seed New Dedicated Homepage Sections Idempotently (preserving existing order/content)
INSERT INTO homepage_section_settings (section_key, section_type, display_name, is_visible, display_order, heading, subheading, max_items, layout_style, section_config, status)
VALUES
    ('principal_message', 'principal_message', 'Principal''s Welcome Message', TRUE, 7, 'From the Principal''s Desk', 'Academic discipline, conceptual clarity, and guided student mentorship form the cornerstone of every classroom.', 1, 'split_left', '{"designation":"Principal","readMoreLabel":"Read Leadership Message","readMoreUrl":"/about/leadership","eyebrow":"Academic Leadership","showSignature":true}'::jsonb, 'PUBLISHED'),
    ('chairman_message', 'chairman_message', 'Chairman''s Message', TRUE, 8, 'Message from the Chairman', 'Investing in disciplined learning environments, modern laboratories, and transparent parent communication.', 1, 'split_right', '{"designation":"Chairman & Managing Trustee","readMoreLabel":"Read Full Address","readMoreUrl":"/about/leadership","eyebrow":"Institutional Governance","showSignature":true}'::jsonb, 'PUBLISHED'),
    ('vision_mission', 'vision_mission', 'Our Vision, Mission & Core Values', TRUE, 9, 'Vision, Mission & Core Values', 'Guiding principles shaping student character, scholarly curiosity, and university readiness.', 6, 'three_column', '{"eyebrow":"Our Guiding Purpose","visionHeading":"Our Vision","missionHeading":"Our Mission","values":[{"title":"Academic Integrity","description":"Fair examinations, transparent grading, and scholarly honesty.","icon":"ShieldCheck","isVisible":true},{"title":"Personal Mentorship","description":"Structured faculty guidance for every intermediate cohort.","icon":"Users","isVisible":true},{"title":"Scientific Curiosity","description":"Hands-on laboratory learning paired with conceptual depth.","icon":"FlaskConical","isVisible":true}]}'::jsonb, 'PUBLISHED'),
    ('quick_resources', 'quick_resources', 'Important Downloads & Student Resources', TRUE, 22, 'Important Downloads & Resources', 'Verified public prospectus, academic calendar, and approved syllabus downloads.', 6, 'grid', '{"eyebrow":"Public Resources","ctaLabel":"View All Downloads","ctaUrl":"/downloads"}'::jsonb, 'PUBLISHED'),
    ('portal_quick_links', 'portal_quick_links', 'Parent & Student Information Center', TRUE, 23, 'Parent & Student Information Center', 'Direct gateway to Student Login, Parent Portal, Public Circulars, Academic Calendar, and Helpdesk.', 10, 'grid', '{"eyebrow":"Quick Access Portal","links":[{"label":"Student Login","url":"/login?role=student","icon":"GraduationCap","description":"Attendance, timetable & study materials","isVisible":true},{"label":"Parent Login","url":"/login?role=parent","icon":"Users","description":"Progress updates & fee receipts","isVisible":true},{"label":"Public Circulars","url":"/announcements","icon":"Bell","description":"Official notices & announcements","isVisible":true},{"label":"Academic Calendar","url":"#calendar","icon":"Calendar","description":"Term dates & holiday schedule","isVisible":true},{"label":"Downloads & Prospectus","url":"/downloads","icon":"Download","description":"Brochures & public syllabi","isVisible":true},{"label":"Admissions Desk","url":"/admissions","icon":"FileText","description":"Apply online or check eligibility","isVisible":true},{"label":"Contact College","url":"/contact","icon":"PhoneCall","description":"Campus hours & visit desk","isVisible":true}]}'::jsonb, 'PUBLISHED'),
    ('faq', 'faq', 'Frequently Asked Questions', TRUE, 24, 'Frequently Asked Questions', 'Clear answers regarding admissions, intermediate streams, examinations, and campus facilities.', 8, 'accordion', '{"eyebrow":"Help & Guidance","showCategories":true}'::jsonb, 'PUBLISHED'),
    ('admission_info', 'admission_info', 'Final Admission Information', TRUE, 25, 'Admissions Schedule & Eligibility', 'Review currently open admission campaigns, stream intake eligibility, and online application steps.', 3, 'split', '{"eyebrow":"Admissions Update","ctaLabel":"Apply Online Now","ctaUrl":"/admissions/apply","showCampaigns":true}'::jsonb, 'PUBLISHED'),
    ('newsletter', 'newsletter', 'College Updates Subscription', FALSE, 26, 'Subscribe to Public College Circulars', 'Receive official public admission announcements and academic calendar highlights via email.', 1, 'centered', '{"eyebrow":"Stay Informed","buttonLabel":"Subscribe","privacyNotice":"We only email official institutional notices. Unsubscribe at any time. Student data is never shared.","requireEmailConfigured":false}'::jsonb, 'PUBLISHED')
ON CONFLICT (section_key) DO NOTHING;
