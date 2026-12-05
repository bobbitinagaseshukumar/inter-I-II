-- =====================================================================
-- Migration 053: Dynamic SEO, Social Sharing, Structured Data,
-- Sitemaps, Robots, Canonical Controls, Audits & Search Console (Prompt 5)
-- Reuses college_settings, website_pages, website_redirects, media_assets,
-- users, and website_activity_logs without duplication.
-- =====================================================================

-- 1. Track selective SEO cache version on college_settings
ALTER TABLE college_settings
    ADD COLUMN IF NOT EXISTS seo_content_version BIGINT NOT NULL DEFAULT 1;

-- 2. Enhance existing website_redirects cleanly
ALTER TABLE website_redirects
    ADD COLUMN IF NOT EXISTS notes TEXT,
    ADD COLUMN IF NOT EXISTS updated_by UUID REFERENCES users(id) ON DELETE SET NULL;

-- 3. Global SEO & Organization Settings (synced cleanly with college_settings)
CREATE TABLE IF NOT EXISTS website_seo_settings (
    id SERIAL PRIMARY KEY,
    website_configuration_id VARCHAR(60) NOT NULL UNIQUE DEFAULT 'default',
    default_title VARCHAR(255) NOT NULL DEFAULT 'Apex Intermediate & Junior College | Official Portal',
    default_description TEXT NOT NULL DEFAULT 'Premier Intermediate institution offering MPC, BiPC, and CEC streams with verified results and transparent digital campus systems.',
    brand_name VARCHAR(180) DEFAULT 'Apex Intermediate & Junior College',
    default_keywords TEXT DEFAULT 'Intermediate College, Junior College, MPC, BiPC, CEC, Admissions',
    base_url VARCHAR(255) NOT NULL DEFAULT 'https://inter-i-ii.vercel.app',
    canonical_trailing_slash BOOLEAN NOT NULL DEFAULT FALSE,
    default_social_image_id UUID REFERENCES media_assets(id) ON DELETE SET NULL,
    default_social_image_url TEXT,
    default_social_title VARCHAR(255),
    default_social_description TEXT,
    default_robots JSONB NOT NULL DEFAULT '{"index":true,"follow":true,"maxSnippet":-1,"maxImagePreview":"large"}'::jsonb,
    favicon_url TEXT,
    organization_name VARCHAR(200),
    organization_type VARCHAR(80) NOT NULL DEFAULT 'EducationalOrganization',
    public_email VARCHAR(200),
    public_phone VARCHAR(60),
    public_address TEXT,
    default_language VARCHAR(20) NOT NULL DEFAULT 'en',
    supported_languages JSONB NOT NULL DEFAULT '["en"]'::jsonb,
    robots_disallow_paths JSONB NOT NULL DEFAULT '["/admin","/dashboard","/api/","/login","/portal"]'::jsonb,
    robots_custom_rules TEXT,
    structured_data_global JSONB NOT NULL DEFAULT '{"enableOrganization":true,"enableWebSite":true,"enableBreadcrumb":true}'::jsonb,
    sitemap_auto_ping BOOLEAN NOT NULL DEFAULT FALSE,
    updated_by UUID REFERENCES users(id) ON DELETE SET NULL,
    updated_by_name VARCHAR(200),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

INSERT INTO website_seo_settings (
    website_configuration_id, default_title, default_description, brand_name,
    default_keywords, base_url, default_social_image_url, organization_name,
    public_email, public_phone, public_address
)
SELECT
    'default',
    COALESCE(NULLIF(seo_default_title, ''), college_name, 'Apex Intermediate & Junior College'),
    COALESCE(NULLIF(seo_default_description, ''), 'Premier Intermediate education portal offering MPC, BiPC, and CEC programs.'),
    COALESCE(NULLIF(college_name, ''), 'Apex Intermediate & Junior College'),
    COALESCE(NULLIF(seo_keywords, ''), 'Intermediate College, MPC, BiPC, CEC'),
    COALESCE(NULLIF(website, ''), 'https://inter-i-ii.vercel.app'),
    og_default_image_url,
    college_name,
    email,
    phone,
    address
FROM college_settings
ORDER BY id ASC
LIMIT 1
ON CONFLICT (website_configuration_id) DO NOTHING;

-- Safety fallback row if college_settings was empty
INSERT INTO website_seo_settings (website_configuration_id)
VALUES ('default')
ON CONFLICT (website_configuration_id) DO NOTHING;

-- 4. Per-Page SEO, Social Sharing & Structured Data Overrides (covers CMS & App Public Routes)
CREATE TABLE IF NOT EXISTS website_page_seo (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    route_path VARCHAR(255) NOT NULL UNIQUE,
    page_key VARCHAR(100) NOT NULL,
    page_name VARCHAR(180) NOT NULL,
    website_page_id UUID REFERENCES website_pages(id) ON DELETE SET NULL,
    seo_title VARCHAR(255),
    meta_description TEXT,
    focus_keyword VARCHAR(160),
    keywords TEXT,
    canonical_url VARCHAR(500),
    robots_directives JSONB NOT NULL DEFAULT '{"index":true,"follow":true}'::jsonb,
    social_title VARCHAR(255),
    social_description TEXT,
    social_image_id UUID REFERENCES media_assets(id) ON DELETE SET NULL,
    social_image_url TEXT,
    social_image_settings JSONB NOT NULL DEFAULT '{}'::jsonb,
    og_type VARCHAR(40) NOT NULL DEFAULT 'website',
    twitter_card VARCHAR(40) NOT NULL DEFAULT 'summary_large_image',
    structured_data_type VARCHAR(60) NOT NULL DEFAULT 'WebPage',
    structured_data_config JSONB NOT NULL DEFAULT '{}'::jsonb,
    breadcrumb_config JSONB NOT NULL DEFAULT '[]'::jsonb,
    sitemap_enabled BOOLEAN NOT NULL DEFAULT TRUE,
    sitemap_priority NUMERIC(2,1) NOT NULL DEFAULT 0.7,
    sitemap_changefreq VARCHAR(20) NOT NULL DEFAULT 'weekly',
    is_published BOOLEAN NOT NULL DEFAULT TRUE,
    updated_by UUID REFERENCES users(id) ON DELETE SET NULL,
    updated_by_name VARCHAR(200),
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_wps_route ON website_page_seo(route_path);
CREATE INDEX IF NOT EXISTS idx_wps_sitemap ON website_page_seo(sitemap_enabled, is_published);

-- Seed canonical public routes idempotently
INSERT INTO website_page_seo (route_path, page_key, page_name, seo_title, meta_description, og_type, structured_data_type, sitemap_priority, sitemap_changefreq)
VALUES
    ('/', 'homepage', 'Homepage', 'Apex Intermediate & Junior College | Excellence in Intermediate Education', 'Official college portal featuring 1st & 2nd Year Intermediate streams (MPC, BiPC, CEC), campus facilities, verified rankers, and admissions.', 'website', 'EducationalOrganization', 1.0, 'daily'),
    ('/about', 'about', 'About College', 'About Our Institution | Apex Intermediate & Junior College', 'Learn about our institutional heritage, academic rigor, faculty mentorship, and student success principles.', 'website', 'WebPage', 0.8, 'monthly'),
    ('/about/vision-mission', 'vision_mission', 'Vision and Mission', 'Vision & Mission | Apex Intermediate & Junior College', 'Our commitment to conceptual clarity, character development, and university entrance excellence.', 'website', 'WebPage', 0.7, 'monthly'),
    ('/about/leadership', 'leadership', 'Leadership Desk', 'Leadership & Governance | Apex Intermediate & Junior College', 'Messages from the Chairman and Principal guiding institutional excellence and student mentorship.', 'website', 'WebPage', 0.7, 'monthly'),
    ('/about/facilities', 'facilities', 'Campus Facilities', 'Campus Facilities & Laboratories | Apex Intermediate & Junior College', 'Explore physics, chemistry, biology, computer laboratories, central library, and athletic facilities.', 'website', 'WebPage', 0.8, 'monthly'),
    ('/academics', 'academics', 'Academics Overview', 'Intermediate Academics Curriculum | Apex Intermediate & Junior College', 'Board-accredited 1st & 2nd Year Intermediate curriculum paired with competitive entrance guidance.', 'website', 'WebPage', 0.8, 'monthly'),
    ('/academics/branches', 'branches', 'Academic Programs & Branches', 'Academic Streams & Branches (MPC, BiPC, CEC) | Apex Intermediate College', 'Compare 1st & 2nd Year streams, subjects, intake seats, eligibility criteria, and career pathways.', 'website', 'Course', 0.9, 'weekly'),
    ('/faculty', 'faculty', 'Faculty Directory', 'Faculty Directory & Department Heads | Apex Intermediate & Junior College', 'Meet experienced subject lecturers mentoring Intermediate 1st and 2nd Year scholars.', 'website', 'WebPage', 0.8, 'weekly'),
    ('/admissions', 'admissions', 'Admissions Portal', 'Admissions 2026-2027 & Online Application | Apex Intermediate College', 'Apply online, review stream eligibility, fee structure guidelines, and track your admission status.', 'website', 'WebPage', 0.9, 'daily'),
    ('/student-life', 'campus_life', 'Campus Life', 'Student Life, Clubs & Athletics | Apex Intermediate & Junior College', 'Science expos, cultural festivals, athletics league, and community outreach initiatives on campus.', 'website', 'WebPage', 0.7, 'monthly'),
    ('/events', 'events', 'Campus Events', 'College Events, Festivals & Seminars | Apex Intermediate College', 'Upcoming inter-collegiate festivals, parent orientations, science expos, and workshops.', 'website', 'Event', 0.8, 'weekly'),
    ('/news', 'news', 'College News', 'Latest Campus News & Press Dispatches | Apex Intermediate College', 'Official academic news announcements, achievements, and institutional updates.', 'article', 'Article', 0.8, 'daily'),
    ('/announcements', 'announcements', 'Official Circulars & Notices', 'Official Circulars, Notices & Exam Schedules | Apex Intermediate College', 'Read verified public circulars, holiday notifications, and examination notices.', 'website', 'WebPage', 0.8, 'daily'),
    ('/gallery', 'gallery', 'Campus Gallery', 'Photo & Video Campus Gallery | Apex Intermediate & Junior College', 'Visual highlights of laboratories, campus life, events, and award ceremonies.', 'website', 'ImageObject', 0.7, 'monthly'),
    ('/downloads', 'downloads', 'Downloads & Prospectus', 'College Prospectus, Forms & Syllabus Downloads | Apex Intermediate College', 'Download official admission prospectus, academic calendars, and public syllabi.', 'website', 'WebPage', 0.7, 'monthly'),
    ('/contact', 'contact', 'Contact College', 'Contact Us, Campus Address & Admissions Desk | Apex Intermediate College', 'Reach the admissions desk, view office hours, campus map, and submit an official enquiry.', 'website', 'WebPage', 0.8, 'monthly'),
    ('/privacy-policy', 'privacy_policy', 'Privacy Policy', 'Institutional Privacy Policy | Apex Intermediate & Junior College', 'Data protection, student record confidentiality, and portal privacy commitments.', 'website', 'WebPage', 0.4, 'yearly'),
    ('/terms-and-conditions', 'terms', 'Terms and Conditions', 'Website Terms & Conditions | Apex Intermediate & Junior College', 'Official terms governing use of the college website and public resources.', 'website', 'WebPage', 0.4, 'yearly')
ON CONFLICT (route_path) DO NOTHING;

-- 5. Immutable SEO Change History / Revisions
CREATE TABLE IF NOT EXISTS website_seo_revisions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    target_type VARCHAR(30) NOT NULL, -- 'global' | 'page' | 'redirect'
    page_seo_id UUID REFERENCES website_page_seo(id) ON DELETE SET NULL,
    route_path VARCHAR(255),
    previous_values JSONB,
    new_values JSONB,
    change_summary TEXT,
    changed_by UUID REFERENCES users(id) ON DELETE SET NULL,
    changed_by_name VARCHAR(200),
    changed_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_wsr_changed ON website_seo_revisions(changed_at DESC);

-- 6. Automated Technical SEO Audit Runs & Actionable Issues
CREATE TABLE IF NOT EXISTS website_seo_audit_runs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    started_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    completed_at TIMESTAMPTZ,
    status VARCHAR(30) NOT NULL DEFAULT 'completed',
    pages_checked INT NOT NULL DEFAULT 0,
    issues_found INT NOT NULL DEFAULT 0,
    checks_passed INT NOT NULL DEFAULT 0,
    summary_stats JSONB DEFAULT '{}'::jsonb,
    created_by UUID REFERENCES users(id) ON DELETE SET NULL,
    created_by_name VARCHAR(200)
);

CREATE TABLE IF NOT EXISTS website_seo_audit_issues (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    audit_run_id UUID NOT NULL REFERENCES website_seo_audit_runs(id) ON DELETE CASCADE,
    page_seo_id UUID REFERENCES website_page_seo(id) ON DELETE SET NULL,
    route_path VARCHAR(255),
    issue_type VARCHAR(80) NOT NULL,
    severity VARCHAR(20) NOT NULL DEFAULT 'warning', -- 'critical' | 'warning' | 'info'
    description TEXT NOT NULL,
    suggested_action TEXT,
    fix_route VARCHAR(255),
    resolved_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_wsai_run ON website_seo_audit_issues(audit_run_id, severity);

-- 7. Optional Google Search Console / Webmaster Integration Status
CREATE TABLE IF NOT EXISTS website_search_console_connections (
    id SERIAL PRIMARY KEY,
    provider VARCHAR(40) NOT NULL UNIQUE DEFAULT 'google_search_console',
    property_identifier VARCHAR(255),
    verification_meta_tag VARCHAR(255),
    encrypted_credentials_reference TEXT,
    connection_status VARCHAR(40) NOT NULL DEFAULT 'unconfigured', -- 'unconfigured' | 'connected' | 'error'
    last_error TEXT,
    last_successful_sync TIMESTAMPTZ,
    cached_metrics JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_by UUID REFERENCES users(id) ON DELETE SET NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

INSERT INTO website_search_console_connections (provider, connection_status)
VALUES ('google_search_console', 'unconfigured')
ON CONFLICT (provider) DO NOTHING;
