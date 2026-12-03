import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  Bell,
  CheckCheck,
  Mail,
  MessageSquare,
  Smartphone,
  Clock,
  AlertTriangle,
  RefreshCw,
  Archive,
  ShieldCheck,
  Search,
  Activity,
  RotateCcw,
} from 'lucide-react';
import apiClient from '../../../api/client';
import { PageTransition } from '../../../components/common/PageTransition';
import { useToast } from '../../../hooks';

const MODE_TITLES = {
  overview: { title: 'Notification & Automation Overview', sub: 'Real-time institutional messaging telemetry, channel capabilities, and automation health.' },
  center: { title: 'Unified Notification Center', sub: 'Your personal unread alerts, institutional notices, and preference controls.' },
  all: { title: 'All System Notifications', sub: 'Full cross-module institutional notification ledger sorted newest first.' },
  unread: { title: 'Unread Notifications', sub: 'Unread user notifications awaiting acknowledgment.' },
  read: { title: 'Read Notifications', sub: 'Acknowledged notifications with read timestamps persisted in PostgreSQL.' },
  scheduled: { title: 'Scheduled Notifications Queue', sub: 'Queued notifications waiting for their scheduled delivery timestamp.' },
  failed: { title: 'Failed Delivery Attempts & Dead Letters', sub: 'Transient errors, bounce logs, and retryable channel attempts.' },
  email: { title: 'Email Notifications & Provider Log', sub: 'Brevo transactional email dispatch tracking and delivery status.' },
  sms: { title: 'SMS Notifications & Gateway Log', sub: 'Institutional SMS delivery feed and gateway readiness status.' },
  'in-app': { title: 'In-App Notifications Feed', sub: 'Real-time portal and topbar notification stream across all roles.' },
  push: { title: 'Push Notifications & WebPush Status', sub: 'Browser/mobile push capability diagnostics and delivery attempts.' },
  approvals: { title: 'Approval Notifications', sub: 'Expense, leave, admission, and governance approval alert stream.' },
  audit: { title: 'Notification Audit History', sub: 'Immutable administrative audit trail across dispatches, rules, jobs, and preferences.' },
};

const extract = (res) => res?.data?.data ?? res?.data ?? null;

