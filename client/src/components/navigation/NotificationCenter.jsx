import React, { useState } from 'react';
import {
  Bell,
  CheckCheck,
  Trash2,
  Calendar,
  AlertCircle,
  CreditCard,
  UserCheck,
  BookOpen,
  Info,
  X,
} from 'lucide-react';
import { mockNotifications } from '../../data/mockSearchData';

/**
 * Reusable Notification Center Dropdown / Drawer
 * Features:
 * - Unread counters and distinct unread badge
 * - Filter by categories (All, Unread, Fees, Attendance, Examination)
 * - 'Mark as read', 'Mark all as read', and 'Clear' interactions
 * - Zero external push dependencies (Local demonstration state)
 */
export const NotificationCenter = ({
  isOpen = false,
  onClose,
  initialNotifications = mockNotifications,
  onNotificationClick,
  className = '',
}) => {
  const [notifications, setNotifications] = useState(initialNotifications);
  const [filter, setFilter] = useState('all');

  const unreadCount = notifications.filter((n) => n.unread).length;

  const handleMarkAsRead = (id, e) => {
    e?.stopPropagation();
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, unread: false } : n))
    );
  };

  const handleMarkAllRead = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, unread: false })));
  };

  const handleClear = (id, e) => {
    e?.stopPropagation();
    setNotifications((prev) => prev.filter((n) => n.id !== id));
  };

  const handleClearAll = () => {
    setNotifications([]);
  };

  const filtered = notifications.filter((n) => {
    if (filter === 'unread') return n.unread;
    if (filter === 'fees') return n.category === 'Fees';
    if (filter === 'attendance') return n.category === 'Attendance';
    if (filter === 'examination') return n.category === 'Examination';
    return true;
  });

  const getCategoryIcon = (cat) => {
    switch (cat) {
      case 'Fees':
        return CreditCard;
      case 'Attendance':
        return UserCheck;
      case 'Examination':
        return BookOpen;
      case 'Admission':
        return Calendar;
      default:
        return Info;
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className={`absolute right-0 top-full mt-2 w-full max-w-sm sm:max-w-md bg-white rounded-2xl border border-slate-200/90 shadow-2xl z-[1200] overflow-hidden flex flex-col max-h-[85vh] animate-in fade-in slide-in-from-top-2 duration-150 ${className}`}
      role="region"
      aria-label="Notification Center"
    >
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100 bg-slate-50/80">
        <div className="flex items-center gap-2">
          <Bell className="w-4 h-4 text-indigo-600" />
          <h3 className="text-sm font-bold text-slate-900 tracking-tight">Notifications</h3>
          {unreadCount > 0 && (
            <span className="bg-indigo-600 text-white text-[10px] font-bold px-2 py-0.5 rounded-full">
              {unreadCount} new
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          {unreadCount > 0 && (
            <button
              type="button"
              onClick={handleMarkAllRead}
              className="text-[11px] font-semibold text-indigo-600 hover:text-indigo-800 transition"
              title="Mark all notifications as read"
            >
              Mark all read
            </button>
          )}
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="p-1 text-slate-400 hover:text-slate-600 rounded-md"
              aria-label="Close notifications"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-1 px-4 py-2 bg-white border-b border-slate-100 overflow-x-auto text-[11px] no-scrollbar">
        {[
          { id: 'all', label: 'All' },
          { id: 'unread', label: `Unread (${unreadCount})` },
          { id: 'examination', label: 'Exams' },
          { id: 'fees', label: 'Fees' },
          { id: 'attendance', label: 'Attendance' },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setFilter(tab.id)}
            className={`px-2.5 py-1 rounded-md font-medium whitespace-nowrap transition-colors ${
              filter === tab.id
                ? 'bg-indigo-50 text-indigo-700 font-semibold'
                : 'text-slate-500 hover:bg-slate-50'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* List */}
      <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
        {filtered.length > 0 ? (
          filtered.map((item) => {
            const Icon = getCategoryIcon(item.category);
            return (
              <div
                key={item.id}
                onClick={() => {
                  handleMarkAsRead(item.id);
                  onNotificationClick?.(item);
                }}
                className={`p-3.5 flex items-start gap-3 transition-colors cursor-pointer ${
                  item.unread
                    ? 'bg-indigo-50/40 hover:bg-indigo-50/70'
                    : 'hover:bg-slate-50 bg-white'
                }`}
              >
                <div
                  className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 ${
                    item.unread
                      ? 'bg-indigo-600 text-white'
                      : 'bg-slate-100 text-slate-500'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-1">
                    <p className={`text-xs ${item.unread ? 'font-bold text-slate-900' : 'font-medium text-slate-700'}`}>
                      {item.title}
                    </p>
                    <span className="text-[10px] text-slate-400 whitespace-nowrap flex-shrink-0">
                      {item.time}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-0.5 line-clamp-2 leading-relaxed">
                    {item.message}
                  </p>

                  <div className="flex items-center justify-between mt-2 pt-1">
                    <span className="text-[9px] font-bold uppercase tracking-wider text-slate-400 bg-slate-100 px-1.5 py-0.5 rounded">
                      {item.category}
                    </span>

                    <div className="flex items-center gap-2">
                      {item.unread && (
                        <button
                          type="button"
                          onClick={(e) => handleMarkAsRead(item.id, e)}
                          className="text-[10px] font-semibold text-indigo-600 hover:text-indigo-800"
                        >
                          Mark read
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={(e) => handleClear(item.id, e)}
                        className="text-slate-300 hover:text-slate-500 p-0.5"
                        title="Dismiss notification"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })
        ) : (
          <div className="text-center py-12 px-4 text-slate-400">
            <CheckCheck className="w-8 h-8 text-slate-300 mx-auto mb-2" />
            <p className="text-xs font-semibold text-slate-600">No active notifications</p>
            <p className="text-[11px] text-slate-400 mt-0.5">You are all caught up with alerts!</p>
          </div>
        )}
      </div>

      {/* Footer */}
      {notifications.length > 0 && (
        <div className="p-2 border-t border-slate-100 bg-slate-50 flex items-center justify-between text-[11px] px-4">
          <span className="text-slate-400">{notifications.length} total alerts</span>
          <button
            type="button"
            onClick={handleClearAll}
            className="text-slate-500 hover:text-red-600 font-medium"
          >
            Clear all
          </button>
        </div>
      )}
    </div>
  );
};
