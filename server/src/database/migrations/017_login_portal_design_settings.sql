-- Migration 017: Admin-Controlled 3D Login Portal Experience & Dynamic Branding
-- =====================================================================

CREATE TABLE IF NOT EXISTS login_portal_settings (
    id SERIAL PRIMARY KEY,
    college_name VARCHAR(255) NOT NULL DEFAULT 'Apex Intermediate & Degree College',
    tagline VARCHAR(255) DEFAULT 'Learn • Grow • Excel',
    code VARCHAR(50) DEFAULT '24018',
    logo_url TEXT DEFAULT '',
    emblem_url TEXT DEFAULT '',
    welcome_heading VARCHAR(255) DEFAULT 'Welcome to Our',
    welcome_subheading VARCHAR(255) DEFAULT 'Digital Campus',
    welcome_description TEXT DEFAULT 'Building a brighter future through quality education',
    campus_background_url TEXT DEFAULT 'https://images.unsplash.com/photo-1541339907198-e08756dedf3f?w=2000&auto=format&fit=crop&q=90',
    welcome_card_image_url TEXT DEFAULT 'https://images.unsplash.com/photo-1562774053-701939374585?w=1000&auto=format&fit=crop&q=85',
    primary_color VARCHAR(50) DEFAULT '#020617',
    secondary_color VARCHAR(50) DEFAULT '#0A1A3F',
    accent_color VARCHAR(50) DEFAULT '#F59E0B',
    edge_glow_color VARCHAR(50) DEFAULT '#3B82F6',
    glow_intensity VARCHAR(50) DEFAULT 'high',
    footer_text VARCHAR(255) DEFAULT 'Empowering Minds, Shaping Futures',
    support_phone VARCHAR(50) DEFAULT '+91 98765-43210',
    support_email VARCHAR(255) DEFAULT 'support@collegeportal.edu',
    social_links JSONB DEFAULT '{"facebook":"https://facebook.com","youtube":"https://youtube.com","instagram":"https://instagram.com","linkedin":"https://linkedin.com","x":"https://x.com"}'::jsonb,
    is_published BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- Seed initial default settings if empty
INSERT INTO login_portal_settings (
    id, college_name, tagline, code, welcome_heading, welcome_subheading,
    welcome_description, campus_background_url, welcome_card_image_url,
    primary_color, secondary_color, accent_color, edge_glow_color,
    glow_intensity, footer_text, support_phone, support_email
) VALUES (
    1,
    'Apex Intermediate & Degree College',
    'Learn • Grow • Excel',
    '24018',
    'Welcome to Our',
    'Digital Campus',
    'Building a brighter future through quality education',
    'https://images.unsplash.com/photo-1541339907198-e08756dedf3f?w=2000&auto=format&fit=crop&q=90',
    'https://images.unsplash.com/photo-1562774053-701939374585?w=1000&auto=format&fit=crop&q=85',
    '#020617',
    '#0A1A3F',
    '#F59E0B',
    '#3B82F6',
    'high',
    'Empowering Minds, Shaping Futures',
    '+91 98765-43210',
    'support@collegeportal.edu'
) ON CONFLICT (id) DO NOTHING;
