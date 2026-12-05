import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import apiClient from '../api/client';

const DEFAULT_SETTINGS = {
  college_name: 'Apex Intermediate & Degree College',
  short_name: 'Apex College',
  college_code: '24018',
  tagline: 'Excellence in Education • Board Code: 24018',
  academic_year: '2026–2027',
  estd_year: '1998',
  accreditation_text: 'Affiliated with Board of Intermediate Education (BIE) • ISO 9001:2015 Certified',
  logo_url: '',
  favicon_url: '',
  primary_color: '#183B56',
  secondary_color: '#0F1E33',
  accent_color: '#2563EB',
  font_family: 'Inter',
  footer_text: 'All institutional rights reserved.',
  hero_title: 'Building Knowledge. Shaping Futures.',
  hero_subtitle:
    'A modern learning environment where intermediate students grow, excel in board examinations, and prepare for premier university entrance across engineering, medicine, and commerce.',
  hero_image_url: '',
  hero_video_url: '',
  vision_text: '',
  mission_text: '',
  principal_message: '',
  principal_photo_url: '',
  show_toppers_on_homepage: true,
  email: 'admissions@collegeportal.edu',
  phone: '+91 (040) 2345-6789',
  address: 'Educational Enclave, Road No. 12, Banjara Hills, Hyderabad, Telangana — 500034',
  city: 'Hyderabad',
  state: 'Telangana',
  website_url: '',
};

const SettingsContext = createContext({
  settings: DEFAULT_SETTINGS,
  loading: false,
  refreshSettings: async () => {},
});

export const SettingsProvider = ({ children }) => {
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [loading, setLoading] = useState(true);

  const applyThemeTokens = (merged) => {
    if (typeof document === 'undefined') return;
    const root = document.documentElement;
    if (merged.primary_color) root.style.setProperty('--college-primary', merged.primary_color);
    if (merged.secondary_color) root.style.setProperty('--college-secondary', merged.secondary_color);
    if (merged.accent_color) root.style.setProperty('--college-accent', merged.accent_color);
    if (merged.font_family) {
      root.style.setProperty('--college-font', `"${merged.font_family}", system-ui, -apple-system, sans-serif`);
    }
    if (merged.college_name && !root.dataset.seoManaged) {
      document.title = `${merged.college_name} | Institutional Portal`;
    }
  };

  const refreshSettings = useCallback(async () => {
    try {
      const [collegeRes, publicRes] = await Promise.allSettled([
        apiClient.get('/public/college-settings'),
        apiClient.get('/settings/public'),
      ]);

      const merged = { ...DEFAULT_SETTINGS };
      if (publicRes.status === 'fulfilled' && publicRes.value?.data) {
        Object.assign(merged, publicRes.value.data);
      }
      if (collegeRes.status === 'fulfilled' && collegeRes.value?.data) {
        const c = collegeRes.value.data;
        if (c.college_name) merged.college_name = c.college_name;
        if (c.short_name) merged.short_name = c.short_name;
        if (c.college_code) merged.college_code = c.college_code;
        if (c.tagline) merged.tagline = c.tagline;
        if (c.academic_year) merged.academic_year = c.academic_year;
        if (c.estd_year) merged.estd_year = c.estd_year;
        if (c.accreditation_text) merged.accreditation_text = c.accreditation_text;
        if (c.logo_url !== undefined && c.logo_url !== null) merged.logo_url = c.logo_url;
        if (c.favicon_url) merged.favicon_url = c.favicon_url;
        if (c.primary_color) merged.primary_color = c.primary_color;
        if (c.secondary_color) merged.secondary_color = c.secondary_color;
        if (c.accent_color) merged.accent_color = c.accent_color;
        if (c.font_family) merged.font_family = c.font_family;
        if (c.footer_text) merged.footer_text = c.footer_text;
        if (c.hero_title) merged.hero_title = c.hero_title;
        if (c.hero_subtitle) merged.hero_subtitle = c.hero_subtitle;
        if (c.hero_image_url) merged.hero_image_url = c.hero_image_url;
        if (c.hero_video_url) merged.hero_video_url = c.hero_video_url;
        if (c.vision_text) merged.vision_text = c.vision_text;
        if (c.mission_text) merged.mission_text = c.mission_text;
        if (c.principal_message) merged.principal_message = c.principal_message;
        if (c.principal_photo_url) merged.principal_photo_url = c.principal_photo_url;
        if (typeof c.show_toppers_on_homepage === 'boolean') {
          merged.show_toppers_on_homepage = c.show_toppers_on_homepage;
        }
        if (c.contact_email || c.email) merged.email = c.contact_email || c.email;
        if (c.contact_phone || c.phone) merged.phone = c.contact_phone || c.phone;
        if (c.address) merged.address = c.address;
        if (c.city) merged.city = c.city;
        if (c.state) merged.state = c.state;
        if (c.website_url) merged.website_url = c.website_url;
      }
      setSettings(merged);
      applyThemeTokens(merged);
    } catch {
      // Keep clean default branding on offline/uninitialized DB
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshSettings();
  }, [refreshSettings]);

  return (
    <SettingsContext.Provider value={{ settings, loading, refreshSettings }}>
      {children}
    </SettingsContext.Provider>
  );
};

export const useSettings = () => useContext(SettingsContext);
export default SettingsContext;
