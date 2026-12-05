-- =====================================================================
-- Migration 051: Complete Website Media Library, Versions, Variants,
-- Usage Tracking, Categories, Processing Jobs & Activity Logs (Prompt 2)
-- Safely reuses & extends media_assets without duplicating core tables.
-- =====================================================================

-- 1. Extend existing media_assets table cleanly
ALTER TABLE media_assets
    ADD COLUMN IF NOT EXISTS original_filename VARCHAR(255),
    ADD COLUMN IF NOT EXISTS storage_provider VARCHAR(40) NOT NULL DEFAULT 'local_disk',
    ADD COLUMN IF NOT EXISTS storage_bucket VARCHAR(120) DEFAULT 'college-assets',
    ADD COLUMN IF NOT EXISTS storage_key VARCHAR(500),
    ADD COLUMN IF NOT EXISTS width INT,
    ADD COLUMN IF NOT EXISTS height INT,
    ADD COLUMN IF NOT EXISTS checksum VARCHAR(64),
    ADD COLUMN IF NOT EXISTS upload_status VARCHAR(30) NOT NULL DEFAULT 'ready',
    ADD COLUMN IF NOT EXISTS access_scope VARCHAR(30) NOT NULL DEFAULT 'public',
    ADD COLUMN IF NOT EXISTS uploaded_by_name VARCHAR(200),
    ADD COLUMN IF NOT EXISTS current_version_id UUID,
    ADD COLUMN IF NOT EXISTS default_focal_point JSONB NOT NULL DEFAULT '{"x":50,"y":50}'::jsonb,
    ADD COLUMN IF NOT EXISTS is_deleted BOOLEAN NOT NULL DEFAULT FALSE;

CREATE INDEX IF NOT EXISTS idx_media_assets_checksum ON media_assets(checksum) WHERE checksum IS NOT NULL AND is_deleted = FALSE;
CREATE INDEX IF NOT EXISTS idx_media_assets_status ON media_assets(upload_status, is_published) WHERE is_deleted = FALSE;

-- 2. Immutable Non-Destructive Media Versions
CREATE TABLE IF NOT EXISTS website_media_versions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    media_asset_id UUID NOT NULL REFERENCES media_assets(id) ON DELETE CASCADE,
    version_number INT NOT NULL DEFAULT 1,
    storage_key VARCHAR(500) NOT NULL,
    url TEXT NOT NULL,
    mime_type VARCHAR(100) NOT NULL,
    file_size_bytes BIGINT NOT NULL DEFAULT 0,
    width INT,
    height INT,
    is_original BOOLEAN NOT NULL DEFAULT FALSE,
    transformation_metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_by UUID REFERENCES users(id) ON DELETE SET NULL,
    created_by_name VARCHAR(200),
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(media_asset_id, version_number)
);

CREATE INDEX IF NOT EXISTS idx_wmv_asset ON website_media_versions(media_asset_id, version_number DESC);

-- 3. Responsive Image Variants per Version (thumbnail, small, medium, large, original)
CREATE TABLE IF NOT EXISTS website_media_variants (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    media_version_id UUID NOT NULL REFERENCES website_media_versions(id) ON DELETE CASCADE,
    variant_name VARCHAR(40) NOT NULL, -- 'thumbnail', 'small', 'medium', 'large', 'original'
    format VARCHAR(20) NOT NULL DEFAULT 'webp', -- 'webp', 'avif', 'jpeg', 'png', 'svg'
    storage_key VARCHAR(500) NOT NULL,
    url TEXT NOT NULL,
    width INT,
    height INT,
    file_size_bytes BIGINT NOT NULL DEFAULT 0,
    processing_status VARCHAR(30) NOT NULL DEFAULT 'ready',
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(media_version_id, variant_name, format)
);

CREATE INDEX IF NOT EXISTS idx_wmv_variants_ver ON website_media_variants(media_version_id);

-- 4. Media Usage References (Enforces safe delete protection & tracks homepage bindings)
CREATE TABLE IF NOT EXISTS website_media_usage (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    media_asset_id UUID NOT NULL REFERENCES media_assets(id) ON DELETE CASCADE,
    media_version_id UUID REFERENCES website_media_versions(id) ON DELETE SET NULL,
    entity_type VARCHAR(60) NOT NULL, -- 'homepage_section', 'homepage_draft', 'college_settings', 'banner', 'album', 'publication', 'footer'
    entity_id VARCHAR(120) NOT NULL,  -- 'hero', 'about', 'facilities:0', 'campus_life', 'footer_logo', etc.
    field_key VARCHAR(120) NOT NULL,
    is_published BOOLEAN NOT NULL DEFAULT FALSE,
    section_image_settings JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_by UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(entity_type, entity_id, field_key, is_published)
);

