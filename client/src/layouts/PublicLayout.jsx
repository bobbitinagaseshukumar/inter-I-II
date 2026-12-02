import React from 'react';
import { Outlet } from 'react-router-dom';
import PublicHeader from '../components/layout/PublicHeader';
import PublicFooter from '../components/layout/PublicFooter';
import { PublicCmsProvider } from '../context/PublicCmsContext';

const PublicLayout = () => {
  return (
    <PublicCmsProvider>
      <div className="min-h-screen flex flex-col bg-white text-[#171717] font-sans antialiased selection:bg-[#2563EB] selection:text-white">
        <PublicHeader />
        <main className="flex-grow flex flex-col">
          <Outlet />
        </main>
        <PublicFooter />
      </div>
    </PublicCmsProvider>
  );
};

export default PublicLayout;
