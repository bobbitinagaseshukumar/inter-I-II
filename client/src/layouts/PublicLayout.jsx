import React from 'react';
import { Outlet } from 'react-router-dom';
import { PublicHeader } from '../components/layout/PublicHeader';
import { PublicFooter } from '../components/layout/PublicFooter';

/**
 * Global Public Website Shell
 * Applied to public college informational pages, admissions, faculty directory, and contact views.
 */
export const PublicLayout = () => {
  return (
    <div className="min-h-screen flex flex-col bg-[#F7F8FA] text-[#172B3A]">
      <PublicHeader />
      <main className="flex-1 w-full" id="main-content">
        <Outlet />
      </main>
      <PublicFooter />
    </div>
  );
};

export default PublicLayout;
