import React, { useCallback, useEffect, useState } from 'react';
import { Activity, Clock, Download, Eye, Globe, MousePointerClick, RefreshCw, Users } from 'lucide-react';
import apiClient from '../../../../api/client';
import { ChairmanHeader, ToastBanner } from '../../ChairmanShared';
import { DateRangeToolbar, HorizontalBarChart, MetricKpiCard, TrendLineChart } from '../../../../components/analytics/AnalyticsCharts';

const MODE_INFO = {
  overview: { title: 'Website Analytics Overview', subtitle: 'Real database-backed traffic, engagement, and enquiry conversions.' },
  realtime: { title: 'Real-Time Visitor Activity', subtitle: 'Privacy-safe 15-second periodic polling view of active sessions & transitions (no visitor PII).' },
  visitors: { title: 'Visitor Statistics', subtitle: 'Aggregate sessions, new vs returning cohorts, and average engagement durations.' },
  'unique-visitors': { title: 'Unique Visitors', subtitle: 'Distinct pseudonymous visitor counts filtered by your chosen date window.' },
  'page-views': { title: 'Page Views Breakdown', subtitle: 'Total renders and homepage vs sub-page distribution over time.' },
};

export const AnalyticsOverviewAndRealtimePage = ({ mode = 'overview' }) => {
  const [preset, setPreset] = useState('last_30_days');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [overview, setOverview] = useState(null);
  const [realtime, setRealtime] = useState(null);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState(null);

  const meta = MODE_INFO[mode] || MODE_INFO.overview;

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      if (mode === 'realtime') {
        const res = await apiClient.get('/analytics/realtime');
        setRealtime(res?.data || null);
      } else {
        const res = await apiClient.get('/analytics/overview', {
          params: { preset, dateFrom: preset === 'custom' ? dateFrom : undefined, dateTo: preset === 'custom' ? dateTo : undefined },
        });
        setOverview(res?.data || null);
      }
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Unable to load website analytics' });
    } finally {
      setLoading(false);
    }
  }, [mode, preset, dateFrom, dateTo]);

  useEffect(() => {
    loadData();
    if (mode !== 'realtime') return undefined;
    const timer = setInterval(loadData, 15_000);
    return () => clearInterval(timer);
  }, [loadData, mode]);

  const handleExportCsv = async () => {
    try {
      const blobRes = await apiClient.get('/analytics/export/csv', {
        params: { preset, dateFrom: dateFrom || undefined, dateTo: dateTo || undefined, scope: 'pages' },
        responseType: 'blob',
      });
      const url = URL.createObjectURL(blobRes instanceof Blob ? blobRes : new Blob([blobRes]));
      const a = document.createElement('a');
      a.href = url;
      a.download = `website-analytics-${preset}.csv`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'CSV export failed' });
    }
  };

  const k = overview?.kpis || {};

  return (
    <div className="space-y-5">
      <ChairmanHeader eyebrow="Website Management • Website Analytics" title={meta.title} subtitle={meta.subtitle} />
      {notice && <ToastBanner notice={notice} onClose={() => setNotice(null)} />}

      {mode !== 'realtime' && (
        <DateRangeToolbar
          preset={preset}
          setPreset={setPreset}
          dateFrom={dateFrom}
          setDateFrom={setDateFrom}
          dateTo={dateTo}
          setDateTo={setDateTo}
          onRefresh={loadData}
          onExportCsv={handleExportCsv}
        />
      )}

      {loading ? (
        <div className="p-8 text-center text-xs text-slate-500 bg-white rounded-2xl border">Loading analytics telemetry...</div>
      ) : mode === 'realtime' && realtime ? (
        <div className="space-y-5 text-xs">
          <div className="p-3.5 rounded-xl bg-blue-50 border border-blue-200 flex flex-wrap items-center justify-between gap-2 text-blue-900">
            <span className="flex items-center gap-2 font-semibold">
              <Activity className="w-4 h-4 text-blue-600" /> Updates automatically via 15s polling • Window: Last {realtime.windowMinutes} mins • Last refreshed: {new Date(realtime.refreshedAt).toLocaleTimeString()}
            </span>
            <button type="button" onClick={loadData} className="inline-flex items-center gap-1 px-3 py-1 rounded bg-white border border-blue-300 font-semibold">
              <RefreshCw className="w-3 h-3" /> Poll Now
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <MetricKpiCard label="Active Pseudonymous Sessions (30m)" value={realtime.activeSessions} tone="blue" />
            <MetricKpiCard label="Currently Active Routes" value={realtime.currentPopularPages?.length || 0} />
            <MetricKpiCard label="Recent Enquiries (24h Aggregate)" value={(realtime.recentEnquiriesSummary || []).reduce((s, r) => s + (r.count || 0), 0)} tone="emerald" />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
              <h3 className="text-sm font-bold text-slate-900">Currently Viewed Public Pages (30m)</h3>
              <HorizontalBarChart items={realtime.currentPopularPages} labelKey="route_path" valueKey="active_views" emptyText="No active public views in the last 30 minutes." />
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
              <h3 className="text-sm font-bold text-slate-900">Recent Pseudonymous Route Transitions</h3>
              {(realtime.recentTransitions || []).length === 0 ? (
                <p className="text-slate-400">No route transitions in the last 30 minutes.</p>
              ) : (
                <div className="space-y-2 max-h-64 overflow-y-auto">
                  {realtime.recentTransitions.map((t, i) => (
                    <div key={i} className="p-2.5 rounded-lg bg-slate-50 border border-slate-100 flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px]">{t.from_path} → <strong>{t.to_path}</strong></span>
                      <span className="text-[10px] text-slate-500 capitalize">{t.device_category} • {t.region_category}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-2">
              <h3 className="text-sm font-bold text-slate-900">Recent Enquiries by Category (Last 24h)</h3>
              <HorizontalBarChart items={realtime.recentEnquiriesSummary} labelKey="enquiry_type" valueKey="count" emptyText="No enquiries in the last 24h." />
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-2">
              <h3 className="text-sm font-bold text-slate-900">Recent Document Downloads (Last 24h)</h3>
              {(realtime.recentDownloads || []).length === 0 ? (
                <p className="text-slate-400">No document downloads in the last 24h.</p>
              ) : (
                <ul className="space-y-1.5">
                  {realtime.recentDownloads.map((d, i) => (
                    <li key={i} className="p-2 rounded bg-slate-50 flex justify-between">
                      <span>{d.source_record_id || d.route_path} ({d.event_type})</span>
                      <span className="text-slate-400">{new Date(d.event_timestamp).toLocaleTimeString()}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-5 text-xs">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
            <MetricKpiCard label="Total Page Views" value={k.pageViews} changePct={k.pageViewsChangePct} tone="blue" subtitle="Event-level route views" />
            <MetricKpiCard label="Unique Visitors" value={k.uniqueVisitors} changePct={k.uniqueVisitorsChangePct} subtitle="Distinct consented/session IDs" />
            <MetricKpiCard label="Sessions" value={k.sessions} changePct={k.sessionsChangePct} subtitle={`${k.newVisitors || 0} New • ${k.returningVisitors || 0} Returning`} />
            <MetricKpiCard label="Homepage Views" value={k.homepageViews} changePct={k.homepageViewsChangePct} />
            <MetricKpiCard label="Avg Engagement" value={k.avgEngagementSeconds !== null && k.avgEngagementSeconds !== undefined ? `${k.avgEngagementSeconds}s` : 'N/A'} subtitle="Measured on page transitions" />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
            <MetricKpiCard label="Contact Submissions" value={k.contactSubmissions} tone="emerald" />
            <MetricKpiCard label="Admission Enquiries" value={k.admissionEnquiries} tone="emerald" />
            <MetricKpiCard label="Campus Visits / Callbacks" value={`${k.visitRequests || 0} / ${k.callbackRequests || 0}`} />
            <MetricKpiCard label="Verified Downloads / Clicks" value={`${k.downloadCompletes || 0} / ${k.downloadClicks || 0}`} subtitle={`Cumulative doc downloads: ${k.cumulativeDocumentDownloads || 0}`} />
            <MetricKpiCard label="News / Event Views" value={`${k.newsViews || 0} / ${k.eventViews || 0}`} />
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
            <h3 className="text-sm font-bold text-slate-900">Daily Page Views Trend</h3>
            <TrendLineChart data={overview?.trend || []} xKey="day" yKey="page_views" label="Daily page views trend" />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
              <h3 className="text-sm font-bold text-slate-900">Most Visited Pages</h3>
              <HorizontalBarChart items={overview?.topPages} labelKey="route_path" valueKey="views" />
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
              <h3 className="text-sm font-bold text-slate-900">Top Landing Pages</h3>
              <HorizontalBarChart items={overview?.topLandingPages} labelKey="route_path" valueKey="sessions" />
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
              <h3 className="text-sm font-bold text-slate-900">Top Exit Pages</h3>
              <HorizontalBarChart items={overview?.topExitPages} labelKey="route_path" valueKey="exits" />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AnalyticsOverviewAndRealtimePage;
