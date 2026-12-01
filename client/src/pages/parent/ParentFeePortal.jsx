import React, { useState, useEffect, useMemo } from 'react';
import {
  CreditCard,
  CheckCircle2,
  Clock,
  Calendar,
  Download,
  RefreshCw,
  Search,
  FileText,
  ArrowRight,
  Wallet,
  AlertCircle,
  Printer,
  Filter,
} from 'lucide-react';
import apiClient from '../../api/client';
import {
  formatINR,
  formatDate,
  resolveFeeChargeStatus,
  resolveTransactionStatus,
  exportRowsToCSV,
} from '../../components/fees/feeUtils';
import { FeeReceiptModal } from '../../components/fees/FeeReceiptModal';
import { FeeCheckoutDrawer } from '../../components/fees/FeeCheckoutDrawer';
import { OfflineProofSection } from '../../components/fees/OfflineProofSection';

/**
 * Unified Student & Parent Fintech Fee Management Portal
 * Lightweight, transparent banking-grade interface connected to live PostgreSQL ledgers.
 */
export const ParentFeePortal = () => {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [students, setStudents] = useState([]);
  const [selectedStudentId, setSelectedStudentId] = useState(null);
  const [ledgerData, setLedgerData] = useState(null);
  const [gatewayConfig, setGatewayConfig] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);

  // Checkout Drawer State
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [checkoutTargetCharge, setCheckoutTargetCharge] = useState(null);

  // Official Receipt Modal
  const [activeReceipt, setActiveReceipt] = useState(null);

  // Payment History Filters
  const [historySearch, setHistorySearch] = useState('');
  const [historyStatus, setHistoryStatus] = useState('all');
  const [historyCategory, setHistoryCategory] = useState('all');
  const [historyYear, setHistoryYear] = useState('all');
  const [historyFromDate, setHistoryFromDate] = useState('');
  const [historyToDate, setHistoryToDate] = useState('');

  // 1. Load authorized student(s) & gateway configuration
  useEffect(() => {
    const loadInitial = async () => {
      setLoading(true);
      setError('');
      try {
        const [stRes, gwRes] = await Promise.all([
          apiClient.get('/fees/my-students'),
          apiClient.get('/fees/payment-gateway/config').catch(() => ({ data: null })),
        ]);
        const stList = stRes.data?.students || [];
        setStudents(stList);
        if (stList.length > 0 && !selectedStudentId) {
          setSelectedStudentId(stList[0].id);
        }
        if (gwRes?.data) {
          setGatewayConfig(gwRes.data);
        }
      } catch (err) {
        setError(err.message || 'Unable to load student fee account.');
      } finally {
        setLoading(false);
      }
    };
    loadInitial();
  }, []);

  // 2. Load selected student's complete fee ledger
  useEffect(() => {
    if (!selectedStudentId) return;
    const fetchLedger = async () => {
      try {
        const res = await apiClient.get(`/fees/student/${selectedStudentId}/ledger`);
        setLedgerData(res.data || null);
      } catch (err) {
        setError(err.message || 'Failed to load student ledger details.');
      }
    };
    fetchLedger();
  }, [selectedStudentId, refreshKey]);

  const student = ledgerData?.student;
  const account = ledgerData?.account;
  const college = ledgerData?.college || gatewayConfig?.college;
  const charges = ledgerData?.charges || [];
  const installments = ledgerData?.installments || [];
  const payments = ledgerData?.payments || [];
  const offlineSubmissions = ledgerData?.offlineSubmissions || [];

  const totalFees = Number(account?.net_payable ?? account?.total_fee ?? 0);
  const paidAmount = Number(account?.total_paid ?? 0);
  const pendingAmount = Number(account?.balance_due ?? 0);

  // Determine upcoming due date from unpaid charges or pending installments
  const nextDueDate = useMemo(() => {
    const unpaidDates = [
      ...charges
        .filter((c) => Number(c.balance_amount) > 0 && (c.effective_due_date || c.due_date))
        .map((c) => new Date(c.effective_due_date || c.due_date)),
      ...installments
        .filter((i) => i.status !== 'paid' && i.due_date)
        .map((i) => new Date(i.due_date)),
    ]
      .filter((d) => !isNaN(d.getTime()))
      .sort((a, b) => a - b);

    return unpaidDates.length > 0 ? unpaidDates[0] : null;
  }, [charges, installments]);

  // Combine confirmed payments and unverified submissions into one transparent Payment History view
  const combinedHistory = useMemo(() => {
    const confirmedRows = payments.map((p) => {
      const snap =
        typeof p.snapshot_data === 'string'
          ? (() => { try { return JSON.parse(p.snapshot_data); } catch { return {}; } })()
          : (p.snapshot_data || {});
      return {
        id: `pay-${p.id}`,
        receiptNumber: p.official_receipt_number || p.receipt_number || '—',
        category: snap.fee_installment_name || p.notes || 'Academic Fee',
        academicYear: snap.academic_year_name || student?.academic_year_name || '2026–2027',
        amount: Number(p.amount || 0),
        originalFee: snap.total_fee || totalFees,
        previousPaid: snap.previously_paid ?? null,
        remainingAfter: snap.balance_remaining ?? null,
        date: p.transaction_date || p.created_at,
        method: (p.payment_method || p.payment_mode || 'Online').replace(/_/g, ' '),
        reference: p.transaction_reference || p.razorpay_payment_id || '—',
        verifiedBy: p.verified_by_name || (p.payment_mode === 'online_razorpay' ? 'Automated Gateway' : 'Accounts Office'),
        verifiedAt: p.verified_at || p.transaction_date,
        status: p.verification_status || p.status || 'verified',
        rawRecord: p,
      };
    });

    // Only list pending/rejected offline proofs so verified ones aren't duplicated
    const pendingProofRows = offlineSubmissions
      .filter((s) => s.status !== 'verified')
      .map((s) => ({
        id: `sub-${s.id}`,
        receiptNumber: 'Pending Receipt',
        category: s.fee_category_name || 'Fee Payment Proof',
        academicYear: student?.academic_year_name || '2026–2027',
        amount: Number(s.amount || 0),
        originalFee: totalFees,
        previousPaid: null,
        remainingAfter: null,
        date: s.created_at,
        method: (s.payment_method || 'UPI').replace(/_/g, ' '),
        reference: s.reference_number || '—',
        verifiedBy: s.verified_by_name || 'Pending Review',
        verifiedAt: s.verified_at,
        status: s.status || 'pending_verification',
        rejectionReason: s.rejection_reason,
        proofUrl: s.proof_image_url || s.proof_pdf_url || s.proof_document_url,
        rawRecord: null,
      }));

    return [...pendingProofRows, ...confirmedRows].sort(
      (a, b) => new Date(b.date) - new Date(a.date)
    );
  }, [payments, offlineSubmissions, student, totalFees]);

  const uniqueCategories = useMemo(
    () => Array.from(new Set(combinedHistory.map((h) => h.category).filter(Boolean))),
    [combinedHistory]
  );

  const uniqueYears = useMemo(
    () => Array.from(new Set(combinedHistory.map((h) => h.academicYear).filter(Boolean))),
    [combinedHistory]
  );

  const filteredHistory = useMemo(() => {
    return combinedHistory.filter((item) => {
      if (historyStatus !== 'all') {
        const resolved = resolveTransactionStatus({ status: item.status });
        if (resolved.key !== historyStatus) return false;
      }
      if (historyCategory !== 'all' && item.category !== historyCategory) return false;
      if (historyYear !== 'all' && item.academicYear !== historyYear) return false;
      if (historyFromDate) {
        const d = new Date(item.date);
        if (d < new Date(historyFromDate)) return false;
      }
      if (historyToDate) {
        const d = new Date(item.date);
        const end = new Date(historyToDate);
        end.setHours(23, 59, 59, 999);
        if (d > end) return false;
      }
      if (historySearch.trim()) {
        const q = historySearch.toLowerCase();
        const hay = `${item.receiptNumber} ${item.category} ${item.reference} ${item.method}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [combinedHistory, historyStatus, historyCategory, historyYear, historyFromDate, historyToDate, historySearch]);

  const handleOpenCheckout = (charge = null) => {
    setCheckoutTargetCharge(charge);
    setCheckoutOpen(true);
  };

  const handleDownloadStatement = () => {
    if (!student) return;
    const headers = ['Category', 'Academic Year', 'Assigned (INR)', 'Paid (INR)', 'Remaining (INR)', 'Due Date', 'Status'];
    const rows = charges.map((c) => {
      const st = resolveFeeChargeStatus(c);
      return [
        c.fee_category || c.fee_code || 'Academic Fee',
        c.academic_year_name || student.academic_year_name || '2026–2027',
        Number(c.net_amount ?? c.charge_amount ?? 0).toFixed(2),
        Number(c.paid_amount ?? 0).toFixed(2),
        Number(c.balance_amount ?? 0).toFixed(2),
        formatDate(c.effective_due_date || c.due_date),
        st.label,
      ];
    });
    exportRowsToCSV(
      `Fee_Statement_${student.roll_number || student.admission_number || 'Student'}.csv`,
      headers,
      rows
    );
  };

  if (loading && !student) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center p-8">
        <div className="flex items-center gap-3 text-sm text-slate-500">
          <RefreshCw className="w-4 h-4 animate-spin text-blue-600" />
          <span>Loading fee details...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white text-slate-900">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-8">
        {error && (
          <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* =================================================================
            1. COMPACT FINTECH TOP HEADER & LOGGED-IN STUDENT IDENTITY
            ================================================================= */}
        <header className="pb-6 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div>
            <h1 className="text-2xl font-bold text-slate-950 tracking-tight">Fee Management</h1>
            <p className="text-xs text-slate-500 mt-1">
              Review assigned fees, pay online securely, upload transfer proofs, and download verified receipts.
            </p>
          </div>

          {student && (
            <div className="flex flex-wrap items-center gap-4 bg-slate-50/90 border border-slate-200 rounded-2xl px-4 py-3">
              {/* Photo / Avatar */}
              {student.profile_photo_url ? (
                <img
                  src={student.profile_photo_url}
                  alt={student.first_name}
                  className="w-11 h-11 rounded-full object-cover border border-slate-200 flex-shrink-0"
                />
              ) : (
                <div className="w-11 h-11 rounded-full bg-slate-900 text-white flex items-center justify-center font-semibold text-sm flex-shrink-0">
                  {student.first_name?.[0] || 'S'}{student.last_name?.[0] || ''}
                </div>
              )}

              <div className="min-w-0 text-xs space-y-0.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-bold text-slate-900 text-sm">
                    {student.first_name} {student.last_name || ''}
                  </span>
                  <span className="px-2 py-0.5 rounded-md bg-white border border-slate-200 text-slate-700 font-medium text-2xs">
                    {student.branch_code || 'MPC'} • Section {student.section_name || 'A'}
                  </span>
                </div>
                <p className="text-slate-500">
                  Roll: <span className="font-mono font-semibold text-slate-700">{student.roll_number || student.admission_number}</span>
                  {' • '}AY {student.academic_year_name || '2026–2027'}
                </p>
              </div>

              <div className="flex items-center gap-2 ml-auto">
                {students.length > 1 && (
                  <select
                    value={selectedStudentId || ''}
                    onChange={(e) => setSelectedStudentId(e.target.value)}
                    aria-label="Select Student"
                    className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-800"
                  >
                    {students.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.first_name} {s.last_name || ''} ({s.roll_number || s.admission_number})
                      </option>
                    ))}
                  </select>
                )}

                <button
                  type="button"
                  onClick={handleDownloadStatement}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
                >
                  <Download className="w-3.5 h-3.5 text-slate-500" />
                  <span>Statement</span>
                </button>
              </div>
            </div>
          )}
        </header>

        {/* =================================================================
            2. FINANCIAL SUMMARY — MAX 4 COMPACT BLOCKS (Pending Prominent)
            ================================================================= */}
        <section aria-label="Financial Summary" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          {/* Block 1: Total Fees */}
          <div className="bg-slate-50/70 border border-slate-200 rounded-xl p-4 flex flex-col justify-between">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span className="font-medium">Total Fees</span>
              <Wallet className="w-4 h-4 text-slate-400" />
            </div>
            <div className="mt-2">
              <p className="text-xl font-bold text-slate-900 tabular-nums">{formatINR(totalFees)}</p>
              <p className="text-2xs text-slate-500 mt-0.5">
                {Number(account?.concession_amount || 0) > 0
                  ? `After ${formatINR(account.concession_amount)} concession`
                  : `AY ${student?.academic_year_name || '2026–2027'} assigned`}
              </p>
            </div>
          </div>

          {/* Block 2: Paid Amount */}
          <div className="bg-slate-50/70 border border-slate-200 rounded-xl p-4 flex flex-col justify-between">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span className="font-medium">Paid Amount</span>
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            </div>
            <div className="mt-2">
              <p className="text-xl font-bold text-emerald-700 tabular-nums">{formatINR(paidAmount)}</p>
              <p className="text-2xs text-slate-500 mt-0.5">Confirmed & verified payments</p>
            </div>
          </div>

          {/* Block 3: Pending Amount (Prominent with Pay Now CTA) */}
          <div className={`border rounded-xl p-4 flex flex-col justify-between ${pendingAmount > 0 ? 'bg-blue-50/50 border-blue-200' : 'bg-emerald-50/40 border-emerald-200'}`}>
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-700">Pending Amount</span>
              <CreditCard className={`w-4 h-4 ${pendingAmount > 0 ? 'text-blue-600' : 'text-emerald-600'}`} />
            </div>
            <div className="mt-2 flex items-end justify-between gap-2">
              <div>
                <p className={`text-2xl font-extrabold tabular-nums ${pendingAmount > 0 ? 'text-slate-950' : 'text-emerald-700'}`}>
                  {formatINR(pendingAmount)}
                </p>
                <p className="text-2xs text-slate-500 mt-0.5">
                  {pendingAmount > 0 ? 'Currently due' : 'All dues cleared'}
                </p>
              </div>
              {pendingAmount > 0 && (
                <button
                  type="button"
                  onClick={() => handleOpenCheckout(null)}
                  className="px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center gap-1 shadow-xs transition-colors flex-shrink-0"
                >
                  <span>Pay Fees</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Block 4: Next Due Date */}
          <div className="bg-slate-50/70 border border-slate-200 rounded-xl p-4 flex flex-col justify-between">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span className="font-medium">Next Due Date</span>
              <Calendar className="w-4 h-4 text-amber-600" />
            </div>
            <div className="mt-2">
              <p className="text-xl font-bold text-slate-900">
                {pendingAmount <= 0 ? 'Cleared' : nextDueDate ? formatDate(nextDueDate) : 'On Schedule'}
              </p>
              <p className="text-2xs text-slate-500 mt-0.5">
                {pendingAmount <= 0 ? 'No upcoming deadlines' : 'Upcoming payment deadline'}
              </p>
            </div>
          </div>
        </section>

        {/* =================================================================
            3. FEE BREAKDOWN (MOST IMPORTANT SECTION — TABLE & MOBILE ROWS)
            ================================================================= */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold text-slate-950">Fee Breakdown</h2>
              <p className="text-xs text-slate-500">
                Section-specific and institutional fee categories applicable to {student?.branch_code || 'your'} {student?.section_name ? `Section ${student.section_name}` : 'enrollment'}.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setRefreshKey((k) => k + 1)}
              className="p-2 rounded-lg border border-slate-200 text-slate-500 hover:text-slate-800 hover:bg-slate-50 transition-colors"
              title="Refresh ledger"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
          </div>

          {/* Desktop Clean Fintech Table */}
          <div className="hidden md:block border border-slate-200 rounded-xl overflow-hidden bg-white">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold">
                <tr>
                  <th className="py-3 px-4">Fee Category</th>
                  <th className="py-3 px-4">Applicability</th>
                  <th className="py-3 px-4 text-right">Assigned</th>
                  <th className="py-3 px-4 text-right">Paid</th>
                  <th className="py-3 px-4 text-right">Remaining</th>
                  <th className="py-3 px-4">Due Date</th>
                  <th className="py-3 px-4 text-center">Status</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {charges.length === 0 ? (
                  <tr>
                    <td colSpan="8" className="py-10 text-center text-slate-400">
                      No fee categories assigned for this academic year yet.
                    </td>
                  </tr>
                ) : (
                  charges.map((ch) => {
                    const st = resolveFeeChargeStatus(ch);
                    const assigned = Number(ch.net_amount ?? ch.charge_amount ?? 0);
                    const paid = Number(ch.paid_amount ?? 0);
                    const remaining = Number(ch.balance_amount ?? Math.max(0, assigned - paid));
                    const applicability = ch.assigned_section_name
                      ? `${ch.assigned_branch_code || student?.branch_code || ''} Sec ${ch.assigned_section_name}`
                      : `${student?.branch_code || 'Campus'} • Sec ${student?.section_name || 'A'}`;

                    return (
                      <tr key={ch.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-3.5 px-4">
                          <span className="font-semibold text-slate-900 block">
                            {ch.fee_category || ch.fee_code}
                          </span>
                          <span className="text-2xs text-slate-400 font-mono">
                            {ch.fee_code} • AY {ch.academic_year_name || student?.academic_year_name || '2026–2027'}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-slate-600">{applicability}</td>
                        <td className="py-3.5 px-4 text-right font-medium text-slate-700 tabular-nums">
                          {formatINR(assigned)}
                        </td>
                        <td className="py-3.5 px-4 text-right font-medium text-emerald-700 tabular-nums">
                          {formatINR(paid)}
                        </td>
                        <td className="py-3.5 px-4 text-right font-bold text-slate-950 tabular-nums">
                          {formatINR(remaining)}
                        </td>
                        <td className="py-3.5 px-4 text-slate-600">
                          {formatDate(ch.effective_due_date || ch.due_date)}
                        </td>
                        <td className="py-3.5 px-4 text-center">
                          <span className={`inline-flex px-2.5 py-0.5 rounded-full text-2xs font-semibold border ${st.badgeClass}`}>
                            {st.label}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          {remaining > 0 ? (
                            <button
                              type="button"
                              onClick={() => handleOpenCheckout(ch)}
                              className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold text-2xs transition-colors"
                            >
                              Pay Now
                            </button>
                          ) : (
                            <span className="text-2xs text-emerald-600 font-semibold">Cleared</span>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Mobile Responsive Fee Rows */}
          <div className="md:hidden divide-y divide-slate-200 border border-slate-200 rounded-xl bg-white overflow-hidden">
            {charges.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-400">
                No fee categories assigned yet.
              </div>
            ) : (
              charges.map((ch) => {
                const st = resolveFeeChargeStatus(ch);
                const assigned = Number(ch.net_amount ?? ch.charge_amount ?? 0);
                const paid = Number(ch.paid_amount ?? 0);
                const remaining = Number(ch.balance_amount ?? Math.max(0, assigned - paid));
                return (
                  <div key={ch.id} className="p-4 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-bold text-slate-900">
                          {ch.fee_category || ch.fee_code}
                        </h3>
                        <p className="text-2xs text-slate-500">
                          {ch.assigned_section_name ? `Sec ${ch.assigned_section_name}` : `Sec ${student?.section_name || 'A'}`} • Due {formatDate(ch.effective_due_date || ch.due_date)}
                        </p>
                      </div>
                      <span className={`px-2 py-0.5 rounded-full text-2xs font-semibold border ${st.badgeClass}`}>
                        {st.label}
                      </span>
                    </div>

                    <div className="grid grid-cols-3 gap-2 text-xs bg-slate-50 rounded-lg p-2.5">
                      <div>
                        <span className="text-2xs text-slate-400 block">Assigned</span>
                        <span className="font-semibold text-slate-800 tabular-nums">{formatINR(assigned)}</span>
                      </div>
                      <div>
                        <span className="text-2xs text-slate-400 block">Paid</span>
                        <span className="font-semibold text-emerald-700 tabular-nums">{formatINR(paid)}</span>
                      </div>
                      <div>
                        <span className="text-2xs text-slate-400 block">Remaining</span>
                        <span className="font-bold text-slate-950 tabular-nums">{formatINR(remaining)}</span>
                      </div>
                    </div>

                    {remaining > 0 && (
                      <button
                        type="button"
                        onClick={() => handleOpenCheckout(ch)}
                        className="w-full py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition-colors"
                      >
                        Pay {formatINR(remaining)}
                      </button>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </section>

        {/* =================================================================
            4. SUBMIT PAYMENT PROOF SECTION (OFFLINE / BANK / UTR)
            ================================================================= */}
        {student && (
          <OfflineProofSection
            studentId={student.id}
            charges={charges}
            submissions={offlineSubmissions}
            collegeBankInfo={college}
            defaultAmount={pendingAmount > 0 ? pendingAmount : ''}
            onSubmitted={() => setRefreshKey((k) => k + 1)}
          />
        )}

        {/* =================================================================
            5. TRANSPARENT PAYMENT HISTORY & RECEIPTS
            ================================================================= */}
        <section className="pt-8 border-t border-slate-200 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-slate-950">Payment History</h2>
              <p className="text-xs text-slate-500">
                Complete transaction log with verification details and official PDF receipts.
              </p>
            </div>
          </div>

          {/* Compact Filter Bar */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 text-xs">
            <div className="relative lg:col-span-2">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-3" />
              <input
                type="text"
                value={historySearch}
                onChange={(e) => setHistorySearch(e.target.value)}
                placeholder="Search receipt, UTR or method..."
                className="w-full pl-8 pr-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-blue-600"
              />
            </div>

            <select
              value={historyCategory}
              onChange={(e) => setHistoryCategory(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-slate-700"
            >
              <option value="all">All Categories</option>
              {uniqueCategories.map((cat) => (
                <option key={cat} value={cat}>{cat}</option>
              ))}
            </select>

            <select
              value={historyStatus}
              onChange={(e) => setHistoryStatus(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-slate-700"
            >
              <option value="all">All Statuses</option>
              <option value="verified">Verified / Successful</option>
              <option value="pending_verification">Submitted for verification</option>
              <option value="pending">Pending</option>
              <option value="rejected">Rejected</option>
            </select>

            <input
              type="date"
              value={historyFromDate}
              onChange={(e) => setHistoryFromDate(e.target.value)}
              aria-label="From date"
              className="px-3 py-2 rounded-xl border border-slate-200 text-slate-700"
            />

            <input
              type="date"
              value={historyToDate}
              onChange={(e) => setHistoryToDate(e.target.value)}
              aria-label="To date"
              className="px-3 py-2 rounded-xl border border-slate-200 text-slate-700"
            />
          </div>

          {/* Desktop History Table */}
          <div className="hidden md:block border border-slate-200 rounded-xl overflow-hidden bg-white">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold">
                <tr>
                  <th className="py-3 px-4">Receipt No</th>
                  <th className="py-3 px-4">Fee Category</th>
                  <th className="py-3 px-4 text-right">Amount</th>
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Method & Ref / UTR</th>
                  <th className="py-3 px-4">Verification</th>
                  <th className="py-3 px-4 text-right">Receipt</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredHistory.length === 0 ? (
                  <tr>
                    <td colSpan="7" className="py-10 text-center text-slate-400">
                      No matching payment records found.
                    </td>
                  </tr>
                ) : (
                  filteredHistory.map((item) => {
                    const st = resolveTransactionStatus({ status: item.status });
                    return (
                      <tr key={item.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-3.5 px-4 font-mono font-semibold text-slate-900">
                          {item.receiptNumber}
                        </td>
                        <td className="py-3.5 px-4">
                          <span className="font-medium text-slate-800 block">{item.category}</span>
                          {item.remainingAfter !== null && (
                            <span className="text-2xs text-slate-400">
                              Remaining after: {formatINR(item.remainingAfter)}
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-right font-bold text-slate-900 tabular-nums">
                          {formatINR(item.amount)}
                        </td>
                        <td className="py-3.5 px-4 text-slate-600">{formatDate(item.date)}</td>
                        <td className="py-3.5 px-4">
                          <span className="uppercase font-medium text-slate-700 block">{item.method}</span>
                          <span className="text-2xs font-mono text-slate-400">{item.reference}</span>
                        </td>
                        <td className="py-3.5 px-4">
                          <span className={`inline-flex px-2 py-0.5 rounded-full text-2xs font-semibold border ${st.badgeClass}`}>
                            {st.label}
                          </span>
                          <span className="text-2xs text-slate-400 block mt-0.5">{item.verifiedBy}</span>
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          {st.isConfirmed && item.rawRecord ? (
                            <button
                              type="button"
                              onClick={() => setActiveReceipt(item.rawRecord)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-blue-50 text-slate-700 hover:text-blue-700 font-semibold text-2xs transition-colors"
                            >
                              <Printer className="w-3.5 h-3.5" />
                              <span>PDF</span>
                            </button>
                          ) : (
                            <span className="text-2xs text-slate-400">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Mobile Responsive History Cards */}
          <div className="md:hidden space-y-2.5">
            {filteredHistory.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-400 border border-slate-200 rounded-xl">
                No matching payment records found.
              </div>
            ) : (
              filteredHistory.map((item) => {
                const st = resolveTransactionStatus({ status: item.status });
                return (
                  <div key={item.id} className="p-4 border border-slate-200 rounded-xl bg-white space-y-2 text-xs">
                    <div className="flex items-start justify-between">
                      <div>
                        <span className="font-mono font-bold text-slate-900 block">{item.receiptNumber}</span>
                        <span className="text-slate-500">{item.category}</span>
                      </div>
                      <span className="font-bold text-sm text-slate-950 tabular-nums">{formatINR(item.amount)}</span>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-2xs text-slate-500 pt-1 border-t border-slate-100">
                      <span>{formatDate(item.date)} • {item.method.toUpperCase()}</span>
                      <span className={`px-2 py-0.5 rounded-full font-semibold border ${st.badgeClass}`}>{st.label}</span>
                    </div>
                    <div className="text-2xs text-slate-500 flex items-center justify-between">
                      <span className="font-mono">Ref: {item.reference}</span>
                      {st.isConfirmed && item.rawRecord && (
                        <button
                          type="button"
                          onClick={() => setActiveReceipt(item.rawRecord)}
                          className="text-blue-600 font-semibold inline-flex items-center gap-1"
                        >
                          <Download className="w-3 h-3" /> Receipt
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>
      </div>

      {/* Dedicated Checkout Slide-Over Drawer */}
      <FeeCheckoutDrawer
        isOpen={checkoutOpen}
        onClose={() => setCheckoutOpen(false)}
        student={student}
        account={account}
        selectedCharge={checkoutTargetCharge}
        gatewayConfig={gatewayConfig}
        onPaymentVerified={() => setRefreshKey((k) => k + 1)}
        onViewReceipt={(rec) => {
          setCheckoutOpen(false);
          setActiveReceipt(rec);
        }}
      />

      {/* Official Printable PDF Receipt Modal */}
      {activeReceipt && (
        <FeeReceiptModal
          receipt={activeReceipt}
          student={student}
          college={college}
          onClose={() => setActiveReceipt(null)}
        />
      )}
    </div>
  );
};

export default ParentFeePortal;
