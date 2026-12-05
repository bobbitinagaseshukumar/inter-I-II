import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  BarChart3,
  CalendarClock,
  CheckCircle2,
  Clock,
  Download,
  Globe,
  Inbox,
  MailCheck,
  UserCheck,
  Users,
} from 'lucide-react';
import apiClient from '../../../../api/client';
import { ChairmanHeader, ToastBanner } from '../../ChairmanShared';

export const EnquiryOverviewAndReportsPage = ({ mode = 'overview' }) => {
  const [overview, setOverview] = useState(null);
  const [reports, setReports] = useState(null);
  const [activity, setActivity] = useState([]);
  const [filters, setFilters] = useState({ dateFrom: '', dateTo: '', category: 'all' });
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [ovRes, repRes, actRes] = await Promise.all([
        apiClient.get('/enquiries/overview', {
          params: {
            dateFrom: filters.dateFrom || undefined,
            dateTo: filters.dateTo || undefined,
            category: filters.category !== 'all' ? filters.category : undefined,
          },
        }),
        mode === 'reports' || mode === 'sources' || mode === 'overview' ? apiClient.get('/enquiries/reports') : Promise.resolve(null),
        mode === 'activity' ? apiClient.get('/enquiries/activity', { params: { limit: 100 } }) : Promise.resolve(null),
      ]);
      setOverview(ovRes?.data || null);
      if (repRes?.data) setReports(repRes.data);
      if (actRes?.data) setActivity(actRes.data);
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Failed to load enquiry metrics' });
    } finally {
      setLoading(false);
    }
  }, [mode, filters]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleExportCsv = async () => {
    try {
      const res = await apiClient.get('/enquiries/export/csv', { responseType: 'blob' });
      const blob = res instanceof Blob ? res : new Blob([res?.data || res], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `website-enquiries-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Export requires Chairman or Principal authority.' });
    }
  };

  const m = overview?.metrics || {};
  const titleMap = {
    overview: 'Website Enquiries & Lead Overview',
    reports: 'Enquiry Performance & Conversion Reports',
    sources: 'Enquiry Traffic Sources & Page Attribution',
    activity: 'Enquiry & Communication Activity Audit',
  };

  return (
    <div className="space-y-6">
      <ChairmanHeader
        eyebrow="Website Management • Enquiry & Contact Management"
        title={titleMap[mode] || 'Enquiry Overview'}
        subtitle="Real-time database counts of public enquiries, admission leads, campus visits, callbacks, and follow-up SLAs."
        actions={
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={handleExportCsv} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50">
              <Download className="w-3.5 h-3.5" /> Export CSV
            </button>
            <Link to="/admin/website/enquiries/all" className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white">
              <Inbox className="w-3.5 h-3.5" /> Open Inbox
            </Link>
          </div>
        }
      />

      {notice && <ToastBanner notice={notice} onClose={() => setNotice(null)} />}

      {(mode === 'overview' || mode === 'reports') && (
        <>
          <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap items-center gap-3 text-xs">
            <input type="date" value={filters.dateFrom} onChange={(e) => setFilters({ ...filters, dateFrom: e.target.value })} className="px-3 py-1.5 rounded-lg border border-slate-300" />
            <span className="text-slate-400">to</span>
            <input type="date" value={filters.dateTo} onChange={(e) => setFilters({ ...filters, dateTo: e.target.value })} className="px-3 py-1.5 rounded-lg border border-slate-300" />
            <select value={filters.category} onChange={(e) => setFilters({ ...filters, category: e.target.value })} className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white">
              <option value="all">All Categories</option>
              <option value="admission">Admission</option>
              <option value="visit">Campus Visit</option>
              <option value="callback">Callback</option>
              <option value="academic">Academic</option>
              <option value="general">General</option>
              <option value="parent">Parent</option>
            </select>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
            {[
              { label: 'Total Enquiries', val: m.total ?? 0, link: '/admin/website/enquiries/all', cls: 'text-slate-900' },
              { label: 'New / Unassigned', val: m.new_count ?? 0, link: '/admin/website/enquiries/new', cls: 'text-blue-700' },
              { label: 'Pending Action', val: m.pending_count ?? 0, link: '/admin/website/enquiries/pending', cls: 'text-amber-700' },
              { label: 'Admission Leads', val: m.admission_count ?? 0, link: '/admin/website/enquiries/admissions', cls: 'text-indigo-700' },
              { label: 'Campus Visits', val: m.visit_count ?? 0, link: '/admin/website/enquiries/visits', cls: 'text-emerald-700' },
              { label: 'Overdue Follow-ups', val: m.overdue_followups ?? 0, link: '/admin/website/enquiries/followups', cls: 'text-rose-700' },
            ].map((k) => (
              <Link key={k.label} to={k.link} className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs hover:border-blue-400 transition-colors">
                <div className="text-[11px] font-semibold text-slate-500">{k.label}</div>
                <div className={`text-2xl font-extrabold mt-1 ${k.cls}`}>{loading ? '—' : k.val}</div>
              </Link>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
              <h3 className="text-sm font-bold text-slate-900">By Enquiry Category</h3>
              <div className="space-y-2">
                {(reports?.byCategory || []).map((row) => (
                  <div key={row.category} className="flex items-center justify-between text-xs py-1 border-b border-slate-100 last:border-0">
                    <span className="capitalize font-semibold text-slate-700">{row.category}</span>
                    <span className="font-mono font-bold text-slate-900">{row.count}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
              <h3 className="text-sm font-bold text-slate-900">Staff Resolution &amp; SLA Performance</h3>
              <div className="text-xs text-slate-600 flex justify-between pb-2 border-b border-slate-100">
                <span>Avg First Response: <strong>{reports?.timings?.avg_first_response_hours ?? '—'} hrs</strong></span>
                <span>Converted to Application Draft: <strong>{m.converted_applications_count ?? 0}</strong></span>
              </div>
              <div className="space-y-2">
                {(reports?.staffPerformance || []).map((st, idx) => (
                  <div key={idx} className="flex items-center justify-between text-xs py-1">
                    <span className="font-semibold text-slate-800">{st.staff_name}</span>
                    <span className="text-slate-600">{st.resolved_count} resolved / {st.assigned_count} assigned</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
              <h3 className="text-sm font-bold text-slate-900">Monthly Volume</h3>
              <div className="space-y-2">
                {(reports?.monthlyTrend || []).map((mo) => (
                  <div key={mo.month} className="flex items-center justify-between text-xs py-1 border-b border-slate-100 last:border-0">
                    <span className="font-mono text-slate-700">{mo.month}</span>
                    <span className="font-bold text-slate-900">{mo.count}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </>
      )}

      {mode === 'sources' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-3">
          <h3 className="text-sm font-bold text-slate-900">Submission Sources &amp; Referring Public Pages</h3>
          <div className="divide-y divide-slate-100">
            {(reports?.bySource || []).map((src) => (
              <div key={src.source_page} className="py-2.5 flex items-center justify-between text-xs">
                <code className="font-mono text-blue-700">{src.source_page}</code>
                <span className="font-bold text-slate-900">{src.count} submissions</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {mode === 'activity' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-3">
          <h3 className="text-sm font-bold text-slate-900">Enquiry System Audit Trail</h3>
          <div className="divide-y divide-slate-100">
            {activity.map((log) => (
              <div key={log.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div>
                  <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-bold uppercase text-[10px] mr-2">{log.action}</span>
                  <span className="font-semibold text-slate-800">{log.actor_name}</span>
                  <span className="text-slate-500 ml-2">{JSON.stringify(log.metadata || {})}</span>
                </div>
                <span className="text-[11px] text-slate-400">{new Date(log.created_at).toLocaleString()}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default EnquiryOverviewAndReportsPage;
