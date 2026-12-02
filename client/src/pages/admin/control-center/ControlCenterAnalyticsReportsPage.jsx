import React, { useEffect, useState, useCallback } from 'react';
import {
  Activity,
  BarChart3,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Server,
  Shield,
} from 'lucide-react';
import apiClient from '../../../api/client';
import { ChairmanHeader, ToastBanner } from '../../chairman/ChairmanShared';

const fmtINR = (val) => `₹${Number(val || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;

export const ControlCenterAnalyticsReportsPage = ({ mode = 'analytics' }) => {
  const [notice, setNotice] = useState(null);
  const [analytics, setAnalytics] = useState(null);
  const [comparison, setComparison] = useState(null);
  const [catalog, setCatalog] = useState([]);
  const [selectedReport, setSelectedReport] = useState('institutional_summary');
  const [reportOutput, setReportOutput] = useState(null);
  const [reportHistory, setReportHistory] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [health, setHealth] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      if (mode === 'analytics') {
        const [anRes, cmpRes] = await Promise.allSettled([
          apiClient.get('/control-center/analytics'),
          apiClient.get('/control-center/compare', { params: { mode: 'academic_years' } }),
        ]);
        if (anRes.status === 'fulfilled') setAnalytics(anRes.value?.data || null);
        if (cmpRes.status === 'fulfilled') setComparison(cmpRes.value?.data || null);
      } else if (mode === 'reports') {
        const [catRes, histRes] = await Promise.allSettled([
          apiClient.get('/control-center/reports/catalog'),
          apiClient.get('/control-center/reports/history'),
        ]);
        if (catRes.status === 'fulfilled') {
          const cats = Array.isArray(catRes.value?.data) ? catRes.value.data : [];
          setCatalog(cats);
          if (cats.length > 0) setSelectedReport(cats[0].id);
        }
        if (histRes.status === 'fulfilled') setReportHistory(Array.isArray(histRes.value?.data) ? histRes.value.data : []);
      } else if (mode === 'audit') {
        const res = await apiClient.get('/control-center/audit-logs', { params: { limit: 120 } });
        setAuditLogs(Array.isArray(res?.data) ? res.data : []);
      } else if (mode === 'health') {
        const res = await apiClient.get('/control-center/system-health');
        setHealth(res?.data || null);
      }
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Unable to load data' });
    } finally {
      setLoading(false);
    }
  }, [mode]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleGenerateReport = async (format = 'json') => {
    try {
      if (format === 'csv') {
        const token = localStorage.getItem('accessToken');
        const base = import.meta.env.VITE_API_URL || '/api/v1';
        const res = await fetch(`${base}/control-center/reports/${encodeURIComponent(selectedReport)}?format=csv`, {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
          credentials: 'include',
        });
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${selectedReport}-report.csv`;
        a.click();
        URL.revokeObjectURL(url);
        setNotice({ type: 'success', message: 'CSV exported and execution logged.' });
        return;
      }
      const res = await apiClient.get(`/control-center/reports/${encodeURIComponent(selectedReport)}`, { params: { format: 'json' } });
      setReportOutput(res?.data || null);
      const histRes = await apiClient.get('/control-center/reports/history');
      setReportHistory(Array.isArray(histRes?.data) ? histRes.data : []);
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Report generation failed' });
    }
  };

  return (
    <div className="space-y-6">
      <ChairmanHeader
        title={
          mode === 'analytics'
            ? 'Institutional Analytics & Comparative Intelligence'
            : mode === 'reports'
            ? 'Executive Report Center & Exports'
            : mode === 'audit'
            ? 'Centralized Immutable Audit Trail'
            : 'System Health & Operational Diagnostics'
        }
        subtitle="100% live database metrics, comparative academic-year analysis, role-restricted exports, and service readiness."
      />

      {notice && <ToastBanner notice={notice} onDismiss={() => setNotice(null)} />}

      {mode === 'analytics' && analytics && (
        <div className="space-y-6">
          {comparison && (
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
              <h3 className="text-sm font-bold text-slate-900 mb-3">Academic Year Comparison (Current vs Previous)</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {[comparison.left, comparison.right].filter(Boolean).map((side, idx) => (
                  <div key={idx} className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                    <div className="text-xs font-bold text-blue-700">{side.label}</div>
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <div>Active Students: <strong>{side.metrics?.activeStudents ?? 0}</strong></div>
                      <div>Fee Collection: <strong>{fmtINR(side.metrics?.feeCollectionPeriod)}</strong></div>
                      <div>Approved Expenses: <strong>{fmtINR(side.metrics?.collegeExpensesPeriod)}</strong></div>
                      <div>Exam Pass %: <strong>{side.metrics?.examPassRatePct ?? 'No data'}</strong></div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
              <h3 className="text-sm font-bold text-slate-900 mb-3">Monthly Fee Collections vs Approved Expenses</h3>
              <div className="space-y-2">
                {(analytics.feeCollectionTrend || []).map((row) => (
                  <div key={row.month} className="flex items-center justify-between text-xs p-2.5 rounded bg-slate-50">
                    <span className="font-mono font-bold text-slate-700">{row.month}</span>
                    <span className="font-semibold text-emerald-700">Collected: {fmtINR(row.amount)}</span>
                  </div>
                ))}
                {(analytics.feeCollectionTrend || []).length === 0 && (
                  <p className="text-xs text-slate-500">No verified monthly collections inside reporting window.</p>
                )}
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
              <h3 className="text-sm font-bold text-slate-900 mb-3">Expense Distribution by Category</h3>
              <div className="space-y-2">
                {(analytics.expenseCategories || []).map((cat) => (
                  <div key={cat.category} className="flex items-center justify-between text-xs p-2.5 rounded bg-slate-50">
                    <span className="font-semibold text-slate-800">{cat.category}</span>
                    <span className="font-mono font-bold text-rose-700">{fmtINR(cat.amount)}</span>
                  </div>
                ))}
                {(analytics.expenseCategories || []).length === 0 && (
                  <p className="text-xs text-slate-500">No approved expenses recorded in period.</p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {mode === 'reports' && (
        <div className="space-y-6">
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs flex flex-wrap items-center gap-3">
            <select
              value={selectedReport}
              onChange={(e) => setSelectedReport(e.target.value)}
              className="px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white font-medium flex-1 min-w-[240px]"
            >
              {catalog.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
            </select>
            <button type="button" onClick={() => handleGenerateReport('json')} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold">
              <FileSpreadsheet className="w-3.5 h-3.5" /> Generate Preview
            </button>
            <button type="button" onClick={() => handleGenerateReport('csv')} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold">
              <Download className="w-3.5 h-3.5" /> Export CSV
            </button>
          </div>

          {reportOutput && (
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3 overflow-x-auto">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900">{reportOutput.reportTitle} ({reportOutput.rowCount} rows)</h3>
                <span className="text-xs text-slate-500">{reportOutput.period?.label}</span>
              </div>
              {reportOutput.rows?.length > 0 ? (
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500 uppercase">
                      {Object.keys(reportOutput.rows[0]).map((col) => <th key={col} className="py-2 px-2">{col}</th>)}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {reportOutput.rows.slice(0, 50).map((row, idx) => (
                      <tr key={idx}>
                        {Object.values(row).map((val, cIdx) => (
                          <td key={cIdx} className="py-2 px-2 text-slate-700 whitespace-nowrap">{String(val ?? '—')}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <p className="text-xs text-slate-500">No records matched for this report.</p>
              )}
            </div>
          )}

          {reportHistory.length > 0 && (
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
              <h3 className="text-sm font-bold text-slate-900 mb-3">Recent Report Generation History</h3>
              <div className="divide-y divide-slate-100 text-xs">
                {reportHistory.slice(0, 10).map((h) => (
                  <div key={h.id} className="py-2 flex items-center justify-between">
                    <span><strong>{h.report_category}</strong> ({h.export_format}) — {h.row_count} rows by {h.generated_by_name}</span>
                    <span className="text-slate-400">{new Date(h.created_at).toLocaleString()}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {mode === 'audit' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500 uppercase">
                <th className="py-2 px-3">Timestamp</th>
                <th className="py-2 px-3">Actor & Role</th>
                <th className="py-2 px-3">Action</th>
                <th className="py-2 px-3">Module / Entity</th>
                <th className="py-2 px-3">Reason / Summary</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {auditLogs.map((a) => (
                <tr key={a.id} className="hover:bg-slate-50">
                  <td className="py-2.5 px-3 whitespace-nowrap text-slate-500">{new Date(a.created_at).toLocaleString()}</td>
                  <td className="py-2.5 px-3 font-semibold text-slate-900">{a.actor_name} <span className="font-mono text-[10px] text-slate-500">({a.actor_role})</span></td>
                  <td className="py-2.5 px-3 font-mono text-blue-700">{a.action}</td>
                  <td className="py-2.5 px-3">{a.entity_type}</td>
                  <td className="py-2.5 px-3 text-slate-600">{a.reason || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {mode === 'health' && health && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {(health.services || []).map((svc) => (
              <div key={svc.name} className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-slate-900">{svc.name}</span>
                  <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold uppercase ${
                    svc.status === 'operational' || svc.status === 'configured'
                      ? 'bg-emerald-50 text-emerald-700'
                      : 'bg-amber-50 text-amber-700'
                  }`}>
                    {svc.status}
                  </span>
                </div>
                <p className="text-xs text-slate-600 mt-1">{svc.detail}{svc.latencyMs !== undefined ? ` • ${svc.latencyMs}ms` : ''}</p>
              </div>
            ))}
          </div>
          <div className="bg-white rounded-xl border border-slate-200 p-4 text-xs text-slate-700">
            Applied DB Migrations: <strong>{health.migrations?.totalApplied}</strong> • Latest: <code className="font-mono">{health.migrations?.latestMigration}</code> • Uptime: {health.uptimeSeconds}s
          </div>
        </div>
      )}
    </div>
  );
};

export default ControlCenterAnalyticsReportsPage;
