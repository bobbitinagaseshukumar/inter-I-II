import React from 'react';
import { Outlet } from 'react-router-dom';
import { PublicHeader } from '../components/layout/PublicHeader';
import { PublicFooter } from '../components/layout/PublicFooter';

/**
 * Global Public Website Shell
 * Pure white background (#FFFFFF) with clean typography.
 */
export const PublicLayout = () => {
  return (
    <div className="min-h-screen flex flex-col bg-white text-[#171717] antialiased">
      <PublicHeader />
      <main className="flex-1 w-full" id="main-content">
        <Outlet />
      </main>
      <PublicFooter />
    </div>
  );
};

export default PublicLayout;
