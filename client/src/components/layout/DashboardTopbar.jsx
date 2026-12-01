import React, { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Menu, Bell, Search, LogOut, User, Settings, ArrowRight, X } from 'lucide-react';
import { IconButton } from '../ui/Button/IconButton';
import { Avatar } from '../ui/Avatar/Avatar';
import { Dropdown, DropdownItem, DropdownDivider } from '../ui/Dropdown/Dropdown';
import { Breadcrumbs } from './Breadcrumbs';
import { getNavigationForRole } from '../../config/navigation.config';

/**
 * Enterprise Dashboard Topbar
 * Provides breadcrumb trail, quick section search jump, notifications panel, and user profile menu.
 */
export const DashboardTopbar = ({
  breadcrumbs = [],
  onOpenMobileSidebar,
  currentUser = { name: 'Principal Desk', email: 'principal@college.edu', role: 'Principal' },
  role = 'principal',
  onLogout,
  className = '',
}) => {
  const navigate = useNavigate();
  const [notifOpen, setNotifOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const notifRef = useRef(null);

  const navItems = getNavigationForRole(role).flatMap((g) => g.items || []);
  const filteredNav = navItems.filter((item) =>
    item.label.toLowerCase().includes(searchTerm.toLowerCase())
  );

  // Close notifications popover when clicking outside
  useEffect(() => {
    const handleClick = (e) => {
      if (notifRef.current && !notifRef.current.contains(e.target)) {
        setNotifOpen(false);
      }
    };
    const handleKey = (e) => {
      if ((e.key === '/' || ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k')) &&
          !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) {
        e.preventDefault();
        setSearchOpen(true);
      } else if (e.key === 'Escape') {
        setSearchOpen(false);
        setNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClick);
    window.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleClick);
      window.removeEventListener('keydown', handleKey);
    };
  }, []);

  const roleHomePath =
    role === 'chairman'
      ? '/dashboard/chairman'
      : role === 'principal'
      ? '/dashboard/principal'
      : role === 'faculty'
      ? '/dashboard/faculty'
      : role === 'student'
      ? '/dashboard/student'
      : role === 'parent'
      ? '/dashboard/parent'
      : role === 'accountant'
      ? '/dashboard/accountant'
      : '/dashboard';

  return (
    <>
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
          {/* Interactive Quick Search Jump Trigger */}
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            className="hidden md:flex items-center text-xs text-[#8898AA] bg-[#F0F3F6] px-3 py-1.5 rounded-md border border-[#E1E7EC] gap-2 cursor-pointer hover:border-[#CBD5E1] hover:text-[#172B3A] transition-colors"
          >
            <Search className="w-3.5 h-3.5 text-[#627386]" />
            <span>Jump to section (Press /)</span>
            <kbd className="px-1.5 py-0.5 rounded bg-white border border-[#E1E7EC] text-2xs font-mono">⌘K</kbd>
          </button>

          {/* Notifications Icon with Live Dropdown */}
          <div className="relative" ref={notifRef}>
            <IconButton
              icon={Bell}
              variant="ghost"
              size="md"
              ariaLabel="View notifications"
              onClick={() => setNotifOpen((prev) => !prev)}
            />
            <span
              className="absolute top-2 right-2 w-2 h-2 rounded-full bg-[#C49A45] ring-2 ring-white pointer-events-none"
              aria-hidden="true"
            />

            {notifOpen && (
              <div className="absolute right-0 mt-2 w-72 bg-white rounded-xl border border-[#E1E7EC] shadow-lg p-3 z-[1200] text-xs">
                <div className="flex items-center justify-between pb-2 border-b border-[#EEF2F6]">
                  <span className="font-bold text-[#172B3A]">Portal Alerts</span>
                  <button
                    type="button"
                    onClick={() => setNotifOpen(false)}
                    className="text-[#8898AA] hover:text-[#172B3A]"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="py-2 space-y-2">
                  <div className="p-2.5 rounded-lg bg-[#F7F8FA] border border-[#EEF2F6]">
                    <p className="font-semibold text-[#172B3A]">Session 2026–2027 Active</p>
                    <p className="text-[#627386] text-[11px] mt-0.5">All academic, fee & attendance ledgers synced.</p>
                  </div>
                  <div className="p-2.5 rounded-lg bg-[#F7F8FA] border border-[#EEF2F6]">
                    <p className="font-semibold text-[#172B3A]">Navigation Updated</p>
                    <p className="text-[#627386] text-[11px] mt-0.5">All sidebar sections now link directly to active modules.</p>
                  </div>
                </div>
              </div>
            )}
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
                  <DropdownItem
                    icon={User}
                    onClick={() => {
                      close();
                      navigate(roleHomePath);
                    }}
                  >
                    Portal Overview
                  </DropdownItem>
                  <DropdownItem
                    icon={Settings}
                    onClick={() => {
                      close();
                      navigate(
                        role === 'chairman'
                          ? '/dashboard/chairman/settings'
                          : role === 'principal'
                          ? '/dashboard/principal/settings'
                          : roleHomePath
                      );
                    }}
                  >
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

      {/* Quick Jump Modal */}
      {searchOpen && (
        <div className="fixed inset-0 z-[1500] flex items-start justify-center pt-20 px-4">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs"
            onClick={() => setSearchOpen(false)}
          />
          <div className="relative z-10 w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-2xl p-4 space-y-3">
            <div className="flex items-center gap-2 border-b border-slate-100 pb-2">
              <Search className="w-4 h-4 text-slate-400" />
              <input
                type="text"
                autoFocus
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search portal sections..."
                className="flex-1 text-sm text-slate-900 outline-none"
              />
              <button
                type="button"
                onClick={() => setSearchOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="max-h-64 overflow-y-auto space-y-1 text-xs">
              {filteredNav.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.path}
                    type="button"
                    onClick={() => {
                      navigate(item.path);
                      setSearchOpen(false);
                      setSearchTerm('');
                    }}
                    className="w-full flex items-center justify-between px-3 py-2.5 rounded-lg hover:bg-slate-100 text-left text-slate-800"
                  >
                    <span className="flex items-center gap-2 font-medium">
                      {Icon && <Icon className="w-4 h-4 text-blue-600" />}
                      {item.label}
                    </span>
                    <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
                  </button>
                );
              })}
              {filteredNav.length === 0 && (
                <p className="text-center text-slate-400 py-4">No matching portal section.</p>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default DashboardTopbar;