CREATE INDEX IF NOT EXISTS idx_wmu_asset ON website_media_usage(media_asset_id);

-- 5. Media Categories & Many-to-Many Assignments
CREATE TABLE IF NOT EXISTS website_media_categories (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(100) UNIQUE NOT NULL,
    slug VARCHAR(120) UNIQUE NOT NULL,
    description TEXT,
    created_by UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS website_media_category_assignments (
    media_asset_id UUID NOT NULL REFERENCES media_assets(id) ON DELETE CASCADE,
    category_id UUID NOT NULL REFERENCES website_media_categories(id) ON DELETE CASCADE,
    PRIMARY KEY (media_asset_id, category_id)
);

INSERT INTO website_media_categories (name, slug, description)
VALUES
    ('Hero & Banners', 'hero-banners', 'Primary homepage hero photography and promotional slides'),
    ('Campus & Facilities', 'campus-facilities', 'Laboratories, library, classrooms, auditorium, and athletics'),
    ('Academic Programs', 'academic-programs', 'MPC, BiPC, CEC/Arts stream showcase imagery'),
    ('Campus Life & Events', 'campus-life-events', 'Clubs, festivals, science expos, and student outreach'),
    ('Achievements & Toppers', 'achievements-toppers', 'Rank holders, merit distinctions, and convocation highlights'),
    ('Branding & Logos', 'branding-logos', 'Institutional crests, header/footer logos, and watermarks'),
    ('Leadership', 'leadership', 'Chairman, Principal, and administration portraits')
ON CONFLICT (slug) DO NOTHING;

-- 6. Processing Jobs (Variants, Crops & Failed Upload Diagnostics)
CREATE TABLE IF NOT EXISTS website_media_processing_jobs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    media_asset_id UUID REFERENCES media_assets(id) ON DELETE SET NULL,
    original_filename VARCHAR(255),
    mime_type VARCHAR(100),
    file_size_bytes BIGINT DEFAULT 0,
    job_type VARCHAR(50) NOT NULL, -- 'upload_variants', 'crop_transform', 'validation'
    job_status VARCHAR(30) NOT NULL DEFAULT 'pending', -- 'pending', 'processing', 'completed', 'failed', 'cleaned'
    attempts INT NOT NULL DEFAULT 1,
    error_message TEXT,
    metadata JSONB DEFAULT '{}'::jsonb,
    created_by UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    completed_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_wmpj_status ON website_media_processing_jobs(job_status, created_at DESC);

-- 7. Media Activity Audit Logs
CREATE TABLE IF NOT EXISTS website_media_activity_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    media_asset_id UUID REFERENCES media_assets(id) ON DELETE SET NULL,
    actor_id UUID REFERENCES users(id) ON DELETE SET NULL,
    actor_name VARCHAR(200),
    action VARCHAR(80) NOT NULL,
    metadata JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_wmal_created ON website_media_activity_logs(created_at DESC);

-- 8. Media Library Configuration Settings
CREATE TABLE IF NOT EXISTS website_media_settings (
    id SERIAL PRIMARY KEY,
    max_file_size_mb INT NOT NULL DEFAULT 15,
    allowed_formats JSONB NOT NULL DEFAULT '["image/jpeg","image/png","image/webp","image/avif","image/svg+xml"]'::jsonb,
    default_webp_quality INT NOT NULL DEFAULT 82,
    default_avif_quality INT NOT NULL DEFAULT 68,
    enable_avif BOOLEAN NOT NULL DEFAULT TRUE,
    enable_svg BOOLEAN NOT NULL DEFAULT TRUE,
    variant_widths JSONB NOT NULL DEFAULT '{"thumbnail":320,"small":640,"medium":1024,"large":1600}'::jsonb,
    immutable_cache_seconds INT NOT NULL DEFAULT 31536000,
    updated_by UUID REFERENCES users(id) ON DELETE SET NULL,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

INSERT INTO website_media_settings (max_file_size_mb)
SELECT 15
WHERE NOT EXISTS (SELECT 1 FROM website_media_settings);
