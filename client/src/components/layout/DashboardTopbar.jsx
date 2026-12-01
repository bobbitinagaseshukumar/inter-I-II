import React from 'react';
import { Menu, Bell, Search, LogOut, User, Settings } from 'lucide-react';
import { IconButton } from '../ui/Button/IconButton';
import { Avatar } from '../ui/Avatar/Avatar';
import { Dropdown, DropdownItem, DropdownDivider } from '../ui/Dropdown/Dropdown';
import { Breadcrumbs } from './Breadcrumbs';

/**
 * Enterprise Dashboard Topbar
 * Provides breadcrumb trail, quick global search trigger, notifications, and user profile menu.
 */
export const DashboardTopbar = ({
  breadcrumbs = [],
  onOpenMobileSidebar,
  currentUser = { name: 'Principal Desk', email: 'principal@college.edu', role: 'Principal' },
  onLogout,
  className = '',
}) => {
  return (
    <header
      className={`
        sticky top-0 z-[1000] h-16 bg-white/95 backdrop-blur-md border-b border-[#E1E7EC]
        flex items-center justify-between px-4 sm:px-6 lg:px-8 shadow-xs
        ${className}
      `}
    >
      {/* Left: Mobile Sidebar Trigger & Breadcrumbs */}
      <div className="flex items-center gap-3 min-w-0">
        <div className="lg:hidden">
          <IconButton
            icon={Menu}
            variant="ghost"
            size="md"
            ariaLabel="Open navigation drawer"
            onClick={onOpenMobileSidebar}
          />
        </div>

        <div className="min-w-0 hidden sm:block">
          <Breadcrumbs items={breadcrumbs} />
        </div>
      </div>

      {/* Right: Search, Notifications & User Dropdown */}
      <div className="flex items-center gap-2 sm:gap-3">
        {/* Quick Search Placeholder */}
        <div className="hidden md:flex items-center text-xs text-[#8898AA] bg-[#F0F3F6] px-3 py-1.5 rounded-md border border-[#E1E7EC] gap-2 cursor-pointer hover:border-[#CBD5E1]">
          <Search className="w-3.5 h-3.5 text-[#627386]" />
          <span>Quick search (Press / to focus)</span>
          <kbd className="px-1.5 py-0.5 rounded bg-white border border-[#E1E7EC] text-2xs font-mono">⌘K</kbd>
        </div>

        {/* Notifications Icon with Badge */}
        <div className="relative">
          <IconButton
            icon={Bell}
            variant="ghost"
            size="md"
            ariaLabel="View notifications"
          />
          <span
            className="absolute top-2 right-2 w-2 h-2 rounded-full bg-[#C49A45] ring-2 ring-white"
            aria-hidden="true"
          />
        </div>

        {/* User Profile Dropdown */}
        <Dropdown
          align="right"
          trigger={
            <button
              type="button"
              className="flex items-center gap-2 p-1 rounded-full hover:bg-[#F0F3F6] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#183B56] transition-colors"
              aria-label="User account menu"
            >
              <Avatar name={currentUser.name} size="sm" status="online" />
            </button>
          }
        >
          {({ close }) => (
            <>
              <div className="px-3 py-2 border-b border-[#EEF2F6]">
                <p className="text-xs font-semibold text-[#172B3A]">{currentUser.name}</p>
                <p className="text-2xs text-[#627386] truncate mt-0.5">{currentUser.email}</p>
                <span className="inline-block mt-1 text-2xs font-semibold px-2 py-0.5 rounded bg-[#EEF5FA] text-[#183B56]">
                  {currentUser.role}
                </span>
              </div>

              <div className="py-1">
                <DropdownItem icon={User} onClick={close}>
                  My Account Profile
                </DropdownItem>
                <DropdownItem icon={Settings} onClick={close}>
                  Portal Preferences
                </DropdownItem>
              </div>

              <DropdownDivider />

              <DropdownItem
                icon={LogOut}
                destructive
                onClick={() => {
                  close();
                  onLogout?.();
                }}
              >
                Sign Out from Portal
              </DropdownItem>
            </>
          )}
        </Dropdown>
      </div>
    </header>
  );
};

export default DashboardTopbar;
