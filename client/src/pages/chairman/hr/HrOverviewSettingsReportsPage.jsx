import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Users, Building, DollarSign, Settings, Bell, BarChart3, FileCheck, Shield, Download, Clock, Calendar, AlertTriangle } from 'lucide-react';
import apiClient from '../../../api/client';
import { PageTransition } from '../../../components/common/PageTransition';
import { BarChart, PieChart } from '../../../components/charts';
import { useToast } from '../../../hooks';

const sanitizeCsvCell = (val) => {
  const s = String(val ?? '');
  return `"${(/^[=+\-@\t\r]/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`;
};

export default function HrOverviewSettingsReportsPage({ mode = 'overview' }) {
  const navigate = useNavigate();
  const toast = useToast();
  const [overview, setOverview] = useState(null);
  const [refs, setRefs] = useState({ departments: [], branches: [], designations: [] });
  const [filters, setFilters] = useState({ departmentId: '', branchId: '', employmentType: '', status: '' });
  const [logs, setLogs] = useState([]);
  const [settingsForm, setSettingsForm] = useState({
    chairman_approval_salary_threshold: 50000,
    contract_expiry_alert_days: 45,
    require_onboarding_before_login: true,
    block_self_approval: true,
    default_retirement_age: 60,
    show_employee_birthdays: false,
    probation_months_default: 6,
  });

  const loadAll = useCallback(async () => {
    try {
      const [ovRes, rfRes] = await Promise.all([
        apiClient.get('/hr/v2/overview', { params: filters }),
        apiClient.get('/hr/v2/reference-options'),
      ]);
      setOverview(ovRes.data?.data || null);
      const rf = rfRes.data?.data || {};
      setRefs({ departments: rf.departments || [], branches: rf.branches || [], designations: rf.designations || [] });
      if (rf.settings) {
        setSettingsForm((p) => ({ ...p, ...rf.settings }));
      }
      if (mode === 'activity') {
        const lRes = await apiClient.get('/hr/v2/activity-logs');
        setLogs(lRes.data?.data || []);
      }
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Failed to load HR executive overview');
    }
  }, [mode, filters, toast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    try {
      await apiClient.put('/hr/v2/settings', settingsForm);
      toast?.success('HR governance policy settings saved.');
      loadAll();
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Failed to update HR settings');
    }
  };

  const kpis = overview?.kpis || {};
  const byDept = overview?.by_department || [];
  const byBranch = overview?.by_branch || [];
  const upcomingBirthdays = overview?.upcoming_birthdays || [];

  const deptChartData = useMemo(
    () => byDept.slice(0, 8).map((d) => ({ label: String(d.department_name).slice(0, 14), count: Number(d.count || 0) })),
    [byDept]
  );

  const compositionPieData = useMemo(
    () =>
      [
        { label: 'Teaching Faculty', value: Number(kpis.teaching_faculty || 0), color: '#4F46E5' },
        { label: 'Non-Teaching Staff', value: Number(kpis.non_teaching_staff || 0), color: '#10B981' },
        { label: 'Admin & Mgmt', value: Number(kpis.admin_staff || 0), color: '#0EA5E9' },
      ].filter((x) => x.value > 0),
    [kpis.teaching_faculty, kpis.non_teaching_staff, kpis.admin_staff]
  );

  const exportStaffingCsv = () => {
    const rows = [
      ['Type', 'Unit Name', 'Headcount'],
      ...byDept.map((d) => ['Department', d.department_name, d.count]),
      ...byBranch.map((b) => ['Branch', b.branch_name, b.count]),
    ];
    const csv = rows.map((r) => r.map(sanitizeCsvCell).join(',')).join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }));
    a.download = `hr_staffing_summary_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
  };

  return (
    <PageTransition>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">
              {mode === 'settings' ? 'HR Governance, Approval & Contract Settings'
                : mode === 'reports' ? 'Institutional HR, Staffing & Payroll Reports'
                  : mode === 'notifications' ? 'HR Alerts, Contract Expiry & Clearance Notices'
                    : mode === 'activity' ? 'Human Resources Activity & Audit Trail'
                      : 'Human Resources & Staff Overview'}
            </h1>
            <p className="text-sm text-slate-600">
              Canonical workforce directory across teaching &amp; non-teaching staff, recruitment funnel, attendance, payroll disbursement &amp; exit clearance.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button onClick={exportStaffingCsv} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 text-sm font-medium hover:bg-slate-50">
              <Download className="w-4 h-4" /> Export CSV
            </button>
            <button onClick={() => navigate('/dashboard/chairman/hr/directory')} className="px-3 py-2 rounded-lg bg-indigo-600 text-white text-sm font-medium">
              Employee Directory ({kpis.total_employees ?? 0})
            </button>
            <button onClick={() => navigate('/dashboard/chairman/hr/documents')} className="px-3 py-2 rounded-lg bg-emerald-600 text-white text-sm font-medium">
              Payroll &amp; Salary
            </button>
          </div>
        </div>

        {/* Dynamic Filters */}
        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-sm">
          <select value={filters.departmentId} onChange={(e) => setFilters((p) => ({ ...p, departmentId: e.target.value }))} className="border rounded-lg px-3 py-2 bg-white">
            <option value="">All Departments</option>
            {refs.departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
          <select value={filters.branchId} onChange={(e) => setFilters((p) => ({ ...p, branchId: e.target.value }))} className="border rounded-lg px-3 py-2 bg-white">
            <option value="">All Branches</option>
            {refs.branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
          <select value={filters.employmentType} onChange={(e) => setFilters((p) => ({ ...p, employmentType: e.target.value }))} className="border rounded-lg px-3 py-2 bg-white">
            <option value="">All Employment Types</option>
            {['Permanent', 'Contract', 'Temporary', 'Visiting Faculty', 'Part-time', 'Probationary'].map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
          <select value={filters.status} onChange={(e) => setFilters((p) => ({ ...p, status: e.target.value }))} className="border rounded-lg px-3 py-2 bg-white">
            <option value="">All Employee Statuses</option>
            {['Active', 'Probation', 'On Leave', 'Inactive', 'Resigned', 'Retired', 'Terminated'].map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
            <div className="flex justify-between text-xs font-semibold text-slate-500 uppercase">
              <span>Workforce Strength</span><Users className="w-4 h-4 text-indigo-600" />
            </div>
            <div className="mt-2 text-2xl font-bold text-slate-900">{kpis.active_employees ?? 0} / {kpis.total_employees ?? 0}</div>
            <div className="text-xs text-slate-500 mt-1">{kpis.teaching_faculty ?? 0} Teaching · {kpis.non_teaching_staff ?? 0} Non-Teaching · {kpis.admin_staff ?? 0} Admin</div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
            <div className="flex justify-between text-xs font-semibold text-slate-500 uppercase">
              <span>Hiring &amp; Interviews</span><FileCheck className="w-4 h-4 text-emerald-600" />
            </div>
            <div className="mt-2 text-2xl font-bold text-slate-900">{kpis.active_applications ?? 0} Apps</div>
            <div className="text-xs text-slate-500 mt-1">{kpis.pending_interviews ?? 0} Upcoming Interviews · {kpis.open_vacancies ?? 0} Vacancies</div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
            <div className="flex justify-between text-xs font-semibold text-slate-500 uppercase">
              <span>Today&apos;s Attendance</span><Clock className="w-4 h-4 text-sky-600" />
            </div>
            <div className="mt-2 text-2xl font-bold text-slate-900">{kpis.today_faculty_present ?? 0} Present</div>
            <div className="text-xs text-slate-500 mt-1">{kpis.today_faculty_absent ?? 0} Absent · {kpis.today_late_arrivals ?? 0} Late · {kpis.pending_leave_requests ?? 0} Leave Reqs</div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
            <div className="flex justify-between text-xs font-semibold text-slate-500 uppercase">
              <span>Monthly Payroll</span><DollarSign className="w-4 h-4 text-emerald-600" />
            </div>
            <div className="mt-2 text-2xl font-bold text-slate-900">₹{Number(kpis.monthly_payroll_amount ?? kpis.total_payroll_paid ?? 0).toLocaleString()}</div>
            <div className="text-xs text-slate-500 mt-1 uppercase">{kpis.payroll_month || 'Latest'}: {kpis.payroll_status || 'none'} · {kpis.pending_salary_payments ?? 0} Pending</div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
            <div className="flex justify-between text-xs font-semibold text-slate-500 uppercase">
              <span>New / Inactive Staff</span><Calendar className="w-4 h-4 text-violet-600" />
            </div>
            <div className="mt-2 text-2xl font-bold text-slate-900">{kpis.new_employees ?? 0} New (30d)</div>
            <div className="text-xs text-slate-500 mt-1">{kpis.inactive_employees ?? 0} Inactive/Exited · {kpis.employees_on_leave ?? 0} On Leave</div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
            <div className="flex justify-between text-xs font-semibold text-slate-500 uppercase">
              <span>Contracts &amp; Exits</span><Shield className="w-4 h-4 text-amber-600" />
            </div>
            <div className="mt-2 text-2xl font-bold text-slate-900">{kpis.expiring_contracts ?? 0} Expiring</div>
            <div className="text-xs text-slate-500 mt-1">{kpis.pending_resignations ?? 0} Resignations · {kpis.pending_clearances ?? 0} Exit Checks</div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
            <div className="flex justify-between text-xs font-semibold text-slate-500 uppercase">
              <span>Workload Alerts</span><AlertTriangle className="w-4 h-4 text-rose-600" />
            </div>
            <div className="mt-2 text-2xl font-bold text-slate-900">{kpis.workload_alerts ?? 0}</div>
            <div className="text-xs text-slate-500 mt-1">Faculty exceeding max weekly periods</div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
            <div className="flex justify-between text-xs font-semibold text-slate-500 uppercase">
              <span>Total Payroll Paid</span><DollarSign className="w-4 h-4 text-sky-600" />
            </div>
            <div className="mt-2 text-2xl font-bold text-slate-900">₹{Number(kpis.total_payroll_paid ?? 0).toLocaleString()}</div>
            <div className="text-xs text-slate-500 mt-1">Verified cumulative disbursements</div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <BarChart
            title="Department Headcount Distribution"
            subtitle="Active workforce grouped by department"
            data={deptChartData}
            xAxisKey="label"
            series={[{ key: 'count', name: 'Staff', color: '#4F46E5' }]}
            height={240}
            empty={!deptChartData.length}
          />
          <PieChart
            title="Workforce Composition"
            subtitle="Teaching vs Non-Teaching vs Administration"
            data={compositionPieData}
            labelKey="label"
            dataKey="value"
            donut
            donutLabel="Total"
            donutValue={compositionPieData.reduce((s, x) => s + x.value, 0)}
            height={240}
            empty={!compositionPieData.length}
          />
        </div>

        {overview?.show_employee_birthdays && (
          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
            <h2 className="font-semibold text-slate-900 mb-3 flex items-center gap-2"><Calendar className="w-4 h-4 text-pink-600" /> Upcoming Employee Birthdays (Next 30 Days)</h2>
            {upcomingBirthdays.length ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-2 text-xs">
                {upcomingBirthdays.map((b) => (
                  <div key={b.employee_code} className="p-2.5 rounded-lg border bg-pink-50/50 border-pink-200">
                    <div className="font-bold text-slate-900">{b.full_name}</div>
                    <div className="text-slate-600">{b.department_name} · {b.birthday_label}</div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-500">No upcoming birthdays in the next 30 days.</p>
            )}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm overflow-x-auto">
            <h2 className="font-semibold text-slate-900 mb-3 flex items-center gap-2"><BarChart3 className="w-4 h-4 text-indigo-600" /> Department-Wise Staffing</h2>
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-xs uppercase text-slate-600">
                <tr><th className="py-2 px-3">Department</th><th className="py-2 px-3">Headcount</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {byDept.map((d, i) => <tr key={i}><td className="py-2 px-3 font-medium">{d.department_name}</td><td className="py-2 px-3">{d.count}</td></tr>)}
              </tbody>
            </table>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm overflow-x-auto">
            <h2 className="font-semibold text-slate-900 mb-3 flex items-center gap-2"><Building className="w-4 h-4 text-emerald-600" /> Branch-Wise Staffing</h2>
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-xs uppercase text-slate-600">
                <tr><th className="py-2 px-3">Branch</th><th className="py-2 px-3">Headcount</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {byBranch.map((b, i) => <tr key={i}><td className="py-2 px-3 font-medium">{b.branch_name}</td><td className="py-2 px-3">{b.count}</td></tr>)}
              </tbody>
            </table>
          </div>
        </div>

        {mode === 'reports' && (
          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm flex flex-wrap items-center justify-between gap-3">
            <div className="text-sm text-slate-700">
              <strong>Live Compliance & Workforce Print Export:</strong> Export active staff directory, department headcount, payroll disbursements & exit clearances.
            </div>
            <button onClick={() => window.print()} className="px-4 py-2 rounded-lg bg-slate-900 text-white text-sm font-medium">
              Print / Export PDF Report
            </button>
          </div>
        )}

        {mode === 'activity' && (
          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm overflow-x-auto">
            <h2 className="font-semibold text-slate-900 mb-3 flex items-center gap-2"><Bell className="w-4 h-4 text-indigo-600" /> HR Audit Ledger ({logs.length})</h2>
            <ul className="divide-y divide-slate-100 text-xs">
              {logs.map((l) => (
                <li key={l.id} className="py-2 flex flex-wrap justify-between gap-2">
                  <span><strong>{l.action}</strong> ({l.entity_type}) · {l.actor_email || l.actor_role || 'System'}</span>
                  <span className="text-slate-500">{String(l.created_at).slice(0, 19).replace('T', ' ')}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        <form onSubmit={handleSaveSettings} className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-4">
          <h2 className="font-semibold text-slate-900 flex items-center gap-2"><Settings className="w-5 h-5 text-indigo-600" /> Institutional HR & Payroll Controls</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
            <div>
              <label className="text-xs font-medium text-slate-600 block mb-1">Chairman Salary Approval Threshold (₹)</label>
              <input type="number" min="0" value={settingsForm.chairman_approval_salary_threshold} onChange={(e) => setSettingsForm({ ...settingsForm, chairman_approval_salary_threshold: e.target.value })} className="w-full border rounded-lg px-3 py-2" />
            </div>
            <div>
              <label className="text-xs font-medium text-slate-600 block mb-1">Contract Expiry Alert Window (Days)</label>
              <input type="number" min="1" max="180" value={settingsForm.contract_expiry_alert_days} onChange={(e) => setSettingsForm({ ...settingsForm, contract_expiry_alert_days: e.target.value })} className="w-full border rounded-lg px-3 py-2" />
            </div>
            <div>
              <label className="text-xs font-medium text-slate-600 block mb-1">Default Retirement Age (Years)</label>
              <input type="number" min="50" max="75" value={settingsForm.default_retirement_age} onChange={(e) => setSettingsForm({ ...settingsForm, default_retirement_age: e.target.value })} className="w-full border rounded-lg px-3 py-2" />
            </div>
            <div>
              <label className="text-xs font-medium text-slate-600 block mb-1">Default Probation Period (Months)</label>
              <input type="number" min="0" max="36" value={settingsForm.probation_months_default ?? 6} onChange={(e) => setSettingsForm({ ...settingsForm, probation_months_default: e.target.value })} className="w-full border rounded-lg px-3 py-2" />
            </div>
          </div>
          <div className="flex flex-wrap gap-5 text-sm">
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={Boolean(settingsForm.require_onboarding_before_login)} onChange={(e) => setSettingsForm({ ...settingsForm, require_onboarding_before_login: e.target.checked })} />
              Block Login Activation Until Required Onboarding Checks Pass
            </label>
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={Boolean(settingsForm.block_self_approval)} onChange={(e) => setSettingsForm({ ...settingsForm, block_self_approval: e.target.checked })} />
              Enforce Separation of Duties on Salary &amp; Revision Approvals
            </label>
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={Boolean(settingsForm.show_employee_birthdays)} onChange={(e) => setSettingsForm({ ...settingsForm, show_employee_birthdays: e.target.checked })} />
              Display Upcoming Employee Birthdays on HR Dashboard (Date Only, No Birth Year)
            </label>
          </div>
          <button type="submit" className="px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm font-semibold">Save HR Governance Rules</button>
        </form>
      </div>
    </PageTransition>
  );
}