export default function NotificationOverviewCenterPage({ mode = 'overview' }) {
  const toast = useToast();
  const [loading, setLoading] = useState(true);
  const [overview, setOverview] = useState(null);
  const [items, setItems] = useState([]);
  const [attempts, setAttempts] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [search, setSearch] = useState('');
  const [filterMode, setFilterMode] = useState('all');

  const meta = MODE_TITLES[mode] || MODE_TITLES.overview;

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      if (mode === 'overview') {
        const res = await apiClient.get('/admin/notifications/overview');
        setOverview(extract(res));
      } else if (mode === 'center' || mode === 'unread' || mode === 'read') {
        const effectiveFilter = mode === 'center' ? filterMode : mode;
        const res = await apiClient.get('/notifications', {
          params: { filter: effectiveFilter, search: search || undefined, limit: 50 },
        });
        const data = extract(res) || {};
        setItems(data.items || []);
        setUnreadCount(Number(data.unreadCount || 0));
      } else if (mode === 'audit') {
        const res = await apiClient.get('/admin/notifications/audit-logs', { params: { limit: 100 } });
        setAuditLogs(extract(res) || []);
      } else if (['failed', 'email', 'sms', 'push'].includes(mode)) {
        const [ovRes, attRes, feedRes] = await Promise.all([
          apiClient.get('/admin/notifications/overview').catch(() => null),
          apiClient.get('/admin/notifications/delivery-attempts', {
            params: {
              channel: ['email', 'sms', 'push'].includes(mode) ? mode : undefined,
              status: mode === 'failed' ? 'failed' : undefined,
            },
          }),
          apiClient.get('/admin/notifications/feed', {
            params: {
              channel: ['email', 'sms', 'push'].includes(mode) ? mode : undefined,
              status: mode === 'failed' ? 'failed' : undefined,
              search: search || undefined,
            },
          }),
        ]);
        setOverview(extract(ovRes));
        setAttempts(extract(attRes) || []);
        setItems(extract(feedRes)?.items || []);
      } else {
        const params = { search: search || undefined, limit: 50 };
        if (mode === 'scheduled') params.status = 'scheduled';
        if (mode === 'in-app') params.channel = 'in_app';
        if (mode === 'approvals') params.category = 'Finance';
        const res = await apiClient.get('/admin/notifications/feed', { params });
        setItems(extract(res)?.items || []);
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to load notifications data');
    } finally {
      setLoading(false);
    }
  }, [mode, filterMode, search, toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleMarkRead = async (id, read = true) => {
    try {
      await apiClient.patch(`/notifications/${id}/${read ? 'read' : 'unread'}`);
      loadData();
    } catch {
      toast.error('Unable to update notification status');
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await apiClient.patch('/notifications/read-all');
      toast.success('All unread notifications marked as read');
      loadData();
    } catch {
      toast.error('Failed to mark all as read');
    }
  };

  const handleArchive = async (id) => {
    try {
      await apiClient.patch(`/notifications/${id}/archive`);
      toast.success('Notification archived');
      loadData();
    } catch {
      toast.error('Failed to archive notification');
    }
  };

  const handleRetryAttempt = async (attemptId) => {
    try {
      const res = await apiClient.post(`/admin/notifications/delivery-attempts/${attemptId}/retry`);
      const data = extract(res);
      toast.success(data?.deadLettered ? 'Max retries reached; moved to dead-letter' : 'Delivery retry processed');
      loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Retry failed');
    }
  };

  const caps = overview?.capabilities || {};
  const unconfiguredBanner =
    (mode === 'sms' && caps.sms && !caps.sms.configured) ||
    (mode === 'push' && caps.push && !caps.push.configured);

  return (
    <PageTransition>
      <div className="space-y-6 p-4 md:p-6 max-w-7xl mx-auto">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">{meta.title}</h1>
            <p className="text-sm text-slate-500 mt-1">{meta.sub}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {(mode === 'center' || mode === 'unread') && (
              <button
                type="button"
                onClick={handleMarkAllRead}
                className="px-3 py-2 text-xs font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-700 flex items-center gap-1.5"
              >
                <CheckCheck className="w-4 h-4" /> Mark All Read ({unreadCount})
              </button>
            )}
            <Link
              to="/admin/notifications/create"
              className="px-3 py-2 text-xs font-semibold rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
            >
              Compose Notification
            </Link>
            <button
              type="button"
              onClick={loadData}
              className="p-2 rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
              aria-label="Refresh"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        {unconfiguredBanner && (
          <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <div className="text-sm text-amber-900">
              <p className="font-bold">Channel Not Configured in Environment</p>
              <p className="text-xs mt-1">
                {mode.toUpperCase()} provider credentials are not configured in server environment variables. Delivery attempts via this channel are accurately logged as{' '}
                <code className="px-1 py-0.5 rounded bg-amber-100">not_configured</code> rather than faking delivery.
              </p>
            </div>
          </div>
        )}

        {mode === 'overview' && overview && (
          <>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {[
                { label: 'Total Notifications', val: overview.summary?.total_notifications ?? 0, to: '/admin/notifications/all', icon: Bell, tone: 'text-blue-600 bg-blue-50' },
                { label: 'Unread Feed Items', val: overview.summary?.unread_notifications ?? 0, to: '/admin/notifications/unread', icon: Activity, tone: 'text-indigo-600 bg-indigo-50' },
                { label: 'Scheduled Queue', val: overview.summary?.scheduled_notifications ?? 0, to: '/admin/notifications/scheduled', icon: Clock, tone: 'text-amber-600 bg-amber-50' },
                { label: 'Failed Deliveries', val: overview.summary?.failed_notifications ?? 0, to: '/admin/notifications/failed', icon: AlertTriangle, tone: 'text-rose-600 bg-rose-50' },
                { label: 'Active Alert Rules', val: overview.rules?.active_rules ?? 0, to: '/admin/notifications/rules', icon: ShieldCheck, tone: 'text-emerald-600 bg-emerald-50' },
                { label: 'Active Reminders', val: overview.reminders?.active_reminders ?? 0, to: '/admin/notifications/reminders', icon: Bell, tone: 'text-cyan-600 bg-cyan-50' },
                { label: 'Enabled Cron Jobs', val: overview.jobs?.enabled_jobs ?? 0, to: '/admin/notifications/jobs', icon: Clock, tone: 'text-purple-600 bg-purple-50' },
                { label: 'Active Workflows', val: overview.workflows?.active_workflows ?? 0, to: '/admin/notifications/workflows', icon: Activity, tone: 'text-teal-600 bg-teal-50' },
              ].map((card) => (
                <Link
                  key={card.label}
                  to={card.to}
                  className="bg-white rounded-xl border border-slate-200 p-4 hover:border-blue-300 transition-colors"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-slate-500">{card.label}</span>
                    <span className={`p-2 rounded-lg ${card.tone}`}>
                      <card.icon className="w-4 h-4" />
                    </span>
                  </div>
                  <p className="text-2xl font-bold text-slate-900 mt-2">{card.val}</p>
                </Link>
              ))}
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-5">
              <h2 className="text-sm font-bold text-slate-900 mb-3">Live Channel Infrastructure Capabilities</h2>
              <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                {[
                  { key: 'in_app', label: 'In-App Feed', icon: Bell, link: '/admin/notifications/in-app' },
                  { key: 'email', label: 'Transactional Email', icon: Mail, link: '/admin/notifications/email' },
                  { key: 'sms', label: 'SMS Gateway', icon: MessageSquare, link: '/admin/notifications/sms' },
                  { key: 'push', label: 'WebPush / Mobile', icon: Smartphone, link: '/admin/notifications/push' },
                ].map((ch) => {
                  const cap = caps[ch.key] || { configured: false, provider: 'Unknown', status: 'not_configured' };
                  return (
                    <Link key={ch.key} to={ch.link} className="p-3.5 rounded-xl border border-slate-200 hover:bg-slate-50">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2 font-semibold text-xs text-slate-800">
                          <ch.icon className="w-4 h-4 text-slate-500" /> {ch.label}
                        </div>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase ${
                            cap.configured ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {cap.configured ? 'Operational' : 'Not Configured'}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 mt-1.5">{cap.provider}</p>
                    </Link>
                  );
                })}
              </div>
            </div>
          </>
        )}

        {mode === 'center' && (
          <div className="flex flex-wrap items-center gap-2">
            {['all', 'unread', 'read', 'archived'].map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFilterMode(f)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize ${
                  filterMode === f ? 'bg-blue-600 text-white' : 'bg-white border border-slate-200 text-slate-600'
                }`}
              >
                {f}
              </button>
            ))}
          </div>
        )}

        {mode !== 'overview' && mode !== 'audit' && (
          <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-4">
            <div className="flex items-center gap-2 border border-slate-200 rounded-lg px-3 py-2 max-w-md">
              <Search className="w-4 h-4 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search title, message, or recipient..."
                className="w-full text-xs focus:outline-none"
              />
            </div>

            {attempts.length > 0 && (
              <div className="space-y-2">
                <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500">Tracked Delivery Attempts</h3>
                <div className="overflow-x-auto border border-slate-200 rounded-lg">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-slate-50 text-slate-600">
                      <tr>
                        <th className="p-2.5">Channel</th>
                        <th className="p-2.5">Recipient</th>
                        <th className="p-2.5">Provider</th>
                        <th className="p-2.5">Status</th>
                        <th className="p-2.5">Attempts</th>
                        <th className="p-2.5">Failure / Classification</th>
                        <th className="p-2.5 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {attempts.map((a) => (
                        <tr key={a.id}>
                          <td className="p-2.5 font-semibold uppercase">{a.channel}</td>
                          <td className="p-2.5">{a.recipient_contact || '-'}</td>
                          <td className="p-2.5">{a.provider_name}</td>
                          <td className="p-2.5">
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700 uppercase">
                              {a.status}
                            </span>
                          </td>
                          <td className="p-2.5">{a.attempt_number}/{a.max_attempts}</td>
                          <td className="p-2.5 text-rose-600">{a.error_message || a.error_classification || '—'}</td>
                          <td className="p-2.5 text-right">
                            {(a.status === 'failed' || a.is_retryable) && (
                              <button
                                type="button"
                                onClick={() => handleRetryAttempt(a.id)}
                                className="px-2.5 py-1 rounded bg-blue-50 text-blue-700 font-semibold hover:bg-blue-100 inline-flex items-center gap-1"
                              >
                                <RotateCcw className="w-3 h-3" /> Retry
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            <div className="divide-y divide-slate-100">
              {items.length === 0 && !loading ? (
                <p className="text-sm text-slate-500 py-8 text-center">No notifications found in this view.</p>
              ) : (
                items.map((n) => (
                  <div key={n.id} className="py-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        {!n.is_read && <span className="w-2 h-2 rounded-full bg-blue-600" />}
                        <span className="font-semibold text-sm text-slate-900">{n.title}</span>
                        <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-600 text-[10px] font-semibold">
                          {n.category || 'general'}
                        </span>
                        <span className="px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 text-[10px] font-semibold uppercase">
                          {n.channel} · {n.delivery_status}
                        </span>
                        {n.recipient_email && <span className="text-[11px] text-slate-500">To: {n.recipient_email}</span>}
                      </div>
                      <p className="text-xs text-slate-600">{n.message}</p>
                      <p className="text-[11px] text-slate-400">
                        Module: {n.source_module || 'system'} · {new Date(n.created_at).toLocaleString()}
                      </p>
                    </div>
                    {(mode === 'center' || mode === 'unread' || mode === 'read') && (
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleMarkRead(n.id, !n.is_read)}
                          className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-medium hover:bg-slate-50"
                        >
                          {n.is_read ? 'Mark Unread' : 'Mark Read'}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleArchive(n.id)}
                          className="p-1.5 rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-50"
                          title="Archive notification"
                        >
                          <Archive className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {mode === 'audit' && (
          <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  <th className="p-3">Timestamp</th>
                  <th className="p-3">Actor</th>
                  <th className="p-3">Action</th>
                  <th className="p-3">Entity</th>
                  <th className="p-3">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {auditLogs.map((log) => (
                  <tr key={log.id}>
                    <td className="p-3 text-slate-500">{new Date(log.created_at).toLocaleString()}</td>
                    <td className="p-3 font-medium">{log.actor_email || log.actor_role || 'system'}</td>
                    <td className="p-3 font-bold text-slate-800">{log.action}</td>
                    <td className="p-3">{log.entity_type}</td>
                    <td className="p-3 text-slate-500 max-w-md truncate">{JSON.stringify(log.new_values || {})}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </PageTransition>
  );
}
