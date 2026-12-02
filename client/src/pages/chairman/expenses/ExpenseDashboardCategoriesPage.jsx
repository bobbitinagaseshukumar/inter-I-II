import React, { useState, useEffect, useCallback } from 'react';
import { Wallet, Layers, Target, TrendingUp, AlertTriangle, Plus } from 'lucide-react';
import apiClient from '../../../api/client';
import { PageTransition } from '../../../components/common/PageTransition';
import { useToast } from '../../../hooks';

const inr = (v) => `₹${Number(v || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export default function ExpenseDashboardCategoriesPage({ mode = 'overview' }) {
  const toast = useToast();
  const [refs, setRefs] = useState({ academicYears: [], branches: [], departments: [], categories: [] });
  const [overview, setOverview] = useState({ cards: {}, charts: {}, recentPayments: [] });
  const [budgets, setBudgets] = useState([]);
  const [catForm, setCatForm] = useState({ name: '', code: '', budgetGroup: 'Operational', requiresChairmanApproval: false, allowRecurring: true });
  const [budForm, setBudForm] = useState({ budgetName: '', financialYear: '2026-27', branchId: '', departmentId: '', categoryId: '', allocatedAmount: 200000, blockOnExceed: false });

  const loadData = useCallback(async () => {
    try {
      const [rRes, ovRes, bRes] = await Promise.all([
        apiClient.get('/expenses/v2/reference-options'),
        apiClient.get('/expenses/v2/overview'),
        apiClient.get('/expenses/v2/budgets'),
      ]);
      const rData = rRes.data?.data || rRes.data || {};
      setRefs(rData);
      setOverview(ovRes.data?.data || ovRes.data || { cards: {}, charts: {}, recentPayments: [] });
      setBudgets(bRes.data?.data || bRes.data || []);
    } catch {
      toast.error('Failed to load institutional expense analytics');
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSaveCategory = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/expenses/v2/categories', catForm);
      toast.success('Expense category saved');
      setCatForm({ name: '', code: '', budgetGroup: 'Operational', requiresChairmanApproval: false, allowRecurring: true });
      loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Category save failed');
    }
  };

  const handleSaveBudget = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/expenses/v2/budgets', {
        ...budForm,
        branchId: budForm.branchId ? Number(budForm.branchId) : null,
        departmentId: budForm.departmentId ? Number(budForm.departmentId) : null,
        categoryId: budForm.categoryId ? Number(budForm.categoryId) : null,
        allocatedAmount: Number(budForm.allocatedAmount),
      });
      toast.success('Department/Branch budget activated');
      setBudForm({ budgetName: '', financialYear: '2026-27', branchId: '', departmentId: '', categoryId: '', allocatedAmount: 200000, blockOnExceed: false });
      loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Budget creation failed');
    }
  };

  const c = overview.cards || {};
  const titles = {
    overview: 'Chairman Combined Financial & Expense Overview',
    categories: 'Configurable Expense Categories Master',
    budgets: 'Department, Branch & Category Budgets',
    'budget-utilization': 'Live Budget Utilization & Threshold Monitor',
  };

  return (
    <PageTransition>
      <div className="space-y-6">
        <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm">
          <h1 className="text-xl font-bold text-slate-900">{titles[mode] || 'Expense Management'}</h1>
          <p className="text-xs text-slate-500 mt-1">Real-time operational & payroll outflows separated cleanly from verified student fee income</p>
        </div>

        {mode === 'overview' && (
          <>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
              {[
                { label: 'Total Paid Operational Expenses', value: inr(c.total_paid_expenses), tone: 'border-rose-200' },
                { label: 'Faculty Salary Outflows', value: inr(c.salary_expenses), tone: 'border-indigo-200' },
                { label: 'Pending Approval Commitments', value: `${c.pending_approval_count || 0} (${inr(c.pending_approval_amount)})`, tone: 'border-amber-200' },
                { label: 'Approved Unpaid Liabilities', value: inr(c.approved_unpaid_amount), tone: 'border-purple-200' },
                { label: 'Cash Expenses Disbursed', value: inr(c.cash_expenses), tone: 'border-slate-200' },
                { label: 'Bank / UPI Expenses Disbursed', value: inr(c.bank_expenses), tone: 'border-slate-200' },
                { label: 'Verified Fee Income (Prompt 11)', value: inr(c.total_verified_income), tone: 'border-emerald-200' },
                { label: 'Net Cash Position (Income − Paid)', value: inr(c.net_cash_position_estimate), tone: 'border-teal-200' },
              ].map((k, i) => (
                <div key={i} className={`bg-white rounded-xl border ${k.tone} p-4 shadow-sm`}>
                  <p className="text-[11px] font-semibold text-slate-500">{k.label}</p>
                  <p className="text-base font-extrabold text-slate-900 mt-1">{k.value}</p>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3">
                <h2 className="text-sm font-bold text-slate-800 flex items-center gap-2"><TrendingUp className="w-4 h-4 text-rose-600" /> Category-Wise Expense Distribution</h2>
                {(overview.charts?.categoryBreakdown || []).map((cb, idx) => (
                  <div key={idx} className="flex justify-between items-center text-xs py-1.5 border-b border-slate-100">
                    <span className="font-semibold text-slate-700">{cb.category_name}</span>
                    <span className="font-bold text-slate-900">{inr(cb.amount)}</span>
                  </div>
                ))}
                {!(overview.charts?.categoryBreakdown || []).length && <p className="text-xs text-slate-400">No paid expenses recorded yet.</p>}
              </div>

              <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm overflow-x-auto">
                <h2 className="text-sm font-bold text-slate-800 mb-3 flex items-center gap-2"><Wallet className="w-4 h-4 text-indigo-600" /> Recent Confirmed Vouchers</h2>
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="py-2">Voucher</th>
                      <th className="py-2">Payee</th>
                      <th className="py-2">Method</th>
                      <th className="py-2">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(overview.recentPayments || []).slice(0, 8).map((p) => (
                      <tr key={p.id}>
                        <td className="py-2 font-mono font-bold text-indigo-700">{p.voucher_number || p.payment_number}</td>
                        <td className="py-2">{p.payee_name}</td>
                        <td className="py-2 uppercase text-[10px] font-bold">{p.payment_method}</td>
                        <td className="py-2 font-bold text-rose-700">{inr(p.amount)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}

        {mode === 'categories' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <form onSubmit={handleSaveCategory} className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3 text-xs">
              <h2 className="text-sm font-bold text-slate-800 flex items-center gap-2"><Plus className="w-4 h-4 text-indigo-600" /> Create Expense Category</h2>
              <input required placeholder="Category Name" className="w-full rounded border border-slate-300 px-3 py-2" value={catForm.name} onChange={(e) => setCatForm({ ...catForm, name: e.target.value })} />
              <input required placeholder="Unique Code (e.g. LAB_CHEM)" className="w-full rounded border border-slate-300 px-3 py-2 uppercase" value={catForm.code} onChange={(e) => setCatForm({ ...catForm, code: e.target.value })} />
              <input placeholder="Budget Group" className="w-full rounded border border-slate-300 px-3 py-2" value={catForm.budgetGroup} onChange={(e) => setCatForm({ ...catForm, budgetGroup: e.target.value })} />
              <label className="flex items-center gap-2"><input type="checkbox" checked={catForm.requiresChairmanApproval} onChange={(e) => setCatForm({ ...catForm, requiresChairmanApproval: e.target.checked })} /> Always Require Chairman Approval</label>
              <button type="submit" className="w-full py-2 rounded-lg bg-indigo-600 text-white font-semibold">Save Category</button>
            </form>
            <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 p-5 shadow-sm overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                    <th className="p-2.5">Code</th>
                    <th className="p-2.5">Name</th>
                    <th className="p-2.5">Group</th>
                    <th className="p-2.5">Recurring</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(refs.categories || []).map((c) => (
                    <tr key={c.id}>
                      <td className="p-2.5 font-mono font-bold">{c.code}</td>
                      <td className="p-2.5 font-semibold">{c.name}</td>
                      <td className="p-2.5">{c.budget_group}</td>
                      <td className="p-2.5">{c.allow_recurring ? 'Yes' : 'No'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {['budgets', 'budget-utilization'].includes(mode) && (
          <div className="space-y-6">
            {mode === 'budgets' && (
              <form onSubmit={handleSaveBudget} className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm space-y-4 text-xs">
                <h2 className="text-sm font-bold text-slate-800 flex items-center gap-2"><Target className="w-4 h-4 text-indigo-600" /> Configure Department / Branch / Category Budget</h2>
                <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                  <input required placeholder="Budget Title" className="rounded border border-slate-300 px-3 py-2" value={budForm.budgetName} onChange={(e) => setBudForm({ ...budForm, budgetName: e.target.value })} />
                  <select className="rounded border border-slate-300 px-3 py-2" value={budForm.branchId} onChange={(e) => setBudForm({ ...budForm, branchId: e.target.value })}>
                    <option value="">All Branches</option>
                    {(refs.branches || []).map((b) => <option key={b.id} value={b.id}>{b.code} — {b.name}</option>)}
                  </select>
                  <select className="rounded border border-slate-300 px-3 py-2" value={budForm.departmentId} onChange={(e) => setBudForm({ ...budForm, departmentId: e.target.value })}>
                    <option value="">All Departments</option>
                    {(refs.departments || []).map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                  </select>
                  <input type="number" required placeholder="Allocated Amount" className="rounded border border-slate-300 px-3 py-2 font-bold" value={budForm.allocatedAmount} onChange={(e) => setBudForm({ ...budForm, allocatedAmount: e.target.value })} />
                </div>
                <label className="flex items-center gap-2 font-medium"><input type="checkbox" checked={budForm.blockOnExceed} onChange={(e) => setBudForm({ ...budForm, blockOnExceed: e.target.checked })} /> Hard-block expense requests exceeding allocated budget</label>
                <button type="submit" className="px-4 py-2 rounded-lg bg-indigo-600 text-white font-semibold">Activate Budget</button>
              </form>
            )}

            <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm overflow-x-auto">
              <h2 className="text-sm font-bold text-slate-800 mb-3 flex items-center gap-2"><Layers className="w-4 h-4 text-indigo-600" /> Live Budget Utilization (Available = Allocated − Paid − Approved Unpaid Commitments)</h2>
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                    <th className="p-2.5">Budget</th>
                    <th className="p-2.5">Scope</th>
                    <th className="p-2.5">Allocated</th>
                    <th className="p-2.5">Paid + Committed</th>
                    <th className="p-2.5">Available</th>
                    <th className="p-2.5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {budgets.map((b) => (
                    <tr key={b.id}>
                      <td className="p-2.5 font-semibold">{b.budget_name}</td>
                      <td className="p-2.5">{b.branch_code || 'All Branches'} • {b.department_name || 'All Depts'}</td>
                      <td className="p-2.5 font-bold">{inr(b.allocated_amount)}</td>
                      <td className="p-2.5">{inr(b.committed_total)} ({b.utilization_pct}%)</td>
                      <td className="p-2.5 font-extrabold text-indigo-700">{inr(b.available_budget)}</td>
                      <td className="p-2.5">
                        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${b.alert_level === 'EXCEEDED' ? 'bg-rose-100 text-rose-700' : b.alert_level.includes('90') ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-700'}`}>
                          {b.alert_level === 'EXCEEDED' && <AlertTriangle className="w-3 h-3" />}
                          {b.alert_level}
                        </span>
                      </td>
                    </tr>
                  ))}
                  {!budgets.length && <tr><td colSpan={6} className="p-8 text-center text-slate-400">No budgets configured yet.</td></tr>}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </PageTransition>
  );
}
