import React, { useCallback, useEffect, useState } from 'react';
import apiClient from '../../../../api/client';
import { ChairmanHeader, ToastBanner } from '../../ChairmanShared';
import { DateRangeToolbar, HorizontalBarChart, MetricKpiCard } from '../../../../components/analytics/AnalyticsCharts';

const MODE_META = {
  'traffic-sources': { title: 'Traffic Sources & Referrer Channels', subtitle: 'Direct, search engine referrals, social media, and UTM campaigns (search keywords are not fabricated when hidden).' },
  devices: { title: 'Device, Browser & OS Analytics', subtitle: 'Coarse desktop/tablet/mobile split, browser families, and screen size tiers (zero fingerprinting).' },
  geography: { title: 'Privacy-Safe Geographic Aggregates', subtitle: 'Country/State/City inferred solely from CDN headers when provided; never GPS coordinates or addresses.' },
  'search-landing': { title: 'Landing Pages & Entry Points', subtitle: 'First-touch public URLs starting visitor sessions.' },
  journey: { title: 'Visitor Journey & Transitions', subtitle: 'Most frequent aggregate page-to-page navigation transitions.' },
  'exit-pages': { title: 'Exit Page Analytics', subtitle: 'Last-visited pages across tracked sessions.' },
  returning: { title: 'New vs Returning Visitor Analytics', subtitle: 'Consented pseudonymous returning cohorts compared with new sessions.' },
  'web-vitals': { title: 'Real-User Web Vitals & Page Loading', subtitle: 'Real-User Measurements (LCP, INP, CLS, Page Load ms) kept distinct from Lab Audits.' },
  'seo-performance': { title: 'SEO Search Console & Audit Integration', subtitle: 'Connected Google Search Console metrics and laboratory SEO audit runs from Prompt 5.' },
};

