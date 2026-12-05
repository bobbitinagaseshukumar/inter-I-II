import React, { useState } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { DashboardSidebar } from '../components/layout/DashboardSidebar';
import { DashboardTopbar } from '../components/layout/DashboardTopbar';
import { useAuth } from '../context/AuthContext';
import { getNavigationForRole } from '../config/navigation.config';
import SeoHead from '../components/seo/SeoHead';

/**
 * Global Authenticated Enterprise ERP Shell
 * Responsive: Collapsible left sidebar (Desktop), slide-over drawer + compact mobile bottom bar (Mobile).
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

  const pathSegments = location.pathname.split('/').filter(Boolean);
  const breadcrumbs = pathSegments.map((segment, index) => {
    const path = '/' + pathSegments.slice(0, index + 1).join('/');
    const label = segment.charAt(0).toUpperCase() + segment.slice(1).replace(/-/g, ' ');
    return { label, path };
  });

  const activeUser = currentUser || user || {
    name: role === 'principal' ? 'Principal Office' : 'Portal User',
    email: `${role}@collegeportal.edu`,
    role: role.charAt(0).toUpperCase() + role.slice(1).replace('_', ' '),
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  // Top 4 quick-access tabs for compact mobile bottom bar
  const mobileQuickItems = getNavigationForRole(role)
    .flatMap((g) => g.items || [])
    .slice(0, 4);

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A] flex flex-col">
      <SeoHead
        forceNoIndex
        seoMeta={{
          title: `${role.charAt(0).toUpperCase() + role.slice(1).replace('_', ' ')} Workspace | College Portal`,
          isPrivate: true,
        }}
      />
      <DashboardSidebar
        role={role}
        isCollapsed={isCollapsed}
        onToggleCollapse={() => setIsCollapsed((prev) => !prev)}
        mobileOpen={mobileSidebarOpen}
        onMobileClose={() => setMobileSidebarOpen(false)}
        onLogout={handleLogout}
        currentUser={activeUser}
      />

      <div
        className={`
          flex-1 flex flex-col min-w-0 transition-all duration-200
          ${isCollapsed ? 'lg:pl-[72px]' : (role === 'chairman' || role === 'super_admin') ? 'lg:pl-64' : 'lg:pl-60'}
        `}
      >
        <DashboardTopbar
          breadcrumbs={breadcrumbs}
          onOpenMobileSidebar={() => setMobileSidebarOpen(true)}
          currentUser={activeUser}
          role={role}
          onLogout={handleLogout}
        />

        <main className="flex-1 p-4 sm:p-6 lg:p-8 pb-20 lg:pb-8 max-w-[1600px] w-full mx-auto" id="dashboard-main-content">
          <Outlet />
        </main>
      </div>

      {/* Compact Mobile Bottom Quick Navigation */}
      {mobileQuickItems.length > 0 && (
        <nav
          aria-label="Mobile quick navigation"
          className="lg:hidden fixed bottom-0 inset-x-0 z-[950] bg-white border-t border-slate-200 px-2 py-1 grid grid-cols-4 gap-1 shadow-lg"
        >
          {mobileQuickItems.map((item) => {
            const Icon = item.icon;
            const isActive = location.pathname === item.path;
            return (
              <Link
                key={item.path}
                to={item.path}
                className={`flex flex-col items-center justify-center py-1.5 px-1 rounded-lg text-[10px] font-medium truncate ${
                  isActive ? 'text-blue-600 bg-blue-50/80 font-semibold' : 'text-slate-500'
                }`}
              >
                {Icon && <Icon className="w-4 h-4 mb-0.5 flex-shrink-0" />}
                <span className="truncate max-w-full">{item.label.split(' ')[0]}</span>
              </Link>
            );
          })}
        </nav>
      )}
    </div>
  );
};

export default DashboardLayout;
