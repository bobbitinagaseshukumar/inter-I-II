-- =====================================================================
-- Migration 058: Privacy-First Website Analytics, Visitor Sessions,
-- Engagement Events, Daily Aggregates, Campaigns & Consent Settings (Prompt 9)
-- Reuses existing dashboard_configurations, dashboard_saved_reports,
-- dashboard_widget_preferences, website_homepage_update_impressions/clicks,
-- website_search_console_connections, scheduled_jobs, website_contact_enquiries.
-- =====================================================================

-- 1. Pseudonymous Public Visitor Sessions (no raw IPs, no emails, no GPS)
CREATE TABLE IF NOT EXISTS website_analytics_sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    anonymous_session_id VARCHAR(120) NOT NULL UNIQUE,
    visitor_hash VARCHAR(64),
    is_returning BOOLEAN NOT NULL DEFAULT FALSE,
    started_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    last_activity_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    landing_path VARCHAR(255),
    exit_path VARCHAR(255),
    page_id UUID REFERENCES website_pages(id) ON DELETE SET NULL,
    page_view_count INT NOT NULL DEFAULT 0,
    engagement_seconds INT NOT NULL DEFAULT 0,
    referrer_category VARCHAR(40) NOT NULL DEFAULT 'direct',
    referrer_host VARCHAR(180),
    utm_source VARCHAR(120),
    utm_medium VARCHAR(120),
    utm_campaign VARCHAR(120),
    device_category VARCHAR(20) NOT NULL DEFAULT 'desktop',
    browser_family VARCHAR(60) NOT NULL DEFAULT 'Other',
    os_family VARCHAR(60) NOT NULL DEFAULT 'Other',
    screen_tier VARCHAR(30) NOT NULL DEFAULT 'desktop',
    region_country VARCHAR(80) NOT NULL DEFAULT 'Unknown',
    region_state VARCHAR(80) NOT NULL DEFAULT 'Unknown',
    region_city VARCHAR(80) NOT NULL DEFAULT 'Unknown',
    consent_state VARCHAR(30) NOT NULL DEFAULT 'essential_only',
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_was_last_activity ON website_analytics_sessions(last_activity_at DESC);
CREATE INDEX IF NOT EXISTS idx_was_started ON website_analytics_sessions(started_at DESC);
CREATE INDEX IF NOT EXISTS idx_was_visitor_hash ON website_analytics_sessions(visitor_hash) WHERE visitor_hash IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_was_utm ON website_analytics_sessions(utm_campaign, utm_source) WHERE utm_campaign IS NOT NULL;

