import React, { useEffect, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import PublicHeader from '../components/layout/PublicHeader';
import PublicFooter from '../components/layout/PublicFooter';
import { PublicCmsProvider, usePublicCms } from '../context/PublicCmsContext';
import HomepageNewsTicker from '../components/homepage/HomepageNewsTicker';
import SeoHead from '../components/seo/SeoHead';
import { fetchCachedPublic, getPublicCachedSnapshot, publicDataCache } from '../services/cache/publicDataCache';

const PublicShellContent = () => {
  const location = useLocation();
  const { homepageUpdates, bootstrap } = usePublicCms();
  const routePath = location.pathname || '/';
  const [seoMeta, setSeoMeta] = useState(() =>
    getPublicCachedSnapshot('/public/seo-meta', { path: routePath })
  );

  useEffect(() => {
    let active = true;
    const loadSeo = (forceRefresh = false) => {
      fetchCachedPublic('/public/seo-meta', {
        params: { path: routePath },
        ttlMs: 60_000,
        forceRefresh,
      })
        .then((data) => {
          if (active && data) setSeoMeta(data);
        })
        .catch(() => {});
    };
    loadSeo(false);
    const unsub = publicDataCache.subscribe((evt) => {
      if (evt.type === 'version_bumped') loadSeo(true);
    });
    return () => {
      active = false;
      unsub();
    };
  }, [routePath]);

  const isHomeRoute = routePath === '/' || routePath === '/home';
  const placement = homepageUpdates?.settings?.placement || 'below_hero';

  return (
    <div className="min-h-screen flex flex-col bg-white text-[#171717] font-sans antialiased selection:bg-[#2563EB] selection:text-white">
      <SeoHead seoMeta={seoMeta} forceNoIndex={bootstrap?.settings?.robotsIndexable === false} />
      {isHomeRoute && placement === 'above_navigation' && (
        <HomepageNewsTicker updatesData={homepageUpdates} />
      )}
      <PublicHeader />
      {isHomeRoute && placement === 'below_navigation' && (
        <HomepageNewsTicker updatesData={homepageUpdates} />
      )}
      <main className="flex-grow flex flex-col">
        <Outlet />
      </main>
      <PublicFooter />
    </div>
  );
};

const PublicLayout = () => {
  return (
    <PublicCmsProvider>
      <PublicShellContent />
    </PublicCmsProvider>
  );
};

export default PublicLayout;
