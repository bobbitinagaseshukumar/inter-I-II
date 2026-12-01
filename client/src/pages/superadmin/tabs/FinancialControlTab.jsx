import React, { useState, useEffect } from 'react';
import {
  DollarSign,
  Wallet,
  CreditCard,
  RefreshCw,
  Printer,
  CheckCircle2,
  AlertCircle,
  Download,
} from 'lucide-react';
import apiClient from '../../../api/client';
import {
  formatINR,
  formatDate,
  resolveTransactionStatus,
  exportRowsToCSV,
} from '../../../components/fees/feeUtils';
import { FeeReceiptModal } from '../../../components/fees/FeeReceiptModal';

/**
 * Chairman & Principal Clean Executive Financial Overview
 * Displays total assigned, collected, outstanding, channel breakdown (online/cash/verified offline),
 * section-wise collections, category totals, recent transactions & receipts, and accountant activity.
 */
export const FinancialControlTab = () => {
  const [subTab, setSubTab] = useState('overview'); // 'overview', 'transactions', 'section_fees', 'agreements'
  const [loading, setLoading] = useState(true);
  const [overview, setOverview] = useState(null);
  const [reports, setReports] = useState(null);
  const [transactions, setTransactions] = useState([]);
  const [refreshKey, setRefreshKey] = useState(0);
  const [feedback, setFeedback] = useState({ type: '', message: '' });

  // Receipt Modal
  const [activeReceipt, setActiveReceipt] = useState(null);

  // Live Academic Metadata for Section Fees & Agreements
  const [feeHeads, setFeeHeads] = useState([]);
  const [branches, setBranches] = useState([]);
  const [studyYears, setStudyYears] = useState([]);
  const [sections, setSections] = useState([]);
  const [students, setStudents] = useState([]);

  // Section Fee Assignment State
  const [selectedHeadId, setSelectedHeadId] = useState('');
  const [selectedBranch, setSelectedBranch] = useState('');
  const [selectedYear, setSelectedYear] = useState('');
  const [selectedSection, setSelectedSection] = useState('');
  const [sectionFeeAmount, setSectionFeeAmount] = useState('');
  const [sectionDueDate, setSectionDueDate] = useState('');
  const [previewResult, setPreviewResult] = useState(null);
  const [assigningSectionFee, setAssigningSectionFee] = useState(false);

  // Individual Student Agreement State
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [origFee, setOrigFee] = useState('45000');
  const [concessionAmt, setConcessionAmt] = useState('0');
  const [concessionReason, setConcessionReason] = useState('');
  const [installments, setInstallments] = useState([
    { name: 'Term 1 / Admission', amount: 20000, due_date: '2026-07-15' },
    { name: 'Term 2', amount: 15000, due_date: '2026-11-15' },
    { name: 'Term 3', amount: 10000, due_date: '2027-01-20' },
  ]);
  const [savingAgreement, setSavingAgreement] = useState(false);

  const notify = (message, type = 'success') => {
    setFeedback({ type, message });
    setTimeout(() => setFeedback({ type: '', message: '' }), 5000);
  };

  useEffect(() => {
    const loadAll = async () => {
      setLoading(true);
      try {
        const [ovRes, repRes, txRes, headsRes, brRes, syRes, secRes, stRes] = await Promise.all([
          apiClient.get('/chairman/finance/dashboard').catch(() => ({ data: null })),
          apiClient.get('/accountant/reports').catch(() => ({ data: null })),
          apiClient.get('/accountant/transactions?limit=25').catch(() => ({ data: { transactions: [] } })),
          apiClient.get('/fees/heads').catch(() => ({ data: [] })),
          apiClient.get('/academics/branches').catch(() => ({ data: [] })),
          apiClient.get('/academics/study-years').catch(() => ({ data: [] })),
          apiClient.get('/academics/sections').catch(() => ({ data: [] })),
          apiClient.get('/accountant/students?limit=30').catch(() => ({ data: { students: [] } })),
        ]);

        if (ovRes?.data) setOverview(ovRes.data);
        if (repRes?.data) setReports(repRes.data);
        if (txRes?.data?.transactions) setTransactions(txRes.data.transactions);

        const heads = headsRes?.data || [];
        setFeeHeads(heads);
        if (heads.length > 0 && !selectedHeadId) {
          setSelectedHeadId(String(heads[0].id));
          setSectionFeeAmount(String(heads[0].default_amount || 0));
        }
        setBranches(brRes?.data || []);
        setStudyYears(syRes?.data || []);
        setSections(secRes?.data || []);
        const sts = stRes?.data?.students || [];
        setStudents(sts);
        if (sts.length > 0 && !selectedStudent) setSelectedStudent(sts[0]);
      } finally {
        setLoading(false);
      }
    };
    loadAll();
  }, [refreshKey]);

  const handlePreviewSection = async () => {
    if (!selectedHeadId || !sectionFeeAmount) return;
    try {
      const res = await apiClient.post('/fees/section-preview', {
        feeHeadId: Number(selectedHeadId),
        branchId: selectedBranch ? Number(selectedBranch) : null,
        yearId: selectedYear ? Number(selectedYear) : null,
        sectionId: selectedSection ? Number(selectedSection) : null,
        amountPerStudent: Number(sectionFeeAmount),
      });
      setPreviewResult(res.data);
    } catch (err) {
      notify(err.message || 'Preview failed.', 'error');
    }
  };

  const handleAssignSectionFee = async (e) => {
    e.preventDefault();
    setAssigningSectionFee(true);
    try {
      const res = await apiClient.post('/fees/section-assignments', {
        feeHeadId: Number(selectedHeadId),
        branchId: selectedBranch ? Number(selectedBranch) : null,
        yearId: selectedYear ? Number(selectedYear) : null,
        sectionId: selectedSection ? Number(selectedSection) : null,
        amountPerStudent: Number(sectionFeeAmount),
        dueDate: sectionDueDate || null,
        remarks: 'Assigned via Executive Financial Control',
      });
      notify(res.data?.message || res.message || 'Section fee assigned cleanly.');
      setPreviewResult(null);
      setRefreshKey((k) => k + 1);
    } catch (err) {
      notify(err.message || 'Assignment failed.', 'error');
    } finally {
      setAssigningSectionFee(false);
    }
  };

  const handleSaveAgreement = async (e) => {
    e.preventDefault();
    if (!selectedStudent) return;
    const agreed = Math.max(0, Number(origFee || 0) - Number(concessionAmt || 0));
    setSavingAgreement(true);
    try {
      await apiClient.post('/fees/admission-agreement', {
        studentId: selectedStudent.id,
        originalFeeAmount: Number(origFee),
        concessionAmount: Number(concessionAmt),
        concessionReason: concessionReason.trim() || 'Principal/Chairman Agreement',
        finalAgreedAmount: agreed,
        installments,
      });
      notify(`Agreed fee (${formatINR(agreed)}) assigned to ${selectedStudent.first_name}.`);
      setRefreshKey((k) => k + 1);
    } catch (err) {
      notify(err.message || 'Failed to save agreement.', 'error');
    } finally {
      setSavingAgreement(false);
    }
  };

  const handleSearchStudents = async (e) => {
    e.preventDefault();
    const res = await apiClient.get(`/accountant/students?query=${encodeURIComponent(searchQuery.trim())}&limit=30`);
    setStudents(res.data?.students || []);
  };

  const totalAssigned = Number(overview?.totalNetPayable ?? overview?.totalFeesAssigned ?? 0);
  const totalCollected = Number(overview?.totalFeesCollected ?? 0);
  const totalOutstanding = Number(overview?.totalOutstanding ?? 0);
  const onlineCollection = Number(overview?.totalOnlinePayments ?? 0);
  const cashCollection = Number(overview?.totalCashCollected ?? 0);
  const verifiedOffline = Number(overview?.totalUpiBankPayments ?? 0);
  const collectionRate = totalAssigned > 0 ? Math.min(100, Math.round((totalCollected / totalAssigned) * 100)) : 0;

  return (
    <div className="space-y-6">
      {feedback.message && (
        <div
          className={`p-3.5 rounded-xl border text-xs flex items-center gap-2 ${
            feedback.type === 'error'
              ? 'bg-red-50 border-red-200 text-red-700'
              : 'bg-emerald-50 border-emerald-200 text-emerald-800'
          }`}
        >
          {feedback.type === 'error' ? <AlertCircle className="w-4 h-4" /> : <CheckCircle2 className="w-4 h-4" />}
          <span className="font-medium">{feedback.message}</span>
        </div>
      )}

      {/* Header + Sub Tabs */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-slate-950">Chairman Financial Overview</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Institutional fee collections, section balances, verified receipts, and accountant activity.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          {[
            { id: 'overview', label: 'Executive Overview' },
            { id: 'transactions', label: 'Transactions & Receipts' },
            { id: 'section_fees', label: 'Section-Wise Fees' },
            { id: 'agreements', label: 'Student Agreements' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id)}
              className={`px-3.5 py-2 rounded-xl font-semibold transition-colors ${
                subTab === t.id
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {t.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setRefreshKey((k) => k + 1)}
            className="p-2 rounded-xl border border-slate-200 text-slate-500 hover:text-slate-900"
            title="Refresh"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* =================================================================
          1. EXECUTIVE FINANCIAL OVERVIEW
          ================================================================= */}
      {subTab === 'overview' && (
        <div className="space-y-6">
          {/* Primary Summary Figures (4 clean blocks) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <span className="text-xs text-slate-500 font-medium block">Total Assigned Fees</span>
              <p className="text-xl font-bold text-slate-950 mt-1 tabular-nums">{formatINR(totalAssigned)}</p>
              <span className="text-2xs text-slate-400">Net institutional demand</span>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <span className="text-xs text-slate-500 font-medium block">Total Collected</span>
              <p className="text-xl font-bold text-emerald-700 mt-1 tabular-nums">{formatINR(totalCollected)}</p>
              <div className="mt-1.5 flex items-center gap-2">
                <div className="flex-1 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                  <div className="h-full bg-emerald-600 rounded-full" style={{ width: `${collectionRate}%` }} />
                </div>
                <span className="text-2xs font-semibold text-slate-600">{collectionRate}%</span>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <span className="text-xs text-slate-500 font-medium block">Total Outstanding</span>
              <p className="text-xl font-bold text-amber-700 mt-1 tabular-nums">{formatINR(totalOutstanding)}</p>
              <span className="text-2xs text-slate-400">Remaining receivable dues</span>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-1 text-xs">
              <span className="text-slate-500 font-medium block">Collection Channels</span>
              <div className="flex justify-between">
                <span className="text-slate-600">Online</span>
                <span className="font-semibold text-slate-900 tabular-nums">{formatINR(onlineCollection)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">Cash</span>
                <span className="font-semibold text-slate-900 tabular-nums">{formatINR(cashCollection)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">Verified Offline</span>
                <span className="font-semibold text-slate-900 tabular-nums">{formatINR(verifiedOffline)}</span>
              </div>
            </div>
          </div>

          {/* Section-Wise Collections & Fee Category Totals */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between text-xs font-bold text-slate-700">
                <span>Section-Wise Collections</span>
                <span className="text-2xs font-normal text-slate-500">Assigned vs Collected</span>
              </div>
              <table className="w-full text-left text-xs border-collapse">
                <thead className="border-b border-slate-200 text-slate-500">
                  <tr>
                    <th className="py-2.5 px-4">Branch / Section</th>
                    <th className="py-2.5 px-4 text-right">Collected</th>
                    <th className="py-2.5 px-4 text-right">Pending</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(reports?.sectionCollection || []).length === 0 ? (
                    <tr><td colSpan="3" className="py-6 text-center text-slate-400">No section collections yet.</td></tr>
                  ) : (
                    (reports?.sectionCollection || []).map((row, idx) => (
                      <tr key={idx}>
                        <td className="py-2.5 px-4 font-semibold text-slate-800">{row.branch_code} • {row.section_name}</td>
                        <td className="py-2.5 px-4 text-right text-emerald-700 font-semibold tabular-nums">{formatINR(row.total_collected)}</td>
                        <td className="py-2.5 px-4 text-right text-slate-600 tabular-nums">{formatINR(row.total_pending)}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between text-xs font-bold text-slate-700">
                <span>Fee Category Totals</span>
                <span className="text-2xs font-normal text-slate-500">Across All Sections</span>
              </div>
              <table className="w-full text-left text-xs border-collapse">
                <thead className="border-b border-slate-200 text-slate-500">
                  <tr>
                    <th className="py-2.5 px-4">Category</th>
                    <th className="py-2.5 px-4 text-right">Collected</th>
                    <th className="py-2.5 px-4 text-right">Outstanding</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(overview?.categoryBreakdown || []).length === 0 ? (
                    <tr><td colSpan="3" className="py-6 text-center text-slate-400">No fee categories assigned yet.</td></tr>
                  ) : (
                    (overview?.categoryBreakdown || []).map((cat, idx) => (
                      <tr key={idx}>
                        <td className="py-2.5 px-4 font-semibold text-slate-800">{cat.category_name}</td>
                        <td className="py-2.5 px-4 text-right text-emerald-700 font-semibold tabular-nums">{formatINR(cat.paid_amount)}</td>
                        <td className="py-2.5 px-4 text-right text-slate-600 tabular-nums">{formatINR(cat.balance_amount)}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Accountant Activity & Recent Transactions */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 text-xs font-bold text-slate-700">
                Accountant Collection Activity
              </div>
              <table className="w-full text-left text-xs border-collapse">
                <thead className="border-b border-slate-200 text-slate-500">
                  <tr>
                    <th className="py-2.5 px-4">Accountant</th>
                    <th className="py-2.5 px-4 text-right">Count</th>
                    <th className="py-2.5 px-4 text-right">Verified Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(overview?.accountantSummary || []).length === 0 ? (
                    <tr><td colSpan="3" className="py-6 text-center text-slate-400">No verified accountant collections yet.</td></tr>
                  ) : (
                    (overview?.accountantSummary || []).map((acc, idx) => (
                      <tr key={idx}>
                        <td className="py-2.5 px-4 font-medium text-slate-800 truncate max-w-[160px]">{acc.accountant_name}</td>
                        <td className="py-2.5 px-4 text-right">{acc.collection_count}</td>
                        <td className="py-2.5 px-4 text-right font-bold text-slate-900 tabular-nums">{formatINR(acc.total_collected)}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between text-xs font-bold text-slate-700">
                <span>Recent Financial Transactions</span>
                <button type="button" onClick={() => setSubTab('transactions')} className="text-blue-600 font-semibold hover:underline">
                  View All →
                </button>
              </div>
              <table className="w-full text-left text-xs border-collapse">
                <thead className="border-b border-slate-200 text-slate-500">
                  <tr>
                    <th className="py-2.5 px-4">Receipt</th>
                    <th className="py-2.5 px-4">Student</th>
                    <th className="py-2.5 px-4 text-right">Amount</th>
                    <th className="py-2.5 px-4 text-right">PDF</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {transactions.slice(0, 6).map((tx) => (
                    <tr key={tx.id}>
                      <td className="py-2.5 px-4 font-mono text-slate-900">{tx.receipt_number || '—'}</td>
                      <td className="py-2.5 px-4">{tx.first_name} {tx.last_name || ''}</td>
                      <td className="py-2.5 px-4 text-right font-bold tabular-nums">{formatINR(tx.amount)}</td>
                      <td className="py-2.5 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => setActiveReceipt(tx)}
                          className="text-blue-600 hover:text-blue-800 font-semibold inline-flex items-center gap-1"
                        >
                          <Printer className="w-3.5 h-3.5" /> View
                        </button>
                      </td>
                    </tr>
                  ))}
                  {transactions.length === 0 && (
                    <tr><td colSpan="4" className="py-6 text-center text-slate-400">No transactions yet.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* =================================================================
          2. TRANSACTIONS & RECEIPTS
          ================================================================= */}
      {subTab === 'transactions' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between text-xs font-bold text-slate-700">
            <span>All Institutional Payment Transactions & Receipts</span>
            <button
              type="button"
              onClick={() =>
                exportRowsToCSV(
                  'Chairman_Transactions.csv',
                  ['Receipt', 'Student', 'Roll No', 'Method', 'Reference', 'Amount', 'Date', 'Status'],
                  transactions.map((t) => [
                    t.receipt_number || '',
                    `${t.first_name} ${t.last_name || ''}`.trim(),
                    t.roll_number || t.admission_number,
                    t.payment_method || t.payment_mode,
                    t.transaction_reference || '',
                    Number(t.amount).toFixed(2),
                    formatDate(t.transaction_date),
                    t.verification_status || t.status,
                  ])
                )
              }
              className="px-3 py-1 rounded-lg border border-slate-200 bg-white text-slate-700 font-semibold inline-flex items-center gap-1"
            >
              <Download className="w-3.5 h-3.5" /> CSV
            </button>
          </div>
          <table className="w-full text-left text-xs border-collapse">
            <thead className="border-b border-slate-200 text-slate-500">
              <tr>
                <th className="py-3 px-4">Receipt No</th>
                <th className="py-3 px-4">Student</th>
                <th className="py-3 px-4">Method & Ref</th>
                <th className="py-3 px-4 text-right">Amount</th>
                <th className="py-3 px-4">Date</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Receipt</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {transactions.map((tx) => {
                const st = resolveTransactionStatus(tx);
                return (
                  <tr key={tx.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-mono font-semibold text-slate-900">{tx.receipt_number || '—'}</td>
                    <td className="py-3 px-4">{tx.first_name} {tx.last_name || ''}</td>
                    <td className="py-3 px-4">
                      <span className="uppercase">{(tx.payment_method || tx.payment_mode || 'Online').replace(/_/g, ' ')}</span>
                      <span className="text-2xs font-mono text-slate-400 block">{tx.transaction_reference || '—'}</span>
                    </td>
                    <td className="py-3 px-4 text-right font-bold tabular-nums">{formatINR(tx.amount)}</td>
                    <td className="py-3 px-4 text-slate-600">{formatDate(tx.transaction_date)}</td>
                    <td className="py-3 px-4">
                      <span className={`px-2 py-0.5 rounded-full text-2xs font-semibold border ${st.badgeClass}`}>{st.label}</span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      {st.isConfirmed && (
                        <button
                          type="button"
                          onClick={() => setActiveReceipt(tx)}
                          className="text-blue-600 font-semibold inline-flex items-center gap-1"
                        >
                          <Printer className="w-3.5 h-3.5" /> PDF
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* =================================================================
          3. SECTION-WISE FEES
          ================================================================= */}
      {subTab === 'section_fees' && (
        <form onSubmit={handleAssignSectionFee} className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4 text-xs">
          <h3 className="text-sm font-bold text-slate-900">Publish Section-Wise Fee Assignment</h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Fee Category</label>
              <select
                value={selectedHeadId}
                onChange={(e) => setSelectedHeadId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                required
              >
                {feeHeads.map((h) => (
                  <option key={h.id} value={h.id}>{h.name} ({h.code})</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Branch</label>
              <select
                value={selectedBranch}
                onChange={(e) => setSelectedBranch(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
              >
                <option value="">All Branches</option>
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>{b.name} ({b.code})</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Section</label>
              <select
                value={selectedSection}
                onChange={(e) => setSelectedSection(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
              >
                <option value="">All Sections</option>
                {sections
                  .filter((s) => !selectedBranch || String(s.branch_id) === String(selectedBranch))
                  .map((s) => (
                    <option key={s.id} value={s.id}>Section {s.name}</option>
                  ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Amount Per Student (₹)</label>
              <input
                type="number"
                required
                value={sectionFeeAmount}
                onChange={(e) => setSectionFeeAmount(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 font-bold"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Due Date</label>
              <input
                type="date"
                value={sectionDueDate}
                onChange={(e) => setSectionDueDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200"
              />
            </div>
          </div>

          {previewResult && (
            <div className="p-3 rounded-xl bg-blue-50 border border-blue-200 text-blue-900">
              Eligible students: <strong>{previewResult.eligibleStudentsCount}</strong> • Total Expected:{' '}
              <strong>{formatINR(previewResult.totalExpectedCollection)}</strong>
            </div>
          )}

          <div className="flex gap-2 justify-end">
            <button type="button" onClick={handlePreviewSection} className="px-4 py-2 rounded-xl border border-slate-300 font-semibold">
              Preview Eligible Students
            </button>
            <button type="submit" disabled={assigningSectionFee} className="px-5 py-2 rounded-xl bg-blue-600 text-white font-semibold">
              {assigningSectionFee ? 'Publishing...' : 'Publish Section Fee'}
            </button>
          </div>
        </form>
      )}

      {/* =================================================================
          4. INDIVIDUAL STUDENT AGREEMENTS
          ================================================================= */}
      {subTab === 'agreements' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-5 space-y-3 text-xs">
            <form onSubmit={handleSearchStudents} className="flex gap-2">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search student..."
                className="flex-1 px-3 py-2 rounded-xl border border-slate-200"
              />
              <button type="submit" className="px-3.5 py-2 rounded-xl bg-slate-900 text-white font-semibold">Find</button>
            </form>
            <div className="divide-y divide-slate-100 max-h-72 overflow-y-auto">
              {students.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setSelectedStudent(s)}
                  className={`w-full text-left p-2.5 flex justify-between ${selectedStudent?.id === s.id ? 'bg-blue-50' : 'hover:bg-slate-50'}`}
                >
                  <span className="font-semibold text-slate-900">{s.first_name} {s.last_name || ''}</span>
                  <span className="text-slate-500">{s.roll_number || s.admission_number}</span>
                </button>
              ))}
            </div>
          </div>

          <form onSubmit={handleSaveAgreement} className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-5 space-y-4 text-xs">
            <h3 className="text-sm font-bold text-slate-900">
              Admission Fee Agreement {selectedStudent ? `— ${selectedStudent.first_name}` : ''}
            </h3>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Original Fee (₹)</label>
                <input type="number" value={origFee} onChange={(e) => setOrigFee(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200" />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Concession (₹)</label>
                <input type="number" value={concessionAmt} onChange={(e) => setConcessionAmt(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200" />
              </div>
              <div className="bg-slate-50 rounded-xl p-2 border border-slate-200">
                <span className="text-2xs text-slate-500 block">Agreed Payable</span>
                <span className="text-base font-bold text-blue-700 tabular-nums">
                  {formatINR(Math.max(0, Number(origFee || 0) - Number(concessionAmt || 0)))}
                </span>
              </div>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Concession / Terms Note</label>
              <input type="text" value={concessionReason} onChange={(e) => setConcessionReason(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200" />
            </div>
            <button type="submit" disabled={!selectedStudent || savingAgreement} className="w-full py-2.5 rounded-xl bg-blue-600 text-white font-semibold">
              {savingAgreement ? 'Saving...' : 'Save & Publish Student Agreement'}
            </button>
          </form>
        </div>
      )}

      {activeReceipt && (
        <FeeReceiptModal receipt={activeReceipt} onClose={() => setActiveReceipt(null)} />
      )}
    </div>
  );
};

export default FinancialControlTab;
