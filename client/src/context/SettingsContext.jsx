import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import apiClient from '../api/client';

const DEFAULT_SETTINGS = {
  college_name: 'Apex Intermediate & Degree College',
  short_name: 'Apex College',
  tagline: 'Excellence in Education • Board Code: 24018',
  academic_year: '2026–2027',
  logo_url: '',
  primary_color: '#183B56',
  accent_color: '#2563EB',
  email: 'admissions@collegeportal.edu',
  phone: '+91 (040) 2345-6789',
  address: 'Hyderabad, Telangana',
};

const SettingsContext = createContext({
  settings: DEFAULT_SETTINGS,
  loading: false,
  refreshSettings: async () => {},
});

export const SettingsProvider = ({ children }) => {
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [loading, setLoading] = useState(true);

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
        if (c.tagline) merged.tagline = c.tagline;
        if (c.academic_year) merged.academic_year = c.academic_year;
        if (c.logo_url) merged.logo_url = c.logo_url;
        if (c.primary_color) merged.primary_color = c.primary_color;
        if (c.contact_email || c.email) merged.email = c.contact_email || c.email;
        if (c.contact_phone || c.phone) merged.phone = c.contact_phone || c.phone;
        if (c.address) merged.address = c.address;
      }
      setSettings(merged);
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
