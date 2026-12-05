import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import {
  fetchCachedPublic,
  getPublicCachedSnapshot,
  prefetchPublicRouteData,
  publicDataCache,
} from '../services/cache/publicDataCache';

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
  const [bootstrap, setBootstrap] = useState(() => getPublicCachedSnapshot('/public/bootstrap'));
  const [bundle, setBundle] = useState(() => getPublicCachedSnapshot('/public/homepage-bundle'));
  const [homepageUpdates, setHomepageUpdates] = useState(() => getPublicCachedSnapshot('/public/homepage-updates'));
  const [loading, setLoading] = useState(() => !getPublicCachedSnapshot('/public/bootstrap'));

  const refresh = useCallback(async ({ forceRefresh = false } = {}) => {
    try {
      const [bootRes, bundleRes, updatesRes] = await Promise.allSettled([
        fetchCachedPublic('/public/bootstrap', { ttlMs: 30_000, forceRefresh }),
        fetchCachedPublic('/public/homepage-bundle', { ttlMs: 30_000, forceRefresh }),
        fetchCachedPublic('/public/homepage-updates', { ttlMs: 25_000, forceRefresh }),
      ]);
      if (bootRes.status === 'fulfilled' && bootRes.value) setBootstrap(bootRes.value);
      if (bundleRes.status === 'fulfilled' && bundleRes.value) setBundle(bundleRes.value);
      if (updatesRes.status === 'fulfilled' && updatesRes.value) setHomepageUpdates(updatesRes.value);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh({ forceRefresh: false });

    const unsub = publicDataCache.subscribe((evt) => {
      if (evt.type === 'updated') {
        if (evt.url === '/public/bootstrap') setBootstrap(evt.data);
        else if (evt.url === '/public/homepage-bundle') setBundle(evt.data);
        else if (evt.url === '/public/homepage-updates') setHomepageUpdates(evt.data);
      } else if (evt.type === 'version_bumped') {
        refresh({ forceRefresh: true });
      }
    });

    const onFocus = () => {
      publicDataCache.checkServerCacheVersions();
    };
    window.addEventListener('focus', onFocus);

    const pollTimer = setInterval(() => {
      publicDataCache.checkServerCacheVersions();
    }, 45_000);

    return () => {
      unsub();
      window.removeEventListener('focus', onFocus);
      clearInterval(pollTimer);
    };
  }, [refresh]);

  useDocumentSeo({
    title: bootstrap?.settings?.seoDefaultTitle || bootstrap?.settings?.collegeName,
    description: bootstrap?.settings?.seoDefaultDescription,
    noIndex: bootstrap?.settings?.robotsIndexable === false,
  });

  return (
    <PublicCmsContext.Provider
      value={{
        bootstrap,
        bundle,
        homepageUpdates,
        loading,
        refresh,
        prefetchPublicRoute: prefetchPublicRouteData,
      }}
    >
      {children}
    </PublicCmsContext.Provider>
  );
};

export const usePublicCms = () => {
  const ctx = useContext(PublicCmsContext);
  return (
    ctx || {
      bootstrap: null,
      bundle: null,
      homepageUpdates: null,
      loading: false,
      refresh: () => {},
      prefetchPublicRoute: () => {},
    }
  );
};
