-- =====================================================================
-- Migration 050: Complete Dynamic Homepage CMS Versioning, Draft/Publish,
-- Design Tokens & Per-Section Customization (Prompt 1)
-- Reuses homepage_section_settings, college_settings, website_navigation_items,
-- website_banners, and website_activity_logs without duplicating content tables.
-- =====================================================================

-- 1. Extend existing homepage_section_settings for Draft/Publish + Style + Custom Sections
ALTER TABLE homepage_section_settings
    ADD COLUMN IF NOT EXISTS section_type VARCHAR(60) NOT NULL DEFAULT 'custom',
    ADD COLUMN IF NOT EXISTS style_config JSONB NOT NULL DEFAULT '{}'::jsonb,
    ADD COLUMN IF NOT EXISTS draft_snapshot JSONB,
    ADD COLUMN IF NOT EXISTS status VARCHAR(30) NOT NULL DEFAULT 'PUBLISHED',
    ADD COLUMN IF NOT EXISTS updated_by_name VARCHAR(200),
    ADD COLUMN IF NOT EXISTS scheduled_for TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP;

UPDATE homepage_section_settings
SET section_type = section_key
WHERE section_type = 'custom' AND section_key IN (
  'hero','announcement_bar','stats','about','branches','admissions_cta',
  'faculty_highlights','facilities','notices','events','news','achievements',
  'gallery','reviews','contact_cta','timetables','exams','holidays','calendar'
);

-- Seed missing Prompt 1 sections (Student Features / Why Choose & Campus Life)
INSERT INTO homepage_section_settings (section_key, section_type, display_name, is_visible, display_order, heading, subheading, max_items, layout_style, section_config, status)
VALUES
    ('student_features', 'student_features', 'Student Features / Why Choose Us', TRUE, 7, 'Designed for Students Who Value Genuine Understanding', 'Disciplined academic environment, laboratories, and personalized mentorship.', 4, 'split', '{"eyebrow":"Why Choose Us","ctaLabel":"Schedule an Admissions Interview","ctaUrl":"/admissions/apply","cards":[{"title":"Experienced Faculty","description":"Dedicated lecturers with board and competitive mentorship expertise.","linkUrl":"/faculty"},{"title":"Practical Laboratories","description":"Hands-on Physics, Chemistry, and Biology research laboratories.","linkUrl":"#facilities"},{"title":"Integrated Exam Prep","description":"In-house coaching for IIT-JEE, NEET-UG, and CA Foundation.","linkUrl":"#programs"},{"title":"Personal Mentorship","description":"1:20 teacher-to-student mentorship with regular parent updates.","linkUrl":"/login"}]}'::jsonb, 'PUBLISHED'),
    ('campus_life', 'campus_life', 'Campus Life, Clubs & Activities', TRUE, 10, 'A Vibrant Campus Beyond the Classroom', 'Developing character, leadership, and sportsmanship through clubs and annual events.', 4, 'split', '{"eyebrow":"Student Life & Community","featuredTitle":"Annual Cultural Fest & Science Expo","featuredDescription":"Scholars participate in robotics demonstrations, science seminars, debates, and cultural showcases.","featuredImageUrl":"https://images.unsplash.com/photo-1523240795612-9a054b0db644?w=1000&auto=format&fit=crop&q=80","cards":[{"title":"Inter-Collegiate Athletics League","description":"Track events, basketball, volleyball, and chess championships."},{"title":"Science & Olympiad Club","description":"Weekly problem-solving seminars and monthly exhibitions."},{"title":"Community Outreach & NSS","description":"Volunteer drives, plantations, and social literacy initiatives."}]}'::jsonb, 'PUBLISHED')
ON CONFLICT (section_key) DO NOTHING;

