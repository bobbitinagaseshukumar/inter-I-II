import React, { useState, useEffect, useCallback } from 'react';
import { DollarSign, CreditCard, FileCheck, Lock } from 'lucide-react';
import apiClient from '../../../api/client';
import { PageTransition } from '../../../components/common/PageTransition';
import { useToast } from '../../../hooks';

export default function HrDocsAccountsTransfersSalaryPage({ mode = 'payroll' }) {
  const toast = useToast();
  const [refs, setRefs] = useState({ departments: [], branches: [], roles: [] });
  const [employees, setEmployees] = useState([]);
  const [tpData, setTpData] = useState({ transfers: [], promotions: [] });
  const [spData, setSpData] = useState({ salary_versions: [], revisions: [], payroll_runs: [] });

  const [trfForm, setTrfForm] = useState({ employee_id: '', to_department_id: '', to_branch_id: '', reason: '' });
  const [prmForm, setPrmForm] = useState({ employee_id: '', to_designation_title: 'Senior Lecturer', to_grade: 'ACAD-2', reason: '' });
  const [salForm, setSalForm] = useState({ employee_id: '', salary_grade: 'Standard', basic_pay: 35000, hra: 10000, da: 5000, ta: 0, special_allowance: 0, pf_deduction: 2500, professional_tax: 200, other_deductions: 0 });
  const [selectedPayslip, setSelectedPayslip] = useState(null);
  const [revForm, setRevForm] = useState({ employee_id: '', revision_type: 'annual', proposed_basic: 42000, proposed_hra: 12000, proposed_da: 6000, reason: '' });
  const [payMonth, setPayMonth] = useState(new Date().toISOString().slice(0, 7));
  const [accForm, setAccForm] = useState({ employee_id: '', action: 'link_or_create', role_name: 'admin_staff', password: '' });
  const [docForm, setDocForm] = useState({ employee_id: '', document_category: 'Identity Documents', document_title: '' });

  const loadAll = useCallback(async () => {
    try {
      const [rfRes, emRes, tpRes, spRes] = await Promise.all([
        apiClient.get('/hr/v2/reference-options'),
        apiClient.get('/hr/v2/employees'),
        apiClient.get('/hr/v2/transfers-promotions'),
        apiClient.get('/hr/v2/salary-payroll'),
      ]);
      const rf = rfRes.data?.data || { departments: [], branches: [], roles: [] };
      const em = emRes.data?.data || [];
      setRefs(rf);
      setEmployees(em);
      setTpData(tpRes.data?.data || { transfers: [], promotions: [] });
      setSpData(spRes.data?.data || { salary_versions: [], revisions: [], payroll_runs: [] });
      const firstEmp = em[0]?.id || '';
      setTrfForm((p) => ({ ...p, employee_id: p.employee_id || firstEmp, to_department_id: p.to_department_id || rf.departments?.[0]?.id || '', to_branch_id: p.to_branch_id || rf.branches?.[0]?.id || '' }));
      setPrmForm((p) => ({ ...p, employee_id: p.employee_id || firstEmp }));
      setSalForm((p) => ({ ...p, employee_id: p.employee_id || firstEmp }));
      setRevForm((p) => ({ ...p, employee_id: p.employee_id || firstEmp }));
      setAccForm((p) => ({ ...p, employee_id: p.employee_id || firstEmp }));
      setDocForm((p) => ({ ...p, employee_id: p.employee_id || firstEmp }));
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Could not load HR lifecycle & payroll records');
    }
  }, [toast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const submitTransfer = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/hr/v2/transfers', { ...trfForm, to_department_id: trfForm.to_department_id || null, to_branch_id: trfForm.to_branch_id || null });
      toast?.success('Transfer request submitted.');
      setTrfForm((p) => ({ ...p, reason: '' }));
      loadAll();
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Transfer failed');
    }
  };

  const decideTransfer = async (id, status) => {
    try {
      await apiClient.patch(`/hr/v2/transfers/${id}/decision`, { status });
      toast?.success(`Transfer ${status} (prior history preserved).`);
      loadAll();
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Transfer decision failed');
    }
  };

  const submitPromotion = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/hr/v2/promotions', prmForm);
      toast?.success('Promotion forwarded for executive approval.');
      setPrmForm((p) => ({ ...p, reason: '' }));
      loadAll();
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Promotion request failed');
    }
  };

  const decidePromotion = async (id, status) => {
    try {
      await apiClient.patch(`/hr/v2/promotions/${id}/decision`, { status });
      toast?.success(`Promotion ${status} (designation updated without auto salary change).`);
      loadAll();
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Promotion decision failed');
    }
  };

  const submitSalary = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/hr/v2/salary-versions', salForm);
      toast?.success('Effective-dated confidential salary structure created.');
      loadAll();
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Could not save salary version');
    }
  };

  const submitRevision = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/hr/v2/salary-revisions', revForm);
      toast?.success('Salary revision queued for threshold approval.');
      setRevForm((p) => ({ ...p, reason: '' }));
      loadAll();
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Salary revision request failed');
    }
  };

  const decideRevision = async (revId, status) => {
    try {
      await apiClient.patch(`/hr/v2/salary-revisions/${revId}/decision`, { status });
      toast?.success(`Salary revision ${status}.`);
      loadAll();
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Revision approval blocked');
    }
  };

  const preparePayroll = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/hr/v2/payroll/prepare', { payroll_month: payMonth });
      toast?.success(`Payroll batch prepared for ${payMonth}.`);
      loadAll();
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Payroll preparation blocked');
    }
  };

  const processPayroll = async (runId, action) => {
    try {
      await apiClient.post(`/hr/v2/payroll/${runId}/process`, { action, payment_mode: 'bank_transfer' });
      toast?.success(`Payroll ${action} completed cleanly.`);
      loadAll();
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Payroll processing blocked');
    }
  };

  const manageAccount = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post(`/hr/v2/employees/${accForm.employee_id}/account`, {
        action: accForm.action,
        role_name: accForm.role_name,
        ...(accForm.password ? { password: accForm.password } : {}),
      });
      toast?.success('Employee login account updated (RBAC independent from designation).');
      setAccForm((p) => ({ ...p, password: '' }));
      loadAll();
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Account operation blocked');
    }
  };

  const uploadDocRecord = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/hr/v2/employee-records', {
        employee_id: docForm.employee_id,
        kind: 'document',
        payload: { document_category: docForm.document_category, document_title: docForm.document_title },
      });
      toast?.success('Protected employee document stored for HR verification.');
      setDocForm((p) => ({ ...p, document_title: '' }));
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Document upload failed');
    }
  };

  return (
    <PageTransition>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <DollarSign className="w-6 h-6 text-indigo-600" />
            Documents, Login Accounts, Transfers, Promotions, Salary & Payroll ({mode})
          </h1>
          <p className="text-sm text-slate-600">
            RBAC-safe accounts, history-preserving transfers & promotions, confidential salary versions & canonical Expense-linked Payroll disbursement.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <form onSubmit={submitSalary} className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3">
            <h2 className="font-semibold text-slate-900 flex items-center gap-2"><Lock className="w-4 h-4 text-indigo-600" /> Define Salary Structure Version</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-sm">
              <select required value={salForm.employee_id} onChange={(e) => setSalForm({ ...salForm, employee_id: e.target.value })} className="border rounded px-2 py-1.5 sm:col-span-2">
                {employees.map((e) => <option key={e.id} value={e.id}>{e.employee_code} - {e.full_name}</option>)}
              </select>
              <input placeholder="Grade" value={salForm.salary_grade} onChange={(e) => setSalForm({ ...salForm, salary_grade: e.target.value })} className="border rounded px-2 py-1.5" />
              <label className="text-[11px] text-slate-500">Basic ₹<input type="number" min="0" value={salForm.basic_pay} onChange={(e) => setSalForm({ ...salForm, basic_pay: e.target.value })} className="w-full border rounded px-2 py-1 text-sm text-slate-900" /></label>
              <label className="text-[11px] text-slate-500">HRA ₹<input type="number" min="0" value={salForm.hra} onChange={(e) => setSalForm({ ...salForm, hra: e.target.value })} className="w-full border rounded px-2 py-1 text-sm text-slate-900" /></label>
              <label className="text-[11px] text-slate-500">DA ₹<input type="number" min="0" value={salForm.da} onChange={(e) => setSalForm({ ...salForm, da: e.target.value })} className="w-full border rounded px-2 py-1 text-sm text-slate-900" /></label>
              <label className="text-[11px] text-slate-500">TA ₹<input type="number" min="0" value={salForm.ta} onChange={(e) => setSalForm({ ...salForm, ta: e.target.value })} className="w-full border rounded px-2 py-1 text-sm text-slate-900" /></label>
              <label className="text-[11px] text-slate-500">Special Allow ₹<input type="number" min="0" value={salForm.special_allowance} onChange={(e) => setSalForm({ ...salForm, special_allowance: e.target.value })} className="w-full border rounded px-2 py-1 text-sm text-slate-900" /></label>
              <label className="text-[11px] text-slate-500">PF Ded ₹<input type="number" min="0" value={salForm.pf_deduction} onChange={(e) => setSalForm({ ...salForm, pf_deduction: e.target.value })} className="w-full border rounded px-2 py-1 text-sm text-slate-900" /></label>
              <label className="text-[11px] text-slate-500">Prof Tax ₹<input type="number" min="0" value={salForm.professional_tax} onChange={(e) => setSalForm({ ...salForm, professional_tax: e.target.value })} className="w-full border rounded px-2 py-1 text-sm text-slate-900" /></label>
              <label className="text-[11px] text-slate-500">Other Ded ₹<input type="number" min="0" value={salForm.other_deductions} onChange={(e) => setSalForm({ ...salForm, other_deductions: e.target.value })} className="w-full border rounded px-2 py-1 text-sm text-slate-900" /></label>
              <div className="flex items-end text-xs font-bold text-emerald-700 pb-1.5">
                Est. Net: ₹{Math.max(0, Number(salForm.basic_pay || 0) + Number(salForm.hra || 0) + Number(salForm.da || 0) + Number(salForm.ta || 0) + Number(salForm.special_allowance || 0) - Number(salForm.pf_deduction || 0) - Number(salForm.professional_tax || 0) - Number(salForm.other_deductions || 0)).toLocaleString()}
              </div>
            </div>
            <button type="submit" className="px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm font-medium">Create Salary Version</button>
          </form>

          <form onSubmit={preparePayroll} className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3">
            <h2 className="font-semibold text-slate-900 flex items-center gap-2"><CreditCard className="w-4 h-4 text-emerald-600" /> Monthly Payroll Batch (Expense-Integrated)</h2>
            <div className="flex flex-wrap gap-3 items-center text-sm">
              <input type="month" required value={payMonth} onChange={(e) => setPayMonth(e.target.value)} className="border rounded-lg px-3 py-2" />
              <button type="submit" className="px-4 py-2 bg-emerald-600 text-white rounded-lg font-medium">Prepare Payroll Draft</button>
            </div>
            <div className="space-y-2 text-xs pt-2 max-h-60 overflow-y-auto">
              {spData.payroll_runs.map((run) => (
                <div key={run.id} className="p-2.5 border rounded-lg flex flex-wrap justify-between items-center gap-2 bg-slate-50">
                  <div>
                    <strong>{run.payroll_month}</strong> · {run.total_employees} Staff · Net ₹{Number(run.total_net || 0).toLocaleString()} · <span className="font-semibold uppercase">{run.status}</span>
                    {run.expense_request_number ? ` · Exp: ${run.expense_request_number}` : ''}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {run.status === 'draft' && <button type="button" onClick={() => processPayroll(run.id, 'review')} className="px-2 py-1 bg-sky-600 text-white rounded">Mark Reviewed</button>}
                    {['draft', 'reviewed'].includes(run.status) && <button type="button" onClick={() => processPayroll(run.id, 'approve')} className="px-2.5 py-1 bg-indigo-600 text-white rounded">Chairman Approve</button>}
                    {run.status === 'approved' && <button type="button" onClick={() => processPayroll(run.id, 'pay')} className="px-2.5 py-1 bg-emerald-600 text-white rounded">Disburse &amp; Generate Payslips</button>}
                  </div>
                </div>
              ))}
            </div>
          </form>

          <form onSubmit={submitRevision} className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3">
            <h2 className="font-semibold text-slate-900">Request Salary Revision</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-sm">
              <select required value={revForm.employee_id} onChange={(e) => setRevForm({ ...revForm, employee_id: e.target.value })} className="border rounded px-2 py-1.5 sm:col-span-2">
                {employees.map((e) => <option key={e.id} value={e.id}>{e.employee_code} - {e.full_name}</option>)}
              </select>
              <select value={revForm.revision_type} onChange={(e) => setRevForm({ ...revForm, revision_type: e.target.value })} className="border rounded px-2 py-1.5">
                <option value="annual">Annual</option>
                <option value="promotion">Promotion</option>
                <option value="performance">Performance</option>
                <option value="special">Special</option>
              </select>
              <input type="number" placeholder="Proposed Basic ₹" value={revForm.proposed_basic} onChange={(e) => setRevForm({ ...revForm, proposed_basic: e.target.value })} className="border rounded px-2 py-1.5" />
              <input required placeholder="Revision Justification" value={revForm.reason} onChange={(e) => setRevForm({ ...revForm, reason: e.target.value })} className="border rounded px-2 py-1.5 sm:col-span-2" />
            </div>
            <button type="submit" className="px-4 py-1.5 bg-sky-600 text-white rounded text-sm font-medium">Submit Revision</button>
            <div className="text-xs space-y-1 pt-1">
              {spData.revisions.map((r) => (
                <div key={r.id} className="flex justify-between items-center border-b py-1">
                  <span>{r.full_name} ({r.revision_type}) Basic ₹{r.proposed_basic} · {r.status}</span>
                  {r.status === 'pending' && <button type="button" onClick={() => decideRevision(r.id, 'approved')} className="px-2 py-0.5 bg-emerald-600 text-white rounded">Approve Revision</button>}
                </div>
              ))}
            </div>
          </form>

          <div className="space-y-4">
            <form onSubmit={submitTransfer} className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm space-y-2 text-sm">
              <h2 className="font-semibold text-slate-900">Inter-Department / Branch Transfer</h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <select required value={trfForm.employee_id} onChange={(e) => setTrfForm({ ...trfForm, employee_id: e.target.value })} className="border rounded px-2 py-1.5">
                  {employees.map((e) => <option key={e.id} value={e.id}>{e.full_name}</option>)}
                </select>
                <select value={trfForm.to_department_id} onChange={(e) => setTrfForm({ ...trfForm, to_department_id: e.target.value })} className="border rounded px-2 py-1.5">
                  {refs.departments?.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                </select>
                <input required placeholder="Reason" value={trfForm.reason} onChange={(e) => setTrfForm({ ...trfForm, reason: e.target.value })} className="border rounded px-2 py-1.5" />
              </div>
              <button type="submit" className="px-3 py-1.5 bg-slate-800 text-white rounded text-xs font-medium">Request Transfer</button>
              {tpData.transfers.map((t) => (
                <div key={t.id} className="text-xs flex justify-between border-t pt-1">
                  <span>{t.transfer_number}: {t.full_name} ({t.status})</span>
                  {t.status === 'pending' && <button type="button" onClick={() => decideTransfer(t.id, 'approved')} className="px-2 py-0.5 bg-indigo-600 text-white rounded">Approve</button>}
                </div>
              ))}
            </form>

            <form onSubmit={submitPromotion} className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm space-y-2 text-sm">
              <h2 className="font-semibold text-slate-900">Employee Promotion Request</h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <select required value={prmForm.employee_id} onChange={(e) => setPrmForm({ ...prmForm, employee_id: e.target.value })} className="border rounded px-2 py-1.5">
                  {employees.map((e) => <option key={e.id} value={e.id}>{e.full_name}</option>)}
                </select>
                <input required placeholder="Proposed Designation" value={prmForm.to_designation_title} onChange={(e) => setPrmForm({ ...prmForm, to_designation_title: e.target.value })} className="border rounded px-2 py-1.5" />
                <input required placeholder="Reason" value={prmForm.reason} onChange={(e) => setPrmForm({ ...prmForm, reason: e.target.value })} className="border rounded px-2 py-1.5" />
              </div>
              <button type="submit" className="px-3 py-1.5 bg-amber-600 text-white rounded text-xs font-medium">Request Promotion</button>
              {tpData.promotions.map((p) => (
                <div key={p.id} className="text-xs flex justify-between border-t pt-1">
                  <span>{p.promotion_number}: {p.full_name} &rarr; {p.to_designation_title} ({p.status})</span>
                  {p.status === 'pending' && <button type="button" onClick={() => decidePromotion(p.id, 'approved')} className="px-2 py-0.5 bg-emerald-600 text-white rounded">Approve</button>}
                </div>
              ))}
            </form>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <form onSubmit={manageAccount} className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3 text-sm">
            <h2 className="font-semibold text-slate-900 flex items-center gap-2"><FileCheck className="w-4 h-4 text-indigo-600" /> Login Account & RBAC Role Control</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <select required value={accForm.employee_id} onChange={(e) => setAccForm({ ...accForm, employee_id: e.target.value })} className="border rounded px-2 py-1.5">
                {employees.map((e) => <option key={e.id} value={e.id}>{e.full_name}</option>)}
              </select>
              <select value={accForm.action} onChange={(e) => setAccForm({ ...accForm, action: e.target.value })} className="border rounded px-2 py-1.5">
                <option value="link_or_create">Link / Create Login</option>
                <option value="activate">Activate Account</option>
                <option value="suspend">Suspend Account</option>
                <option value="assign_role">Assign RBAC Role</option>
                <option value="reset_password">Reset Password</option>
              </select>
              <select value={accForm.role_name} onChange={(e) => setAccForm({ ...accForm, role_name: e.target.value })} className="border rounded px-2 py-1.5">
                {refs.roles?.map((r) => <option key={r.id} value={r.name}>{r.name}</option>)}
              </select>
            </div>
            <button type="submit" className="px-4 py-1.5 bg-slate-900 text-white rounded text-xs font-medium">Apply Account Policy</button>
          </form>

          <form onSubmit={uploadDocRecord} className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3 text-sm">
            <h2 className="font-semibold text-slate-900">Employee Documents & Verification</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <select required value={docForm.employee_id} onChange={(e) => setDocForm({ ...docForm, employee_id: e.target.value })} className="border rounded px-2 py-1.5">
                {employees.map((e) => <option key={e.id} value={e.id}>{e.full_name}</option>)}
              </select>
              <input placeholder="Category" value={docForm.document_category} onChange={(e) => setDocForm({ ...docForm, document_category: e.target.value })} className="border rounded px-2 py-1.5" />
              <input required placeholder="Document Title" value={docForm.document_title} onChange={(e) => setDocForm({ ...docForm, document_title: e.target.value })} className="border rounded px-2 py-1.5" />
            </div>
            <button type="submit" className="px-4 py-1.5 bg-indigo-600 text-white rounded text-xs font-medium">Store Private HR Document</button>
          </form>
        </div>

        {/* Salary Slips & Payment History */}
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm overflow-x-auto space-y-3">
          <h2 className="font-semibold text-slate-900">Salary Slips &amp; Payment History</h2>
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 uppercase text-slate-600">
              <tr>
                <th className="py-2 px-2">Month</th>
                <th className="py-2 px-2">Payslip #</th>
                <th className="py-2 px-2">Employee</th>
                <th className="py-2 px-2">Gross</th>
                <th className="py-2 px-2">Deductions</th>
                <th className="py-2 px-2">Net Payable</th>
                <th className="py-2 px-2">Status</th>
                <th className="py-2 px-2">Slip</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(spData.payroll_runs || []).flatMap((r) => (Array.isArray(r.items) ? r.items : [])).slice(0, 100).map((it) => (
                <tr key={it.id || it.payslip_number}>
                  <td className="py-2 px-2 font-medium">{it.payroll_month}</td>
                  <td className="py-2 px-2 font-mono">{it.payslip_number}</td>
                  <td className="py-2 px-2">{it.full_name || it.employee_code || '—'}</td>
                  <td className="py-2 px-2">₹{Number(it.gross_amount || 0).toLocaleString()}</td>
                  <td className="py-2 px-2">₹{Number(it.deductions_amount || 0).toLocaleString()}</td>
                  <td className="py-2 px-2 font-semibold text-emerald-700">₹{Number(it.net_payable || 0).toLocaleString()}</td>
                  <td className="py-2 px-2 uppercase font-semibold">{it.payment_status}</td>
                  <td className="py-2 px-2">
                    <button type="button" onClick={() => setSelectedPayslip(it)} className="px-2 py-0.5 bg-indigo-600 text-white rounded">View Slip</button>
                  </td>
                </tr>
              ))}
              {!(spData.payroll_runs || []).some((r) => Array.isArray(r.items) && r.items.length > 0) && (
                <tr><td colSpan={8} className="py-5 text-center text-slate-400">No generated salary slips yet. Prepare &amp; disburse a payroll batch above.</td></tr>
              )}
            </tbody>
          </table>
        </div>

        {selectedPayslip && (
          <div className="fixed inset-0 bg-slate-900/50 z-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl border border-slate-200 max-w-lg w-full p-6 shadow-xl space-y-4 text-sm">
              <div className="flex justify-between items-start border-b pb-3">
                <div>
                  <h3 className="text-lg font-bold text-slate-900">Official Salary Slip</h3>
                  <p className="text-xs text-slate-500">{selectedPayslip.payslip_number} · {selectedPayslip.payroll_month}</p>
                </div>
                <span className="px-2.5 py-1 rounded-full text-xs font-bold uppercase bg-emerald-50 text-emerald-700">{selectedPayslip.payment_status}</span>
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div><strong>Employee:</strong> {selectedPayslip.full_name || '—'}</div>
                <div><strong>Emp Code:</strong> {selectedPayslip.employee_code || '—'}</div>
                <div><strong>Designation:</strong> {selectedPayslip.designation_title || '—'}</div>
                <div><strong>Department:</strong> {selectedPayslip.department_name || '—'}</div>
                <div><strong>Working / Present:</strong> {selectedPayslip.working_days ?? 26} / {selectedPayslip.present_days ?? 26}</div>
                <div><strong>Paid / Unpaid Leave:</strong> {selectedPayslip.paid_leave_days ?? 0} / {selectedPayslip.unpaid_leave_days ?? 0}</div>
              </div>
              <div className="border-t pt-3 space-y-1 text-sm">
                <div className="flex justify-between"><span>Gross Earnings</span><span>₹{Number(selectedPayslip.gross_amount || 0).toLocaleString()}</span></div>
                <div className="flex justify-between text-rose-700"><span>Total Deductions</span><span>- ₹{Number(selectedPayslip.deductions_amount || 0).toLocaleString()}</span></div>
                <div className="flex justify-between font-bold text-base border-t pt-2"><span>Net Payable</span><span className="text-emerald-700">₹{Number(selectedPayslip.net_payable || 0).toLocaleString()}</span></div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => window.print()} className="px-4 py-1.5 bg-slate-900 text-white rounded-lg text-xs font-semibold">Print Payslip</button>
                <button type="button" onClick={() => setSelectedPayslip(null)} className="px-4 py-1.5 border rounded-lg text-xs font-semibold">Close</button>
              </div>
            </div>
          </div>
        )}
      </div>
    </PageTransition>
  );
}