export const AnalyticsAcquisitionTechPerformancePage = ({ mode = 'traffic-sources' }) => {
  const [preset, setPreset] = useState('last_30_days');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [acqData, setAcqData] = useState(null);
  const [perfData, setPerfData] = useState(null);
  const [ovData, setOvData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState(null);

  const isPerf = mode === 'web-vitals' || mode === 'seo-performance';
  const meta = MODE_META[mode] || MODE_META['traffic-sources'];

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const params = { preset, dateFrom: preset === 'custom' ? dateFrom : undefined, dateTo: preset === 'custom' ? dateTo : undefined };
      if (isPerf) {
        const res = await apiClient.get('/analytics/performance', { params });
        setPerfData(res?.data || null);
      } else {
        const [aRes, oRes] = await Promise.all([
          apiClient.get('/analytics/acquisition', { params }),
          mode === 'search-landing' || mode === 'exit-pages' ? apiClient.get('/analytics/overview', { params }) : Promise.resolve(null),
        ]);
        setAcqData(aRes?.data || null);
        if (oRes?.data) setOvData(oRes.data);
      }
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Failed to load insights' });
    } finally {
      setLoading(false);
    }
  }, [isPerf, mode, preset, dateFrom, dateTo]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  return (
    <div className="space-y-5">
      <ChairmanHeader eyebrow="Website Management • Website Analytics" title={meta.title} subtitle={meta.subtitle} />
      {notice && <ToastBanner notice={notice} onClose={() => setNotice(null)} />}

      <DateRangeToolbar preset={preset} setPreset={setPreset} dateFrom={dateFrom} setDateFrom={setDateFrom} dateTo={dateTo} setDateTo={setDateTo} onRefresh={loadData} />

      {loading ? (
        <div className="p-8 text-center text-xs text-slate-500 bg-white rounded-2xl border">Loading...</div>
      ) : mode === 'web-vitals' && perfData ? (
        <div className="space-y-5 text-xs">
          <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 font-medium">
            Telemetry Distinction: Metrics below reflect Real-User Browser Performance (`PerformanceObserver` LCP/INP/CLS/Load), kept separate from SEO Lab Audits.
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {(perfData.realUserMeasurements?.byDevice || []).map((d) => (
              <MetricKpiCard
                key={d.device_category}
                label={`${d.device_category.toUpperCase()} Avg Load`}
                value={d.avg_load_ms ? `${d.avg_load_ms} ms` : 'N/A'}
                subtitle={`LCP: ${d.avg_lcp_ms ? `${d.avg_lcp_ms}ms` : 'N/A'} • Samples: ${d.samples}`}
              />
            ))}
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b text-[11px] uppercase text-slate-500">
                  <th className="p-3">Route Path</th>
                  <th className="p-3 text-right">Samples</th>
                  <th className="p-3 text-right">Avg LCP (ms)</th>
                  <th className="p-3 text-right">Avg CLS</th>
                  <th className="p-3 text-right">Avg Load (ms)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(perfData.realUserMeasurements?.byPage || []).map((r) => (
                  <tr key={r.route_path}>
                    <td className="p-3 font-mono font-semibold">{r.route_path}</td>
                    <td className="p-3 text-right">{r.samples}</td>
                    <td className="p-3 text-right">{r.avg_lcp_ms ?? 'N/A'}</td>
                    <td className="p-3 text-right">{r.avg_cls ?? 'N/A'}</td>
                    <td className="p-3 text-right font-bold">{r.avg_load_ms ?? 'N/A'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : mode === 'seo-performance' && perfData ? (
        <div className="space-y-5 text-xs">
          <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-2">
            <h3 className="text-sm font-bold text-slate-900">Google Search Console Integration Status</h3>
            <p className="text-slate-600">Status: <strong className="uppercase">{perfData.searchConsole?.connection_status || 'disconnected'}</strong></p>
            {perfData.searchConsole?.property_identifier && <p>Property: <code>{perfData.searchConsole.property_identifier}</code></p>}
            {perfData.searchConsole?.last_successful_sync && <p>Last Sync: {new Date(perfData.searchConsole.last_successful_sync).toLocaleString()}</p>}
            {perfData.searchConsole?.note && <p className="text-amber-800 bg-amber-50 p-3 rounded-lg border border-amber-200">{perfData.searchConsole.note}</p>}
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-2">
            <h3 className="text-sm font-bold text-slate-900">Recent Laboratory SEO Audit Runs</h3>
            {(perfData.laboratoryAudits || []).length === 0 ? (
              <p className="text-slate-400">No laboratory SEO audits executed yet.</p>
            ) : (
              perfData.laboratoryAudits.map((a) => (
                <div key={a.id} className="p-3 rounded-lg bg-slate-50 border flex justify-between">
                  <span>Status: <strong>{a.status}</strong> • Pages Checked: {a.pages_checked} • Checks Passed: {a.checks_passed}</span>
                  <span className="text-rose-700 font-semibold">Issues: {a.issues_found}</span>
                </div>
              ))
            )}
          </div>
        </div>
      ) : acqData ? (
        <div className="space-y-5 text-xs">
          {mode === 'traffic-sources' && (
            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
              <h3 className="text-sm font-bold text-slate-900">Referrer Category Sessions</h3>
              <HorizontalBarChart items={acqData.sources} labelKey="source" valueKey="sessions" />
            </div>
          )}

          {mode === 'devices' && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
              <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3"><h3 className="font-bold text-sm">Devices</h3><HorizontalBarChart items={acqData.devices} /></div>
              <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3"><h3 className="font-bold text-sm">Browsers</h3><HorizontalBarChart items={acqData.browsers} /></div>
              <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3"><h3 className="font-bold text-sm">OS Families</h3><HorizontalBarChart items={acqData.operatingSystems} /></div>
              <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3"><h3 className="font-bold text-sm">Screen Tiers</h3><HorizontalBarChart items={acqData.screenTiers} /></div>
            </div>
          )}

          {mode === 'geography' && (
            <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead><tr className="bg-slate-50 border-b text-[11px] uppercase text-slate-500"><th className="p-3">Country</th><th className="p-3">State / Region</th><th className="p-3">City</th><th className="p-3 text-right">Sessions</th></tr></thead>
                <tbody className="divide-y divide-slate-100">
                  {(acqData.geography || []).map((g, i) => (
                    <tr key={i}><td className="p-3 font-semibold">{g.country}</td><td className="p-3">{g.state}</td><td className="p-3">{g.city}</td><td className="p-3 text-right font-bold">{g.sessions}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {mode === 'journey' && (
            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-2">
              <h3 className="text-sm font-bold text-slate-900">Most Frequent Route Transitions</h3>
              {(acqData.journeys || []).map((j, i) => (
                <div key={i} className="p-2.5 rounded-lg bg-slate-50 border flex justify-between">
                  <span className="font-mono">{j.from_path} → <strong>{j.to_path}</strong></span>
                  <span className="font-bold text-blue-700">{j.transitions} transitions</span>
                </div>
              ))}
            </div>
          )}

          {(mode === 'search-landing' || mode === 'exit-pages') && ovData && (
            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
              <h3 className="text-sm font-bold text-slate-900">{mode === 'search-landing' ? 'Top Landing Pages' : 'Top Exit Pages'}</h3>
              <HorizontalBarChart
                items={mode === 'search-landing' ? ovData.topLandingPages : ovData.topExitPages}
                labelKey="route_path"
                valueKey={mode === 'search-landing' ? 'sessions' : 'exits'}
              />
            </div>
          )}

          {mode === 'returning' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {(acqData.returningBreakdown || []).map((r, i) => (
                <MetricKpiCard
                  key={i}
                  label={r.is_returning ? 'Returning Consented Visitors' : 'New / Single-Session Visitors'}
                  value={r.sessions}
                  subtitle={`Avg Pages/Session: ${r.avg_pages_per_session || 0} • Avg Duration: ${r.avg_engagement_sec || 0}s`}
                  tone={r.is_returning ? 'blue' : 'default'}
                />
              ))}
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
};

export default AnalyticsAcquisitionTechPerformancePage;
