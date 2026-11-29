import React from 'react';
import { Outlet } from 'react-router-dom';

/**
 * Minimal Standalone Application Layout
 * Free of persistent navigation, ideal for error screens, print views, or distraction-free pages.
 */
export const MinimalLayout = () => {
  return (
    <div className="min-h-screen bg-[#F7F8FA] text-[#172B3A] flex flex-col justify-center">
      <main className="flex-1 flex flex-col" id="minimal-main-content">
        <Outlet />
      </main>
    </div>
  );
};

export default MinimalLayout;
