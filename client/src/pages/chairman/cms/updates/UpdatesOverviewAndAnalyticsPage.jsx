import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  Clock,
  FileCheck,
  Layers,
  Megaphone,
  Plus,
  RefreshCw,
  Save,
  Settings,
  Sliders,
} from 'lucide-react';
import apiClient from '../../../../api/client';
import { ChairmanHeader, ToastBanner } from '../../ChairmanShared';

export const UpdatesOverviewAndAnalyticsPage = ({ mode = 'overview' }) => {
  const [overview, setOverview] = useState(null);
  const [analytics, setAnalytics] = useState(null);
  const [settings, setSettings] = useState(null);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [notice, setNotice] = useState(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      if (mode === 'overview') {
        const res = await apiClient.get('/homepage-updates/overview');
        setOverview(res?.data || null);
      } else if (mode === 'analytics') {
        const res = await apiClient.get('/homepage-updates/analytics');
        setAnalytics(res?.data || null);
      } else if (mode === 'settings') {
        const res = await apiClient.get('/homepage-updates/settings');
        setSettings(res?.data || null);
      } else if (mode === 'history') {
        const res = await apiClient.get('/homepage-updates/history', { params: { limit: 120 } });
        setHistory(res?.data || []);
      }
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Unable to load homepage updates workspace.' });
    } finally {
      setLoading(false);
    }
  }, [mode]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSyncSources = async () => {
    setSyncing(true);
    try {
      const res = await apiClient.post('/homepage-updates/sync-sources');
      setNotice({
        type: 'success',
        message: `Synchronized ${res?.data?.syncedCount || 0} eligible record(s) from Examinations, Circulars & College Modules.`,
      });
      loadData();
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Sync failed.' });
    } finally {
      setSyncing(false);
    }
  };

  const handleRunScheduler = async () => {
    setSyncing(true);
    try {
      const res = await apiClient.post('/homepage-updates/process-scheduled');
      setNotice({
        type: 'success',
        message: `Scheduler executed: ${res?.data?.promoted || 0} published, ${res?.data?.expired || 0} expired.`,
      });
      loadData();
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Scheduler run failed.' });
    } finally {
      setSyncing(false);
    }
  };

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    if (!settings) return;
    setSaving(true);
    try {
      const res = await apiClient.patch('/homepage-updates/settings', {
        auto_publish_marks_updates: Boolean(settings.auto_publish_marks_updates),
        auto_publish_circular_updates: Boolean(settings.auto_publish_circular_updates),
        auto_publish_exam_schedule_updates: Boolean(settings.auto_publish_exam_schedule_updates),
        auto_publish_admission_updates: Boolean(settings.auto_publish_admission_updates),
        auto_publish_event_updates: Boolean(settings.auto_publish_event_updates),
        auto_publish_holiday_updates: Boolean(settings.auto_publish_holiday_updates),
      });
      setSettings(res?.data || settings);
      setNotice({ type: 'success', message: 'Automated integration & publication settings saved.' });
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Unable to save settings.' });
    } finally {
      setSaving(false);
    }
  };

  const titleMap = {
    overview: 'Homepage Updates Overview',
    analytics: 'Homepage Update Analytics',
    settings: 'Source Module Sync & Update Settings',
    history: 'Homepage Update Revision History',
  };

  const subtitleMap = {
    overview: 'Centralized dashboard for live ticker notices, marks release dispatches, circulars, scheduled updates, and versioned caching.',
    analytics: 'Privacy-preserving anonymous impressions, click engagement, and category performance across published updates.',
    settings: 'Control whether Examination results, Circulars, Admissions, Events, and Holidays auto-publish or queue as Drafts for Chairman approval.',
    history: 'Complete immutable audit log of update creations, edits, scheduling, approvals, archives, and source syncs.',
  };

  return (
    <div className="space-y-6">
      <ChairmanHeader
        title={titleMap[mode]}
        subtitle={subtitleMap[mode]}
        actions={
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={syncing}
              onClick={handleSyncSources}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
              <span>Sync College Modules</span>
            </button>
            <Link
              to="/admin/website/updates/create"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700"
            >
              <Plus className="w-3.5 h-3.5" /> Create New Update
            </Link>
          </div>
        }
      />

      {notice && <ToastBanner notice={notice} onDismiss={() => setNotice(null)} />}

      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-xs text-slate-500">
          Loading {titleMap[mode]}...
        </div>
      ) : mode === 'overview' && overview ? (
        <div className="space-y-6">
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
            {[
              { label: 'Published Live', value: overview.stats?.published || 0, icon: CheckCircle2, color: 'text-emerald-600 bg-emerald-50', to: '/admin/website/updates/published' },
              { label: 'Drafts Awaiting Review', value: overview.stats?.draft || 0, icon: FileCheck, color: 'text-amber-600 bg-amber-50', to: '/admin/website/updates/drafts' },
              { label: 'Scheduled Queue', value: overview.stats?.scheduled || 0, icon: Clock, color: 'text-blue-600 bg-blue-50', to: '/admin/website/updates/scheduled' },
              { label: 'Marks & Exam Updates', value: overview.stats?.exam_updates || 0, icon: Layers, color: 'text-indigo-600 bg-indigo-50', to: '/admin/website/updates/exams' },
              { label: 'Emergency Live', value: overview.stats?.emergency || 0, icon: AlertTriangle, color: 'text-rose-600 bg-rose-50', to: '/admin/website/updates/emergency' },
            ].map((card) => (
              <Link key={card.label} to={card.to} className="bg-white rounded-2xl border border-slate-200 p-4 hover:border-blue-300 transition-colors space-y-2">
                <div className={`w-8 h-8 rounded-xl flex items-center justify-center ${card.color}`}>
                  <card.icon className="w-4 h-4" />
                </div>
                <div className="text-2xl font-bold text-slate-900">{card.value}</div>
                <div className="text-xs font-semibold text-slate-600">{card.label}</div>
              </Link>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-5 space-y-4 text-xs">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900">Active Ticker & Cache State</h3>
                <button type="button" onClick={handleRunScheduler} className="text-blue-600 font-semibold hover:underline">
                  Run Scheduler Sweep
                </button>
              </div>
              <div className="space-y-2 bg-slate-50 p-3.5 rounded-xl border border-slate-200">
                <div className="flex justify-between">
                  <span className="text-slate-500">Ticker Enabled</span>
                  <strong className={overview.settings?.is_enabled ? 'text-emerald-700' : 'text-rose-600'}>
                    {overview.settings?.is_enabled ? 'Active on Public Site' : 'Hidden'}
                  </strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Display Format</span>
                  <strong className="font-mono text-slate-800">{overview.settings?.display_type}</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Homepage Placement</span>
                  <strong className="font-mono text-blue-700">{overview.settings?.placement}</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Public Cache Version</span>
                  <strong className="font-mono text-slate-800">v{overview.cacheVersions?.combinedVersion}</strong>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <Link to="/admin/website/updates/ticker" className="p-3 rounded-xl border border-slate-200 hover:bg-slate-50 flex items-center gap-2 font-semibold text-slate-800">
                  <Sliders className="w-4 h-4 text-blue-600" /> Ticker Studio
                </Link>
                <Link to="/admin/website/updates/placement" className="p-3 rounded-xl border border-slate-200 hover:bg-slate-50 flex items-center gap-2 font-semibold text-slate-800">
                  <Layers className="w-4 h-4 text-blue-600" /> Placement Editor
                </Link>
                <Link to="/admin/website/updates/analytics" className="p-3 rounded-xl border border-slate-200 hover:bg-slate-50 flex items-center gap-2 font-semibold text-slate-800">
                  <BarChart3 className="w-4 h-4 text-emerald-600" /> Analytics
                </Link>
                <Link to="/admin/website/updates/settings" className="p-3 rounded-xl border border-slate-200 hover:bg-slate-50 flex items-center gap-2 font-semibold text-slate-800">
                  <Settings className="w-4 h-4 text-slate-700" /> Sync Rules
                </Link>
              </div>
            </div>

            <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-5 space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900">Recent Update Activity</h3>
                <Link to="/admin/website/updates/history" className="font-semibold text-blue-600 hover:underline">
                  View Full History →
                </Link>
              </div>
              {(overview.recentHistory || []).length === 0 ? (
                <p className="text-slate-500 py-8 text-center">No update activity yet.</p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {overview.recentHistory.slice(0, 8).map((h) => (
                    <div key={h.id} className="py-2.5 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-bold text-slate-900 truncate">{h.update_title || h.update_id}</div>
                        <div className="text-[11px] text-slate-500">
                          <span className="font-mono text-blue-600">{h.action}</span> • By {h.changed_by_name || 'Admin'}
                        </div>
                      </div>
                      <span className="text-[11px] text-slate-400 shrink-0">{new Date(h.changed_at).toLocaleString()}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      ) : mode === 'analytics' && analytics ? (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-white rounded-2xl border border-slate-200 p-5">
              <div className="text-xs font-semibold text-slate-500">30-Day Anonymous Impressions</div>
              <div className="text-3xl font-bold text-slate-900 mt-1">{analytics.totals?.impressions_30d || 0}</div>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-5">
              <div className="text-xs font-semibold text-slate-500">30-Day Update Clicks</div>
              <div className="text-3xl font-bold text-blue-600 mt-1">{analytics.totals?.clicks_30d || 0}</div>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-5">
              <div className="text-xs font-semibold text-slate-500">Anonymous Unique Sessions</div>
              <div className="text-3xl font-bold text-emerald-600 mt-1">{analytics.totals?.unique_sessions_30d || 0}</div>
              <div className="text-[11px] text-slate-500 mt-1">Zero PII / No user tracking cookies</div>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto text-xs">
            <table className="w-full text-left">
              <thead className="bg-slate-50 border-b border-slate-200 font-bold text-slate-600">
                <tr>
                  <th className="p-3">Update Headline</th>
                  <th className="p-3">Category</th>
                  <th className="p-3">Status</th>
                  <th className="p-3">Impressions</th>
                  <th className="p-3">Clicks</th>
                  <th className="p-3">CTR</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(analytics.topUpdates || []).map((u) => {
                  const imp = Number(u.impressions || 0);
                  const clk = Number(u.clicks || 0);
                  const ctr = imp > 0 ? ((clk / imp) * 100).toFixed(1) : '0.0';
                  return (
                    <tr key={u.id} className="hover:bg-slate-50">
                      <td className="p-3 font-bold text-slate-900">{u.title}</td>
                      <td className="p-3">{u.category}</td>
                      <td className="p-3 uppercase font-mono text-[10px]">{u.publication_status}</td>
                      <td className="p-3 font-semibold">{imp}</td>
                      <td className="p-3 font-semibold text-blue-600">{clk}</td>
                      <td className="p-3 font-mono">{ctr}%</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : mode === 'settings' && settings ? (
        <form onSubmit={handleSaveSettings} className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5 text-xs">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="font-bold text-sm text-slate-900 flex items-center gap-2">
              <Megaphone className="w-4 h-4 text-blue-600" /> Source Module Auto-Publication Rules
            </div>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 text-white font-semibold hover:bg-slate-800 disabled:opacity-50"
            >
              <Save className="w-3.5 h-3.5" /> {saving ? 'Saving...' : 'Save Settings'}
            </button>
          </div>
          <p className="text-slate-600">
            Choose which source-module events immediately publish to the public Homepage Ticker versus queueing as <strong>Drafts</strong> for Chairman approval.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {[
              { key: 'auto_publish_marks_updates', label: 'Examination Marks & Results Release (when OFF, creates a Draft awaiting Chairman approval; never exposes student marks)' },
              { key: 'auto_publish_exam_schedule_updates', label: 'Examination Timetable / Schedule Publication' },
              { key: 'auto_publish_circular_updates', label: 'Official Public Circulars (confidential & staff-only circulars are always excluded)' },
              { key: 'auto_publish_admission_updates', label: 'Admission Campaign Announcements' },
              { key: 'auto_publish_event_updates', label: 'Published Campus Events' },
              { key: 'auto_publish_holiday_updates', label: 'Academic Calendar Holiday Announcements' },
            ].map((item) => (
              <label key={item.key} className="p-3.5 rounded-xl border border-slate-200 bg-slate-50 flex items-start gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(settings[item.key])}
                  onChange={(e) => setSettings((s) => ({ ...s, [item.key]: e.target.checked }))}
                  className="mt-0.5"
                />
                <span className="font-semibold text-slate-800">{item.label}</span>
              </label>
            ))}
          </div>
        </form>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 divide-y divide-slate-100 text-xs">
          {history.length === 0 ? (
            <div className="p-10 text-center text-slate-500">No revision records logged yet.</div>
          ) : (
            history.map((h) => (
              <div key={h.id} className="p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="font-bold text-slate-900">{h.update_title || 'Homepage Update'}</div>
                  <div className="text-[11px] text-slate-500">
                    <span className="font-mono text-blue-600 font-semibold">{h.action}</span> • {h.changed_by_name || 'System'}
                    {h.new_values?.publication_status && ` • Status: ${h.new_values.publication_status}`}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {h.update_id && (
                    <Link to={`/admin/website/updates/edit/${h.update_id}`} className="px-2.5 py-1 rounded-lg border border-slate-200 font-semibold hover:bg-slate-50">
                      Open Update
                    </Link>
                  )}
                  <span className="text-[11px] text-slate-400">{new Date(h.changed_at).toLocaleString()}</span>
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
};

export default UpdatesOverviewAndAnalyticsPage;
