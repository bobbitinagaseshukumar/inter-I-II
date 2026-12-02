import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Users, Building, DollarSign, Settings, Bell, BarChart3, FileCheck, Shield } from 'lucide-react';
import apiClient from '../../../api/client';
import { PageTransition } from '../../../components/common/PageTransition';
import { useToast } from '../../../hooks';

export default function HrOverviewSettingsReportsPage({ mode = 'overview' }) {
  const navigate = useNavigate();
  const toast = useToast();
  const [overview, setOverview] = useState(null);
  const [logs, setLogs] = useState([]);
  const [settingsForm, setSettingsForm] = useState({
    chairman_approval_salary_threshold: 50000,
    contract_expiry_alert_days: 45,
    require_onboarding_before_login: true,
    block_self_approval: true,
    default_retirement_age: 60,
  });

  const loadAll = useCallback(async () => {
    try {
      const [ovRes, rfRes] = await Promise.all([
        apiClient.get('/hr/v2/overview'),
        apiClient.get('/hr/v2/reference-options'),
      ]);
      setOverview(ovRes.data?.data || null);
      if (rfRes.data?.data?.settings) {
        setSettingsForm((p) => ({ ...p, ...rfRes.data.data.settings }));
      }
      if (mode === 'activity') {
        const lRes = await apiClient.get('/hr/v2/activity-logs');
        setLogs(lRes.data?.data || []);
      }
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Failed to load HR executive overview');
    }
  }, [mode, toast]);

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
              Canonical workforce directory across teaching & non-teaching staff, recruitment funnel, payroll disbursement & exit clearance.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button onClick={() => navigate('/dashboard/chairman/hr/directory')} className="px-3 py-2 rounded-lg bg-indigo-600 text-white text-sm font-medium">
              Employee Directory ({kpis.total_employees ?? 0})
            </button>
            <button onClick={() => navigate('/dashboard/chairman/hr/payroll')} className="px-3 py-2 rounded-lg bg-emerald-600 text-white text-sm font-medium">
              Payroll & Salary
            </button>
          </div>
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
              <span>Hiring & Approvals</span><FileCheck className="w-4 h-4 text-emerald-600" />
            </div>
            <div className="mt-2 text-2xl font-bold text-slate-900">{kpis.open_vacancies ?? 0} Vacancies</div>
            <div className="text-xs text-slate-500 mt-1">{kpis.active_applications ?? 0} Applicants · {kpis.pending_approvals ?? 0} Staffing Reqs</div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
            <div className="flex justify-between text-xs font-semibold text-slate-500 uppercase">
              <span>Contracts & Exits</span><Shield className="w-4 h-4 text-amber-600" />
            </div>
            <div className="mt-2 text-2xl font-bold text-slate-900">{kpis.expiring_contracts ?? 0} Expiring</div>
            <div className="text-xs text-slate-500 mt-1">{kpis.pending_resignations ?? 0} Resignations · {kpis.pending_clearances ?? 0} Exit Checks</div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
            <div className="flex justify-between text-xs font-semibold text-slate-500 uppercase">
              <span>Verified Payroll Paid</span><DollarSign className="w-4 h-4 text-sky-600" />
            </div>
            <div className="mt-2 text-2xl font-bold text-slate-900">₹{Number(kpis.total_payroll_paid ?? 0).toLocaleString()}</div>
            <div className="text-xs text-slate-500 mt-1">{kpis.employees_on_leave ?? 0} Staff Currently On Leave</div>
          </div>
        </div>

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
          </div>
          <div className="flex flex-wrap gap-5 text-sm">
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={Boolean(settingsForm.require_onboarding_before_login)} onChange={(e) => setSettingsForm({ ...settingsForm, require_onboarding_before_login: e.target.checked })} />
              Block Login Activation Until Required Onboarding Checks Pass
            </label>
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={Boolean(settingsForm.block_self_approval)} onChange={(e) => setSettingsForm({ ...settingsForm, block_self_approval: e.target.checked })} />
              Enforce Separation of Duties on Salary & Revision Approvals
            </label>
          </div>
          <button type="submit" className="px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm font-semibold">Save HR Governance Rules</button>
        </form>
      </div>
    </PageTransition>
  );
}
