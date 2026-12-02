import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Award,
  BookMarked,
  Building2,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  DollarSign,
  FolderOpen,
  GraduationCap,
  Layers,
  RefreshCw,
  Settings,
  Shield,
  Sliders,
  Truck,
  Users,
  Wallet,
} from 'lucide-react';
import apiClient from '../../../api/client';
import { useAuth } from '../../../context/AuthContext';
import { ChairmanHeader, ToastBanner } from '../../chairman/ChairmanShared';

const DATE_PRESETS = [
  { id: 'today', label: 'Today' },
  { id: 'yesterday', label: 'Yesterday' },
  { id: 'this_week', label: 'This Week' },
  { id: 'this_month', label: 'This Month' },
  { id: 'current_academic_year', label: 'Current Academic Year' },
  { id: 'previous_academic_year', label: 'Previous Academic Year' },
  { id: 'custom', label: 'Custom Range' },
];

const fmtINR = (val) => `₹${Number(val || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
const fmtPct = (val) => (val === null || val === undefined ? 'No data available' : `${val}%`);

export const ControlCenterOverviewPage = ({ forcedKey = null }) => {
  const { user } = useAuth();
  const roleKey = (forcedKey || user?.role || 'chairman').toLowerCase();

  const [preset, setPreset] = useState('current_academic_year');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [branchId, setBranchId] = useState('');
  const [branches, setBranches] = useState([]);
  const [data, setData] = useState(null);
  const [prefs, setPrefs] = useState(null);
  const [showCustomizer, setShowCustomizer] = useState(false);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState(null);

  const loadDashboard = useCallback(
    async (bypassCache = false) => {
      setLoading(true);
      try {
        const params = { preset, ...(branchId ? { branchId } : {}), ...(bypassCache ? { bypassCache: '1' } : {}) };
        if (preset === 'custom' && startDate && endDate) {
          params.startDate = startDate;
          params.endDate = endDate;
        }
        const [dashRes, prefRes, brRes] = await Promise.allSettled([
          apiClient.get(`/control-center/dashboard/${encodeURIComponent(roleKey)}`, { params }),
          apiClient.get(`/control-center/preferences/${encodeURIComponent(roleKey)}`),
          apiClient.get('/public/branches'),
        ]);
        if (dashRes.status === 'fulfilled' && dashRes.value?.data) {
          setData(dashRes.value.data);
        } else if (dashRes.status === 'rejected') {
          setNotice({ type: 'error', message: dashRes.reason?.message || 'Access denied or failed to load dashboard' });
        }
        if (prefRes.status === 'fulfilled' && prefRes.value?.data) {
          setPrefs(prefRes.value.data);
        }
        if (brRes.status === 'fulfilled' && Array.isArray(brRes.value?.data)) {
          setBranches(brRes.value.data);
        }
      } finally {
        setLoading(false);
      }
    },
    [roleKey, preset, branchId, startDate, endDate]
  );

  useEffect(() => {
    loadDashboard(false);
  }, [loadDashboard]);

  const toggleWidget = (w) => {
    if (!prefs) return;
    const current = prefs.widgetsLayout || [];
    const next = current.includes(w) ? current.filter((x) => x !== w) : [...current, w];
    setPrefs({ ...prefs, widgetsLayout: next });
  };

  const savePrefs = async () => {
    try {
      await apiClient.put(`/control-center/preferences/${encodeURIComponent(roleKey)}`, {
        widgetsLayout: prefs.widgetsLayout,
        defaultDatePreset: preset,
      });
      setNotice({ type: 'success', message: 'Dashboard widget preferences saved.' });
      setShowCustomizer(false);
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Unable to save preferences' });
    }
  };

  const kpis = data?.kpis || {};
  const visibleWidgets = new Set(prefs?.widgetsLayout?.length ? prefs.widgetsLayout : prefs?.allowedWidgets || []);
  const showWidget = (key) => visibleWidgets.size === 0 || visibleWidgets.has(key);

  const TITLE_MAP = {
    chairman: 'Chairman Executive Control Center',
    principal: 'Principal Operational Control Center',
    accountant: 'Accountant Financial Control Center',
    academic_coordinator: 'Academic Coordinator Hub',
    department_head: 'Department Head Dashboard',
    hr_admin: 'HR Administrator Control Center',
    admission_staff: 'Admission Administrator Hub',
    librarian: 'Librarian Operations Center',
    inventory_admin: 'Inventory & Asset Control Center',
    transport_admin: 'Transport Fleet Control Center',
    faculty: 'Faculty Academic Control Hub',
  };

  const metricCards = Object.entries(kpis).map(([key, value]) => {
    const label = key
      .replace(/([A-Z])/g, ' $1')
      .replace(/^./, (c) => c.toUpperCase());
    let formatted = value;
    if (key.toLowerCase().includes('pct')) formatted = fmtPct(value);
    else if (
      key.toLowerCase().includes('fee') ||
      key.toLowerCase().includes('collection') ||
      key.toLowerCase().includes('expense') ||
      key.toLowerCase().includes('revenue') ||
      key.toLowerCase().includes('surplus') ||
      key.toLowerCase().includes('concession') ||
      key.toLowerCase().includes('balance') ||
      key.toLowerCase().includes('fines')
    ) {
      formatted = key.toLowerCase().includes('count') ? value : fmtINR(value);
    }
    return { key, label, value: formatted };
  });

  return (
    <div className="space-y-6">
      <ChairmanHeader
        title={TITLE_MAP[roleKey] || 'College Administration Control Center'}
        subtitle={data?.period?.label ? `Reporting Window: ${data.period.label} • Freshness: ${new Date(data.generatedAt).toLocaleTimeString()}` : 'Real-time database-backed institutional intelligence'}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => loadDashboard(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
            </button>
            <button
              type="button"
              onClick={() => setShowCustomizer((p) => !p)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Sliders className="w-3.5 h-3.5" /> Customize
            </button>
            <Link
              to="/admin/control-center/reports"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
            >
              Executive Reports <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        }
      />

      {notice && <ToastBanner notice={notice} onDismiss={() => setNotice(null)} />}

      {/* Date Range & Branch Filters Bar */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs flex flex-wrap items-center gap-3">
        <div className="flex flex-wrap gap-1.5">
          {DATE_PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setPreset(p.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                preset === p.id ? 'bg-slate-900 text-white border-slate-900' : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>

        {preset === 'custom' && (
          <div className="flex items-center gap-2">
            <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-300" />
            <span className="text-xs text-slate-500">to</span>
            <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-300" />
          </div>
        )}

        {branches.length > 0 && roleKey !== 'librarian' && roleKey !== 'transport_admin' && (
          <select
            value={branchId}
            onChange={(e) => setBranchId(e.target.value)}
            className="ml-auto px-3 py-1.5 text-xs rounded-lg border border-slate-300 bg-white font-medium"
          >
            <option value="">All Branches</option>
            {branches.map((b) => (
              <option key={b.id} value={b.id}>{b.code} — {b.name}</option>
            ))}
          </select>
        )}
      </div>

      {/* Widget Customizer Drawer */}
      {showCustomizer && prefs && (
        <div className="bg-blue-50/70 rounded-2xl border border-blue-200 p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900">Customize Permitted Dashboard Widgets</h3>
            <button type="button" onClick={savePrefs} className="px-4 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold">
              Save Preferences
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            {(prefs.allowedWidgets || []).map((w) => {
              const active = (prefs.widgetsLayout || []).includes(w);
              return (
                <button
                  key={w}
                  type="button"
                  onClick={() => toggleWidget(w)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border ${
                    active ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-slate-700 border-slate-300'
                  }`}
                >
                  {active ? '✓ ' : '+ '}{w.replace(/_/g, ' ')}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Primary KPI Grid */}
      {loading && !data ? (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
          {[1, 2, 3, 4, 5].map((i) => <div key={i} className="h-24 bg-slate-200/70 rounded-xl animate-pulse" />)}
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
          {metricCards.map((m) => (
            <div key={m.key} className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs hover:border-blue-300 transition-colors">
              <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide truncate">{m.label}</div>
              <div className="text-xl sm:text-2xl font-extrabold text-slate-900 mt-1.5 truncate">{m.value}</div>
            </div>
          ))}
        </div>
      )}

      {/* Role Quick Action Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: 'Approval Center', to: '/admin/control-center/approvals', icon: ClipboardCheck, count: data?.approvalsSummary?.totalPending },
          { label: 'Alerts & Exceptions', to: '/admin/control-center/alerts', icon: AlertTriangle, count: data?.alertsSummary?.totalOpen },
          { label: 'Interactive Analytics', to: '/admin/control-center/analytics', icon: Activity },
          { label: 'Executive Reports', to: '/admin/control-center/reports', icon: FolderOpen },
        ].map((q) => {
          const Icon = q.icon;
          return (
            <Link key={q.to} to={q.to} className="bg-white rounded-xl border border-slate-200 p-4 flex items-center justify-between hover:border-blue-400 transition-colors">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
                  <Icon className="w-4 h-4" />
                </div>
                <span className="text-xs font-bold text-slate-900">{q.label}</span>
              </div>
              {q.count !== undefined && (
                <span className="px-2 py-0.5 rounded-full bg-slate-900 text-white text-[11px] font-bold">{q.count}</span>
              )}
            </Link>
          );
        })}
      </div>

      {/* Branch & Section Strength Breakdown (Chairman / Principal / Academic Coordinator) */}
      {data?.strength?.branchWise?.length > 0 && showWidget('branch_performance') && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
            <h3 className="text-sm font-bold text-slate-900 mb-3 flex items-center gap-2">
              <Layers className="w-4 h-4 text-blue-600" /> Branch-Wise Enrollment vs Intake Capacity
            </h3>
            <div className="space-y-3">
              {data.strength.branchWise.map((b) => {
                const cap = Math.max(1, Number(b.seat_capacity || 120));
                const pct = Math.min(100, Math.round((Number(b.student_count || 0) / cap) * 100));
                return (
                  <div key={b.id} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-slate-900">{b.code} — {b.name}</span>
                      <span className="font-mono text-slate-600">{b.student_count} / {b.seat_capacity} ({pct}%)</span>
                    </div>
                    <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                      <div className="h-full bg-blue-600 rounded-full" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
            <h3 className="text-sm font-bold text-slate-900 mb-3 flex items-center gap-2">
              <GraduationCap className="w-4 h-4 text-emerald-600" /> Year-Wise & Top Section Strength
            </h3>
            <div className="grid grid-cols-2 gap-3 mb-4">
              {(data.strength.yearWise || []).map((y) => (
                <div key={y.id} className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-xs text-slate-500 font-semibold">{y.name}</div>
                  <div className="text-xl font-extrabold text-slate-900 mt-0.5">{y.student_count}</div>
                </div>
              ))}
            </div>
            <div className="divide-y divide-slate-100 max-h-48 overflow-y-auto">
              {(data.strength.sectionWise || []).slice(0, 8).map((s) => (
                <div key={s.id} className="py-2 flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-800">{s.branch_code} • {s.year_name} • Sec {s.section_name}</span>
                  <span className="font-mono font-bold text-slate-700">{s.student_count} students</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Financial Position & Collection Channels (Chairman / Accountant) */}
      {data?.finance?.fees && showWidget('financial_position') && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Wallet className="w-4 h-4 text-emerald-600" /> Financial Position & Payment Mode Breakdown
            </h3>
            <span className="text-xs text-slate-500">Matches Student Fee Ledger & Approved Expenses</span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200">
              <div className="text-xs text-emerald-800 font-semibold">Verified Fee Collections</div>
              <div className="text-lg font-extrabold text-emerald-900 mt-1">{fmtINR(data.finance.fees.periodCollected)}</div>
            </div>
            <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200">
              <div className="text-xs text-amber-800 font-semibold">Outstanding Dues</div>
              <div className="text-lg font-extrabold text-amber-900 mt-1">{fmtINR(data.finance.fees.outstandingDue)}</div>
            </div>
            <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200">
              <div className="text-xs text-rose-800 font-semibold">Approved Expenses</div>
              <div className="text-lg font-extrabold text-rose-900 mt-1">{fmtINR(data.finance.expenses?.periodApprovedExpenses)}</div>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
              <div className="text-xs text-slate-600 font-semibold">Cash Register Balance</div>
              <div className="text-lg font-extrabold text-slate-900 mt-1">{fmtINR(data.finance.fees.cashRegisterBalance)}</div>
            </div>
          </div>
        </div>
      )}

      {/* Recent Audit Activity (Chairman / Principal) */}
      {data?.recentActivity?.length > 0 && showWidget('recent_audit') && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Shield className="w-4 h-4 text-blue-600" /> Recent Administrative Audit Events
            </h3>
            <Link to="/admin/control-center/audit" className="text-xs font-semibold text-blue-600 hover:underline">
              Full Audit Explorer →
            </Link>
          </div>
          <div className="divide-y divide-slate-100">
            {data.recentActivity.slice(0, 8).map((log) => (
              <div key={log.id} className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-xs">
                <div>
                  <span className="font-bold text-slate-900">{log.actor_name}</span>{' '}
                  <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 font-mono text-[10px]">{log.actor_role}</span>{' '}
                  <span className="text-slate-700">{log.action} on {log.entity_type}</span>
                </div>
                <span className="text-slate-400">{new Date(log.created_at).toLocaleString()}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default ControlCenterOverviewPage;
