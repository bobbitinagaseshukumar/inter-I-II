import React, { useState, useEffect, useCallback } from 'react';
import { Wallet, Layers, Building2, Calendar, Copy, Plus, CheckCircle2, AlertCircle } from 'lucide-react';
import apiClient from '../../../api/client';
import { PageTransition } from '../../../components/common/PageTransition';
import { useToast } from '../../../hooks';

const inr = (v) => `₹${Number(v || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export default function FeeOverviewStructuresPage({ mode = 'overview' }) {
  const toast = useToast();
  const [refs, setRefs] = useState({ academicYears: [], branches: [], years: [], categories: [], structures: [] });
  const [overview, setOverview] = useState({ cards: {}, charts: {}, recentTransactions: [] });
  const [filters, setFilters] = useState({ academicYearId: '', branchId: '' });
  const [catForm, setCatForm] = useState({ name: '', code: '', defaultAmount: 5000, isMandatory: true, isRefundable: false, installmentsAllowed: true, paymentFrequency: 'annual', description: '' });
  const [structForm, setStructForm] = useState({ name: '', academicYearId: '', branchId: '', yearId: '', installmentsAllowed: 3, description: '', items: [{ feeHeadId: '', amount: 30000, isOptional: false }] });
  const [copyTargetAy, setCopyTargetAy] = useState('');

  const loadAll = useCallback(async () => {
    try {
      const [rRes, ovRes] = await Promise.all([
        apiClient.get('/fees/v2/reference-options'),
        apiClient.get('/fees/v2/overview', { params: { ...(filters.academicYearId ? { academicYearId: filters.academicYearId } : {}), ...(filters.branchId ? { branchId: filters.branchId } : {}) } }),
      ]);
      const rData = rRes.data?.data || rRes.data || {};
      setRefs(rData);
      setOverview(ovRes.data?.data || ovRes.data || { cards: {}, charts: {}, recentTransactions: [] });
      setStructForm((p) => ({
        ...p,
        academicYearId: p.academicYearId || rData.academicYears?.[0]?.id || '',
        branchId: p.branchId || rData.branches?.[0]?.id || '',
        yearId: p.yearId || rData.years?.[0]?.id || '',
        items: p.items[0]?.feeHeadId ? p.items : [{ feeHeadId: rData.categories?.[0]?.id || '', amount: rData.categories?.[0]?.default_amount || 10000, isOptional: false }],
      }));
      if (!copyTargetAy && rData.academicYears?.[0]?.id) setCopyTargetAy(String(rData.academicYears[0].id));
    } catch {
      toast.error('Failed to load institutional fee telemetry');
    }
  }, [filters.academicYearId, filters.branchId]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleCreateCategory = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/fees/v2/categories', { ...catForm, defaultAmount: Number(catForm.defaultAmount) });
      toast.success('Fee category created cleanly');
      setCatForm({ name: '', code: '', defaultAmount: 5000, isMandatory: true, isRefundable: false, installmentsAllowed: true, paymentFrequency: 'annual', description: '' });
      loadAll();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to save fee category');
    }
  };

  const handleCreateStructure = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/fees/v2/structures', {
        ...structForm,
        academicYearId: Number(structForm.academicYearId),
        branchId: Number(structForm.branchId),
        yearId: Number(structForm.yearId),
        installmentsAllowed: Number(structForm.installmentsAllowed),
        items: structForm.items.filter((i) => i.feeHeadId).map((i) => ({ feeHeadId: Number(i.feeHeadId), amount: Number(i.amount), isOptional: Boolean(i.isOptional) })),
      });
      toast.success('Standard fee structure published');
      loadAll();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Unable to save fee structure');
    }
  };

  const handleCopyStructure = async (id) => {
    if (!copyTargetAy) return toast.error('Select target academic year');
    try {
      await apiClient.post(`/fees/v2/structures/${id}/copy`, { targetAcademicYearId: Number(copyTargetAy), activateImmediately: false, reviewed: true });
      toast.success('Structure copied to target academic year as Draft for review');
      loadAll();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Copy failed');
    }
  };

  const c = overview.cards || {};
  const headings = {
    overview: 'Chairman Financial Control & Fee Overview',
    categories: 'Configurable Fee Categories Master',
    structures: 'Standard Fee Structure Management',
    'branch-structures': 'Branch-Wise Fee Structures',
    'ay-structures': 'Academic Year Fee Structure Archive & Rollover',
  };

  return (
    <PageTransition>
      <div className="space-y-6">
        <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold text-slate-900">{headings[mode] || 'Fee Management'}</h1>
            <p className="text-xs text-slate-500 mt-1">Live PostgreSQL financial ledger aggregation — verified payments only, zero double counting</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <select className="rounded-lg border border-slate-300 px-3 py-2 text-xs bg-white" value={filters.academicYearId} onChange={(e) => setFilters({ ...filters, academicYearId: e.target.value })}>
              <option value="">All Academic Years</option>
              {(refs.academicYears || []).map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
            <select className="rounded-lg border border-slate-300 px-3 py-2 text-xs bg-white" value={filters.branchId} onChange={(e) => setFilters({ ...filters, branchId: e.target.value })}>
              <option value="">All Branches</option>
              {(refs.branches || []).map((b) => <option key={b.id} value={b.id}>{b.code} — {b.name}</option>)}
            </select>
          </div>
        </div>

        {mode === 'overview' && (
          <>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
              {[
                { label: 'Total Expected Fees', value: inr(c.total_expected_fees), tone: 'border-slate-200' },
                { label: 'Net Payable (After Concessions)', value: inr(c.net_payable_fees), tone: 'border-indigo-200' },
                { label: 'Total Verified Collections', value: inr(c.total_collected), tone: 'border-emerald-200' },
                { label: 'Total Outstanding Balance', value: inr(c.total_outstanding), tone: 'border-rose-200' },
                { label: 'Online Collections', value: inr(c.online_collected), tone: 'border-blue-200' },
                { label: 'Physical Cash Collections', value: inr(c.cash_collected), tone: 'border-amber-200' },
                { label: 'Cash Held by Accountant', value: inr(c.cash_held_by_accountant), tone: 'border-purple-200' },
                { label: 'Verified Bank Deposits', value: inr(c.cash_deposited_verified), tone: 'border-teal-200' },
                { label: 'Discounts Granted', value: inr(c.total_discounts), tone: 'border-slate-200' },
                { label: 'Scholarships Granted', value: inr(c.total_scholarships), tone: 'border-slate-200' },
                { label: 'Refunds Disbursed', value: inr(c.total_refunds), tone: 'border-rose-200' },
                { label: 'Pending Verification (UTR)', value: `${c.pending_verification_count || 0} (${inr(c.pending_verification_amount)})`, tone: 'border-amber-200' },
              ].map((kpi, i) => (
                <div key={i} className={`bg-white rounded-xl border ${kpi.tone} p-4 shadow-sm`}>
                  <p className="text-[11px] font-semibold text-slate-500">{kpi.label}</p>
                  <p className="text-base font-extrabold text-slate-900 mt-1">{kpi.value}</p>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
                <h2 className="text-sm font-bold text-slate-800 mb-3 flex items-center gap-2"><Building2 className="w-4 h-4 text-indigo-600" /> Branch-Wise Collection vs Outstanding</h2>
                <div className="space-y-3">
                  {(overview.charts?.branchComparison || []).map((b, idx) => (
                    <div key={idx} className="text-xs space-y-1">
                      <div className="flex justify-between font-semibold">
                        <span>{b.branch_code} — {b.branch_name}</span>
                        <span>Collected {inr(b.collected)} / {inr(b.expected)}</span>
                      </div>
                      <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                        <div className="h-full bg-emerald-600" style={{ width: `${Number(b.expected) > 0 ? Math.min(100, (Number(b.collected) / Number(b.expected)) * 100) : 0}%` }} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
                <h2 className="text-sm font-bold text-slate-800 mb-3 flex items-center gap-2"><Wallet className="w-4 h-4 text-emerald-600" /> Recent Verified Fee Transactions</h2>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-500">
                        <th className="py-2">Receipt</th>
                        <th className="py-2">Student</th>
                        <th className="py-2">Method</th>
                        <th className="py-2">Amount</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {(overview.recentTransactions || []).slice(0, 8).map((tx) => (
                        <tr key={tx.id}>
                          <td className="py-2 font-mono font-semibold">{tx.receipt_number || tx.payment_number}</td>
                          <td className="py-2">{tx.student_name}</td>
                          <td className="py-2 uppercase text-[10px] font-bold">{tx.payment_method}</td>
                          <td className="py-2 font-bold text-emerald-700">{inr(tx.amount)}</td>
                        </tr>
                      ))}
                      {!(overview.recentTransactions || []).length && <tr><td colSpan={4} className="py-6 text-center text-slate-400">No verified transactions yet.</td></tr>}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </>
        )}

        {mode === 'categories' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <form onSubmit={handleCreateCategory} className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3">
              <h2 className="text-sm font-bold text-slate-800 flex items-center gap-2"><Plus className="w-4 h-4 text-indigo-600" /> Add Fee Category</h2>
              <input required placeholder="Category Name (e.g. Lab Fee)" className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs" value={catForm.name} onChange={(e) => setCatForm({ ...catForm, name: e.target.value })} />
              <input required placeholder="Code (e.g. LAB_FEE)" className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs uppercase" value={catForm.code} onChange={(e) => setCatForm({ ...catForm, code: e.target.value })} />
              <input type="number" min="0" required placeholder="Default Amount" className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs" value={catForm.defaultAmount} onChange={(e) => setCatForm({ ...catForm, defaultAmount: e.target.value })} />
              <select className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs" value={catForm.paymentFrequency} onChange={(e) => setCatForm({ ...catForm, paymentFrequency: e.target.value })}>
                <option value="annual">Annual</option>
                <option value="term">Term</option>
                <option value="monthly">Monthly</option>
                <option value="one_time">One-Time (Admission)</option>
              </select>
              <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={catForm.isMandatory} onChange={(e) => setCatForm({ ...catForm, isMandatory: e.target.checked })} /> Mandatory Charge</label>
              <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={catForm.installmentsAllowed} onChange={(e) => setCatForm({ ...catForm, installmentsAllowed: e.target.checked })} /> Allow Installments</label>
              <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={catForm.isRefundable} onChange={(e) => setCatForm({ ...catForm, isRefundable: e.target.checked })} /> Refundable Category</label>
              <button type="submit" className="w-full py-2 rounded-lg bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700">Save Category</button>
            </form>

            <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 p-5 shadow-sm overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                    <th className="p-2.5">Code</th>
                    <th className="p-2.5">Category</th>
                    <th className="p-2.5">Default Amount</th>
                    <th className="p-2.5">Frequency</th>
                    <th className="p-2.5">Flags</th>
                    <th className="p-2.5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(refs.categories || []).map((cat) => (
                    <tr key={cat.id}>
                      <td className="p-2.5 font-mono font-bold">{cat.code}</td>
                      <td className="p-2.5 font-semibold">{cat.name}</td>
                      <td className="p-2.5 font-bold">{inr(cat.default_amount)}</td>
                      <td className="p-2.5 uppercase text-[10px]">{cat.payment_frequency}</td>
                      <td className="p-2.5 text-[11px]">{cat.is_mandatory ? 'Mandatory' : 'Optional'} • {cat.is_refundable ? 'Refundable' : 'Non-Refundable'}</td>
                      <td className="p-2.5">
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-700">
                          {cat.is_active ? <CheckCircle2 className="w-3 h-3" /> : <AlertCircle className="w-3 h-3" />}
                          {cat.is_active ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {['structures', 'branch-structures', 'ay-structures'].includes(mode) && (
          <div className="space-y-6">
            <form onSubmit={handleCreateStructure} className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm space-y-4">
              <h2 className="text-sm font-bold text-slate-800 flex items-center gap-2"><Layers className="w-4 h-4 text-indigo-600" /> Define Standard Branch / Academic-Year Fee Structure</h2>
              <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                <input required placeholder="Structure Name" className="rounded-lg border border-slate-300 px-3 py-2 text-xs" value={structForm.name} onChange={(e) => setStructForm({ ...structForm, name: e.target.value })} />
                <select className="rounded-lg border border-slate-300 px-3 py-2 text-xs" value={structForm.academicYearId} onChange={(e) => setStructForm({ ...structForm, academicYearId: e.target.value })}>
                  {(refs.academicYears || []).map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
                </select>
                <select className="rounded-lg border border-slate-300 px-3 py-2 text-xs" value={structForm.branchId} onChange={(e) => setStructForm({ ...structForm, branchId: e.target.value })}>
                  {(refs.branches || []).map((b) => <option key={b.id} value={b.id}>{b.code} — {b.name}</option>)}
                </select>
                <select className="rounded-lg border border-slate-300 px-3 py-2 text-xs" value={structForm.yearId} onChange={(e) => setStructForm({ ...structForm, yearId: e.target.value })}>
                  {(refs.years || []).map((y) => <option key={y.id} value={y.id}>{y.name}</option>)}
                </select>
              </div>
              <div className="space-y-2">
                {structForm.items.map((it, idx) => (
                  <div key={idx} className="flex flex-wrap gap-2 items-center">
                    <select className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs" value={it.feeHeadId} onChange={(e) => { const n = [...structForm.items]; n[idx].feeHeadId = e.target.value; setStructForm({ ...structForm, items: n }); }}>
                      {(refs.categories || []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                    </select>
                    <input type="number" min="0" className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs w-40" value={it.amount} onChange={(e) => { const n = [...structForm.items]; n[idx].amount = e.target.value; setStructForm({ ...structForm, items: n }); }} />
                  </div>
                ))}
                <button type="button" onClick={() => setStructForm({ ...structForm, items: [...structForm.items, { feeHeadId: refs.categories?.[0]?.id || '', amount: 5000, isOptional: false }] })} className="text-xs font-semibold text-indigo-600">+ Add Fee Line Item</button>
              </div>
              <button type="submit" className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-xs font-semibold">Save Standard Fee Structure</button>
            </form>

            <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-4">
              <div className="flex flex-wrap justify-between items-center gap-3">
                <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2"><Calendar className="w-4 h-4 text-slate-600" /> Configured Standard Structures (Edits Never Overwrite Existing Student Agreements)</h3>
                <div className="flex items-center gap-2 text-xs">
                  <span>Copy Target AY:</span>
                  <select className="rounded border border-slate-300 px-2 py-1" value={copyTargetAy} onChange={(e) => setCopyTargetAy(e.target.value)}>
                    {(refs.academicYears || []).map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {(refs.structures || []).filter((s) => (!filters.academicYearId || String(s.academic_year_id) === filters.academicYearId) && (!filters.branchId || String(s.branch_id) === filters.branchId)).map((st) => (
                  <div key={st.id} className="border border-slate-200 rounded-xl p-4 space-y-2">
                    <div className="flex justify-between items-start">
                      <div>
                        <div className="font-bold text-sm text-slate-900">{st.name}</div>
                        <div className="text-[11px] text-slate-500">{st.academic_year_name} • {st.branch_code} • {st.year_name}</div>
                      </div>
                      <span className="text-sm font-extrabold text-indigo-700">{inr(st.total_amount)}</span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {(st.items || []).map((it, idx) => (
                        <span key={idx} className="px-2 py-0.5 rounded bg-slate-100 text-[10px] font-medium">{it.name}: {inr(it.amount)}</span>
                      ))}
                    </div>
                    <button onClick={() => handleCopyStructure(st.id)} className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:underline pt-1">
                      <Copy className="w-3.5 h-3.5" /> Copy to Target Academic Year (Draft Review)
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </PageTransition>
  );
}
