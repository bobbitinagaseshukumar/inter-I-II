import React, { useCallback, useEffect, useState } from 'react';
import { CalendarClock, Lock, Plus, Save, ShieldCheck, Trash2 } from 'lucide-react';
import apiClient from '../../../../api/client';
import { ChairmanHeader, ToastBanner } from '../../ChairmanShared';

const ALL_WIDGETS = [
  { id: 'kpi_summary', label: 'Core KPI Summary Strip' },
  { id: 'traffic_trend', label: 'Daily Page Views Trend Chart' },
  { id: 'top_pages', label: 'Most Visited Pages' },
  { id: 'enquiry_funnel', label: 'Admission Conversion Funnel' },
  { id: 'section_ctr', label: 'Homepage Section Engagement' },
  { id: 'device_split', label: 'Device & Browser Mix' },
  { id: 'traffic_sources', label: 'Traffic Sources Breakdown' },
  { id: 'realtime_pulse', label: 'Active Sessions Card' },
];

export const AnalyticsCampaignsReportsPrivacyPage = ({ mode = 'campaigns' }) => {
  const [campaigns, setCampaigns] = useState([]);
  const [campForm, setCampForm] = useState({ campaign_name: '', campaign_source: 'social', campaign_medium: 'post', campaign_identifier: '', campaign_category: 'admission', destination_url: '/admissions' });
  const [reports, setReports] = useState([]);
  const [reportDraft, setReportDraft] = useState({ title: '', default_preset: 'last_30_days', schedule_cron: '' });
  const [prefs, setPrefs] = useState({ widgets_layout: ALL_WIDGETS.map((w) => w.id), default_date_preset: 'last_30_days' });
  const [privacy, setPrivacy] = useState(null);
  const [eventDefs, setEventDefs] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      if (mode === 'campaigns') {
        const res = await apiClient.get('/analytics/campaigns');
        setCampaigns(res?.data || []);
      } else if (mode === 'custom-reports' || mode === 'scheduled-reports') {
        const [rRes, pRes] = await Promise.all([apiClient.get('/analytics/reports'), apiClient.get('/analytics/preferences')]);
        setReports(rRes?.data || []);
        if (pRes?.data?.userPreferences) {
          setPrefs({
            widgets_layout: pRes.data.userPreferences.widgets_layout || ALL_WIDGETS.map((w) => w.id),
            default_date_preset: pRes.data.userPreferences.default_date_preset || 'last_30_days',
          });
        }
      } else if (mode === 'privacy') {
        const [pRes, eRes] = await Promise.all([apiClient.get('/analytics/privacy'), apiClient.get('/analytics/event-definitions')]);
        setPrivacy(pRes?.data || null);
        setEventDefs(eRes?.data || []);
      } else if (mode === 'audit') {
        const [aRes, eRes] = await Promise.all([apiClient.get('/analytics/audit-logs'), apiClient.get('/analytics/event-definitions')]);
        setAuditLogs(aRes?.data || []);
        setEventDefs(eRes?.data || []);
      }
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Unable to load settings' });
    } finally {
      setLoading(false);
    }
  }, [mode]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSaveCampaign = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/analytics/campaigns', campForm);
      setCampForm({ campaign_name: '', campaign_source: 'social', campaign_medium: 'post', campaign_identifier: '', campaign_category: 'admission', destination_url: '/admissions' });
      setNotice({ type: 'success', message: 'UTM campaign created/updated cleanly.' });
      await loadData();
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Failed to save campaign' });
    }
  };

  const handleSavePrivacy = async (e) => {
    e.preventDefault();
    try {
      await apiClient.patch('/analytics/privacy', privacy);
      setNotice({ type: 'success', message: 'Analytics privacy & consent settings updated.' });
      await loadData();
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Failed to save privacy policy' });
    }
  };

  const handleSaveReport = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/analytics/reports', {
        title: reportDraft.title,
        filters_json: { preset: reportDraft.default_preset },
        schedule_cron: mode === 'scheduled-reports' ? reportDraft.schedule_cron || '0 8 * * 1' : null,
      });
      setReportDraft({ title: '', default_preset: 'last_30_days', schedule_cron: '' });
      setNotice({ type: 'success', message: 'Analytics report saved.' });
      await loadData();
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Failed to save report' });
    }
  };

  return (
    <div className="space-y-5">
      <ChairmanHeader
        eyebrow="Website Management • Website Analytics"
        title={
          mode === 'campaigns'
            ? 'UTM Campaign Analytics'
            : mode === 'custom-reports'
            ? 'Chairman Dashboard Customizer & Saved Reports'
            : mode === 'scheduled-reports'
            ? 'Scheduled Reports & Aggregation Jobs'
            : mode === 'privacy'
            ? 'Data Privacy, Consent & Retention Policy'
            : 'Analytics Event Catalog & Audit History'
        }
        subtitle="Controlled privacy governance, UTM conversion tracking, and durable daily aggregation."
      />

      {notice && <ToastBanner notice={notice} onClose={() => setNotice(null)} />}

      {loading ? (
        <div className="p-8 text-center text-xs text-slate-500 bg-white rounded-2xl border">Loading...</div>
      ) : mode === 'campaigns' ? (
        <div className="space-y-5 text-xs">
          <form onSubmit={handleSaveCampaign} className="bg-white rounded-2xl border border-slate-200 p-6 grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input required placeholder="Campaign Name *" value={campForm.campaign_name} onChange={(e) => setCampForm({ ...campForm, campaign_name: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-300" />
            <input required placeholder="UTM Campaign ID (e.g. inter_2026)" value={campForm.campaign_identifier} onChange={(e) => setCampForm({ ...campForm, campaign_identifier: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-300 font-mono" />
            <input placeholder="UTM Source (e.g. instagram)" value={campForm.campaign_source} onChange={(e) => setCampForm({ ...campForm, campaign_source: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-300" />
            <input placeholder="UTM Medium (e.g. social)" value={campForm.campaign_medium} onChange={(e) => setCampForm({ ...campForm, campaign_medium: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-300" />
            <input placeholder="Destination URL (/admissions)" value={campForm.destination_url} onChange={(e) => setCampForm({ ...campForm, destination_url: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-300" />
            <button type="submit" className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 text-white font-semibold">
              <Plus className="w-3.5 h-3.5" /> Save UTM Campaign
            </button>
          </form>

          <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b text-[11px] uppercase text-slate-500">
                  <th className="p-3">Campaign Name</th>
                  <th className="p-3">UTM Parameters</th>
                  <th className="p-3">Tracking Link</th>
                  <th className="p-3 text-right">Sessions</th>
                  <th className="p-3 text-right">Page Views</th>
                  <th className="p-3 text-right">Enquiries</th>
                  <th className="p-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {campaigns.map((c) => (
                  <tr key={c.id}>
                    <td className="p-3 font-bold text-slate-900">{c.campaign_name}</td>
                    <td className="p-3 font-mono">{c.campaign_source} / {c.campaign_medium} / {c.campaign_identifier}</td>
                    <td className="p-3 font-mono text-blue-700">{`${c.destination_url}?utm_source=${c.campaign_source}&utm_medium=${c.campaign_medium}&utm_campaign=${c.campaign_identifier}`}</td>
                    <td className="p-3 text-right font-semibold">{c.sessions}</td>
                    <td className="p-3 text-right">{c.pageViews}</td>
                    <td className="p-3 text-right font-extrabold text-emerald-700">{c.enquiryConversions}</td>
                    <td className="p-3 text-right">
                      <button type="button" onClick={async () => { await apiClient.delete(`/analytics/campaigns/${c.id}`); loadData(); }} className="text-rose-600"><Trash2 className="w-3.5 h-3.5" /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : mode === 'custom-reports' || mode === 'scheduled-reports' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 text-xs">
          <div className="lg:col-span-6 bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
            <h3 className="text-sm font-bold text-slate-900">{mode === 'scheduled-reports' ? 'Schedule Recurring Analytics Report' : 'Save Custom Report View'}</h3>
            <form onSubmit={handleSaveReport} className="space-y-3">
              <input required placeholder="Report Title (e.g. Weekly Admission Leads)" value={reportDraft.title} onChange={(e) => setReportDraft({ ...reportDraft, title: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
              <select value={reportDraft.default_preset} onChange={(e) => setReportDraft({ ...reportDraft, default_preset: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white">
                <option value="last_7_days">Last 7 Days</option>
                <option value="last_30_days">Last 30 Days</option>
                <option value="current_month">Current Month</option>
              </select>
              {mode === 'scheduled-reports' && (
                <input placeholder="Cron Schedule (e.g. 0 8 * * 1 for Monday 8 AM)" value={reportDraft.schedule_cron} onChange={(e) => setReportDraft({ ...reportDraft, schedule_cron: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono" />
              )}
              <button type="submit" className="px-4 py-2 rounded-lg bg-blue-600 text-white font-semibold">Save Report Configuration</button>
            </form>

            {mode === 'scheduled-reports' && (
              <div className="pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={async () => {
                    const r = await apiClient.post('/analytics/rollup');
                    setNotice({ type: 'success', message: `Daily rollup updated ${r?.data?.aggregatedRows || 0} daily aggregate rows.` });
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900 text-white font-semibold"
                >
                  <CalendarClock className="w-3.5 h-3.5" /> Run Daily Aggregation Rollup Now
                </button>
              </div>
            )}

            <div className="space-y-2 pt-2">
              {reports.map((rep) => (
                <div key={rep.id} className="p-3 rounded-lg bg-slate-50 border flex justify-between items-center">
                  <div>
                    <div className="font-bold text-slate-900">{rep.title}</div>
                    <div className="text-[11px] text-slate-500">{rep.schedule_cron ? `Schedule: ${rep.schedule_cron}` : 'Saved Report Preset'}</div>
                  </div>
                  <button type="button" onClick={async () => { await apiClient.delete(`/analytics/reports/${rep.id}`); loadData(); }} className="text-rose-600"><Trash2 className="w-3.5 h-3.5" /></button>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-6 bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
            <h3 className="text-sm font-bold text-slate-900">Customize Chairman Analytics Dashboard Widgets</h3>
            <div className="space-y-2">
              {ALL_WIDGETS.map((w) => {
                const active = prefs.widgets_layout.includes(w.id);
                return (
                  <label key={w.id} className="flex items-center gap-2 p-2.5 rounded-lg border cursor-pointer hover:bg-slate-50">
                    <input
                      type="checkbox"
                      checked={active}
                      onChange={() =>
                        setPrefs((p) => ({
                          ...p,
                          widgets_layout: active ? p.widgets_layout.filter((x) => x !== w.id) : [...p.widgets_layout, w.id],
                        }))
                      }
                    />
                    <span className="font-semibold text-slate-800">{w.label}</span>
                  </label>
                );
              })}
            </div>
            <button
              type="button"
              onClick={async () => {
                await apiClient.put('/analytics/preferences', prefs);
                setNotice({ type: 'success', message: 'Chairman dashboard widget preferences saved.' });
              }}
              className="px-4 py-2 rounded-lg bg-emerald-600 text-white font-semibold"
            >
              Save Dashboard Layout
            </button>
          </div>
        </div>
      ) : mode === 'privacy' && privacy ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 text-xs">
          <form onSubmit={handleSavePrivacy} className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2"><ShieldCheck className="w-4 h-4 text-emerald-600" /> Privacy &amp; Consent Enforcement</h3>
            <div className="space-y-1">
              <label className="font-semibold text-slate-700">Tracking Mode</label>
              <select value={privacy.tracking_mode} onChange={(e) => setPrivacy({ ...privacy, tracking_mode: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white">
                <option value="consent_required">Consent Required (Essential page views only until visitor allows)</option>
                <option value="privacy_first">Privacy-First Pseudonymous Telemetry Enabled</option>
                <option value="essential_only">Strict Essential Only (Drops non-essential behavioral events)</option>
                <option value="disabled">Disabled (Zero telemetry stored; public website remains unaffected)</option>
              </select>
            </div>
            <div className="space-y-1 max-w-xs">
              <label className="font-semibold text-slate-700">Data Retention Window (Days)</label>
              <input type="number" min={30} max={1825} value={privacy.retention_days} onChange={(e) => setPrivacy({ ...privacy, retention_days: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
            </div>
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={Boolean(privacy.respect_dnt)} onChange={(e) => setPrivacy({ ...privacy, respect_dnt: e.target.checked })} />
              <span>Respect browser Do-Not-Track (`DNT: 1`) headers</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={Boolean(privacy.collect_web_vitals)} onChange={(e) => setPrivacy({ ...privacy, collect_web_vitals: e.target.checked })} />
              <span>Collect Real-User Core Web Vitals (`LCP`, `INP`, `CLS`, Load time)</span>
            </label>
            <div className="flex flex-wrap gap-2 pt-2">
              <button type="submit" className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 text-white font-semibold"><Save className="w-3.5 h-3.5" /> Save Privacy Policy</button>
              <button
                type="button"
                onClick={async () => {
                  const res = await apiClient.post('/analytics/purge');
                  setNotice({ type: 'success', message: `Purged ${res?.data?.eventsDeleted || 0} expired events & ${res?.data?.sessionsDeleted || 0} sessions.` });
                }}
                className="px-4 py-2 rounded-lg border border-rose-300 text-rose-700 font-semibold hover:bg-rose-50"
              >
                Purge Expired Telemetry
              </button>
            </div>
          </form>

          <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-6 space-y-3">
            <h3 className="text-sm font-bold text-slate-900">Event Type Toggles</h3>
            <div className="space-y-2 max-h-80 overflow-y-auto">
              {eventDefs.map((ed) => (
                <div key={ed.id} className="p-2.5 rounded-lg border flex items-center justify-between gap-2">
                  <div>
                    <div className="font-mono font-bold text-slate-800">{ed.event_name}</div>
                    <div className="text-[10px] text-slate-500">{ed.event_description}</div>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      await apiClient.patch(`/analytics/event-definitions/${ed.id}`, { is_enabled: !ed.is_enabled });
                      await loadData();
                    }}
                    className={`px-2.5 py-1 rounded text-[10px] font-bold shrink-0 ${ed.is_enabled ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-600'}`}
                  >
                    {ed.is_enabled ? 'Enabled' : 'Disabled'}
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-3 text-xs">
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2"><Lock className="w-4 h-4 text-blue-600" /> Analytics Governance &amp; Audit History</h3>
          {auditLogs.length === 0 ? (
            <p className="text-slate-400">No analytics admin changes recorded yet.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {auditLogs.map((a) => (
                <div key={a.id} className="py-2.5 flex justify-between">
                  <div><strong>{a.action}</strong> — {a.actor_name} ({a.actor_role})</div>
                  <span className="text-slate-400">{new Date(a.created_at).toLocaleString()}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default AnalyticsCampaignsReportsPrivacyPage;
