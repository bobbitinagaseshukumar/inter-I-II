import React, { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Menu,
  Bell,
  Search,
  LogOut,
  User,
  Settings,
  ArrowRight,
  X,
  Calendar,
  ExternalLink,
} from 'lucide-react';
import { IconButton } from '../ui/Button/IconButton';
import { Avatar } from '../ui/Avatar/Avatar';
import { Dropdown, DropdownItem, DropdownDivider } from '../ui/Dropdown/Dropdown';
import { Breadcrumbs } from './Breadcrumbs';
import { getNavigationForRole } from '../../config/navigation.config';
import { useSettings } from '../../context/SettingsContext';
import apiClient from '../../api/client';

/**
 * Unified Enterprise Portal Topbar
 * Displays breadcrumbs, academic year pill, role section quick-jump, live notifications, and user menu.
 */
export const DashboardTopbar = ({
  breadcrumbs = [],
  onOpenMobileSidebar,
  currentUser = { name: 'Portal User', email: 'portal@college.edu', role: 'User' },
  role = 'principal',
  onLogout,
  className = '',
}) => {
  const navigate = useNavigate();
  const { settings } = useSettings();
  const [notifOpen, setNotifOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const notifRef = useRef(null);

  const navItems = getNavigationForRole(role).flatMap((g) => g.items || []);
  const filteredNav = navItems.filter((item) =>
    item.label.toLowerCase().includes(searchTerm.toLowerCase())
  );

  useEffect(() => {
    let mounted = true;
    const loadNotifs = async () => {
      try {
        const res = await apiClient.get('/notifications', { params: { limit: 8 } });
        if (!mounted) return;
        const data = res?.data?.data || res?.data;
        if (data?.items) {
          setNotifications(data.items);
          setUnreadCount(Number(data.unreadCount || 0));
        }
      } catch {
        // Ignore network or unauthenticated errors cleanly
      }
    };
    loadNotifs();
    return () => {
      mounted = false;
    };
  }, []);

  const handleOpenBell = async () => {
    const nextOpen = !notifOpen;
    setNotifOpen(nextOpen);
    if (nextOpen) {
      try {
        const res = await apiClient.get('/notifications', { params: { limit: 8 } });
        const data = res?.data?.data || res?.data;
        if (data?.items) {
          setNotifications(data.items);
          setUnreadCount(Number(data.unreadCount || 0));
        }
      } catch {
        // Keep current list on transient error
      }
    }
  };

  const handleNotificationClick = async (n) => {
    try {
      if (!n.is_read) {
        const res = await apiClient.patch(`/notifications/${n.id}/read`);
        const nextUnread = res?.data?.data?.unreadCount;
        setNotifications((prev) => prev.map((x) => (x.id === n.id ? { ...x, is_read: true } : x)));
        if (typeof nextUnread === 'number') setUnreadCount(nextUnread);
      }
    } catch {
      // Ignore transient mark-read error
    }
    if (n.action_url) {
      setNotifOpen(false);
      navigate(n.action_url);
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await apiClient.patch('/notifications/read-all');
      setNotifications((prev) => prev.map((x) => ({ ...x, is_read: true })));
      setUnreadCount(0);
    } catch {
      // Ignore transient error
    }
  };

  useEffect(() => {
    const handleClick = (e) => {
      if (notifRef.current && !notifRef.current.contains(e.target)) {
        setNotifOpen(false);
      }
    };
    const handleKey = (e) => {
      if (
        (e.key === '/' || ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k')) &&
        !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)
      ) {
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

  const rolePaths = {
    student: { home: '/dashboard/student', profile: '/dashboard/student/profile', settings: '/dashboard/student/settings' },
    faculty: { home: '/dashboard/faculty', profile: '/dashboard/faculty/profile', settings: '/dashboard/faculty/profile' },
    parent: { home: '/dashboard/parent', profile: '/dashboard/parent/profile', settings: '/dashboard/parent/settings' },
    principal: { home: '/dashboard/principal', profile: '/dashboard/principal', settings: '/dashboard/principal/settings' },
    chairman: { home: '/dashboard/chairman', profile: '/dashboard/chairman', settings: '/dashboard/chairman/settings' },
    accountant: { home: '/dashboard/accountant', profile: '/dashboard/accountant/settings', settings: '/dashboard/accountant/settings' },
  };
  const target = rolePaths[role] || { home: '/dashboard', profile: '/dashboard', settings: '/dashboard' };

  return (
    <>
      <header
        className={`
          sticky top-0 z-[1000] h-16 bg-white/95 backdrop-blur-md border-b border-slate-200
          flex items-center justify-between px-4 sm:px-6 lg:px-8 shadow-2xs
          ${className}
        `}
      >
        {/* Left: Mobile Menu & Breadcrumbs */}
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

        {/* Right: Search, Academic Year, Notifications & Profile */}
        <div className="flex items-center gap-2 sm:gap-3">
          {/* Quick Section Search */}
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            className="hidden md:flex items-center text-xs text-slate-500 bg-slate-100/80 px-3 py-1.5 rounded-lg border border-slate-200 gap-2 cursor-pointer hover:border-slate-300 hover:text-slate-800 transition-colors"
          >
            <Search className="w-3.5 h-3.5 text-slate-500" />
            <span>Quick jump...</span>
            <kbd className="px-1.5 py-0.5 rounded bg-white border border-slate-200 text-[10px] font-mono text-slate-600">
              ⌘K
            </kbd>
          </button>

          {/* Academic Year Indicator */}
          <div className="hidden xl:flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-50 border border-slate-200 text-[11px] font-medium text-slate-600">
            <Calendar className="w-3.5 h-3.5 text-blue-600" />
            <span>AY {settings?.academic_year || '2026–2027'}</span>
          </div>

          {/* Notifications Bell */}
          <div className="relative" ref={notifRef}>
            <IconButton
              icon={Bell}
              variant="ghost"
              size="md"
              ariaLabel="View notifications"
              onClick={handleOpenBell}
            />
            {unreadCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-blue-600 text-white text-[10px] font-bold flex items-center justify-center ring-2 ring-white pointer-events-none">
                {unreadCount > 99 ? '99+' : unreadCount}
              </span>
            )}

            {notifOpen && (
              <div className="absolute right-0 mt-2 w-80 bg-white rounded-xl border border-slate-200 shadow-xl p-3 z-[1200] text-xs">
                <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                  <span className="font-bold text-slate-900">Notifications ({unreadCount} unread)</span>
                  <div className="flex items-center gap-2">
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={handleMarkAllRead}
                        className="text-[11px] font-semibold text-blue-600 hover:underline"
                      >
                        Mark all read
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setNotifOpen(false)}
                      className="text-slate-400 hover:text-slate-700"
                      aria-label="Close notifications"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                <div className="py-2 space-y-2 max-h-64 overflow-y-auto">
                  {notifications.length > 0 ? (
                    notifications.map((n) => (
                      <button
                        key={n.id}
                        type="button"
                        onClick={() => handleNotificationClick(n)}
                        className={`w-full text-left p-2.5 rounded-lg border transition-colors ${
                          n.is_read
                            ? 'bg-slate-50 border-slate-100 text-slate-600'
                            : 'bg-blue-50/70 border-blue-200 text-slate-900'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <p className="font-semibold line-clamp-1">{n.title}</p>
                          {!n.is_read && <span className="w-2 h-2 rounded-full bg-blue-600 shrink-0" />}
                        </div>
                        <p className="text-slate-500 text-[11px] mt-0.5 line-clamp-2">{n.message || n.summary}</p>
                      </button>
                    ))
                  ) : (
                    <div className="p-3 rounded-lg bg-slate-50 border border-slate-100 text-center text-slate-500">
                      You have no new notifications.
                    </div>
                  )}
                </div>
                <div className="pt-2 border-t border-slate-100 flex justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      setNotifOpen(false);
                      navigate(
                        role === 'chairman' || role === 'super_admin'
                          ? '/admin/notifications/center'
                          : '/dashboard/notifications'
                      );
                    }}
                    className="text-[11px] font-semibold text-blue-600 hover:underline flex items-center gap-1"
                  >
                    Open Notification Center <ArrowRight className="w-3 h-3" />
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Profile Menu */}
          <Dropdown
            align="right"
            trigger={
              <button
                type="button"
                className="flex items-center gap-2 p-1 rounded-full hover:bg-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 transition-colors"
                aria-label="User account menu"
              >
                <Avatar name={currentUser.name} size="sm" status="online" />
              </button>
            }
          >
            {({ close }) => (
              <>
                <div className="px-3 py-2 border-b border-slate-100">
                  <p className="text-xs font-semibold text-slate-900">{currentUser.name}</p>
                  <p className="text-[11px] text-slate-500 truncate mt-0.5">{currentUser.email}</p>
                  <span className="inline-block mt-1 text-[10px] font-semibold px-2 py-0.5 rounded bg-blue-50 text-blue-700 uppercase">
                    {currentUser.role}
                  </span>
                </div>

                <div className="py-1">
                  <DropdownItem
                    icon={User}
                    onClick={() => {
                      close();
                      navigate(target.profile);
                    }}
                  >
                    My Profile
                  </DropdownItem>
                  <DropdownItem
                    icon={Settings}
                    onClick={() => {
                      close();
                      navigate(target.settings);
                    }}
                  >
                    Account Settings
                  </DropdownItem>
                  <DropdownItem
                    icon={ExternalLink}
                    onClick={() => {
                      close();
                      navigate('/');
                    }}
                  >
                    College Website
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
                  Sign Out
                </DropdownItem>
              </>
            )}
          </Dropdown>
        </div>
      </header>

      {/* Quick Section Search Modal */}
      {searchOpen && (
        <div className="fixed inset-0 z-[1500] flex items-start justify-center pt-20 px-4">
          <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs" onClick={() => setSearchOpen(false)} />
          <div className="relative z-10 w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-2xl p-4 space-y-3">
            <div className="flex items-center gap-2 border-b border-slate-100 pb-2">
              <Search className="w-4 h-4 text-slate-400" />
              <input
                type="text"
                autoFocus
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Jump to a portal module or page..."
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
            <div className="max-h-72 overflow-y-auto space-y-1 text-xs">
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
                    <span className="flex items-center gap-2.5 font-medium">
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
