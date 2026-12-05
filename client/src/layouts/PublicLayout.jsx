import React from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import PublicHeader from '../components/layout/PublicHeader';
import PublicFooter from '../components/layout/PublicFooter';
import { PublicCmsProvider, usePublicCms } from '../context/PublicCmsContext';
import HomepageNewsTicker from '../components/homepage/HomepageNewsTicker';

const PublicShellContent = () => {
  const location = useLocation();
  const { homepageUpdates } = usePublicCms();
  const isHomeRoute = location.pathname === '/' || location.pathname === '/home';
  const placement = homepageUpdates?.settings?.placement || 'below_hero';

  return (
    <div className="min-h-screen flex flex-col bg-white text-[#171717] font-sans antialiased selection:bg-[#2563EB] selection:text-white">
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
