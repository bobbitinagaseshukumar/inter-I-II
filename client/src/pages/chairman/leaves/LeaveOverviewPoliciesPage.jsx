import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { BarChart3, Shield, Plus, Layers, Wallet, CheckCircle2 } from 'lucide-react';
import apiClient from '../../../api/client';
import { PageTransition } from '../../../components/common/PageTransition';
import { useToast } from '../../../hooks';

export default function LeaveOverviewPoliciesPage({ mode = 'overview' }) {
  const navigate = useNavigate();
  const toast = useToast();
  const [refs, setRefs] = useState({ academicYears: [], branches: [], departments: [], leaveTypes: [], policies: [], policyVersions: [], faculty: [] });
  const [overview, setOverview] = useState(null);
  const [balances, setBalances] = useState({ accounts: [], transactions: [] });
  const [filters, setFilters] = useState({ academicYearId: '', branchId: '', departmentId: '', startDate: '', endDate: '' });
  const [loading, setLoading] = useState(true);

  const [typeForm, setTypeForm] = useState({
    code: '',
    name: '',
    description: '',
    applicablePersonTypes: ['student', 'faculty', 'staff'],
    isPaid: true,
    maxDaysPerYear: 12,
    advanceNoticeDays: 0,
    requiresDocument: false,
    deductsBalance: true,
    approvalWorkflow: 'PRINCIPAL_APPROVAL',
  });

  const [polForm, setPolForm] = useState({
    personType: 'student',
    policyName: 'Standard Student Leave Policy',
    maxLeaveDays: 20,
    advanceNoticeDays: 0,
    requireParentApproval: false,
    medicalCertAfterDays: 3,
    allowHalfDay: true,
    allowCarryForward: false,
    maxCarryForwardDays: 0,
    excludeHolidaysFromCount: true,
    preventOverlappingRequests: true,
    annualEntitlementDays: 12,
    changeReason: '',
  });

  const [balForm, setBalForm] = useState({
    personType: 'faculty',
    facultyId: '',
    leaveTypeId: '',
    transactionType: 'OPENING',
    daysDelta: 12,
    reason: 'Annual academic entitlement credit',
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const rRes = await apiClient.get('/leaves/v2/reference-options');
      const rData = rRes.data?.data || {};
      setRefs(rData);
      if (!balForm.facultyId && rData.faculty?.[0]?.id) {
        setBalForm((p) => ({ ...p, facultyId: p.facultyId || rData.faculty[0].id, leaveTypeId: p.leaveTypeId || rData.leaveTypes?.[0]?.id || '' }));
      }
      if (mode === 'overview') {
        const ovRes = await apiClient.get('/leaves/v2/overview', {
          params: {
            academicYearId: filters.academicYearId || undefined,
            branchId: filters.branchId || undefined,
            departmentId: filters.departmentId || undefined,
            startDate: filters.startDate || undefined,
            endDate: filters.endDate || undefined,
          },
        });
        setOverview(ovRes.data?.data || null);
      } else if (mode === 'balances') {
        const bRes = await apiClient.get('/leaves/v2/balances');
        setBalances(bRes.data?.data || { accounts: [], transactions: [] });
      }
    } catch {
      toast.error('Failed to load leave configuration');
    } finally {
      setLoading(false);
    }
  }, [mode, filters, balForm.facultyId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const saveLeaveType = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/leaves/v2/types', typeForm);
      toast.success('Configurable leave type saved cleanly');
      setTypeForm((p) => ({ ...p, code: '', name: '', description: '' }));
      loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not save leave type');
    }
  };

  const savePolicyVersion = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/leaves/v2/policies', polForm);
      toast.success('New versioned policy published (historical records preserved)');
      setPolForm((p) => ({ ...p, changeReason: '' }));
      loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to save policy version');
    }
  };

  const adjustBalance = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/leaves/v2/balances/adjust', balForm);
      toast.success('Leave balance ledger updated cleanly');
      loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to update balance');
    }
  };

  const c = overview?.cards || {};
  const ch = overview?.charts || {};
  const kpiCards = [
    { label: 'Total Leave Requests', value: c.total_requests ?? 0, to: '/dashboard/chairman/leaves/approvals' },
    { label: "Today's Requests", value: c.todays_requests ?? 0, to: '/dashboard/chairman/leaves/pending' },
    { label: 'Pending Approvals', value: c.pending_approvals ?? 0, to: '/dashboard/chairman/leaves/approvals' },
    { label: 'Approved Leaves', value: c.approved_leaves ?? 0, to: '/dashboard/chairman/leaves/approved' },
    { label: 'Rejected Leaves', value: c.rejected_leaves ?? 0, to: '/dashboard/chairman/leaves/rejected' },
    { label: 'Students On Leave Today', value: c.students_on_leave_today ?? 0, to: '/dashboard/chairman/leaves/students' },
    { label: 'Faculty On Leave Today', value: c.faculty_on_leave_today ?? 0, to: '/dashboard/chairman/leaves/faculty' },
    { label: 'Staff On Leave Today', value: c.staff_on_leave_today ?? 0, to: '/dashboard/chairman/leaves/staff' },
    { label: 'Emergency Requests', value: c.emergency_requests ?? 0, to: '/dashboard/chairman/leaves/emergency' },
    { label: 'Pending OD Requests', value: c.pending_od_requests ?? 0, to: '/dashboard/chairman/leaves/od' },
    { label: 'Pending Permissions', value: c.pending_permission_requests ?? 0, to: '/dashboard/chairman/leaves/student-permissions' },
    { label: 'Upcoming Holidays', value: c.upcoming_holidays ?? 0, to: '/dashboard/chairman/leaves/holidays' },
  ];

  const titles = {
    overview: 'Leave, Permission, On-Duty & Holiday Command Center',
    types: 'Configurable Leave Types Management',
    policies: 'Versioned Leave Policy Configuration',
    balances: 'Employee Transaction-Based Leave Balance Ledger',
  };

  return (
    <PageTransition>
      <div className="space-y-6">
        <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-blue-600">Leave & Permission Governance</span>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 mt-0.5">{titles[mode]}</h1>
          </div>
          <button onClick={() => navigate('/dashboard/chairman/leaves/approvals')} className="px-4 py-2 text-xs font-semibold rounded-xl bg-blue-600 hover:bg-blue-700 text-white">
            Open Approval Queue
          </button>
        </div>

        {mode === 'overview' && (
          <>
            <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-2xs grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
              <select value={filters.academicYearId} onChange={(e) => setFilters((p) => ({ ...p, academicYearId: e.target.value }))} className="px-3 py-2 border border-slate-200 rounded-xl bg-white">
                <option value="">All Academic Years</option>
                {refs.academicYears?.map((y) => <option key={y.id} value={y.id}>{y.name}</option>)}
              </select>
              <select value={filters.branchId} onChange={(e) => setFilters((p) => ({ ...p, branchId: e.target.value }))} className="px-3 py-2 border border-slate-200 rounded-xl bg-white">
                <option value="">All Branches</option>
                {refs.branches?.map((b) => <option key={b.id} value={b.id}>{b.code} — {b.name}</option>)}
              </select>
              <select value={filters.departmentId} onChange={(e) => setFilters((p) => ({ ...p, departmentId: e.target.value }))} className="px-3 py-2 border border-slate-200 rounded-xl bg-white">
                <option value="">All Departments</option>
                {refs.departments?.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
              </select>
              <input type="date" value={filters.startDate} onChange={(e) => setFilters((p) => ({ ...p, startDate: e.target.value }))} className="px-3 py-2 border border-slate-200 rounded-xl" />
              <input type="date" value={filters.endDate} onChange={(e) => setFilters((p) => ({ ...p, endDate: e.target.value }))} className="px-3 py-2 border border-slate-200 rounded-xl" />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-3.5">
              {kpiCards.map((k) => (
                <button key={k.label} onClick={() => navigate(k.to)} className="text-left bg-white border border-slate-200 hover:border-blue-400 rounded-2xl p-4 shadow-2xs">
                  <div className="text-[11px] font-semibold text-slate-500">{k.label}</div>
                  <div className="text-2xl font-bold text-slate-900 mt-1.5">{k.value}</div>
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-2.5 text-xs">
                <h2 className="text-sm font-bold text-slate-900">Branch-Wise Student Leaves</h2>
                {(ch.branchDistribution || []).map((b) => (
                  <div key={b.branch_code} className="flex justify-between py-1.5 border-b border-slate-100">
                    <span className="font-semibold text-slate-700">{b.branch_code} — {b.branch_name}</span>
                    <span className="font-bold text-blue-700">{b.count} request(s)</span>
                  </div>
                ))}
              </div>
              <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-2.5 text-xs">
                <h2 className="text-sm font-bold text-slate-900">Department-Wise Faculty & Staff Leaves</h2>
                {(ch.departmentDistribution || []).map((d) => (
                  <div key={d.department_name} className="flex justify-between py-1.5 border-b border-slate-100">
                    <span className="font-semibold text-slate-700">{d.department_name}</span>
                    <span className="font-bold text-indigo-700">{d.count} request(s)</span>
                  </div>
                ))}
              </div>
            </div>
          </>
        )}

        {mode === 'types' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <form onSubmit={saveLeaveType} className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-3 text-xs">
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5"><Plus className="w-4 h-4 text-blue-600" /> Configure Leave Type</h2>
              <input value={typeForm.code} onChange={(e) => setTypeForm((p) => ({ ...p, code: e.target.value }))} placeholder="Code (e.g. CL, SL, MED)" className="w-full px-3 py-2 border border-slate-200 rounded-xl" required />
              <input value={typeForm.name} onChange={(e) => setTypeForm((p) => ({ ...p, name: e.target.value }))} placeholder="Display Name" className="w-full px-3 py-2 border border-slate-200 rounded-xl" required />
              <div className="grid grid-cols-2 gap-2">
                <input type="number" value={typeForm.maxDaysPerYear} onChange={(e) => setTypeForm((p) => ({ ...p, maxDaysPerYear: e.target.value }))} placeholder="Max Days/Yr" className="px-3 py-2 border border-slate-200 rounded-xl" />
                <input type="number" value={typeForm.advanceNoticeDays} onChange={(e) => setTypeForm((p) => ({ ...p, advanceNoticeDays: e.target.value }))} placeholder="Notice Days" className="px-3 py-2 border border-slate-200 rounded-xl" />
              </div>
              <label className="flex items-center gap-2"><input type="checkbox" checked={typeForm.isPaid} onChange={(e) => setTypeForm((p) => ({ ...p, isPaid: e.target.checked }))} /> Paid Leave Category</label>
              <label className="flex items-center gap-2"><input type="checkbox" checked={typeForm.deductsBalance} onChange={(e) => setTypeForm((p) => ({ ...p, deductsBalance: e.target.checked }))} /> Deducts Employee Leave Balance</label>
              <label className="flex items-center gap-2"><input type="checkbox" checked={typeForm.requiresDocument} onChange={(e) => setTypeForm((p) => ({ ...p, requiresDocument: e.target.checked }))} /> Requires Supporting Document</label>
              <button type="submit" className="w-full py-2.5 rounded-xl bg-blue-600 text-white font-semibold">Save Leave Type</button>
            </form>

            <div className="lg:col-span-2 bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] text-slate-500 uppercase">
                    <th className="py-2 pr-3">Code / Name</th>
                    <th className="py-2 pr-3">Applicable To</th>
                    <th className="py-2 pr-3">Max/Yr & Rules</th>
                    <th className="py-2">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {(refs.leaveTypes || []).map((lt) => (
                    <tr key={lt.id} className="border-b border-slate-100">
                      <td className="py-2.5 pr-3 font-semibold">{lt.code} — {lt.name}</td>
                      <td className="py-2.5 pr-3">{(lt.applicable_person_types || []).join(', ')}</td>
                      <td className="py-2.5 pr-3">{lt.max_days_per_year}d/yr • {lt.is_paid ? 'Paid' : 'Unpaid'} • {lt.deducts_balance ? 'Deducts Bal' : 'No Bal Deduction'}</td>
                      <td className="py-2.5"><span className={`px-2 py-0.5 rounded-full font-bold ${lt.is_active ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>{lt.is_active ? 'Active' : 'Inactive'}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {mode === 'policies' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <form onSubmit={savePolicyVersion} className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-3 text-xs">
              <h2 className="text-sm font-bold text-slate-900">Publish New Policy Version</h2>
              <select value={polForm.personType} onChange={(e) => setPolForm((p) => ({ ...p, personType: e.target.value }))} className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white">
                <option value="student">Student Policy</option>
                <option value="faculty">Faculty Policy</option>
                <option value="staff">Non-Teaching Staff Policy</option>
              </select>
              <div className="grid grid-cols-2 gap-2">
                <div><label className="font-semibold">Max Leave Days</label><input type="number" value={polForm.maxLeaveDays} onChange={(e) => setPolForm((p) => ({ ...p, maxLeaveDays: e.target.value }))} className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl" /></div>
                <div><label className="font-semibold">Med Cert After (Days)</label><input type="number" value={polForm.medicalCertAfterDays} onChange={(e) => setPolForm((p) => ({ ...p, medicalCertAfterDays: e.target.value }))} className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl" /></div>
              </div>
              <label className="flex items-center gap-2"><input type="checkbox" checked={polForm.excludeHolidaysFromCount} onChange={(e) => setPolForm((p) => ({ ...p, excludeHolidaysFromCount: e.target.checked }))} /> Exclude published holidays from leave day count</label>
              <label className="flex items-center gap-2"><input type="checkbox" checked={polForm.preventOverlappingRequests} onChange={(e) => setPolForm((p) => ({ ...p, preventOverlappingRequests: e.target.checked }))} /> Block overlapping leave requests</label>
              <label className="flex items-center gap-2"><input type="checkbox" checked={polForm.allowCarryForward} onChange={(e) => setPolForm((p) => ({ ...p, allowCarryForward: e.target.checked }))} /> Allow annual carry-forward</label>
              <input value={polForm.changeReason} onChange={(e) => setPolForm((p) => ({ ...p, changeReason: e.target.value }))} placeholder="Mandatory reason for new policy version..." className="w-full px-3 py-2 border border-slate-200 rounded-xl" required />
              <button type="submit" className="w-full py-2.5 rounded-xl bg-blue-600 text-white font-semibold">Save Policy Version</button>
            </form>

            <div className="lg:col-span-2 bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs overflow-x-auto space-y-3">
              <h2 className="text-sm font-bold text-slate-900">Historical Policy Versions (Never Overwrites Past Approved Leave)</h2>
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] text-slate-500 uppercase">
                    <th className="py-2 pr-3">Target / Ver</th>
                    <th className="py-2 pr-3">Max / Med Cert</th>
                    <th className="py-2 pr-3">Changed By</th>
                    <th className="py-2">Reason</th>
                  </tr>
                </thead>
                <tbody>
                  {(refs.policyVersions || []).map((v) => (
                    <tr key={v.id} className="border-b border-slate-100">
                      <td className="py-2 pr-3 font-semibold uppercase">{v.person_type} • v{v.version_number}</td>
                      <td className="py-2 pr-3">{v.max_leave_days}d • Cert &gt; {v.medical_cert_after_days}d</td>
                      <td className="py-2 pr-3">{v.changed_by_email}</td>
                      <td className="py-2">{v.change_reason || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {mode === 'balances' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <form onSubmit={adjustBalance} className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-3 text-xs">
              <h2 className="text-sm font-bold text-slate-900">Record Balance Opening / Accrual / Adjustment</h2>
              <select value={balForm.facultyId} onChange={(e) => setBalForm((p) => ({ ...p, facultyId: e.target.value }))} className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white" required>
                <option value="">Select Faculty Member...</option>
                {refs.faculty?.map((f) => <option key={f.id} value={f.id}>{f.full_name} ({f.employee_code})</option>)}
              </select>
              <select value={balForm.leaveTypeId} onChange={(e) => setBalForm((p) => ({ ...p, leaveTypeId: e.target.value }))} className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white" required>
                <option value="">Select Leave Type...</option>
                {refs.leaveTypes?.filter((lt) => lt.deducts_balance).map((lt) => <option key={lt.id} value={lt.id}>{lt.code} — {lt.name}</option>)}
              </select>
              <div className="grid grid-cols-2 gap-2">
                <select value={balForm.transactionType} onChange={(e) => setBalForm((p) => ({ ...p, transactionType: e.target.value }))} className="px-3 py-2 border border-slate-200 rounded-xl bg-white">
                  <option value="OPENING">Opening Credit</option>
                  <option value="ACCRUAL">Accrual</option>
                  <option value="ADJUSTMENT">Authorized Adjustment</option>
                  <option value="CARRY_FORWARD">Carry Forward</option>
                </select>
                <input type="number" step="0.5" value={balForm.daysDelta} onChange={(e) => setBalForm((p) => ({ ...p, daysDelta: e.target.value }))} className="px-3 py-2 border border-slate-200 rounded-xl" required />
              </div>
              <input value={balForm.reason} onChange={(e) => setBalForm((p) => ({ ...p, reason: e.target.value }))} placeholder="Ledger transaction reason..." className="w-full px-3 py-2 border border-slate-200 rounded-xl" required />
              <button type="submit" className="w-full py-2.5 rounded-xl bg-blue-600 text-white font-semibold">Post Balance Transaction</button>
            </form>

            <div className="lg:col-span-2 bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs overflow-x-auto space-y-4">
              <h2 className="text-sm font-bold text-slate-900">Employee Leave Balance Accounts ({balances.accounts?.length || 0})</h2>
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] text-slate-500 uppercase">
                    <th className="py-2 pr-3">Employee / Type</th>
                    <th className="py-2 pr-3">Opening + Accrued</th>
                    <th className="py-2 pr-3">Used</th>
                    <th className="py-2">Available</th>
                  </tr>
                </thead>
                <tbody>
                  {(balances.accounts || []).map((a) => (
                    <tr key={a.id} className="border-b border-slate-100">
                      <td className="py-2 pr-3 font-semibold">{a.faculty_name || a.staff_email} • {a.leave_code}</td>
                      <td className="py-2 pr-3">{Number(a.opening_balance) + Number(a.accrued_days) + Number(a.carry_forward_days)}d</td>
                      <td className="py-2 pr-3 text-rose-700">{a.used_days}d</td>
                      <td className="py-2 font-bold text-emerald-700">{a.available_balance}d</td>
                    </tr>
                  ))}
                  {!balances.accounts?.length && <tr><td colSpan={4} className="py-6 text-center text-slate-400">No employee leave balance accounts initialized yet.</td></tr>}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </PageTransition>
  );
}
