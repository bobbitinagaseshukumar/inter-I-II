import React, { useState, useEffect, useCallback } from 'react';
import { BookOpen, Users, Scale, FileSpreadsheet, Settings, History, Download } from 'lucide-react';
import apiClient from '../../../api/client';
import { PageTransition } from '../../../components/common/PageTransition';
import { useToast } from '../../../hooks';

const inr = (v) => `₹${Number(v || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const EXPENSE_REPORTS = [
  { id: 'paid_expenses', label: 'Paid Expense Vouchers & Register' },
  { id: 'category_wise', label: 'Category-Wise Spending Summary' },
  { id: 'branch_wise', label: 'Branch-Wise Expenses' },
  { id: 'department_wise', label: 'Department-Wise Expenses' },
  { id: 'vendor_wise', label: 'Vendor-Wise Payments Summary' },
  { id: 'pending_approvals', label: 'Pending Approval Requests' },
  { id: 'approved_unpaid', label: 'Approved Unpaid Liabilities' },
  { id: 'vouchers', label: 'Official Voucher Archive' },
  { id: 'reconciliation', label: 'Expense Reconciliation Audit' },
];

export default function ExpenseLedgerGovReportsPage({ mode = 'ledger' }) {
  const toast = useToast();
  const [salaries, setSalaries] = useState({ salaryProfiles: [], salaryTransactions: [] });
  const [ledger, setLedger] = useState([]);
  const [payments, setPayments] = useState([]);
  const [reportType, setReportType] = useState('paid_expenses');
  const [reportRows, setReportRows] = useState([]);
  const [activity, setActivity] = useState([]);
  const [settingsForm, setSettingsForm] = useState({ principalApprovalLimit: 10000, emergencySpendingLimit: 25000, allowAccountantSelfApproval: false, blockExpenseOverBudget: false, budgetAlertPct1: 70, budgetAlertPct2: 90 });

  const loadData = useCallback(async () => {
    try {
      if (mode === 'salaries') {
        const res = await apiClient.get('/expenses/v2/salaries');
        setSalaries(res.data?.data || res.data || { salaryProfiles: [], salaryTransactions: [] });
      } else if (mode === 'ledger') {
        const res = await apiClient.get('/expenses/v2/ledger');
        setLedger(res.data?.data || res.data || []);
      } else if (mode === 'reconciliation') {
        const res = await apiClient.get('/expenses/v2/payments');
        setPayments(res.data?.data || res.data || []);
      } else if (mode === 'reports') {
        const res = await apiClient.get('/expenses/v2/reports', { params: { type: reportType } });
        setReportRows(res.data?.data || res.data || []);
      } else if (mode === 'history') {
        const res = await apiClient.get('/expenses/v2/activity');
        setActivity(res.data?.data || res.data || []);
      } else if (mode === 'settings') {
        const res = await apiClient.get('/expenses/v2/reference-options');
        const s = (res.data?.data || res.data)?.settings;
        if (s) {
          setSettingsForm({
            principalApprovalLimit: Number(s.principal_approval_limit || 10000),
            emergencySpendingLimit: Number(s.emergency_spending_limit || 25000),
            allowAccountantSelfApproval: Boolean(s.allow_accountant_self_approval),
            blockExpenseOverBudget: Boolean(s.block_expense_over_budget),
            budgetAlertPct1: Number(s.budget_alert_pct_1 || 70),
            budgetAlertPct2: Number(s.budget_alert_pct_2 || 90),
          });
        }
      }
    } catch {
      toast.error('Failed to load expense governance module');
    }
  }, [mode, reportType]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const markReconcil = async (p, status) => {
    try {
      await apiClient.post('/expenses/v2/reconciliation', { expensePaymentId: p.id, reconciliationStatus: status, expectedAmount: Number(p.amount), actualAmount: Number(p.amount), remarks: `${status} via Reconciliation Desk` });
      toast.success(`Payment ${p.payment_number} updated (${status})`);
      loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Reconciliation failed');
    }
  };

  const saveSettings = async (e) => {
    e.preventDefault();
    try {
      await apiClient.put('/expenses/v2/settings', settingsForm);
      toast.success('Expense approval & budget settings updated');
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Settings update failed');
    }
  };

  const exportCsv = () => {
    if (!reportRows.length) return toast.error('No rows to export');
    const cols = Object.keys(reportRows[0]).filter((k) => typeof reportRows[0][k] !== 'object' || reportRows[0][k] === null);
    const csv = [cols.join(','), ...reportRows.map((r) => cols.map((c) => JSON.stringify(r[c] ?? '')).join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `expense_report_${reportType}.csv`;
    a.click();
  };

  return (
    <PageTransition>
      <div className="space-y-6">
        <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm">
          <h1 className="text-xl font-bold text-slate-900 capitalize">{mode.replace(/-/g, ' ')} — Institutional Expense Ledger & Governance</h1>
          <p className="text-xs text-slate-500 mt-1">Unified accounting ledger with read-only payroll integration, discrepancy flags & immutable audit trails</p>
        </div>

        {mode === 'salaries' && (
          <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm space-y-4">
            <h2 className="text-sm font-bold text-slate-800 flex items-center gap-2"><Users className="w-4 h-4 text-indigo-600" /> Canonical Faculty Payroll & Salary Expenses (Zero Duplication)</h2>
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <th className="p-2.5">Emp Code</th>
                  <th className="p-2.5">Faculty</th>
                  <th className="p-2.5">Title / Month</th>
                  <th className="p-2.5">Amount</th>
                  <th className="p-2.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(salaries.salaryTransactions || []).map((st) => (
                  <tr key={st.id}>
                    <td className="p-2.5 font-mono font-bold">{st.employee_code}</td>
                    <td className="p-2.5 font-semibold">{st.faculty_name}</td>
                    <td className="p-2.5">{st.expense_title} ({st.pay_month || String(st.expense_date).slice(0, 7)})</td>
                    <td className="p-2.5 font-bold text-indigo-700">{inr(st.amount)}</td>
                    <td className="p-2.5 uppercase font-bold text-[10px]">{st.salary_status}</td>
                  </tr>
                ))}
                {!(salaries.salaryTransactions || []).length && <tr><td colSpan={5} className="p-8 text-center text-slate-400">No disbursed faculty salary records yet.</td></tr>}
              </tbody>
            </table>
          </div>
        )}

        {mode === 'ledger' && (
          <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm overflow-x-auto">
            <h2 className="text-sm font-bold text-slate-800 mb-3 flex items-center gap-2"><BookOpen className="w-4 h-4 text-indigo-600" /> Unified College Financial Ledger (`financial_transactions`)</h2>
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <th className="p-2.5">Txn #</th>
                  <th className="p-2.5">Type</th>
                  <th className="p-2.5">Debit → Credit</th>
                  <th className="p-2.5">Amount</th>
                  <th className="p-2.5">Description</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {ledger.map((l) => (
                  <tr key={l.id}>
                    <td className="p-2.5 font-mono font-bold">{l.transaction_number}</td>
                    <td className="p-2.5 font-bold text-[10px]">{l.transaction_type}</td>
                    <td className="p-2.5">{l.account_debited} → {l.account_credited}</td>
                    <td className="p-2.5 font-bold">{inr(l.amount)}</td>
                    <td className="p-2.5">{l.description}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {mode === 'reconciliation' && (
          <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm overflow-x-auto">
            <h2 className="text-sm font-bold text-slate-800 mb-3 flex items-center gap-2"><Scale className="w-4 h-4 text-indigo-600" /> Expense Payment Verification & Reconciliation</h2>
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <th className="p-2.5">Pay # / Ref</th>
                  <th className="p-2.5">Payee</th>
                  <th className="p-2.5">Amount</th>
                  <th className="p-2.5">Status</th>
                  <th className="p-2.5">Reconcile</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {payments.map((p) => (
                  <tr key={p.id}>
                    <td className="p-2.5 font-mono font-bold">{p.payment_number} ({p.transaction_reference})</td>
                    <td className="p-2.5">{p.payee_name}</td>
                    <td className="p-2.5 font-bold">{inr(p.amount)}</td>
                    <td className="p-2.5 uppercase font-bold text-[10px]">{p.status}</td>
                    <td className="p-2.5 flex gap-1.5">
                      {p.status === 'paid' && (
                        <>
                          <button onClick={() => markReconcil(p, 'reconciled')} className="px-2 py-1 rounded bg-emerald-600 text-white font-semibold">Reconcile</button>
                          <button onClick={() => markReconcil(p, 'discrepancy_flagged')} className="px-2 py-1 rounded bg-rose-600 text-white font-semibold">Flag</button>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {(mode === 'reports' || mode === 'history') && (
          <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm space-y-4">
            <div className="flex flex-wrap justify-between items-center gap-3">
              {mode === 'reports' ? (
                <select className="rounded-lg border border-slate-300 px-3 py-2 text-xs bg-white" value={reportType} onChange={(e) => setReportType(e.target.value)}>
                  {EXPENSE_REPORTS.map((er) => <option key={er.id} value={er.id}>{er.label}</option>)}
                </select>
              ) : (
                <span className="text-xs font-bold flex items-center gap-1.5"><History className="w-4 h-4 text-indigo-600" /> Expense Governance Audit Trail</span>
              )}
              {mode === 'reports' && (
                <button onClick={exportCsv} className="px-3.5 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold flex items-center gap-1.5"><Download className="w-3.5 h-3.5" /> Export CSV</button>
              )}
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                    {(mode === 'history' ? activity[0] : reportRows[0]) && Object.keys(mode === 'history' ? activity[0] : reportRows[0]).slice(0, 7).map((k) => <th key={k} className="p-2 capitalize">{k.replace(/_/g, ' ')}</th>)}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(mode === 'history' ? activity : reportRows).slice(0, 100).map((row, idx) => (
                    <tr key={idx}>
                      {Object.keys((mode === 'history' ? activity[0] : reportRows[0])).slice(0, 7).map((k) => (
                        <td key={k} className="p-2">{typeof row[k] === 'object' ? JSON.stringify(row[k]) : String(row[k] ?? '—')}</td>
                      ))}
                    </tr>
                  ))}
                  {!(mode === 'history' ? activity : reportRows).length && <tr><td colSpan={7} className="p-8 text-center text-slate-400">No records matched.</td></tr>}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {mode === 'settings' && (
          <form onSubmit={saveSettings} className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm max-w-2xl space-y-4 text-xs">
            <h2 className="text-sm font-bold text-slate-800 flex items-center gap-2"><Settings className="w-4 h-4 text-indigo-600" /> Expense Approval Limits & Budget Policy</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="font-semibold text-slate-600 block mb-1">Principal Approval Limit (INR)</label>
                <input type="number" className="w-full rounded border border-slate-300 px-3 py-2" value={settingsForm.principalApprovalLimit} onChange={(e) => setSettingsForm({ ...settingsForm, principalApprovalLimit: Number(e.target.value) })} />
              </div>
              <div>
                <label className="font-semibold text-slate-600 block mb-1">Emergency Spending Ceiling (INR)</label>
                <input type="number" className="w-full rounded border border-slate-300 px-3 py-2" value={settingsForm.emergencySpendingLimit} onChange={(e) => setSettingsForm({ ...settingsForm, emergencySpendingLimit: Number(e.target.value) })} />
              </div>
              <label className="flex items-center gap-2"><input type="checkbox" checked={settingsForm.blockExpenseOverBudget} onChange={(e) => setSettingsForm({ ...settingsForm, blockExpenseOverBudget: e.target.checked })} /> Hard-Block Requests Exceeding Budget</label>
              <label className="flex items-center gap-2"><input type="checkbox" checked={settingsForm.allowAccountantSelfApproval} onChange={(e) => setSettingsForm({ ...settingsForm, allowAccountantSelfApproval: e.target.checked })} /> Allow Self-Approval (Default Disabled)</label>
            </div>
            <button type="submit" className="px-4 py-2 rounded-lg bg-indigo-600 text-white font-semibold">Save Policy</button>
          </form>
        )}
      </div>
    </PageTransition>
  );
}
