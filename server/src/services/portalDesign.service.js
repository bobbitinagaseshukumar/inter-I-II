import { query } from '../database/index.js';
import { ApiError } from '../utils/apiError.js';

export const DEFAULT_PORTAL_DESIGN = {
  college_name: 'Apex Intermediate & Degree College',
  tagline: 'Learn • Grow • Excel',
  code: '24018',
  logo_url: '',
  emblem_url: '',
  welcome_heading: 'Welcome to Our',
  welcome_subheading: 'Digital Campus',
  welcome_description: 'Building a brighter future through quality education',
  campus_background_url: 'https://images.unsplash.com/photo-1541339907198-e08756dedf3f?w=2000&auto=format&fit=crop&q=90',
  welcome_card_image_url: 'https://images.unsplash.com/photo-1562774053-701939374585?w=1000&auto=format&fit=crop&q=85',
  primary_color: '#020617',
  secondary_color: '#0A1A3F',
  accent_color: '#F59E0B',
  edge_glow_color: '#3B82F6',
  glow_intensity: 'high',
  footer_text: 'Empowering Minds, Shaping Futures',
  support_phone: '+91 98765-43210',
  support_email: 'support@collegeportal.edu',
  social_links: {
    facebook: 'https://facebook.com',
    youtube: 'https://youtube.com',
    instagram: 'https://instagram.com',
    linkedin: 'https://linkedin.com',
    x: 'https://x.com',
  },
  is_published: true,
};

export class PortalDesignService {
  /**
   * 1. GET LOGIN PORTAL DESIGN SETTINGS (Public & Admin)
   */
  static async getSettings() {
    try {
      const res = await query('SELECT * FROM login_portal_settings ORDER BY id ASC LIMIT 1');
      if (res.rows.length > 0) {
        return {
          ...DEFAULT_PORTAL_DESIGN,
          ...res.rows[0],
        };
      }
    } catch (err) {
      console.warn('Fallback to default portal design settings:', err.message);
    }
    return DEFAULT_PORTAL_DESIGN;
  }

  /**
   * 2. UPDATE LOGIN PORTAL DESIGN SETTINGS (Admin/Chairman/Principal)
   */
  static async updateSettings(data) {
    const {
      college_name,
      tagline,
      code,
      logo_url,
      emblem_url,
      welcome_heading,
      welcome_subheading,
      welcome_description,
      campus_background_url,
      welcome_card_image_url,
      primary_color,
      secondary_color,
      accent_color,
      edge_glow_color,
      glow_intensity,
      footer_text,
      support_phone,
      support_email,
      social_links,
      is_published,
    } = data;

    const res = await query(`
      INSERT INTO login_portal_settings (
        id, college_name, tagline, code, logo_url, emblem_url,
        welcome_heading, welcome_subheading, welcome_description,
        campus_background_url, welcome_card_image_url, primary_color,
        secondary_color, accent_color, edge_glow_color, glow_intensity,
        footer_text, support_phone, support_email, social_links, is_published,
        updated_at
      ) VALUES (
        1, $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15,
        $16, $17, $18, $19, $20, NOW()
      )
      ON CONFLICT (id) DO UPDATE SET
        college_name = COALESCE(EXCLUDED.college_name, login_portal_settings.college_name),
        tagline = COALESCE(EXCLUDED.tagline, login_portal_settings.tagline),
        code = COALESCE(EXCLUDED.code, login_portal_settings.code),
        logo_url = COALESCE(EXCLUDED.logo_url, login_portal_settings.logo_url),
        emblem_url = COALESCE(EXCLUDED.emblem_url, login_portal_settings.emblem_url),
        welcome_heading = COALESCE(EXCLUDED.welcome_heading, login_portal_settings.welcome_heading),
        welcome_subheading = COALESCE(EXCLUDED.welcome_subheading, login_portal_settings.welcome_subheading),
        welcome_description = COALESCE(EXCLUDED.welcome_description, login_portal_settings.welcome_description),
        campus_background_url = COALESCE(EXCLUDED.campus_background_url, login_portal_settings.campus_background_url),
        welcome_card_image_url = COALESCE(EXCLUDED.welcome_card_image_url, login_portal_settings.welcome_card_image_url),
        primary_color = COALESCE(EXCLUDED.primary_color, login_portal_settings.primary_color),
        secondary_color = COALESCE(EXCLUDED.secondary_color, login_portal_settings.secondary_color),
        accent_color = COALESCE(EXCLUDED.accent_color, login_portal_settings.accent_color),
        edge_glow_color = COALESCE(EXCLUDED.edge_glow_color, login_portal_settings.edge_glow_color),
        glow_intensity = COALESCE(EXCLUDED.glow_intensity, login_portal_settings.glow_intensity),
        footer_text = COALESCE(EXCLUDED.footer_text, login_portal_settings.footer_text),
        support_phone = COALESCE(EXCLUDED.support_phone, login_portal_settings.support_phone),
        support_email = COALESCE(EXCLUDED.support_email, login_portal_settings.support_email),
        social_links = COALESCE(EXCLUDED.social_links, login_portal_settings.social_links),
        is_published = COALESCE(EXCLUDED.is_published, login_portal_settings.is_published),
        updated_at = NOW()
      RETURNING *
    `, [
      college_name || DEFAULT_PORTAL_DESIGN.college_name,
      tagline || DEFAULT_PORTAL_DESIGN.tagline,
      code || DEFAULT_PORTAL_DESIGN.code,
      logo_url ?? '',
      emblem_url ?? '',
      welcome_heading || DEFAULT_PORTAL_DESIGN.welcome_heading,
      welcome_subheading || DEFAULT_PORTAL_DESIGN.welcome_subheading,
      welcome_description || DEFAULT_PORTAL_DESIGN.welcome_description,
      campus_background_url || DEFAULT_PORTAL_DESIGN.campus_background_url,
      welcome_card_image_url || DEFAULT_PORTAL_DESIGN.welcome_card_image_url,
      primary_color || DEFAULT_PORTAL_DESIGN.primary_color,
      secondary_color || DEFAULT_PORTAL_DESIGN.secondary_color,
      accent_color || DEFAULT_PORTAL_DESIGN.accent_color,
      edge_glow_color || DEFAULT_PORTAL_DESIGN.edge_glow_color,
      glow_intensity || DEFAULT_PORTAL_DESIGN.glow_intensity,
      footer_text || DEFAULT_PORTAL_DESIGN.footer_text,
      support_phone || DEFAULT_PORTAL_DESIGN.support_phone,
      support_email || DEFAULT_PORTAL_DESIGN.support_email,
      JSON.stringify(social_links || DEFAULT_PORTAL_DESIGN.social_links),
      is_published ?? true,
    ]);

    // Synchronize college_settings if college_name is updated
    if (college_name) {
      try {
        await query('UPDATE college_settings SET college_name = $1, tagline = $2 WHERE id = 1', [
          college_name,
          tagline || DEFAULT_PORTAL_DESIGN.tagline,
        ]);
      } catch (e) {
        // Safe fail
      }
    }

    return res.rows[0];
  }

  /**
   * 3. RESET TO FACTORY DEFAULTS
   */
  static async resetSettings() {
    return await this.updateSettings(DEFAULT_PORTAL_DESIGN);
  }
}

export default PortalDesignService;
