import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { apiClient } from '../services/api/apiClient';

const PublicCmsContext = createContext(null);

export const useDocumentSeo = ({ title, description, noIndex = false } = {}) => {
  useEffect(() => {
    if (title) document.title = title;
    if (description) {
      let meta = document.querySelector('meta[name="description"]');
      if (!meta) {
        meta = document.createElement('meta');
        meta.setAttribute('name', 'description');
        document.head.appendChild(meta);
      }
      meta.setAttribute('content', description);
    }
    let robots = document.querySelector('meta[name="robots"]');
    if (noIndex) {
      if (!robots) {
        robots = document.createElement('meta');
        robots.setAttribute('name', 'robots');
        document.head.appendChild(robots);
      }
      robots.setAttribute('content', 'noindex, nofollow');
    } else if (robots) {
      robots.setAttribute('content', 'index, follow');
    }
  }, [title, description, noIndex]);
};

export const PublicCmsProvider = ({ children }) => {
  const [bootstrap, setBootstrap] = useState(null);
  const [bundle, setBundle] = useState(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const [bootRes, bundleRes] = await Promise.allSettled([
        apiClient.get('/public/bootstrap'),
        apiClient.get('/public/homepage-bundle'),
      ]);
      if (bootRes.status === 'fulfilled' && bootRes.value?.data) {
        setBootstrap(bootRes.value.data);
      }
      if (bundleRes.status === 'fulfilled' && bundleRes.value?.data) {
        setBundle(bundleRes.value.data);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  useDocumentSeo({
    title: bootstrap?.settings?.seoDefaultTitle || bootstrap?.settings?.collegeName,
    description: bootstrap?.settings?.seoDefaultDescription,
    noIndex: bootstrap?.settings?.robotsIndexable === false,
  });

  return (
    <PublicCmsContext.Provider value={{ bootstrap, bundle, loading, refresh }}>
      {children}
    </PublicCmsContext.Provider>
  );
};

export const usePublicCms = () => {
  const ctx = useContext(PublicCmsContext);
  return ctx || { bootstrap: null, bundle: null, loading: false, refresh: () => {} };
};
