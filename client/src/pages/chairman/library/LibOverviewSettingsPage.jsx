import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { BookOpen, Users, Clock, DollarSign, Shield, CheckCircle2, AlertTriangle, Activity, Settings, FileText, Download, RefreshCw } from 'lucide-react';
import apiClient from '../../../api/client';
import { PageTransition } from '../../../components/common/PageTransition';
import { BarChart, PieChart } from '../../../components/charts';
import { useToast } from '../../../hooks';

const sanitizeCsvCell = (val) => {
  const s = String(val ?? '');
  return `"${(/^[=+\-@\t\r]/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`;
};

export default function LibOverviewSettingsPage({ mode = 'overview' }) {
  const navigate = useNavigate();
  const toast = useToast();
  const [overview, setOverview] = useState(null);
  const [refs, setRefs] = useState({ locations: [], policies: [], categories: [], branches: [], academic_years: [], settings: null });
  const [filters, setFilters] = useState({ academicYearId: '', branchId: '', categoryId: '', status: '' });
  const [logs, setLogs] = useState([]);
  const [settingsForm, setSettingsForm] = useState({
    parent_view_enabled: true,
    default_hold_hours: 48,
    auto_overdue_suspension_days: 30,
    fine_receipt_prefix: 'LIB-FIN',
    loan_number_prefix: 'LOAN',
    allow_faculty_reference_loan: true,
    allow_student_self_renewal: true,
    reading_room_max_hours: 4,
  });

  const loadData = useCallback(async () => {
    try {
      const [ovRes, refRes] = await Promise.all([
        apiClient.get('/library/v2/overview', { params: filters }),
        apiClient.get('/library/v2/reference-options'),
      ]);
      const ov = ovRes.data?.data || null;
      const rf = refRes.data?.data || {};
      setOverview(ov);
      setRefs(rf);
      if (rf.settings) {
        setSettingsForm((prev) => ({ ...prev, ...rf.settings }));
      }
      if (mode === 'activity' || mode === 'reports') {
        const lRes = await apiClient.get('/library/v2/activity-logs');
        setLogs(lRes.data?.data || []);
      }
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Failed to load library overview data');
    }
  }, [mode, filters, toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleOverdueScan = async () => {
    try {
      const res = await apiClient.post('/library/v2/circulation/overdue-scan');
      const d = res.data?.data || {};
      toast?.success(`Overdue scan finished: ${d.marked_overdue || 0} overdue, ${d.fines_created_or_updated || 0} fines synced.`);
      loadData();
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Overdue scan failed');
    }
  };

  const saveSettings = async (e) => {
    e.preventDefault();
    try {
      await apiClient.put('/library/v2/settings', settingsForm);
      toast?.success('Library policies & settings updated cleanly.');
      loadData();
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Could not update library settings');
    }
  };

  const kpis = overview?.kpis || {};

  const categoryChartData = useMemo(
    () => (overview?.category_distribution || []).map((c) => ({ label: String(c.category_name).slice(0, 14), copies: Number(c.copies_count || 0) })),
    [overview?.category_distribution]
  );

  const inventoryPieData = useMemo(
    () =>
      [
        { label: 'Available', value: Number(kpis.available_copies || 0), color: '#10B981' },
        { label: 'Issued', value: Number(kpis.issued_copies || 0), color: '#4F46E5' },
        { label: 'Reserved', value: Number(kpis.reserved_copies || 0), color: '#F59E0B' },
        { label: 'Lost', value: Number(kpis.lost_copies || 0), color: '#EF4444' },
        { label: 'Damaged', value: Number(kpis.damaged_copies || 0), color: '#64748B' },
      ].filter((x) => x.value > 0),
    [kpis.available_copies, kpis.issued_copies, kpis.reserved_copies, kpis.lost_copies, kpis.damaged_copies]
  );

  const exportOverviewCsv = () => {
    const loans = overview?.recent_loans || [];
    const rows = [
      ['Loan #', 'Book Title', 'Accession', 'Borrower', 'Member #', 'Category', 'Due Date', 'Status'],
      ...loans.map((l) => [
        l.loan_number, l.book_title, l.accession_number, l.borrower_name,
        l.member_number, l.member_category, String(l.due_date || '').slice(0, 10), l.status,
      ]),
    ];
    const csv = rows.map((r) => r.map(sanitizeCsvCell).join(',')).join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }));
    a.download = `library_circulation_report_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
  };

  return (
    <PageTransition>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">
              {mode === 'settings' ? 'Library Governance & Policy Settings'
                : mode === 'reports' ? 'Library Analytics & Circulation Reports'
                  : mode === 'activity' ? 'Library Operational Activity & Audit Trail'
                    : 'Library Management Overview'}
            </h1>
            <p className="text-sm text-slate-600">
              Live central & departmental library catalog, physical copy circulation, fines, reading room occupancy & audit ledger.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button onClick={exportOverviewCsv} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 text-sm font-medium hover:bg-slate-50">
              <Download className="w-4 h-4" /> Export CSV
            </button>
            <button onClick={() => navigate('/dashboard/chairman/library/issue')} className="px-3 py-2 rounded-lg bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700">
              Issue / Return Desk
            </button>
            <button onClick={handleOverdueScan} className="px-3 py-2 rounded-lg bg-amber-600 text-white text-sm font-medium hover:bg-amber-700">
              Run Overdue &amp; Fine Scan
            </button>
          </div>
        </div>

        {/* Dynamic Dashboard Filters */}
        {mode !== 'settings' && (
          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-sm">
            <select value={filters.academicYearId} onChange={(e) => setFilters((p) => ({ ...p, academicYearId: e.target.value }))} className="border rounded-lg px-3 py-2 bg-white">
              <option value="">All Academic Years</option>
              {(refs.academic_years || []).map((y) => <option key={y.id} value={y.id}>{y.name}</option>)}
            </select>
            <select value={filters.branchId} onChange={(e) => setFilters((p) => ({ ...p, branchId: e.target.value }))} className="border rounded-lg px-3 py-2 bg-white">
              <option value="">All Branches</option>
              {(refs.branches || []).map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
            <select value={filters.categoryId} onChange={(e) => setFilters((p) => ({ ...p, categoryId: e.target.value }))} className="border rounded-lg px-3 py-2 bg-white">
              <option value="">All Categories</option>
              {(refs.categories || []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
            <select value={filters.status} onChange={(e) => setFilters((p) => ({ ...p, status: e.target.value }))} className="border rounded-lg px-3 py-2 bg-white">
              <option value="">All Transaction Statuses</option>
              {['active', 'returned', 'overdue', 'lost', 'damaged'].map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
            <div className="flex items-center justify-between text-slate-500 text-xs font-semibold uppercase">
              <span>Catalog & Physical Copies</span>
              <BookOpen className="w-4 h-4 text-indigo-600" />
            </div>
            <div className="mt-2 text-2xl font-bold text-slate-900">{kpis.total_copies ?? 0}</div>
            <div className="text-xs text-slate-500 mt-1">
              {kpis.total_titles ?? 0} Titles · {kpis.available_copies ?? 0} Available · {kpis.issued_copies ?? 0} Issued
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
            <div className="flex items-center justify-between text-slate-500 text-xs font-semibold uppercase">
              <span>Active Memberships</span>
              <Users className="w-4 h-4 text-emerald-600" />
            </div>
            <div className="mt-2 text-2xl font-bold text-slate-900">{kpis.active_members ?? 0}</div>
            <div className="text-xs text-slate-500 mt-1">
              {kpis.student_members ?? 0} Students · {kpis.faculty_members ?? 0} Faculty
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
            <div className="flex items-center justify-between text-slate-500 text-xs font-semibold uppercase">
              <span>Circulation & Overdues</span>
              <Clock className="w-4 h-4 text-amber-600" />
            </div>
            <div className="mt-2 text-2xl font-bold text-slate-900">{kpis.active_loans ?? 0}</div>
            <div className="text-xs text-red-600 font-medium mt-1">
              {kpis.overdue_loans ?? 0} Overdue · {kpis.active_reservations ?? 0} Reservations Waiting
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
            <div className="flex items-center justify-between text-slate-500 text-xs font-semibold uppercase">
              <span>Fines &amp; Reading Room</span>
              <DollarSign className="w-4 h-4 text-purple-600" />
            </div>
            <div className="mt-2 text-2xl font-bold text-slate-900">₹{Number(kpis.pending_fines_amount || 0).toFixed(2)}</div>
            <div className="text-xs text-slate-500 mt-1">
              Collected: ₹{Number(kpis.collected_fines_amount || 0).toFixed(2)} · Seats Busy: {kpis.current_reading_room_occupancy ?? 0}/{kpis.total_reading_room_seats ?? 0}
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
            <div className="flex items-center justify-between text-slate-500 text-xs font-semibold uppercase">
              <span>Monthly Issues &amp; Returns</span>
              <RefreshCw className="w-4 h-4 text-sky-600" />
            </div>
            <div className="mt-2 text-2xl font-bold text-slate-900">{kpis.monthly_issues ?? 0} / {kpis.monthly_returns ?? 0}</div>
            <div className="text-xs text-slate-500 mt-1">Total Returned: {kpis.returned_loans ?? 0}</div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
            <div className="flex items-center justify-between text-slate-500 text-xs font-semibold uppercase">
              <span>Reserved, Lost &amp; Damaged</span>
              <Shield className="w-4 h-4 text-rose-600" />
            </div>
            <div className="mt-2 text-2xl font-bold text-slate-900">{kpis.reserved_copies ?? 0} Reserved</div>
            <div className="text-xs text-slate-500 mt-1">{kpis.lost_copies ?? 0} Lost · {kpis.damaged_copies ?? 0} Damaged</div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
            <div className="flex items-center justify-between text-slate-500 text-xs font-semibold uppercase">
              <span>Digital Library &amp; Visits</span>
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            </div>
            <div className="mt-2 text-2xl font-bold text-slate-900">{kpis.digital_resources_count ?? 0} E-Resources</div>
            <div className="text-xs text-slate-500 mt-1">{kpis.visits_today ?? 0} Reading Room Visits Today</div>
          </div>
        </div>

        {(mode === 'overview' || mode === 'reports') && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <BarChart
              title="Copies by Book Category"
              subtitle="Live physical copies across catalogue taxonomies"
              data={categoryChartData}
              xAxisKey="label"
              series={[{ key: 'copies', name: 'Copies', color: '#4F46E5' }]}
              height={240}
              empty={!categoryChartData.length}
            />
            <PieChart
              title="Physical Inventory Status Breakdown"
              subtitle="Available, issued, reserved, lost & damaged copies"
              data={inventoryPieData}
              labelKey="label"
              dataKey="value"
              donut
              donutLabel="Copies"
              donutValue={inventoryPieData.reduce((s, x) => s + x.value, 0)}
              height={240}
              empty={!inventoryPieData.length}
            />
          </div>
        )}

        {(mode === 'overview' || mode === 'reports') && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
              <h2 className="text-base font-semibold text-slate-900 mb-3 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-600" /> Overdue Circulation Alerts
              </h2>
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="bg-slate-50 text-slate-600 text-xs uppercase">
                    <tr>
                      <th className="py-2 px-3">Book / Accession</th>
                      <th className="py-2 px-3">Borrower</th>
                      <th className="py-2 px-3">Due Date</th>
                      <th className="py-2 px-3">Overdue</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(overview?.overdue_alerts || []).map((row) => (
                      <tr key={row.id}>
                        <td className="py-2 px-3 font-medium text-slate-900">{row.book_title} <span className="text-xs text-slate-500">({row.accession_number})</span></td>
                        <td className="py-2 px-3 text-slate-700">{row.borrower_name} ({row.member_number})</td>
                        <td className="py-2 px-3 text-slate-600">{String(row.due_date || '').slice(0, 10)}</td>
                        <td className="py-2 px-3"><span className="px-2 py-0.5 rounded-full bg-red-100 text-red-700 text-xs font-semibold">{row.overdue_days}d</span></td>
                      </tr>
                    ))}
                    {!(overview?.overdue_alerts || []).length && (
                      <tr><td colSpan={4} className="py-6 text-center text-slate-500">Zero overdue books right now.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
              <h2 className="text-base font-semibold text-slate-900 mb-3 flex items-center gap-2">
                <FileText className="w-4 h-4 text-indigo-600" /> Category Distribution & Most Borrowed Titles
              </h2>
              <div className="space-y-3">
                {(overview?.category_distribution || []).map((c) => (
                  <div key={c.category_name} className="flex items-center justify-between text-sm bg-slate-50 px-3 py-2 rounded-lg">
                    <span className="font-medium text-slate-800">{c.category_name}</span>
                    <span className="text-slate-600">{c.titles_count} titles · {c.copies_count} physical copies</span>
                  </div>
                ))}
                {!(overview?.category_distribution || []).length && (
                  <div className="py-6 text-center text-slate-500 text-sm">No book categories populated yet.</div>
                )}
              </div>
            </div>
            <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm lg:col-span-2">
              <h2 className="text-base font-semibold text-slate-900 mb-3 flex items-center gap-2">
                <Clock className="w-4 h-4 text-indigo-600" /> Recent Library Transactions ({(overview?.recent_loans || []).length})
              </h2>
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="bg-slate-50 text-slate-600 text-xs uppercase">
                    <tr>
                      <th className="py-2 px-3">Loan #</th>
                      <th className="py-2 px-3">Book / Accession</th>
                      <th className="py-2 px-3">Borrower</th>
                      <th className="py-2 px-3">Due Date</th>
                      <th className="py-2 px-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(overview?.recent_loans || []).map((l) => (
                      <tr key={l.id}>
                        <td className="py-2 px-3 font-mono text-xs">{l.loan_number}</td>
                        <td className="py-2 px-3 font-medium text-slate-900">{l.book_title} <span className="text-xs text-slate-500">({l.accession_number})</span></td>
                        <td className="py-2 px-3 text-slate-700">{l.borrower_name} ({l.member_category})</td>
                        <td className="py-2 px-3 text-slate-600">{String(l.due_date || '').slice(0, 10)}</td>
                        <td className="py-2 px-3"><span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 text-xs font-semibold uppercase">{l.status}</span></td>
                      </tr>
                    ))}
                    {!(overview?.recent_loans || []).length && (
                      <tr><td colSpan={5} className="py-6 text-center text-slate-500">No recent library transactions match the selected filters.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {mode === 'settings' && (
          <form onSubmit={saveSettings} className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm space-y-4">
            <h2 className="text-lg font-semibold text-slate-900 flex items-center gap-2">
              <Settings className="w-5 h-5 text-indigo-600" /> Institutional Library Policy Controls
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <label className="block text-sm">
                <span className="font-medium text-slate-700">Reservation Hold Window (Hours)</span>
                <input type="number" className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" value={settingsForm.default_hold_hours}
                  onChange={(e) => setSettingsForm((p) => ({ ...p, default_hold_hours: Number(e.target.value) }))} />
              </label>
              <label className="block text-sm">
                <span className="font-medium text-slate-700">Auto-Suspend Overdue After (Days)</span>
                <input type="number" className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" value={settingsForm.auto_overdue_suspension_days}
                  onChange={(e) => setSettingsForm((p) => ({ ...p, auto_overdue_suspension_days: Number(e.target.value) }))} />
              </label>
              <label className="block text-sm">
                <span className="font-medium text-slate-700">Max Reading Room Session (Hours)</span>
                <input type="number" className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" value={settingsForm.reading_room_max_hours}
                  onChange={(e) => setSettingsForm((p) => ({ ...p, reading_room_max_hours: Number(e.target.value) }))} />
              </label>
            </div>
            <div className="flex flex-wrap gap-6 pt-2">
              <label className="flex items-center gap-2 text-sm text-slate-700">
                <input type="checkbox" checked={Boolean(settingsForm.parent_view_enabled)}
                  onChange={(e) => setSettingsForm((p) => ({ ...p, parent_view_enabled: e.target.checked }))} />
                Enable Parent Portal Library & Fine Visibility
              </label>
              <label className="flex items-center gap-2 text-sm text-slate-700">
                <input type="checkbox" checked={Boolean(settingsForm.allow_faculty_reference_loan)}
                  onChange={(e) => setSettingsForm((p) => ({ ...p, allow_faculty_reference_loan: e.target.checked }))} />
                Allow Faculty Reference-Book Borrowing
              </label>
              <label className="flex items-center gap-2 text-sm text-slate-700">
                <input type="checkbox" checked={Boolean(settingsForm.allow_student_self_renewal)}
                  onChange={(e) => setSettingsForm((p) => ({ ...p, allow_student_self_renewal: e.target.checked }))} />
                Allow Student Self-Service Loan Renewal
              </label>
            </div>
            <button type="submit" className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700">
              Save Library Settings
            </button>
          </form>
        )}

        {(mode === 'activity' || mode === 'overview') && (
          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
            <h2 className="text-base font-semibold text-slate-900 mb-3 flex items-center gap-2">
              <Activity className="w-4 h-4 text-emerald-600" /> Recent Library Audit & Transaction History
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 text-slate-600 text-xs uppercase">
                  <tr>
                    <th className="py-2 px-3">Timestamp</th>
                    <th className="py-2 px-3">Action</th>
                    <th className="py-2 px-3">Entity</th>
                    <th className="py-2 px-3">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(mode === 'activity' ? logs : (overview?.recent_activity || [])).map((l) => (
                    <tr key={l.id}>
                      <td className="py-2 px-3 text-slate-500 text-xs">{String(l.created_at || '').replace('T', ' ').slice(0, 19)}</td>
                      <td className="py-2 px-3 font-medium text-slate-800">{l.action}</td>
                      <td className="py-2 px-3 text-slate-600">{l.entity_type}</td>
                      <td className="py-2 px-3 text-xs text-slate-500">{JSON.stringify(l.details || {}).slice(0, 110)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm lg:col-span-2">
              <h2 className="text-base font-semibold text-slate-900 mb-3 flex items-center gap-2">
                <Clock className="w-4 h-4 text-indigo-600" /> Recent Library Transactions ({(overview?.recent_loans || []).length})
              </h2>
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="bg-slate-50 text-slate-600 text-xs uppercase">
                    <tr>
                      <th className="py-2 px-3">Loan #</th>
                      <th className="py-2 px-3">Book / Accession</th>
                      <th className="py-2 px-3">Borrower</th>
                      <th className="py-2 px-3">Due Date</th>
                      <th className="py-2 px-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(overview?.recent_loans || []).map((l) => (
                      <tr key={l.id}>
                        <td className="py-2 px-3 font-mono text-xs">{l.loan_number}</td>
                        <td className="py-2 px-3 font-medium text-slate-900">{l.book_title} <span className="text-xs text-slate-500">({l.accession_number})</span></td>
                        <td className="py-2 px-3 text-slate-700">{l.borrower_name} ({l.member_category})</td>
                        <td className="py-2 px-3 text-slate-600">{String(l.due_date || '').slice(0, 10)}</td>
                        <td className="py-2 px-3"><span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 text-xs font-semibold uppercase">{l.status}</span></td>
                      </tr>
                    ))}
                    {!(overview?.recent_loans || []).length && (
                      <tr><td colSpan={5} className="py-6 text-center text-slate-500">No recent library transactions match the selected filters.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </div>
    </PageTransition>
  );
}