-- 2. Granular Public Analytics Events (schema-validated, idempotent via client_event_id)
CREATE TABLE IF NOT EXISTS website_analytics_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    client_event_id VARCHAR(100) UNIQUE,
    event_type VARCHAR(50) NOT NULL,
    event_name VARCHAR(120) NOT NULL,
    anonymous_session_id VARCHAR(120) NOT NULL,
    route_path VARCHAR(255) NOT NULL DEFAULT '/',
    prev_route_path VARCHAR(255),
    page_id UUID REFERENCES website_pages(id) ON DELETE SET NULL,
    homepage_section_id INT REFERENCES homepage_section_settings(id) ON DELETE SET NULL,
    section_key VARCHAR(120),
    source_module VARCHAR(80),
    source_record_id VARCHAR(120),
    engagement_duration_ms INT,
    referrer_category VARCHAR(40) NOT NULL DEFAULT 'direct',
    campaign_metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    device_category VARCHAR(20) NOT NULL DEFAULT 'desktop',
    browser_family VARCHAR(60) NOT NULL DEFAULT 'Other',
    os_family VARCHAR(60) NOT NULL DEFAULT 'Other',
    screen_tier VARCHAR(30) DEFAULT 'desktop',
    region_category VARCHAR(120) NOT NULL DEFAULT 'Unknown',
    telemetry_data JSONB NOT NULL DEFAULT '{}'::jsonb,
    consent_state VARCHAR(30) NOT NULL DEFAULT 'essential_only',
    event_timestamp TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_wae_timestamp ON website_analytics_events(event_timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_wae_type_ts ON website_analytics_events(event_type, event_timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_wae_route_ts ON website_analytics_events(route_path, event_timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_wae_section_ts ON website_analytics_events(homepage_section_id, event_timestamp DESC) WHERE homepage_section_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_wae_section_key_ts ON website_analytics_events(section_key, event_timestamp DESC) WHERE section_key IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_wae_session_ts ON website_analytics_events(anonymous_session_id, event_timestamp DESC);

-- 3. Daily Rolled-Up Aggregates for Fast Long-Range Reporting
CREATE TABLE IF NOT EXISTS website_analytics_daily_aggregates (
    id BIGSERIAL PRIMARY KEY,
    aggregation_date DATE NOT NULL,
    metric_type VARCHAR(60) NOT NULL,
    entity_type VARCHAR(60) NOT NULL DEFAULT 'global',
    entity_id VARCHAR(160) NOT NULL DEFAULT 'all',
    metric_value BIGINT NOT NULL DEFAULT 0,
    dimension_data JSONB NOT NULL DEFAULT '{}'::jsonb,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (aggregation_date, metric_type, entity_type, entity_id)
);

CREATE INDEX IF NOT EXISTS idx_wada_date_type ON website_analytics_daily_aggregates(aggregation_date DESC, metric_type);

-- 4. Supported Event & Metric Definitions (documented catalog, non-fake baseline)
CREATE TABLE IF NOT EXISTS website_analytics_event_definitions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    event_name VARCHAR(80) NOT NULL UNIQUE,
    event_category VARCHAR(60) NOT NULL,
    event_description TEXT NOT NULL,
    requires_consent BOOLEAN NOT NULL DEFAULT FALSE,
    is_enabled BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

INSERT INTO website_analytics_event_definitions (event_name, event_category, event_description, requires_consent, is_enabled)
VALUES
    ('page_view', 'navigation', 'Public website page render or SPA transition on a published route.', FALSE, TRUE),
    ('page_exit', 'engagement', 'Recorded upon leaving a route or hiding tab to measure real engagement duration.', TRUE, TRUE),
    ('section_impression', 'homepage', 'IntersectionObserver visibility detection for a rendered homepage section.', TRUE, TRUE),
    ('section_click', 'homepage', 'Visitor click on a homepage section CTA, card, gallery, or interactive button.', TRUE, TRUE),
    ('nav_click', 'navigation', 'Header or footer navigation link selection.', TRUE, TRUE),
    ('form_view', 'conversion', 'Public enquiry/admission/visit/callback form mounted in viewport.', FALSE, TRUE),
    ('form_start', 'conversion', 'Visitor first field interaction inside an enquiry form.', FALSE, TRUE),
    ('form_submit', 'conversion', 'Successful backend-confirmed enquiry submission.', FALSE, TRUE),
    ('form_validation_error', 'conversion', 'Aggregate client/server validation failure without storing input values.', FALSE, TRUE),
    ('download_click', 'resources', 'Visitor clicked a public document download trigger.', FALSE, TRUE),
    ('download_complete', 'resources', 'Download request confirmed cleanly with document endpoint.', FALSE, TRUE),
    ('news_view', 'content', 'Public news article view tracked via publications or homepage updates.', FALSE, TRUE),
    ('news_share', 'content', 'Visitor clicked public share button on a news detail view.', TRUE, TRUE),
    ('circular_view', 'content', 'Public circular / notice view.', FALSE, TRUE),
    ('event_view', 'content', 'Public event detail inspection.', FALSE, TRUE),
    ('event_register_click', 'content', 'Visitor clicked public event registration CTA.', TRUE, TRUE),
    ('gallery_view', 'media', 'Public gallery album inspection.', TRUE, TRUE),
    ('gallery_photo_open', 'media', 'Visitor opened a gallery photo in the lightbox.', TRUE, TRUE),
    ('web_vital', 'performance', 'Browser Core Web Vitals telemetry (LCP, INP, CLS, Navigation Load ms).', TRUE, TRUE),
    ('resource_error', 'performance', 'Client image/resource or API failure telemetry.', FALSE, TRUE)
ON CONFLICT (event_name) DO NOTHING;

-- 5. UTM Campaign Tracking Registry (connects cleanly to admission_campaigns when selected)
CREATE TABLE IF NOT EXISTS website_analytics_campaigns (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    campaign_name VARCHAR(180) NOT NULL,
    campaign_source VARCHAR(100) NOT NULL,
    campaign_medium VARCHAR(100) NOT NULL,
    campaign_identifier VARCHAR(120) NOT NULL UNIQUE,
    campaign_category VARCHAR(60) NOT NULL DEFAULT 'admission', -- 'admission' | 'event' | 'announcement' | 'social' | 'other'
    linked_admission_campaign_id INT REFERENCES admission_campaigns(id) ON DELETE SET NULL,
    destination_url VARCHAR(500) NOT NULL DEFAULT '/admissions',
    start_date DATE,
    end_date DATE,
    status VARCHAR(30) NOT NULL DEFAULT 'active', -- 'active' | 'paused' | 'completed' | 'archived'
    created_by UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 6. Privacy, Consent & Retention Configuration
CREATE TABLE IF NOT EXISTS website_analytics_privacy_settings (
    id SERIAL PRIMARY KEY,
    website_configuration_id VARCHAR(60) NOT NULL UNIQUE DEFAULT 'default',
    tracking_mode VARCHAR(30) NOT NULL DEFAULT 'consent_required', -- 'consent_required' | 'privacy_first' | 'essential_only' | 'disabled'
    retention_days INT NOT NULL DEFAULT 365,
    require_consent_for_non_essential BOOLEAN NOT NULL DEFAULT TRUE,
    collect_web_vitals BOOLEAN NOT NULL DEFAULT TRUE,
    collect_geo_coarse BOOLEAN NOT NULL DEFAULT TRUE,
    respect_dnt BOOLEAN NOT NULL DEFAULT TRUE,
    consent_banner_config JSONB NOT NULL DEFAULT '{"title":"Privacy & Website Analytics Preferences","description":"We collect privacy-safe page view and performance statistics to improve college admissions and student services. Personal form messages and identities are never tracked."}'::jsonb,
    updated_by UUID REFERENCES users(id) ON DELETE SET NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

INSERT INTO website_analytics_privacy_settings (website_configuration_id)
VALUES ('default')
ON CONFLICT (website_configuration_id) DO NOTHING;

-- 7. Analytics Admin Audit Log
CREATE TABLE IF NOT EXISTS website_analytics_audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    actor_id UUID REFERENCES users(id) ON DELETE SET NULL,
    actor_name VARCHAR(180),
    actor_role VARCHAR(60),
    action VARCHAR(80) NOT NULL,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_waal_created ON website_analytics_audit_logs(created_at DESC);

-- 8. Reuse dashboard_configurations & scheduled_jobs for Chairman customization and durable rollups
INSERT INTO dashboard_configurations (dashboard_key, title, description, allowed_roles, default_widgets, default_date_preset, is_active)
VALUES (
    'website_analytics',
    'Website Analytics & Visitor Insights',
    'Customizable Chairman analytics dashboard backed by privacy-first session & event telemetry.',
    ARRAY['chairman', 'super_admin', 'principal'],
    '["kpi_summary","traffic_trend","top_pages","enquiry_funnel","section_ctr","device_split","traffic_sources","realtime_pulse"]'::jsonb,
    'last_30_days',
    TRUE
)
ON CONFLICT (dashboard_key) DO NOTHING;

INSERT INTO scheduled_jobs (job_key, job_name, description, job_type, cron_expression, is_enabled)
VALUES
    ('aggregate_website_analytics', 'Daily Website Analytics Rollup', 'Aggregates raw session & event telemetry into daily metrics table.', 'cron', '15 1 * * *', TRUE),
    ('purge_expired_website_analytics', 'Analytics Data Retention Purge', 'Removes analytics events and sessions older than configured retention_days.', 'cron', '30 2 * * *', TRUE)
ON CONFLICT (job_key) DO NOTHING;
