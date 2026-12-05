import React, { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { useSettings } from '../../context/SettingsContext';
import { usePublicCms } from '../../context/PublicCmsContext';
import HomepageRenderer from '../../components/homepage/HomepageRenderer';

export const HomePage = () => {
  const { settings } = useSettings();
  const { bootstrap, bundle, homepageUpdates, refresh } = usePublicCms();
  const location = useLocation();

  useEffect(() => {
    if (location.search.includes('preview=')) {
      refresh?.();
    }
  }, [location.search, refresh]);

  useEffect(() => {
    const pathToSection = {
      '/about': 'about',
      '/branches': 'programs',
      '/facilities': 'facilities',
      '/contact': 'contact',
    };
    const hashId = location.hash ? location.hash.replace('#', '') : '';
    const targetId = hashId || pathToSection[location.pathname];
    if (targetId) {
      const timer = setTimeout(() => {
        const el = document.getElementById(targetId);
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 80);
      return () => clearTimeout(timer);
    }
  }, [location.pathname, location.hash]);

  return <HomepageRenderer bootstrap={bootstrap} bundle={bundle} homepageUpdates={homepageUpdates} ctxSettings={settings} isPreview={false} />;
};

export default HomePage;
