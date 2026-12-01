import React, { useState, useEffect, useMemo } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  GraduationCap,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  LogOut,
  X,
  Search,
  Layers,
} from 'lucide-react';
import apiClient from '../../api/client';
import { getNavigationForRole } from '../../config/navigation.config';
import { useSettings } from '../../context/SettingsContext';
import { Avatar } from '../ui/Avatar/Avatar';
import { Badge } from '../ui/Badge/Badge';
import { Tooltip } from '../ui/Tooltip/Tooltip';
import { IconButton } from '../ui/Button/IconButton';

const PORTAL_LABELS = {
  student: 'Student Digital Campus',
  faculty: 'Faculty Teaching Hub',
  parent: 'Parent Family Portal',
  principal: 'Principal Operations',
  chairman: 'Chairman Control Centre',
  super_admin: 'Chairman Control Centre',
  accountant: 'Treasury & Accounts',
  librarian: 'Central Library Desk',
  admin_staff: 'Administration Desk',
  admission_staff: 'Admissions Office',
};

/**
 * Unified Enterprise ERP Sidebar
 * Supports standard grouped portals AND the 19-group expandable Chairman Control Centre
 * with instant module search and dynamically appended Custom Modules.
 */
export const DashboardSidebar = ({
  role = 'principal',
  isCollapsed = false,
  onToggleCollapse,
  mobileOpen = false,
  onMobileClose,
  onLogout,
  currentUser = { name: 'Portal User', email: 'portal@college.edu', role: 'User' },
}) => {
  const location = useLocation();
  const { settings } = useSettings();
  const isChairmanShell = role === 'chairman' || role === 'super_admin';

  const [navSearch, setNavSearch] = useState('');
  const [customModules, setCustomModules] = useState([]);
  const [expandedGroups, setExpandedGroups] = useState({});

  const baseNavGroups = getNavigationForRole(isChairmanShell ? 'chairman' : role);
  const portalName = PORTAL_LABELS[role] || `${role.replace('_', ' ')} Portal`;
  const collegeTitle = settings?.short_name || settings?.college_name || 'Apex College';

  // Load Chairman-created custom modules dynamically into navigation
  useEffect(() => {
    if (!isChairmanShell) return;
    apiClient
      .get('/chairman-control/custom-modules')
      .then((res) => {
        if (res?.data && Array.isArray(res.data)) {
          setCustomModules(res.data);
        }
      })
      .catch(() => {});
  }, [isChairmanShell, location.pathname]);

  const combinedNavGroups = useMemo(() => {
    if (!isChairmanShell || customModules.length === 0) return baseNavGroups;
    const cloned = baseNavGroups.map((g) => ({ ...g, items: [...g.items] }));
    const customBucket = { id: 'custom_bucket', group: 'Custom Modules', icon: Layers, items: [] };

    for (const mod of customModules) {
      const targetGroup = cloned.find((g) => g.group.toLowerCase() === (mod.nav_group || '').toLowerCase());
      const item = {
        label: mod.name,
        path: `/dashboard/chairman/custom/${mod.slug}`,
        icon: Layers,
      };
      if (targetGroup) {
        targetGroup.items.push(item);
      } else {
        customBucket.items.push(item);
      }
    }
    if (customBucket.items.length > 0) cloned.push(customBucket);
    return cloned;
  }, [baseNavGroups, customModules, isChairmanShell]);

  // Auto-expand the active group containing the current route
  useEffect(() => {
    if (!isChairmanShell) return;
    const activeGroup = combinedNavGroups.find((g) =>
      g.items.some((item) => location.pathname === item.path || (item.path !== '/dashboard/chairman' && location.pathname.startsWith(item.path + '/')))
    );
    if (activeGroup) {
      setExpandedGroups((prev) => ({ ...prev, [activeGroup.id || activeGroup.group]: true }));
    } else {
      setExpandedGroups((prev) => ({ ...prev, exec: true }));
    }
  }, [location.pathname, isChairmanShell, combinedNavGroups]);

  const filteredGroups = useMemo(() => {
    if (!isChairmanShell || !navSearch.trim()) return combinedNavGroups;
    const q = navSearch.trim().toLowerCase();
    return combinedNavGroups
      .map((g) => {
        const groupMatches = g.group.toLowerCase().includes(q);
        const matchingItems = groupMatches
          ? g.items
          : g.items.filter((i) => i.label.toLowerCase().includes(q));
        return matchingItems.length > 0 ? { ...g, items: matchingItems } : null;
      })
      .filter(Boolean);
  }, [combinedNavGroups, navSearch, isChairmanShell]);

  useEffect(() => {
    onMobileClose?.();
  }, [location.pathname]);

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

  const toggleGroup = (groupKey) => {
    setExpandedGroups((prev) => ({ ...prev, [groupKey]: !prev[groupKey] }));
  };

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[#0F1E33] text-white border-r border-slate-800/80 select-none">
      {/* Institution Brand Header */}
      <div className="h-16 flex items-center justify-between px-3.5 border-b border-slate-800/80 flex-shrink-0">
        <Link
          to="/"
          className="flex items-center gap-2.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 rounded-lg min-w-0"
        >
          {settings?.logo_url ? (
            <img
              src={settings.logo_url}
              alt={collegeTitle}
              className="w-9 h-9 rounded-lg object-cover border border-slate-700 flex-shrink-0 bg-white"
            />
          ) : (
            <div className="w-9 h-9 rounded-lg bg-blue-600/20 border border-blue-400/30 flex items-center justify-center text-amber-400 flex-shrink-0">
              <GraduationCap className="w-5 h-5" />
            </div>
          )}
          {!isCollapsed && (
            <div className="min-w-0">
              <span className="font-bold text-[13px] tracking-tight text-white block truncate leading-tight">
                {collegeTitle}
              </span>
              <span className="text-[10px] font-semibold uppercase tracking-wider text-blue-300 block truncate mt-0.5">
                {portalName}
              </span>
            </div>
          )}
        </Link>

        <div className="lg:hidden">
          <IconButton
            icon={X}
            size="sm"
            variant="ghost"
            ariaLabel="Close navigation drawer"
            onClick={onMobileClose}
            className="text-slate-300 hover:bg-slate-800"
          />
        </div>
      </div>

      {/* Chairman Sidebar Quick Module Search */}
      {isChairmanShell && !isCollapsed && (
        <div className="px-2.5 pt-3 pb-1 flex-shrink-0">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={navSearch}
              onChange={(e) => setNavSearch(e.target.value)}
              placeholder="Find control module..."
              aria-label="Search sidebar modules"
              className="w-full pl-8 pr-7 py-1.5 rounded-lg bg-[#0A1626] border border-slate-700/80 text-xs text-slate-100 placeholder-slate-400 focus:outline-none focus:border-blue-500"
            />
            {navSearch && (
              <button
                type="button"
                onClick={() => setNavSearch('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                aria-label="Clear module search"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Navigation Groups */}
      <nav aria-label="Portal navigation" className="flex-1 overflow-y-auto px-2.5 py-3 space-y-2">
        {filteredGroups.map((group, groupIdx) => {
          const groupKey = group.id || group.group || String(groupIdx);
          const GroupIcon = group.icon;
          const isSearching = Boolean(navSearch.trim());
          const hasActiveItem = group.items.some((item) => location.pathname === item.path);
          const isOpen = !isChairmanShell || isCollapsed || isSearching || Boolean(expandedGroups[groupKey]);

          return (
            <div key={groupKey} className="space-y-0.5">
              {!isCollapsed && group.group && (
                isChairmanShell ? (
                  <button
                    type="button"
                    onClick={() => toggleGroup(groupKey)}
                    className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-[11px] font-semibold tracking-wide transition-colors ${
                      hasActiveItem
                        ? 'text-blue-300 bg-slate-800/50'
                        : 'text-slate-300 hover:text-white hover:bg-slate-800/40'
                    }`}
                  >
                    <span className="flex items-center gap-2 min-w-0 truncate">
                      {GroupIcon && <GroupIcon className="w-3.5 h-3.5 flex-shrink-0 text-amber-400/90" />}
                      <span className="truncate">{group.group}</span>
                    </span>
                    {isOpen ? (
                      <ChevronDown className="w-3.5 h-3.5 flex-shrink-0 text-slate-400" />
                    ) : (
                      <ChevronRight className="w-3.5 h-3.5 flex-shrink-0 text-slate-500" />
                    )}
                  </button>
                ) : (
                  <h5 className="px-2.5 pt-2 text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                    {group.group}
                  </h5>
                )
              )}

              {isOpen && (
                <div className={`${isChairmanShell && !isCollapsed ? 'pl-2.5 border-l border-slate-800 ml-3 space-y-0.5 py-0.5' : 'space-y-0.5'}`}>
                  {group.items.map((item) => {
                    const isActive = location.pathname === item.path;
                    const Icon = item.icon;

                    const linkElement = (
                      <Link
                        to={item.path}
                        className={`
                          relative flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-[12.5px] font-medium transition-colors duration-150
                          focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400
                          ${isActive
                            ? 'bg-blue-600 text-white shadow-xs font-semibold'
                            : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
                          }
                          ${isCollapsed ? 'justify-center px-2 py-2' : ''}
                        `}
                      >
                        {Icon && (
                          <Icon
                            className={`w-3.5 h-3.5 flex-shrink-0 ${isActive ? 'text-white' : 'text-slate-400'}`}
                            aria-hidden="true"
                          />
                        )}
                        {!isCollapsed && <span className="flex-1 truncate">{item.label}</span>}
                        {!isCollapsed && item.badge && (
                          <Badge variant={isActive ? 'neutral' : 'accent'} size="sm">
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
                      <React.Fragment key={item.path}>{linkElement}</React.Fragment>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}

        {isChairmanShell && filteredGroups.length === 0 && !isCollapsed && (
          <p className="text-[11px] text-slate-400 text-center py-6 px-3">
            No control module matched "{navSearch}".
          </p>
        )}
      </nav>

      {/* Bottom Profile, Collapse & Logout */}
      <div className="border-t border-slate-800/80 p-3 space-y-2 flex-shrink-0 bg-[#0A1626]">
        <div className={`flex items-center ${isCollapsed ? 'justify-center' : 'justify-between'} gap-2.5`}>
          <div className="flex items-center gap-2.5 min-w-0">
            <Avatar name={currentUser.name} size="sm" status="online" />
            {!isCollapsed && (
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-white truncate leading-tight">
                  {currentUser.name}
                </p>
                <p className="text-[11px] text-slate-400 truncate mt-0.5">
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
              className="text-slate-400 hover:text-white hover:bg-slate-800"
            />
          )}
        </div>

        {isCollapsed && onToggleCollapse && (
          <div className="flex justify-center">
            <IconButton
              icon={ChevronRight}
              size="xs"
              variant="ghost"
              ariaLabel="Expand sidebar"
              onClick={onToggleCollapse}
              className="text-slate-400 hover:text-white hover:bg-slate-800"
            />
          </div>
        )}

        {onLogout && (
          <button
            type="button"
            onClick={onLogout}
            title="Sign Out"
            className={`w-full flex items-center ${
              isCollapsed ? 'justify-center px-2' : 'gap-2 px-2.5'
            } py-2 rounded-lg text-xs font-semibold text-rose-300 hover:bg-rose-500/15 hover:text-rose-200 transition-colors`}
          >
            <LogOut className="w-4 h-4 flex-shrink-0" />
            {!isCollapsed && <span>Sign Out</span>}
          </button>
        )}
      </div>
    </div>
  );

  return (
    <>
      <aside
        className={`
          hidden lg:block fixed inset-y-0 left-0 z-[1000] transition-all duration-200
          ${isCollapsed ? 'w-[72px]' : isChairmanShell ? 'w-64' : 'w-60'}
        `}
      >
        {sidebarContent}
      </aside>

      {mobileOpen && (
        <div
          className="fixed inset-0 z-[1400] lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Portal navigation drawer"
        >
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs transition-opacity duration-200"
            onClick={onMobileClose}
            aria-hidden="true"
          />
          <div className="fixed inset-y-0 left-0 w-72 max-w-[85vw] shadow-2xl z-10">
            {sidebarContent}
          </div>
        </div>
      )}
    </>
  );
};

export default DashboardSidebar;
