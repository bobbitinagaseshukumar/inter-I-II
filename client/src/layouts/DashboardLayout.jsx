import React, { useState } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { DashboardSidebar } from '../components/layout/DashboardSidebar';
import { DashboardTopbar } from '../components/layout/DashboardTopbar';
import { useAuth } from '../context/AuthContext';

/**
 * Global Authenticated Dashboard Shell
 * Adaptable across all 8 user roles: Super Admin, Principal, Admin Staff,
 * Faculty, Student, Parent, Accountant, and Admission Staff.
 */
export const DashboardLayout = ({
  role = 'principal',
  currentUser,
}) => {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const { user, logout } = useAuth();

  // Generate dynamic breadcrumbs based on URL path
  const pathSegments = location.pathname.split('/').filter(Boolean);
  const breadcrumbs = pathSegments.map((segment, index) => {
    const path = '/' + pathSegments.slice(0, index + 1).join('/');
    const label = segment.charAt(0).toUpperCase() + segment.slice(1).replace('-', ' ');
    return { label, path };
  });

  const activeUser = currentUser || user || {
    name: role === 'principal' ? 'Dr. V. Ramanathan (Principal)' : 'Portal User',
    email: `${role}@collegeportal.edu`,
    role: role.charAt(0).toUpperCase() + role.slice(1).replace('_', ' '),
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen bg-[#F7F8FA] text-[#172B3A] flex flex-col">
      {/* Sidebar (Desktop Persistent + Mobile Slide Drawer) */}
      <DashboardSidebar
        role={role}
        isCollapsed={isCollapsed}
        onToggleCollapse={() => setIsCollapsed((prev) => !prev)}
        mobileOpen={mobileSidebarOpen}
        onMobileClose={() => setMobileSidebarOpen(false)}
        currentUser={activeUser}
      />

      {/* Main Workspace Frame */}
      <div
        className={`
          flex-1 flex flex-col min-w-0 transition-all duration-200
          ${isCollapsed ? 'lg:pl-20' : 'lg:pl-64'}
        `}
      >
        {/* Topbar */}
        <DashboardTopbar
          breadcrumbs={breadcrumbs}
          onOpenMobileSidebar={() => setMobileSidebarOpen(true)}
          currentUser={activeUser}
          role={role}
          onLogout={handleLogout}
        />

        {/* Content Viewport */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8" id="dashboard-main-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
};

export default DashboardLayout;
