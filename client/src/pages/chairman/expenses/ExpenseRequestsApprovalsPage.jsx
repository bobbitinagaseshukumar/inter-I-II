import React, { useState, useEffect, useCallback } from 'react';
import { FilePlus2, CheckCircle2, XCircle, RotateCcw, AlertOctagon, RefreshCw } from 'lucide-react';
import apiClient from '../../../api/client';
import { PageTransition } from '../../../components/common/PageTransition';
import { useToast } from '../../../hooks';

const inr = (v) => `₹${Number(v || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export default function ExpenseRequestsApprovalsPage({ mode = 'requests' }) {
  const toast = useToast();
  const [refs, setRefs] = useState({ categories: [], vendors: [], branches: [], departments: [] });
  const [requests, setRequests] = useState([]);
  const [recurring, setRecurring] = useState([]);
  const [form, setForm] = useState({
    title: '',
    categoryId: '',
    vendorId: '',
    branchId: '',
    departmentId: '',
    expenseType: mode === 'emergency' ? 'emergency' : mode === 'reimbursements' ? 'reimbursement' : 'one_time',
    priority: mode === 'emergency' ? 'emergency' : 'normal',
    estimatedAmount: 5000,
    description: '',
    emergencyReason: '',
  });
  const [recForm, setRecForm] = useState({ templateName: '', categoryId: '', expectedAmount: 15000, frequency: 'monthly' });

  const loadData = useCallback(async () => {
    try {
      const [rRes, reqRes] = await Promise.all([
        apiClient.get('/expenses/v2/reference-options'),
        apiClient.get('/expenses/v2/requests'),
      ]);
      const rData = rRes.data?.data || rRes.data || {};
      setRefs(rData);
      setRequests(reqRes.data?.data || reqRes.data || []);
      if (!form.categoryId && rData.categories?.[0]?.id) {
        setForm((p) => ({ ...p, categoryId: String(rData.categories[0].id) }));
        setRecForm((p) => ({ ...p, categoryId: String(rData.categories[0].id) }));
      }
      if (mode === 'recurring') {
        const recRes = await apiClient.get('/expenses/v2/recurring');
        setRecurring(recRes.data?.data || recRes.data || []);
      }
    } catch {
      toast.error('Failed to load expense requests');
    }
  }, [mode]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const submitRequest = async (e) => {
    e.preventDefault();
    try {
      const res = await apiClient.post('/expenses/v2/requests', {
        ...form,
        categoryId: Number(form.categoryId),
        vendorId: form.vendorId || null,
        branchId: form.branchId ? Number(form.branchId) : null,
        departmentId: form.departmentId ? Number(form.departmentId) : null,
        estimatedAmount: Number(form.estimatedAmount),
        isEmergency: form.expenseType === 'emergency' || mode === 'emergency',
      });
      const alert = res.data?.data?.budgetAlert;
      toast.success(alert ? `Request submitted (${alert})` : 'Expense request submitted for approval');
      setForm((p) => ({ ...p, title: '', description: '', emergencyReason: '' }));
      loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Submission rejected');
    }
  };

  const decide = async (id, decision) => {
    try {
      await apiClient.post(`/expenses/v2/requests/${id}/decision`, { decision, remarks: `Reviewed (${decision})` });
      toast.success(`Expense request ${decision.toLowerCase()}`);
      loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Decision failed');
    }
  };

  const createRecurring = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/expenses/v2/recurring', { ...recForm, categoryId: Number(recForm.categoryId), expectedAmount: Number(recForm.expectedAmount) });
      toast.success('Recurring template created');
      loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Template failed');
    }
  };

  const generateDraft = async (id) => {
    try {
      await apiClient.post(`/expenses/v2/recurring/${id}/generate`);
      toast.success('Draft expense request created cleanly (requires approval before payment)');
      loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Generation failed');
    }
  };

  const filteredRequests = requests.filter((r) => {
    if (mode === 'approvals') return ['pending_principal', 'pending_chairman'].includes(r.approval_status);
    if (mode === 'approved') return r.approval_status === 'approved';
    if (mode === 'rejected') return r.approval_status === 'rejected';
    if (mode === 'emergency') return r.is_emergency || r.expense_type === 'emergency';
    if (mode === 'reimbursements') return r.expense_type === 'reimbursement';
    return true;
  });

  return (
    <PageTransition>
      <div className="space-y-6">
        <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm">
          <h1 className="text-xl font-bold text-slate-900 capitalize">{mode.replace(/-/g, ' ')} — Expense Requests & Approval Workflow</h1>
          <p className="text-xs text-slate-500 mt-1">No expense is paid without Chairman/Principal authorization; rejected requests never enter Accountant payout queues</p>
        </div>

        {['create', 'emergency', 'reimbursements', 'daily'].includes(mode) && (
          <form onSubmit={submitRequest} className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm space-y-4 text-xs">
            <h2 className="text-sm font-bold text-slate-800 flex items-center gap-2">
              {mode === 'emergency' ? <AlertOctagon className="w-4 h-4 text-rose-600" /> : <FilePlus2 className="w-4 h-4 text-indigo-600" />}
              {mode === 'emergency' ? 'Submit Emergency Expense Request' : mode === 'reimbursements' ? 'Employee Reimbursement Claim' : 'Create New Expense Request'}
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <input required placeholder="Expense Title" className="rounded border border-slate-300 px-3 py-2" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
              <select required className="rounded border border-slate-300 px-3 py-2" value={form.categoryId} onChange={(e) => setForm({ ...form, categoryId: e.target.value })}>
                {(refs.categories || []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
              <input type="number" min="1" required placeholder="Estimated Amount (INR)" className="rounded border border-slate-300 px-3 py-2 font-bold" value={form.estimatedAmount} onChange={(e) => setForm({ ...form, estimatedAmount: e.target.value })} />
              <select className="rounded border border-slate-300 px-3 py-2" value={form.branchId} onChange={(e) => setForm({ ...form, branchId: e.target.value })}>
                <option value="">Central College / All Branches</option>
                {(refs.branches || []).map((b) => <option key={b.id} value={b.id}>{b.code} — {b.name}</option>)}
              </select>
              <select className="rounded border border-slate-300 px-3 py-2" value={form.departmentId} onChange={(e) => setForm({ ...form, departmentId: e.target.value })}>
                <option value="">General Department</option>
                {(refs.departments || []).map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
              </select>
              <select className="rounded border border-slate-300 px-3 py-2" value={form.vendorId} onChange={(e) => setForm({ ...form, vendorId: e.target.value })}>
                <option value="">No Specific Vendor Yet</option>
                {(refs.vendors || []).map((v) => <option key={v.id} value={v.id}>{v.vendor_name}</option>)}
              </select>
            </div>
            <textarea rows={2} placeholder={mode === 'emergency' ? 'Mandatory emergency justification...' : 'Description & supporting notes...'} className="w-full rounded border border-slate-300 p-3" value={mode === 'emergency' ? form.emergencyReason : form.description} onChange={(e) => setForm({ ...form, [mode === 'emergency' ? 'emergencyReason' : 'description']: e.target.value })} />
            <button type="submit" className="px-5 py-2 rounded-lg bg-indigo-600 text-white font-semibold hover:bg-indigo-700">Submit Expense Request</button>
          </form>
        )}

        {mode === 'recurring' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <form onSubmit={createRecurring} className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3 text-xs">
              <h2 className="text-sm font-bold text-slate-800 flex items-center gap-2"><RefreshCw className="w-4 h-4 text-indigo-600" /> Configure Recurring Expense</h2>
              <input required placeholder="Template Name (e.g. Campus Internet)" className="w-full rounded border border-slate-300 px-3 py-2" value={recForm.templateName} onChange={(e) => setRecForm({ ...recForm, templateName: e.target.value })} />
              <select className="w-full rounded border border-slate-300 px-3 py-2" value={recForm.categoryId} onChange={(e) => setRecForm({ ...recForm, categoryId: e.target.value })}>
                {(refs.categories || []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
              <input type="number" required className="w-full rounded border border-slate-300 px-3 py-2" value={recForm.expectedAmount} onChange={(e) => setRecForm({ ...recForm, expectedAmount: e.target.value })} />
              <button type="submit" className="w-full py-2 rounded-lg bg-indigo-600 text-white font-semibold">Save Schedule</button>
            </form>
            <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-2 text-xs">
              {recurring.map((rt) => (
                <div key={rt.id} className="flex justify-between items-center p-3 rounded border border-slate-200">
                  <div>
                    <div className="font-bold">{rt.template_name} ({rt.frequency})</div>
                    <div className="text-slate-500">{rt.category_name} • {inr(rt.expected_amount)}</div>
                  </div>
                  <button onClick={() => generateDraft(rt.id)} className="px-3 py-1.5 rounded bg-slate-900 text-white font-semibold">Generate Period Draft</button>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <th className="p-2.5">Req #</th>
                <th className="p-2.5">Title & Category</th>
                <th className="p-2.5">Branch / Dept</th>
                <th className="p-2.5">Amount (Est / Paid)</th>
                <th className="p-2.5">Approval Status</th>
                <th className="p-2.5">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredRequests.map((rq) => (
                <tr key={rq.id}>
                  <td className="p-2.5 font-mono font-bold text-indigo-700">{rq.request_number}</td>
                  <td className="p-2.5 font-semibold">{rq.title}<div className="text-[10px] text-slate-500">{rq.category_name} • {rq.requester_email}</div></td>
                  <td className="p-2.5">{rq.branch_code || 'Central'} / {rq.department_name || 'General'}</td>
                  <td className="p-2.5 font-bold">{inr(rq.estimated_amount)} <span className="text-[10px] text-emerald-700">({inr(rq.paid_amount)} paid)</span></td>
                  <td className="p-2.5 uppercase text-[10px] font-bold">{rq.approval_status} • {rq.payment_status}</td>
                  <td className="p-2.5 flex flex-wrap gap-1">
                    {['pending_principal', 'pending_chairman'].includes(rq.approval_status) && (
                      <>
                        <button onClick={() => decide(rq.id, 'APPROVE')} className="px-2 py-1 rounded bg-emerald-600 text-white font-semibold flex items-center gap-1"><CheckCircle2 className="w-3 h-3" /> Approve</button>
                        <button onClick={() => decide(rq.id, 'RETURN')} className="px-2 py-1 rounded bg-amber-600 text-white font-semibold flex items-center gap-1"><RotateCcw className="w-3 h-3" /> Return</button>
                        <button onClick={() => decide(rq.id, 'REJECT')} className="px-2 py-1 rounded bg-rose-600 text-white font-semibold flex items-center gap-1"><XCircle className="w-3 h-3" /> Reject</button>
                      </>
                    )}
                  </td>
                </tr>
              ))}
              {!filteredRequests.length && <tr><td colSpan={6} className="p-8 text-center text-slate-400">No expense requests matched this queue.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </PageTransition>
  );
}
