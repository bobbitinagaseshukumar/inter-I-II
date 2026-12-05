import React, { useCallback, useEffect, useState } from 'react';
import apiClient from '../../../../api/client';
import { ChairmanHeader, ToastBanner } from '../../ChairmanShared';
import { ConversionFunnelChart, DateRangeToolbar, HorizontalBarChart, MetricKpiCard, TrendLineChart } from '../../../../components/analytics/AnalyticsCharts';

const MODE_INFO = {
  'news-circulars': { title: 'News & Circulars Analytics', subtitle: 'Published public news views, shares, homepage ticker clicks & public circular categories.' },
  events: { title: 'Events Analytics', subtitle: 'Public event views & registration button click engagement.' },
  gallery: { title: 'Gallery & Media Analytics', subtitle: 'Most viewed albums and lightbox photo open counts.' },
  downloads: { title: 'Downloads & Resources Analytics', subtitle: 'Explicitly distinguishes button clicks from verified completed downloads.' },
  'admission-conversion': { title: 'Admission Conversion Funnel Analytics', subtitle: '8-stage funnel linking public visits, enquiries & controlled DRAFT application conversions.' },
  'contact-enquiry': { title: 'Contact Enquiry Analytics', subtitle: 'Enquiry category distribution, source pages, and completion stages (zero personal PII exposed).' },
  'form-conversion': { title: 'Form Conversion & Validation Analytics', subtitle: 'Form views, starts, confirmed submits, abandonment rate & aggregate validation errors.' },
};

export const AnalyticsContentAndConversionsPage = ({ mode = 'news-circulars' }) => {
  const [preset, setPreset] = useState('last_30_days');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [contentData, setContentData] = useState(null);
  const [conversionData, setConversionData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState(null);

  const isConversion = ['admission-conversion', 'contact-enquiry', 'form-conversion'].includes(mode);
  const meta = MODE_INFO[mode] || MODE_INFO['news-circulars'];

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const params = { preset, dateFrom: preset === 'custom' ? dateFrom : undefined, dateTo: preset === 'custom' ? dateTo : undefined };
      const res = await apiClient.get(isConversion ? '/analytics/conversions' : '/analytics/content', { params });
      if (isConversion) setConversionData(res?.data || null);
      else setContentData(res?.data || null);
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Unable to load analytics' });
    } finally {
      setLoading(false);
    }
  }, [isConversion, preset, dateFrom, dateTo]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const s = conversionData?.summary || {};

  return (
    <div className="space-y-5">
      <ChairmanHeader eyebrow="Website Management • Website Analytics" title={meta.title} subtitle={meta.subtitle} />
      {notice && <ToastBanner notice={notice} onClose={() => setNotice(null)} />}

      <DateRangeToolbar preset={preset} setPreset={setPreset} dateFrom={dateFrom} setDateFrom={setDateFrom} dateTo={dateTo} setDateTo={setDateTo} onRefresh={loadData} />

      {loading ? (
        <div className="p-8 text-center text-xs text-slate-500 bg-white rounded-2xl border">Loading data...</div>
      ) : isConversion && conversionData ? (
        <div className="space-y-5 text-xs">
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-4">
            <MetricKpiCard label="Form Views" value={s.form_views} />
            <MetricKpiCard label="Form Starts" value={s.form_starts} />
            <MetricKpiCard label="Enquiries Received" value={s.enquiries_received} tone="blue" />
            <MetricKpiCard label="Admission Enquiries" value={s.admission_enquiries} />
            <MetricKpiCard label="Draft Apps Converted" value={s.draft_applications_created} tone="emerald" subtitle="Approved manually — never auto-enrolled" />
            <MetricKpiCard label="Validation Errors" value={s.validation_failures} subtitle={s.abandonmentRatePct !== null ? `Est. Abandonment: ${s.abandonmentRatePct}%` : ''} />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
              <h3 className="text-sm font-bold text-slate-900">End-to-End Enquiry &amp; Admission Conversion Funnel</h3>
              <ConversionFunnelChart stages={conversionData.funnel} />
            </div>
            <div className="lg:col-span-5 space-y-5">
              <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
                <h3 className="text-sm font-bold text-slate-900">Enquiries by Category</h3>
                <HorizontalBarChart items={conversionData.byCategory} labelKey="category" valueKey="count" />
              </div>
              <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
                <h3 className="text-sm font-bold text-slate-900">Enquiries by Source Page</h3>
                <HorizontalBarChart items={conversionData.bySourcePage} labelKey="source_page" valueKey="count" />
              </div>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b text-[11px] uppercase text-slate-500">
                  <th className="p-3">Form Key</th>
                  <th className="p-3 text-right">Form Views</th>
                  <th className="p-3 text-right">Starts</th>
                  <th className="p-3 text-right">Successful Submits</th>
                  <th className="p-3 text-right">Validation Failures</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(conversionData.forms || []).map((f) => (
                  <tr key={f.form_key}>
                    <td className="p-3 font-mono font-bold text-slate-800">{f.form_key}</td>
                    <td className="p-3 text-right">{f.views}</td>
                    <td className="p-3 text-right">{f.starts}</td>
                    <td className="p-3 text-right font-bold text-emerald-700">{f.submits}</td>
                    <td className="p-3 text-right text-amber-700">{f.validation_errors}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : contentData ? (
        <div className="space-y-5 text-xs">
          {mode === 'news-circulars' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
                <h3 className="text-sm font-bold text-slate-900">Published News &amp; Updates Engagement (Homepage Updates + News Detail)</h3>
                <HorizontalBarChart items={contentData.publicUpdatesEngagement} labelKey="title" valueKey="impressions" emptyText="No public update impressions recorded yet." />
              </div>
              <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
                <h3 className="text-sm font-bold text-slate-900">Public Circulars Views &amp; Categories (Internal Confidential Excluded)</h3>
                <HorizontalBarChart items={contentData.circularsByCategory} labelKey="category" valueKey="views" emptyText="No circular page views recorded yet." />
              </div>
            </div>
          )}

          {mode === 'events' && (
            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
              <h3 className="text-sm font-bold text-slate-900">Public Event Detail Views &amp; Registration Clicks</h3>
              <HorizontalBarChart items={contentData.eventsEngagement} labelKey="event_ref" valueKey="views" emptyText="No event detail views recorded yet." />
            </div>
          )}

          {mode === 'gallery' && (
            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
              <h3 className="text-sm font-bold text-slate-900">Gallery Album Views &amp; Photo Opens</h3>
              <HorizontalBarChart items={contentData.galleryEngagement} labelKey="target_id" valueKey="album_views" emptyText="No gallery album views captured yet." />
            </div>
          )}

          {mode === 'downloads' && (
            <div className="space-y-5">
              <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
                <h3 className="text-sm font-bold text-slate-900">Verified Document Downloads Trend (Separate from Clicks)</h3>
                <TrendLineChart data={contentData.downloadTrend} xKey="day" yKey="verified_downloads" />
              </div>
              <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b text-[11px] uppercase text-slate-500">
                      <th className="p-3">Public Document Title</th>
                      <th className="p-3">Category</th>
                      <th className="p-3 text-right">Cumulative Downloads</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(contentData.publicDocuments || []).map((d) => (
                      <tr key={d.id}>
                        <td className="p-3 font-bold text-slate-900">{d.title}</td>
                        <td className="p-3 uppercase text-slate-500">{d.category}</td>
                        <td className="p-3 text-right font-extrabold text-blue-700">{d.download_count}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
};

export default AnalyticsContentAndConversionsPage;
