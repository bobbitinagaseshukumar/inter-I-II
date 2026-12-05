-- =====================================================================
-- Migration 052: Centralized Homepage Updates, News Ticker, Placement,
-- Source Module Event Sync, Analytics & Versioned Caching (Prompt 3)
-- Safely reuses existing media_assets, users, college_settings, and CMS tables.
-- =====================================================================

-- 1. Track selective public content cache versions inside college_settings
ALTER TABLE college_settings
    ADD COLUMN IF NOT EXISTS updates_content_version BIGINT NOT NULL DEFAULT 1,
    ADD COLUMN IF NOT EXISTS bootstrap_content_version BIGINT NOT NULL DEFAULT 1,
    ADD COLUMN IF NOT EXISTS theme_content_version BIGINT NOT NULL DEFAULT 1;

-- 2. Centralized Homepage Updates Table
CREATE TABLE IF NOT EXISTS website_homepage_updates (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title VARCHAR(280) NOT NULL,
    slug VARCHAR(320) NOT NULL UNIQUE,
    short_description TEXT,
    content TEXT,
    category VARCHAR(80) NOT NULL DEFAULT 'General News',
    priority VARCHAR(30) NOT NULL DEFAULT 'Normal', -- Normal | Important | Urgent | Emergency
    source_module VARCHAR(80),       -- examinations | communication | admissions | events | academic_calendar | cms | notifications | manual
    source_entity_type VARCHAR(80),  -- examination_results | examination_schedule | official_circular | admission_campaign | college_event | holiday | publication
    source_entity_id VARCHAR(120),
    media_asset_id UUID REFERENCES media_assets(id) ON DELETE SET NULL,
    image_url TEXT,
    destination_type VARCHAR(30) NOT NULL DEFAULT 'modal', -- modal | internal | external | document | login
    destination TEXT,
    action_button_text VARCHAR(80) DEFAULT 'View Details',
    attachment_url TEXT,
    audience_type VARCHAR(40) NOT NULL DEFAULT 'public', -- public | students_parents | internal
    publication_status VARCHAR(30) NOT NULL DEFAULT 'draft', -- draft | scheduled | published | expired | archived
    is_featured BOOLEAN NOT NULL DEFAULT FALSE,
    is_pinned BOOLEAN NOT NULL DEFAULT FALSE,
    is_visible BOOLEAN NOT NULL DEFAULT TRUE,
    display_order INT NOT NULL DEFAULT 0,
    published_at TIMESTAMPTZ,
    scheduled_at TIMESTAMPTZ,
    expires_at TIMESTAMPTZ,
    approved_by UUID REFERENCES users(id) ON DELETE SET NULL,
    approved_at TIMESTAMPTZ,
    created_by UUID REFERENCES users(id) ON DELETE SET NULL,
    created_by_name VARCHAR(200),
    updated_by UUID REFERENCES users(id) ON DELETE SET NULL,
    updated_by_name VARCHAR(200),
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Prevent duplicate source-module updates via strict partial unique index (Idempotency)
CREATE UNIQUE INDEX IF NOT EXISTS idx_whu_source_idempotency
    ON website_homepage_updates(source_module, source_entity_type, source_entity_id)
    WHERE source_module IS NOT NULL AND source_entity_type IS NOT NULL AND source_entity_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_whu_pub_query
    ON website_homepage_updates(publication_status, is_visible, audience_type, is_pinned DESC, is_featured DESC, display_order ASC, published_at DESC);

CREATE INDEX IF NOT EXISTS idx_whu_schedule
    ON website_homepage_updates(publication_status, scheduled_at, expires_at);

CREATE INDEX IF NOT EXISTS idx_whu_category
    ON website_homepage_updates(category, priority);

-- 3. Immutable Revision / Change History for Homepage Updates
CREATE TABLE IF NOT EXISTS website_homepage_update_history (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    update_id UUID NOT NULL REFERENCES website_homepage_updates(id) ON DELETE CASCADE,
    action VARCHAR(60) NOT NULL,
    previous_values JSONB,
    new_values JSONB,
    changed_by UUID REFERENCES users(id) ON DELETE SET NULL,
    changed_by_name VARCHAR(200),
    changed_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_whuh_update ON website_homepage_update_history(update_id, changed_at DESC);

-- 4. Centralized Ticker Appearance, Behavior, Placement & Auto-Sync Settings
CREATE TABLE IF NOT EXISTS website_homepage_update_settings (
    id SERIAL PRIMARY KEY,
    configuration_id VARCHAR(60) NOT NULL UNIQUE DEFAULT 'default',
    display_type VARCHAR(40) NOT NULL DEFAULT 'ticker', -- ticker | static_bar | breaking_banner | compact_strip | featured_card | carousel | recent_list
    placement VARCHAR(60) NOT NULL DEFAULT 'below_hero', -- above_navigation | below_navigation | below_hero | between_stats_and_intro | between_programs_and_facilities | before_achievements | before_admission_cta | above_footer
    is_enabled BOOLEAN NOT NULL DEFAULT TRUE,
    scrolling_enabled BOOLEAN NOT NULL DEFAULT TRUE,
    scrolling_speed INT NOT NULL DEFAULT 32, -- seconds per loop (lower = faster)
    pause_on_hover BOOLEAN NOT NULL DEFAULT TRUE,
    maximum_items INT NOT NULL DEFAULT 12,
    show_date BOOLEAN NOT NULL DEFAULT TRUE,
    show_category BOOLEAN NOT NULL DEFAULT TRUE,
    show_action_button BOOLEAN NOT NULL DEFAULT TRUE,
    section_title VARCHAR(160) DEFAULT 'Live Campus Updates & Notices',
    container_width VARCHAR(40) DEFAULT '1280px', -- '100%' | '1280px' | '1024px'
    bar_height VARCHAR(20) DEFAULT 'normal', -- 'compact' | 'normal' | 'spacious'
    background_color VARCHAR(30) DEFAULT '#183B56',
    text_color VARCHAR(30) DEFAULT '#FFFFFF',
    accent_color VARCHAR(30) DEFAULT '#60A5FA',
    font_size VARCHAR(20) DEFAULT 'sm', -- 'xs' | 'sm' | 'base' | 'lg'
    auto_publish_marks_updates BOOLEAN NOT NULL DEFAULT FALSE, -- FALSE = Chairman reviews/approves first; TRUE = auto-publishes generic alert
    auto_publish_circular_updates BOOLEAN NOT NULL DEFAULT TRUE,
    auto_publish_exam_schedule_updates BOOLEAN NOT NULL DEFAULT TRUE,
    auto_publish_admission_updates BOOLEAN NOT NULL DEFAULT TRUE,
    auto_publish_event_updates BOOLEAN NOT NULL DEFAULT TRUE,
    auto_publish_holiday_updates BOOLEAN NOT NULL DEFAULT TRUE,
    allowed_categories JSONB NOT NULL DEFAULT '["General News","Circular","Examination","Results","Admission","Academic","Events","Holiday","Emergency","Sports","Achievement","Important Notice"]'::jsonb,
    priority_rules JSONB NOT NULL DEFAULT '{"Emergency":{"badgeColor":"#DC2626","requireChairman":true},"Urgent":{"badgeColor":"#EA580C"},"Important":{"badgeColor":"#2563EB"},"Normal":{"badgeColor":"#475569"}}'::jsonb,
    configuration JSONB NOT NULL DEFAULT '{}'::jsonb,
    updated_by UUID REFERENCES users(id) ON DELETE SET NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

INSERT INTO website_homepage_update_settings (configuration_id)
VALUES ('default')
ON CONFLICT (configuration_id) DO NOTHING;

-- 5. Privacy-Preserving Anonymous Analytics (Zero PII / Zero IP / Zero cookies)
CREATE TABLE IF NOT EXISTS website_homepage_update_impressions (
    id BIGSERIAL PRIMARY KEY,
    update_id UUID NOT NULL REFERENCES website_homepage_updates(id) ON DELETE CASCADE,
    anonymous_session_id VARCHAR(64) NOT NULL,
    viewed_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_whui_update_date ON website_homepage_update_impressions(update_id, viewed_at DESC);

CREATE TABLE IF NOT EXISTS website_homepage_update_clicks (
    id BIGSERIAL PRIMARY KEY,
    update_id UUID NOT NULL REFERENCES website_homepage_updates(id) ON DELETE CASCADE,
    anonymous_session_id VARCHAR(64) NOT NULL,
    clicked_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_whuc_update_date ON website_homepage_update_clicks(update_id, clicked_at DESC);
