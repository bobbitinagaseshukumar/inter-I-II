import React, { useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  GraduationCap,
  ChevronLeft,
  ChevronRight,
  LogOut,
  X,
} from 'lucide-react';
import { getNavigationForRole } from '../../config/navigation.config';
import { Avatar } from '../ui/Avatar/Avatar';
import { Badge } from '../ui/Badge/Badge';
import { Tooltip } from '../ui/Tooltip/Tooltip';
import { IconButton } from '../ui/Button/IconButton';

/**
 * Enterprise Dashboard Sidebar
 * Responsive: Stable/collapsible on Desktop, slide-out drawer on Mobile.
 */
export const DashboardSidebar = ({
  role = 'principal',
  isCollapsed = false,
  onToggleCollapse,
  mobileOpen = false,
  onMobileClose,
  currentUser = { name: 'Principal Desk', email: 'principal@college.edu', role: 'Principal' },
}) => {
  const location = useLocation();
  const navGroups = getNavigationForRole(role);

  // Close mobile drawer on route navigation
  useEffect(() => {
    onMobileClose?.();
  }, [location.pathname]);

  // Lock body scroll and handle Escape key on mobile
  useEffect(() => {
    if (mobileOpen) {
      document.body.style.overflow = 'hidden';
      const handleKeyDown = (e) => {
        if (e.key === 'Escape') onMobileClose?.();
      };
      window.addEventListener('keydown', handleKeyDown);
      return () => {
        document.body.style.overflow = '';
        window.removeEventListener('keydown', handleKeyDown);
      };
    }
  }, [mobileOpen, onMobileClose]);

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[#102A43] text-white border-r border-[#183B56] select-none">
      {/* Top Institution Brand Header */}
      <div className="h-16 flex items-center justify-between px-4 border-b border-[#183B56] flex-shrink-0">
        <Link
          to="/"
          className="flex items-center gap-3 focus:outline-none focus-visible:ring-2 focus-visible:ring-white rounded-md overflow-hidden"
        >
          <div className="w-9 h-9 rounded-lg bg-[#183B56] flex items-center justify-center text-[#C49A45] flex-shrink-0 border border-[#183B56]/50">
            <GraduationCap className="w-5 h-5" />
          </div>
          {!isCollapsed && (
            <div className="overflow-hidden">
              <span className="font-bold text-sm tracking-tight text-white block truncate">
                College Portal
              </span>
              <span className="text-2xs font-semibold uppercase tracking-wider text-[#C49A45] block truncate">
                {role.replace('_', ' ')}
              </span>
            </div>
          )}
        </Link>

        {/* Mobile close button */}
        <div className="lg:hidden">
          <IconButton
            icon={X}
            size="sm"
            variant="ghost"
            ariaLabel="Close sidebar"
            onClick={onMobileClose}
            className="text-white hover:bg-[#183B56]"
          />
        </div>
      </div>

      {/* Navigation Groups List */}
      <nav
        aria-label="Dashboard navigation"
        className="flex-1 overflow-y-auto px-3 py-4 space-y-6"
      >
        {navGroups.map((group, groupIdx) => (
          <div key={groupIdx} className="space-y-1">
            {!isCollapsed && group.group && (
              <h5 className="px-3 text-2xs font-bold uppercase tracking-wider text-[#8FBAD7] mb-2">
                {group.group}
              </h5>
            )}

            <div className="space-y-1">
              {group.items.map((item) => {
                const isActive = location.pathname === item.path;
                const Icon = item.icon;

                const linkElement = (
                  <Link
                    to={item.path}
                    className={`
                      flex items-center gap-3 px-3 py-2.5 rounded-lg text-xs font-medium transition-all duration-150
                      focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C49A45]
                      ${isActive
                        ? 'bg-[#183B56] text-white shadow-xs font-semibold'
                        : 'text-[#DCEAF3] hover:bg-[#183B56]/60 hover:text-white'
                      }
                      ${isCollapsed ? 'justify-center px-2' : ''}
                    `}
                  >
                    {Icon && <Icon className="w-4 h-4 flex-shrink-0 text-[#C49A45]" aria-hidden="true" />}
                    {!isCollapsed && (
                      <span className="flex-1 truncate">{item.label}</span>
                    )}
                    {!isCollapsed && item.badge && (
                      <Badge variant="accent" size="sm">
                        {item.badge}
                      </Badge>
                    )}
                  </Link>
                );

                return isCollapsed ? (
                  <Tooltip key={item.path} content={item.label} position="right">
                    {linkElement}
                  </Tooltip>
                ) : (
                  <React.Fragment key={item.path}>
                    {linkElement}
                  </React.Fragment>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Bottom User Profile Section & Collapse Toggle */}
      <div className="border-t border-[#183B56] p-3 flex-shrink-0 bg-[#0C2034]/60">
        <div className={`flex items-center ${isCollapsed ? 'justify-center' : 'justify-between'} gap-3`}>
          <div className="flex items-center gap-2.5 min-w-0">
            <Avatar name={currentUser.name} size="sm" status="online" />
            {!isCollapsed && (
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-white truncate leading-tight">
                  {currentUser.name}
                </p>
                <p className="text-2xs text-[#8FBAD7] truncate mt-0.5">
                  {currentUser.role}
                </p>
              </div>
            )}
          </div>

          {!isCollapsed && onToggleCollapse && (
            <IconButton
              icon={ChevronLeft}
              size="xs"
              variant="ghost"
              ariaLabel="Collapse sidebar"
              onClick={onToggleCollapse}
              className="text-[#8FBAD7] hover:text-white hover:bg-[#183B56]"
            />
          )}
        </div>

        {isCollapsed && onToggleCollapse && (
          <div className="mt-3 flex justify-center">
            <IconButton
              icon={ChevronRight}
              size="xs"
              variant="ghost"
              ariaLabel="Expand sidebar"
              onClick={onToggleCollapse}
              className="text-[#8FBAD7] hover:text-white hover:bg-[#183B56]"
            />
          </div>
        )}
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Persistent Sidebar */}
      <aside
        className={`
          hidden lg:block fixed inset-y-0 left-0 z-[1000] transition-all duration-200
          ${isCollapsed ? 'w-20' : 'w-64'}
        `}
      >
        {sidebarContent}
      </aside>

      {/* Mobile Slide-in Drawer */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-[1400] lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Dashboard mobile navigation drawer"
        >
          {/* Backdrop Overlay */}
          <div
            className="fixed inset-0 bg-[#102A43]/60 backdrop-blur-xs transition-opacity duration-200"
            onClick={onMobileClose}
            aria-hidden="true"
          />

          {/* Drawer Surface */}
          <div className="fixed inset-y-0 left-0 w-72 max-w-[85vw] shadow-2xl z-10 animate-in slide-in-from-left duration-200">
            {sidebarContent}
          </div>
        </div>
      )}
    </>
  );
};

export default DashboardSidebar;
