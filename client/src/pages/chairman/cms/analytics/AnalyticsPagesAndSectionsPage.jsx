import React, { useCallback, useEffect, useState } from 'react';
import apiClient from '../../../../api/client';
import { ChairmanHeader, ToastBanner } from '../../ChairmanShared';
import { DateRangeToolbar, HorizontalBarChart, MetricKpiCard } from '../../../../components/analytics/AnalyticsCharts';

const MODE_META = {
  'page-performance': { title: 'Page Performance Matrix', subtitle: 'Views, unique views, entries, exits, duration & attributed enquiries per public URL.' },
  homepage: { title: 'Homepage Analytics & Section Comparison', subtitle: 'Impressions, clicks, and CTR tracked per persistent homepage section ID.' },
  'individual-page': { title: 'Individual Page Inspector', subtitle: 'Select any dynamic CMS page or core college route to inspect period comparisons.' },
  'section-engagement': { title: 'Homepage Section Engagement', subtitle: 'Compare engagement across Chairman message, programs, gallery, ticker, and contact blocks.' },
  navigation: { title: 'Navigation Bar & Link Analytics', subtitle: 'Measured header and footer navigation clicks alongside configured menu items.' },
};

export const AnalyticsPagesAndSectionsPage = ({ mode = 'page-performance' }) => {
  const [preset, setPreset] = useState('last_30_days');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [pagesData, setPagesData] = useState([]);
  const [selectedSlug, setSelectedSlug] = useState('/');
  const [sectionsData, setSectionsData] = useState([]);
  const [navData, setNavData] = useState({ navItems: [], navClicks: [] });
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState(null);

  const meta = MODE_META[mode] || MODE_META['page-performance'];

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const params = { preset, dateFrom: preset === 'custom' ? dateFrom : undefined, dateTo: preset === 'custom' ? dateTo : undefined };
      if (mode === 'homepage' || mode === 'section-engagement') {
        const res = await apiClient.get('/analytics/sections', { params });
        setSectionsData(res?.data?.sections || []);
      } else if (mode === 'navigation') {
        const res = await apiClient.get('/analytics/navigation', { params });
        setNavData(res?.data || { navItems: [], navClicks: [] });
      } else {
        const res = await apiClient.get('/analytics/pages', { params });
        const list = res?.data?.pages || [];
        setPagesData(list);
        if (list.length && !list.some((p) => p.route_path === selectedSlug)) {
          setSelectedSlug(list[0].route_path);
        }
      }
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Failed to load analytics breakdown' });
    } finally {
      setLoading(false);
    }
  }, [mode, preset, dateFrom, dateTo, selectedSlug]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleExport = async () => {
    const scope = mode === 'homepage' || mode === 'section-engagement' ? 'sections' : 'pages';
    const blobRes = await apiClient.get('/analytics/export/csv', { params: { preset, scope }, responseType: 'blob' });
    const url = URL.createObjectURL(blobRes instanceof Blob ? blobRes : new Blob([blobRes]));
    const a = document.createElement('a');
    a.href = url;
    a.download = `website-${scope}-${preset}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const selectedPage = pagesData.find((p) => p.route_path === selectedSlug) || pagesData[0];

  return (
    <div className="space-y-5">
      <ChairmanHeader eyebrow="Website Management • Website Analytics" title={meta.title} subtitle={meta.subtitle} />
      {notice && <ToastBanner notice={notice} onClose={() => setNotice(null)} />}

      <DateRangeToolbar
        preset={preset}
        setPreset={setPreset}
        dateFrom={dateFrom}
        setDateFrom={setDateFrom}
        dateTo={dateTo}
        setDateTo={setDateTo}
        onRefresh={loadData}
        onExportCsv={handleExport}
      />

      {loading ? (
        <div className="p-8 text-center text-xs text-slate-500 bg-white rounded-2xl border">Loading analytics...</div>
      ) : mode === 'homepage' || mode === 'section-engagement' ? (
        <div className="space-y-5 text-xs">
          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
            <h3 className="text-sm font-bold text-slate-900">Homepage Section Click Comparison</h3>
            <HorizontalBarChart items={[...sectionsData].sort((a, b) => b.clicks - a.clicks).slice(0, 12)} labelKey="display_name" valueKey="clicks" emptyText="No section clicks recorded in this period." />
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase text-slate-500">
                  <th className="p-3">Order</th>
                  <th className="p-3">Section Name</th>
                  <th className="p-3">Type</th>
                  <th className="p-3">Status</th>
                  <th className="p-3 text-right">Impressions</th>
                  <th className="p-3 text-right">Clicks</th>
                  <th className="p-3 text-right">CTR</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {sectionsData.map((s, idx) => (
                  <tr key={`${s.section_key}-${idx}`} className="hover:bg-slate-50/70">
                    <td className="p-3 font-mono">{s.display_order}</td>
                    <td className="p-3 font-bold text-slate-900">{s.display_name}</td>
                    <td className="p-3 text-slate-500">{s.section_type}</td>
                    <td className="p-3">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${s.status === 'PUBLISHED' ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>
                        {s.status}
                      </span>
                    </td>
                    <td className="p-3 text-right font-semibold">{s.impressions}</td>
                    <td className="p-3 text-right font-semibold text-blue-700">{s.clicks}</td>
                    <td className="p-3 text-right font-bold">{s.ctrPct !== null ? `${s.ctrPct}%` : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : mode === 'navigation' ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 text-xs">
          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
            <h3 className="text-sm font-bold text-slate-900">Measured Navigation Link Clicks</h3>
            <HorizontalBarChart items={navData.navClicks} labelKey="label" valueKey="clicks" emptyText="No navigation clicks captured yet." />
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-2">
            <h3 className="text-sm font-bold text-slate-900">Configured Website Menu Items ({navData.navItems?.length || 0})</h3>
            <div className="space-y-1.5 max-h-80 overflow-y-auto">
              {(navData.navItems || []).map((n) => (
                <div key={n.id} className="p-2.5 rounded-lg bg-slate-50 border flex justify-between">
                  <span><strong>{n.label}</strong> ({n.menu_location})</span>
                  <code className="text-slate-500">{n.url}</code>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-5 text-xs">
          {mode === 'individual-page' && selectedPage && (
            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-[11px] font-bold uppercase text-blue-600">Select Public Page</div>
                  <h3 className="text-base font-bold text-slate-900">{selectedPage.title} ({selectedPage.route_path})</h3>
                </div>
                <select value={selectedSlug} onChange={(e) => setSelectedSlug(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-300 bg-white font-semibold">
                  {pagesData.map((p) => (
                    <option key={p.route_path} value={p.route_path}>{p.title} ({p.route_path})</option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                <MetricKpiCard label="Total Views" value={selectedPage.views} changePct={selectedPage.viewsChangePct} tone="blue" />
                <MetricKpiCard label="Unique Views" value={selectedPage.uniqueViews} />
                <MetricKpiCard label="Entries (Landing)" value={selectedPage.entries} />
                <MetricKpiCard label="Exits" value={selectedPage.exits} />
                <MetricKpiCard label="Avg Engagement" value={selectedPage.avgEngagementSec !== null ? `${selectedPage.avgEngagementSec}s` : 'N/A'} />
                <MetricKpiCard label="Enquiries Attributed" value={selectedPage.enquiriesAttributed} tone="emerald" />
              </div>
            </div>
          )}

          <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase text-slate-500">
                  <th className="p-3">Page Title</th>
                  <th className="p-3">Public URL</th>
                  <th className="p-3">Status</th>
                  <th className="p-3 text-right">Views</th>
                  <th className="p-3 text-right">Unique</th>
                  <th className="p-3 text-right">Entries</th>
                  <th className="p-3 text-right">Exits</th>
                  <th className="p-3 text-right">Avg Time</th>
                  <th className="p-3 text-right">Enquiries</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {pagesData.map((p) => (
                  <tr key={p.route_path} className="hover:bg-slate-50/70">
                    <td className="p-3 font-bold text-slate-900">{p.title}</td>
                    <td className="p-3 font-mono text-slate-600">{p.route_path}</td>
                    <td className="p-3 text-[10px] font-bold uppercase">{p.status}</td>
                    <td className="p-3 text-right font-semibold text-blue-700">{p.views}</td>
                    <td className="p-3 text-right">{p.uniqueViews}</td>
                    <td className="p-3 text-right">{p.entries}</td>
                    <td className="p-3 text-right">{p.exits}</td>
                    <td className="p-3 text-right">{p.avgEngagementSec !== null ? `${p.avgEngagementSec}s` : '—'}</td>
                    <td className="p-3 text-right font-bold text-emerald-700">{p.enquiriesAttributed}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};

export default AnalyticsPagesAndSectionsPage;
