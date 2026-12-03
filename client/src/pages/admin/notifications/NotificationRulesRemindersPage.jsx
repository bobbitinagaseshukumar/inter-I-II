import React, { useEffect, useState, useCallback } from 'react';
import { BellRing, Play, Sliders, Users, BarChart3, CheckCircle2, Settings, RefreshCw } from 'lucide-react';
import apiClient from '../../../api/client';
import { PageTransition } from '../../../components/common/PageTransition';
import { useToast } from '../../../hooks';

const extract = (res) => res?.data?.data ?? res?.data ?? null;

export default function NotificationRulesRemindersPage({ mode = 'rules' }) {
  const toast = useToast();
  const [rules, setRules] = useState([]);
  const [reminders, setReminders] = useState([]);
  const [reports, setReports] = useState(null);
  const [prefs, setPrefs] = useState(null);
  const [caps, setCaps] = useState({});
  const [recipientPreview, setRecipientPreview] = useState(null);
  const [roleFilter, setRoleFilter] = useState('student');

  const loadData = useCallback(async () => {
    try {
      if (mode === 'rules' || mode === 'alerts') {
        const res = await apiClient.get('/admin/notifications/rules');
        setRules(extract(res) || []);
      } else if (mode === 'reminders') {
        const res = await apiClient.get('/admin/notifications/reminders');
        setReminders(extract(res) || []);
      } else if (mode === 'reports') {
        const res = await apiClient.get('/admin/notifications/delivery-reports');
        setReports(extract(res));
      } else if (mode === 'preferences' || mode === 'settings') {
        const [prefRes, ovRes] = await Promise.all([
          apiClient.get('/notifications/preferences'),
          apiClient.get('/admin/notifications/overview').catch(() => null),
        ]);
        const pData = extract(prefRes) || {};
        setPrefs(pData.preferences || null);
        setCaps(extract(ovRes)?.capabilities || pData.capabilities || {});
      } else if (mode === 'recipients') {
        const res = await apiClient.post('/admin/notifications/preview-recipients', { roles: [roleFilter] });
        setRecipientPreview(extract(res));
      }
    } catch {
      toast.error('Failed to load configuration or rule data');
    }
  }, [mode, roleFilter, toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleToggleRule = async (r) => {
    try {
      await apiClient.patch(`/admin/notifications/rules/${r.id}/toggle`, { is_active: !r.is_active });
      toast.success(`Rule ${!r.is_active ? 'activated' : 'paused'}`);
      loadData();
    } catch {
      toast.error('Failed to toggle rule');
    }
  };

  const handleEvaluateRule = async (r) => {
    try {
      const res = await apiClient.post(`/admin/notifications/rules/${r.id}/evaluate`, { bypassCooldown: true });
      const data = extract(res);
      toast.success(`Matched ${data?.recordsMatched ?? 0} record(s), sent ${data?.notificationsCreated ?? 0} alert(s)`);
      loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Rule evaluation failed');
    }
  };

  const handleRunDueReminders = async () => {
    try {
      const res = await apiClient.post('/admin/notifications/reminders/run-due', {});
      const data = extract(res);
      toast.success(`Checked ${data?.checked ?? 0}: sent ${data?.sentCount ?? 0}, auto-stopped ${data?.stoppedCount ?? 0}`);
      loadData();
    } catch {
      toast.error('Failed to process due reminders');
    }
  };

  const handleReminderStatus = async (id, status) => {
    try {
      await apiClient.patch(`/admin/notifications/reminders/${id}/status`, { status });
      toast.success(`Reminder updated to ${status}`);
      loadData();
    } catch {
      toast.error('Failed to update reminder');
    }
  };

  const handlePrefToggle = async (field) => {
    if (!prefs) return;
    try {
      const next = { [field]: !prefs[field] };
      const res = await apiClient.put('/notifications/preferences', next);
      setPrefs(extract(res)?.preferences || { ...prefs, ...next });
      toast.success('Notification preference saved');
    } catch {
      toast.error('Failed to save preference');
    }
  };

  return (
    <PageTransition>
      <div className="space-y-6 p-4 md:p-6 max-w-7xl mx-auto">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">
              {mode === 'reminders'
                ? 'Source-Verified Reminders'
                : mode === 'reports'
                  ? 'Delivery Reports & Failure Analytics'
                  : mode === 'recipients'
                    ? 'Recipient Resolution Directory'
                    : mode === 'preferences'
                      ? 'My Notification Preferences'
                      : mode === 'settings'
                        ? 'Channel & Notification Settings'
                        : mode === 'alerts'
                          ? 'Automated Threshold Alerts'
                          : 'Notification Rules Engine'}
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              Real database-backed rules, cooldown deduplication, source stop-conditions, and channel analytics.
            </p>
          </div>
          {mode === 'reminders' && (
            <button
              type="button"
              onClick={handleRunDueReminders}
              className="px-3.5 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 inline-flex items-center gap-1.5"
            >
              <Play className="w-4 h-4" /> Evaluate & Run Due Reminders
            </button>
          )}
        </div>

        {(mode === 'rules' || mode === 'alerts') && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {rules.map((r) => (
              <div key={r.id} className="bg-white rounded-xl border border-slate-200 p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <BellRing className="w-4 h-4 text-blue-600" />
                      <h3 className="font-bold text-sm text-slate-900">{r.rule_name}</h3>
                    </div>
                    <p className="text-xs text-slate-500 mt-1">{r.description}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleToggleRule(r)}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${
                      r.is_active ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {r.is_active ? 'Active' : 'Paused'}
                  </button>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-600">
                  <span className="px-2 py-0.5 rounded bg-slate-100">{r.source_module}</span>
                  <span className="px-2 py-0.5 rounded bg-indigo-50 text-indigo-700">Cooldown: {r.cooldown_minutes}m</span>
                  <span className="px-2 py-0.5 rounded bg-blue-50 text-blue-700 uppercase">{(r.channels || []).join(', ')}</span>
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-[11px] text-slate-500">
                  <span>Last evaluated: {r.last_evaluated_at ? new Date(r.last_evaluated_at).toLocaleString() : 'Never'}</span>
                  <button
                    type="button"
                    onClick={() => handleEvaluateRule(r)}
                    className="px-3 py-1 rounded-lg bg-blue-50 text-blue-700 font-semibold hover:bg-blue-100 inline-flex items-center gap-1"
                  >
                    <RefreshCw className="w-3 h-3" /> Evaluate Now
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {mode === 'reminders' && (
          <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  <th className="p-3">Reminder</th>
                  <th className="p-3">Recipient</th>
                  <th className="p-3">Stop Condition</th>
                  <th className="p-3">Recurrence</th>
                  <th className="p-3">Sent Count</th>
                  <th className="p-3">Status</th>
                  <th className="p-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {reminders.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="p-6 text-center text-slate-500">
                      No active or historical reminders queued.
                    </td>
                  </tr>
                ) : (
                  reminders.map((rem) => (
                    <tr key={rem.id}>
                      <td className="p-3 font-semibold text-slate-900">{rem.title}</td>
                      <td className="p-3">{rem.recipient_email}</td>
                      <td className="p-3 uppercase text-indigo-700 font-semibold">{rem.stop_condition}</td>
                      <td className="p-3 capitalize">{rem.recurrence}</td>
                      <td className="p-3">{rem.sent_count}</td>
                      <td className="p-3 uppercase font-bold">{rem.status}</td>
                      <td className="p-3 text-right">
                        {rem.status === 'active' && (
                          <button
                            type="button"
                            onClick={() => handleReminderStatus(rem.id, 'cancelled')}
                            className="px-2.5 py-1 rounded bg-rose-50 text-rose-700 font-semibold"
                          >
                            Cancel
                          </button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {mode === 'reports' && reports && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-white rounded-xl border border-slate-200 p-5">
              <h2 className="text-sm font-bold text-slate-900 mb-3 flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-blue-600" /> Channel Performance ({reports.windowDays} Days)
              </h2>
              <div className="space-y-2.5">
                {(reports.byChannel || []).map((row) => (
                  <div key={row.channel} className="p-3 rounded-lg bg-slate-50 border border-slate-100 text-xs flex justify-between">
                    <span className="font-bold uppercase text-slate-800">{row.channel}</span>
                    <span>Total: {row.total} · Succeeded: {row.succeeded} · Failed: {row.failed} · Unconfigured: {row.not_configured}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-5">
              <h2 className="text-sm font-bold text-slate-900 mb-3">Failure Classification Breakdown</h2>
              <div className="space-y-2">
                {(reports.failuresByReason || []).length === 0 ? (
                  <p className="text-xs text-slate-500">Zero classified delivery failures in this window.</p>
                ) : (
                  reports.failuresByReason.map((f) => (
                    <div key={f.reason} className="flex justify-between text-xs p-2.5 rounded bg-rose-50 text-rose-900">
                      <span className="font-semibold">{f.reason}</span>
                      <span className="font-bold">{f.count}</span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}

        {mode === 'recipients' && (
          <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              {['student', 'parent', 'faculty', 'principal', 'chairman', 'accountant', 'librarian'].map((role) => (
                <button
                  key={role}
                  type="button"
                  onClick={() => setRoleFilter(role)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize ${
                    roleFilter === role ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-700'
                  }`}
                >
                  {role}
                </button>
              ))}
            </div>
            <p className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Users className="w-4 h-4 text-blue-600" /> Resolved Active Users for "{roleFilter}": {recipientPreview?.count ?? 0}
            </p>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
              {(recipientPreview?.recipients || []).map((u) => (
                <div key={u.id} className="p-2.5 rounded-lg border border-slate-200 text-xs">
                  <p className="font-bold text-slate-900">{u.displayName}</p>
                  <p className="text-slate-500 truncate">{u.email}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {(mode === 'preferences' || mode === 'settings') && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {prefs && (
              <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
                <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <Sliders className="w-4 h-4 text-blue-600" /> Personal Alert Preferences
                </h2>
                {[
                  ['in_app_alerts', 'In-App Alerts'],
                  ['email_alerts', 'Email Alerts'],
                  ['sms_alerts', 'SMS Alerts (When Configured)'],
                  ['push_alerts', 'Push Alerts (When Configured)'],
                  ['fee_reminders', 'Fee Installment & Receipt Alerts'],
                  ['attendance_alerts', 'Attendance Threshold Alerts'],
                  ['exam_alerts', 'Examination Results & Schedule Alerts'],
                  ['assignment_alerts', 'Homework & Assignment Notices'],
                  ['circular_alerts', 'Circulars & Announcements'],
                  ['event_alerts', 'Campus Event Notices'],
                ].map(([key, label]) => (
                  <label key={key} className="flex items-center justify-between p-2.5 rounded-lg bg-slate-50 text-xs cursor-pointer">
                    <span className="font-medium text-slate-800">{label}</span>
                    <input
                      type="checkbox"
                      checked={Boolean(prefs[key])}
                      onChange={() => handlePrefToggle(key)}
                      className="w-4 h-4 accent-blue-600"
                    />
                  </label>
                ))}
              </div>
            )}

            <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Settings className="w-4 h-4 text-blue-600" /> Provider & Environment Configuration Status
              </h2>
              {Object.entries(caps).map(([k, v]) => (
                <div key={k} className="p-3 rounded-lg border border-slate-200 flex items-center justify-between text-xs">
                  <div>
                    <p className="font-bold uppercase text-slate-900">{k}</p>
                    <p className="text-slate-500">{v.provider}</p>
                  </div>
                  <span
                    className={`px-2.5 py-1 rounded-full font-bold inline-flex items-center gap-1 ${
                      v.configured ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {v.configured && <CheckCircle2 className="w-3 h-3" />}
                    {v.configured ? 'Operational' : 'Not Configured'}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </PageTransition>
  );
}