-- 2. Extend college_settings with Global Appearance Design Tokens, Footer Config & Draft State
ALTER TABLE college_settings
    ADD COLUMN IF NOT EXISTS appearance_config JSONB NOT NULL DEFAULT '{
      "primaryColor": "#183B56",
      "secondaryColor": "#0F1E33",
      "accentColor": "#2563EB",
      "pageBg": "#FFFFFF",
      "sectionBg": "#F7F8FA",
      "headingColor": "#171717",
      "bodyTextColor": "#626A73",
      "linkColor": "#2563EB",
      "buttonBg": "#2563EB",
      "buttonText": "#FFFFFF",
      "buttonRadius": "8px",
      "cardRadius": "16px",
      "borderColor": "#E8EAED",
      "shadowPreset": "xs",
      "headingFont": "Inter",
      "bodyFont": "Inter",
      "navFont": "Inter",
      "headingScale": "1",
      "bodyScale": "1",
      "buttonSize": "md",
      "contentMaxWidth": "1280px",
      "sectionSpacing": "80px"
    }'::jsonb,
    ADD COLUMN IF NOT EXISTS footer_config JSONB NOT NULL DEFAULT '{
      "footerBg": "#FFFFFF",
      "footerTextColor": "#171717",
      "footerDescription": "Intermediate & Junior Collegiate Education with Transparent Digital Governance.",
      "showColumn1": true,
      "showColumn2": true,
      "showContactColumn": true,
      "showBrandColumn": true
    }'::jsonb,
    ADD COLUMN IF NOT EXISTS draft_homepage_bundle JSONB,
    ADD COLUMN IF NOT EXISTS homepage_version INT NOT NULL DEFAULT 1,
    ADD COLUMN IF NOT EXISTS homepage_draft_status VARCHAR(30) NOT NULL DEFAULT 'CLEAN',
    ADD COLUMN IF NOT EXISTS homepage_scheduled_at TIMESTAMPTZ;

-- 3. Extend website_navigation_items for clean internal/external destination typing
ALTER TABLE website_navigation_items
    ADD COLUMN IF NOT EXISTS destination_type VARCHAR(30) DEFAULT 'internal';

-- 4. Homepage Version Configurations (Immutable Draft / Published / Scheduled / Archived Snapshots)
CREATE TABLE IF NOT EXISTS website_homepage_configurations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(150) NOT NULL DEFAULT 'Official College Homepage',
    status VARCHAR(30) NOT NULL DEFAULT 'PUBLISHED' CHECK (status IN ('DRAFT', 'PUBLISHED', 'SCHEDULED', 'ARCHIVED')),
    version_number INT NOT NULL DEFAULT 1,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    sections_snapshot JSONB NOT NULL DEFAULT '[]'::jsonb,
    theme_snapshot JSONB NOT NULL DEFAULT '{}'::jsonb,
    settings_snapshot JSONB NOT NULL DEFAULT '{}'::jsonb,
    footer_snapshot JSONB NOT NULL DEFAULT '{}'::jsonb,
    change_note TEXT,
    created_by UUID REFERENCES users(id) ON DELETE SET NULL,
    created_by_name VARCHAR(200),
    updated_by UUID REFERENCES users(id) ON DELETE SET NULL,
    published_by UUID REFERENCES users(id) ON DELETE SET NULL,
    published_by_name VARCHAR(200),
    published_at TIMESTAMPTZ,
    scheduled_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_whc_status_ver ON website_homepage_configurations(status, version_number DESC);

-- 5. Granular Content Revisions Audit History (Previous vs New JSONB snapshots)
CREATE TABLE IF NOT EXISTS website_content_revisions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    entity_type VARCHAR(60) NOT NULL, -- 'homepage_config', 'section', 'theme', 'footer', 'navigation'
    entity_id VARCHAR(120) NOT NULL,
    previous_content JSONB,
    new_content JSONB,
    version_number INT NOT NULL DEFAULT 1,
    change_summary TEXT,
    changed_by UUID REFERENCES users(id) ON DELETE SET NULL,
    changed_by_name VARCHAR(200),
    changed_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_wcr_entity ON website_content_revisions(entity_type, entity_id, changed_at DESC);

-- Seed baseline v1 published snapshot if none exists yet
INSERT INTO website_homepage_configurations (name, status, version_number, is_active, sections_snapshot, theme_snapshot, settings_snapshot, footer_snapshot, change_note, published_at)
SELECT
    'Initial Published Homepage v1',
    'PUBLISHED',
    1,
    TRUE,
    COALESCE((SELECT jsonb_agg(row_to_json(hs) ORDER BY hs.display_order ASC) FROM homepage_section_settings hs), '[]'::jsonb),
    COALESCE((SELECT appearance_config FROM college_settings ORDER BY id ASC LIMIT 1), '{}'::jsonb),
    COALESCE((SELECT to_jsonb(cs) - 'draft_homepage_bundle' FROM college_settings cs ORDER BY id ASC LIMIT 1), '{}'::jsonb),
    COALESCE((SELECT footer_config FROM college_settings ORDER BY id ASC LIMIT 1), '{}'::jsonb),
    'Baseline snapshot initialized by migration 050',
    CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM website_homepage_configurations WHERE status = 'PUBLISHED');
