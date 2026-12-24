import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Bell, CheckCheck, ExternalLink } from 'lucide-react';
import apiClient from '../../api/client';
import { PageTransition } from '../../components/common/PageTransition';
import { useToast } from '../../hooks';

const CATEGORIES = [
  { id: '', label: 'All' },
  { id: 'ATTENDANCE_ALERT', label: 'Attendance' },
  { id: 'EXAM_PUBLISHED', label: 'Examinations' },
  { id: 'TIMETABLE_PUBLISHED', label: 'Timetable' },
  { id: 'FEE_REMINDER', label: 'Fees' },
  { id: 'LEAVE_STATUS', label: 'Leaves' },
  { id: 'PROFILE_CHANGE', label: 'Profile' },
];

export default function PortalNotificationCenterPage({ roleMode = 'student' }) {
  const toast = useToast();
  const [items, setItems] = useState([]);
  const [category, setCategory] = useState('');
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [loading, setLoading] = useState(true);

  const loadNotifications = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiClient.get('/portal/notifications', {
        params: { category: category || undefined, unreadOnly },
      });
      setItems(res.data?.data || []);
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [category, unreadOnly]);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  const markOneRead = async (id) => {
    try {
      await apiClient.post(`/communication/v2/notifications/${id}/read`);
      loadNotifications();
    } catch {
      /* ignore */
    }
  };

  const markAllRead = async () => {
    try {
      await apiClient.post('/portal/notifications/mark-all-read');
      toast.success('All notifications marked as read');
      loadNotifications();
    } catch {
      toast.error('Failed to mark all as read');
    }
  };

  return (
    <PageTransition>
      <div className="space-y-6 max-w-5xl mx-auto">
        <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-blue-600">{roleMode.toUpperCase()} INBOX</span>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 mt-0.5 flex items-center gap-2">
              <Bell className="w-5 h-5 text-blue-600" /> Unified Notification Center
            </h1>
          </div>
          <button onClick={markAllRead} className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-xl bg-blue-600 hover:bg-blue-700 text-white">
            <CheckCheck className="w-4 h-4" /> Mark All Read
          </button>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-2xs flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5">
            {CATEGORIES.map((c) => (
              <button
                key={c.id}
                onClick={() => setCategory(c.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${category === c.id ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700'}`}
              >
                {c.label}
              </button>
            ))}
          </div>
          <label className="flex items-center gap-2 text-xs font-semibold text-slate-700">
            <input type="checkbox" checked={unreadOnly} onChange={(e) => setUnreadOnly(e.target.checked)} />
            Unread only
          </label>
        </div>

        <div className="space-y-3">
          {loading && <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-xs text-slate-500">Loading notifications...</div>}
          {!loading && items.map((n) => (
            <div key={n.id} className={`bg-white border rounded-2xl p-4 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${n.is_read ? 'border-slate-200 opacity-85' : 'border-blue-300 bg-blue-50/30'}`}>
              <div>
                <div className="flex items-center gap-2">
                  {!n.is_read && <span className="w-2 h-2 rounded-full bg-blue-600" />}
                  <span className="text-sm font-bold text-slate-900">{n.title}</span>
                  <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-slate-100 text-slate-600">{n.notification_type || 'GENERAL'}</span>
                </div>
                <p className="text-xs text-slate-600 mt-1">{n.message}</p>
                <div className="text-[11px] text-slate-400 mt-1">{n.created_at ? new Date(n.created_at).toLocaleString() : ''}</div>
              </div>
              <div className="flex items-center gap-2 flex-shrink-0">
                {n.action_url && /^\/(?!\/)/.test(String(n.action_url)) && (
                  <Link to={n.action_url} className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold border border-slate-200 rounded-xl hover:bg-slate-50 text-slate-800">
                    Open <ExternalLink className="w-3 h-3" />
                  </Link>
                )}
                {!n.is_read && (
                  <button onClick={() => markOneRead(n.id)} className="px-3 py-1.5 text-xs font-semibold rounded-xl bg-slate-900 text-white">
                    Mark Read
                  </button>
                )}
              </div>
            </div>
          ))}
          {!loading && !items.length && (
            <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center text-xs text-slate-400">
              No notifications found in this filter.
            </div>
          )}
        </div>
      </div>
    </PageTransition>
  );
}
