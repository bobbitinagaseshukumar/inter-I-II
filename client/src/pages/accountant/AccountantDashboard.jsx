import React, { useState, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Wallet,
  CreditCard,
  Search,
  CheckCircle2,
  XCircle,
  Clock,
  FileText,
  Printer,
  Download,
  Eye,
  AlertCircle,
  RefreshCw,
  DollarSign,
  Plus,
  Building2,
  X,
} from 'lucide-react';
import apiClient from '../../api/client';
import {
  formatINR,
  formatDate,
  resolveTransactionStatus,
  exportRowsToCSV,
} from '../../components/fees/feeUtils';
import { FeeReceiptModal } from '../../components/fees/FeeReceiptModal';
import { ConfirmDialog } from '../../components/ui/Modal/ConfirmDialog';

/**
 * Clean Fintech Accountant Portal
 * Covers financial overview, verification queue, cash collection, student accounts,
 * fee categories, reports, cash register, and official receipt management.
 */
const ACCOUNTANT_SLUG_TO_TAB = {
  '': 'verification',
  dashboard: 'verification',
  fees: 'verification',
  collect: 'cash',
  dues: 'students',
  reconciliation: 'transactions',
  receipts: 'transactions',
  reports: 'reports',
  categories: 'categories',
};

const ACCOUNTANT_TAB_TO_ROUTE = {
  verification: '/dashboard/accountant',
  cash: '/dashboard/accountant/collect',
  students: '/dashboard/accountant/dues',
  transactions: '/dashboard/accountant/reconciliation',
  reports: '/dashboard/accountant/reports',
  categories: '/dashboard/accountant/categories',
};

export const AccountantDashboard = ({ defaultTab = 'verification' }) => {
  const location = useLocation();
  const navigate = useNavigate();

  const resolveAccountantTab = (pathname, fallback) => {
    const clean = pathname.replace(/\/+$/, '');
    const segment = clean.split('/').pop() || '';
    if (clean === '/accountant' || clean === '/dashboard/accountant') return 'verification';
    return ACCOUNTANT_SLUG_TO_TAB[segment] || fallback;
  };

  const [activeTab, setActiveTab] = useState(() => resolveAccountantTab(location.pathname, defaultTab));
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setActiveTab(resolveAccountantTab(location.pathname, defaultTab));
  }, [location.pathname, defaultTab]);
  const [dashboardData, setDashboardData] = useState(null);
  const [chairmanOverview, setChairmanOverview] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [feedback, setFeedback] = useState({ type: '', message: '' });

  // Verification Queue
  const [utrSubmissions, setUtrSubmissions] = useState([]);
  const [utrFilter, setUtrFilter] = useState('pending_verification');
  const [loadingUtr, setLoadingUtr] = useState(false);
  const [selectedProof, setSelectedProof] = useState(null);
  const [rejectionModal, setRejectionModal] = useState(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [actionLoading, setActionLoading] = useState(false);

  // Cash Collection & Student Accounts
  const [studentSearch, setStudentSearch] = useState('');
  const [studentsList, setStudentsList] = useState([]);
  const [searchingStudents, setSearchingStudents] = useState(false);
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [studentLedger, setStudentLedger] = useState(null);
  const [cashAmount, setCashAmount] = useState('');
  const [cashFeeHeadId, setCashFeeHeadId] = useState('');
  const [payerName, setPayerName] = useState('');
  const [cashRemarks, setCashRemarks] = useState('');
  const [submittingCash, setSubmittingCash] = useState(false);

  // Fee Categories
  const [feeHeads, setFeeHeads] = useState([]);
  const [newHeadName, setNewHeadName] = useState('');
  const [newHeadCode, setNewHeadCode] = useState('');
  const [newHeadAmt, setNewHeadAmt] = useState('');
  const [creatingHead, setCreatingHead] = useState(false);

  // Transactions & Reports & Cash Register
  const [transactions, setTransactions] = useState([]);
  const [txSearch, setTxSearch] = useState('');
  const [txStatusFilter, setTxStatusFilter] = useState('all');
  const [reportsData, setReportsData] = useState(null);
  const [registerData, setRegisterData] = useState(null);
  const [depositBank, setDepositBank] = useState('State Bank of India');
  const [depositAmount, setDepositAmount] = useState('');
  const [depositSlipNumber, setDepositSlipNumber] = useState('');
  const [submittingDeposit, setSubmittingDeposit] = useState(false);

  // Receipt Modal & Confirmation Dialog
  const [activeReceipt, setActiveReceipt] = useState(null);
  const [confirmState, setConfirmState] = useState(null); // { type: 'cash' | 'verify', id?, payload? }

  const notify = (message, type = 'success') => {
    setFeedback({ type, message });
    setTimeout(() => setFeedback({ type: '', message: '' }), 5000);
  };

  // Load Overview Metrics & Categories
  useEffect(() => {
    const fetchCore = async () => {
      setLoading(true);
      try {
        const [accRes, chRes, headsRes, stRes] = await Promise.all([
          apiClient.get('/accountant/dashboard').catch(() => ({ data: null })),
          apiClient.get('/principal/finance/dashboard').catch(() => ({ data: null })),
          apiClient.get('/fees/heads').catch(() => ({ data: [] })),
          apiClient.get('/accountant/students?limit=25').catch(() => ({ data: { students: [] } })),
        ]);
        if (accRes?.data) setDashboardData(accRes.data);
        if (chRes?.data) setChairmanOverview(chRes.data);
        if (headsRes?.data) setFeeHeads(headsRes.data);
        if (stRes?.data?.students) setStudentsList(stRes.data.students);
      } finally {
        setLoading(false);
      }
    };
    fetchCore();
  }, [refreshKey]);

  // Load UTR Verification Queue
  useEffect(() => {
    if (activeTab === 'verification') {
      const fetchUtr = async () => {
        setLoadingUtr(true);
        try {
          const res = await apiClient.get(`/payments/offline/submissions?status=${utrFilter}`);
          setUtrSubmissions(res.data?.submissions || []);
        } catch {
          setUtrSubmissions([]);
        } finally {
          setLoadingUtr(false);
        }
      };
      fetchUtr();
    }
  }, [activeTab, utrFilter, refreshKey]);

  // Load Transactions
  const loadTransactions = async () => {
    try {
      const res = await apiClient.get(
        `/accountant/transactions?status=${txStatusFilter}&search=${encodeURIComponent(txSearch.trim())}`
      );
      setTransactions(res.data?.transactions || []);
    } catch {
      setTransactions([]);
    }
  };

  useEffect(() => {
    if (activeTab === 'transactions') loadTransactions();
  }, [activeTab, txStatusFilter, refreshKey]);

  // Load Reports & Cash Register
  useEffect(() => {
    if (activeTab === 'reports') {
      Promise.all([
        apiClient.get('/accountant/reports').catch(() => ({ data: null })),
        apiClient.get('/accountant/cash-register').catch(() => ({ data: null })),
      ]).then(([repRes, regRes]) => {
        if (repRes?.data) setReportsData(repRes.data);
        if (regRes?.data) setRegisterData(regRes.data);
      });
    }
  }, [activeTab, refreshKey]);

  const handleSearchStudents = async (e) => {
    e?.preventDefault();
    setSearchingStudents(true);
    try {
      const res = await apiClient.get(
        `/accountant/students?query=${encodeURIComponent(studentSearch.trim())}&limit=30`
      );
      setStudentsList(res.data?.students || []);
    } finally {
      setSearchingStudents(false);
    }
  };

  const handleSelectStudent = async (st) => {
    setSelectedStudent(st);
    setPayerName(`${st.first_name} ${st.last_name || ''}`.trim());
    try {
      const res = await apiClient.get(`/fees/student/${st.id}/ledger`);
      setStudentLedger(res.data || null);
      if (res.data?.account?.balance_due) {
        setCashAmount(String(res.data.account.balance_due));
      }
    } catch {
      setStudentLedger(null);
    }
  };

  const handleCollectCash = (e) => {
    e.preventDefault();
    if (!selectedStudent || !cashAmount || Number(cashAmount) <= 0) return;
    setConfirmState({ type: 'cash' });
  };

  const executeCashCollection = async () => {
    if (!selectedStudent || !cashAmount || Number(cashAmount) <= 0) return;

    setSubmittingCash(true);
    try {
      const res = await apiClient.post('/accountant/cash-collection', {
        studentId: selectedStudent.id,
        feeHeadId: cashFeeHeadId ? Number(cashFeeHeadId) : null,
        amount: Number(cashAmount),
        payerName: payerName.trim() || `${selectedStudent.first_name} ${selectedStudent.last_name || ''}`,
        remarks: cashRemarks.trim(),
      });
      notify(res.message || 'Authorized cash payment collected and receipt issued.');
      if (res.data?.receipt) {
        setActiveReceipt(res.data.receipt);
      }
      setCashRemarks('');
      setRefreshKey((k) => k + 1);
      handleSelectStudent(selectedStudent);
      setConfirmState(null);
    } catch (err) {
      notify(err.message || 'Cash collection failed.', 'error');
    } finally {
      setSubmittingCash(false);
    }
  };

  const handleVerifyUtr = async (submissionId) => {
    setActionLoading(true);
    try {
      const res = await apiClient.post(`/payments/offline/${submissionId}/verify`, {
        notes: 'Verified against bank statement by Accountant',
      });
      notify(res.message || 'Payment verified, ledger credited, and official receipt issued.');
      if (res.data?.receipt) {
        setActiveReceipt(res.data.receipt);
      }
      setSelectedProof(null);
      setRefreshKey((k) => k + 1);
    } catch (err) {
      notify(err.message || 'Verification failed.', 'error');
    } finally {
      setActionLoading(false);
    }
  };

  const handleRejectUtr = async (e) => {
    e.preventDefault();
    if (!rejectionModal || !rejectionReason.trim()) return;
    setActionLoading(true);
    try {
      await apiClient.post(`/payments/offline/${rejectionModal.id}/reject`, {
        rejectionReason: rejectionReason.trim(),
      });
      notify('Submission marked as rejected. Student fee balance remains unchanged.');
      setRejectionModal(null);
      setRejectionReason('');
      setRefreshKey((k) => k + 1);
    } catch (err) {
      notify(err.message || 'Rejection failed.', 'error');
    } finally {
      setActionLoading(false);
    }
  };

  const handleCreateHead = async (e) => {
    e.preventDefault();
    if (!newHeadName.trim() || !newHeadCode.trim()) return;
    setCreatingHead(true);
    try {
      await apiClient.post('/fees/heads', {
        name: newHeadName.trim(),
        code: newHeadCode.trim().toUpperCase(),
        default_amount: Number(newHeadAmt) || 0,
      });
      notify(`Fee category "${newHeadName.trim()}" created.`);
      setNewHeadName('');
      setNewHeadCode('');
      setNewHeadAmt('');
      setRefreshKey((k) => k + 1);
    } catch (err) {
      notify(err.message || 'Failed to add category.', 'error');
    } finally {
      setCreatingHead(false);
    }
  };

  const handleBankDeposit = async (e) => {
    e.preventDefault();
    if (!depositAmount || Number(depositAmount) <= 0) return;
    setSubmittingDeposit(true);
    try {
      await apiClient.post('/accountant/cash-deposits', {
        cashRegisterId: registerData?.id,
        bankName: depositBank,
        depositSlipNumber,
        amount: Number(depositAmount),
      });
      notify(`Bank deposit of ${formatINR(depositAmount)} reconciled cleanly.`);
      setDepositAmount('');
      setDepositSlipNumber('');
      setRefreshKey((k) => k + 1);
    } catch (err) {
      notify(err.message || 'Failed to record bank deposit.', 'error');
    } finally {
      setSubmittingDeposit(false);
    }
  };

  const exportPendingDuesCSV = () => {
    const dues = reportsData?.pendingDues || studentsList.filter((s) => Number(s.balance_due) > 0);
    exportRowsToCSV(
      'Pending_Student_Dues.csv',
      ['Roll / Adm No', 'Student', 'Section', 'Net Payable', 'Paid', 'Pending Balance'],
      dues.map((d) => [
        d.roll_number || d.admission_number,
        `${d.first_name} ${d.last_name || ''}`.trim(),
        `${d.branch_code || ''} ${d.section_name || ''}`.trim(),
        Number(d.net_payable || 0).toFixed(2),
        Number(d.total_paid || 0).toFixed(2),
        Number(d.balance_due || 0).toFixed(2),
      ])
    );
  };

  const totalAssigned = Number(chairmanOverview?.totalNetPayable ?? chairmanOverview?.totalFeesAssigned ?? 0);
  const totalCollected = Number(chairmanOverview?.totalFeesCollected ?? 0);
  const totalPending = Number(dashboardData?.totalOutstanding ?? chairmanOverview?.totalOutstanding ?? 0);
  const todayCollection = Number(dashboardData?.todayCollection ?? 0);
  const pendingQueueCount = Number(dashboardData?.pendingUtrVerificationsCount ?? 0);
  const verifiedOfflineTotal = Number(chairmanOverview?.totalUpiBankPayments ?? 0);
  const onlineTotal = Number(chairmanOverview?.totalOnlinePayments ?? 0);

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div className="bg-white border border-slate-200 rounded-2xl px-4 sm:px-6 lg:px-8 py-6 space-y-6 shadow-2xs">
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

        {/* Top Header */}
        <header className="pb-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <span className="text-2xs font-bold uppercase tracking-widest text-blue-600">
              Accountant Financial Operations
            </span>
            <h1 className="text-2xl font-bold text-slate-950 tracking-tight mt-0.5">
              Fee Collection & Verification Desk
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Verify UTR proofs, collect authorized counter cash, manage student accounts, and issue receipts.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setRefreshKey((k) => k + 1)}
            className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5 self-start sm:self-auto"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh Data</span>
          </button>
        </header>

        {/* Clean Financial Overview Grid (Zero Heavy Graphs) */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div className="bg-slate-50/70 border border-slate-200 rounded-xl p-4">
            <span className="text-xs text-slate-500 font-medium block">Total Assigned / Collected</span>
            <p className="text-lg font-bold text-slate-950 mt-1 tabular-nums">{formatINR(totalCollected)}</p>
            <span className="text-2xs text-slate-500">Out of {formatINR(totalAssigned)} assigned</span>
          </div>

          <div className="bg-slate-50/70 border border-slate-200 rounded-xl p-4">
            <span className="text-xs text-slate-500 font-medium block">Pending Collections</span>
            <p className="text-lg font-bold text-amber-700 mt-1 tabular-nums">{formatINR(totalPending)}</p>
            <span className="text-2xs text-slate-500">{dashboardData?.studentsPendingCount ?? 0} students pending</span>
          </div>

          <div className="bg-slate-50/70 border border-slate-200 rounded-xl p-4">
            <span className="text-xs text-slate-500 font-medium block">Today&apos;s Collection</span>
            <p className="text-lg font-bold text-emerald-700 mt-1 tabular-nums">{formatINR(todayCollection)}</p>
            <span className="text-2xs text-slate-500">
              Online {formatINR(onlineTotal)} • Verified Offline {formatINR(verifiedOfflineTotal)}
            </span>
          </div>

          <div className="bg-blue-50/50 border border-blue-200 rounded-xl p-4">
            <span className="text-xs text-slate-700 font-semibold block">Verification Queue</span>
            <p className="text-xl font-extrabold text-blue-700 mt-1 tabular-nums">{pendingQueueCount} Pending</p>
            <span className="text-2xs text-slate-600">
              {formatINR(dashboardData?.pendingUtrTotalAmount ?? 0)} awaiting review
            </span>
          </div>
        </section>

        {/* Sub Navigation Tabs */}
        <nav className="flex overflow-x-auto gap-1 border-b border-slate-200 pb-px text-xs font-semibold">
          {[
            { id: 'verification', label: `Verification Queue (${pendingQueueCount})` },
            { id: 'cash', label: 'Cash Payments' },
            { id: 'transactions', label: 'Transactions & Receipts' },
            { id: 'students', label: 'Student Accounts' },
            { id: 'categories', label: 'Fee Categories' },
            { id: 'reports', label: 'Reports & Cash Register' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setActiveTab(tab.id);
                if (location.pathname.startsWith('/dashboard/accountant') && ACCOUNTANT_TAB_TO_ROUTE[tab.id]) {
                  navigate(ACCOUNTANT_TAB_TO_ROUTE[tab.id]);
                }
              }}
              className={`px-4 py-2.5 border-b-2 whitespace-nowrap transition-colors ${
                activeTab === tab.id
                  ? 'border-blue-600 text-blue-600'
                  : 'border-transparent text-slate-500 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </nav>

        {/* =================================================================
            1. VERIFICATION QUEUE
            ================================================================= */}
        {activeTab === 'verification' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex gap-1.5 text-xs">
                {[
                  { id: 'pending_verification', label: 'Awaiting Verification' },
                  { id: 'verified', label: 'Verified' },
                  { id: 'rejected', label: 'Rejected' },
                  { id: 'all', label: 'All' },
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setUtrFilter(f.id)}
                    className={`px-3 py-1.5 rounded-lg font-semibold ${
                      utrFilter === f.id
                        ? 'bg-slate-900 text-white'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            {loadingUtr ? (
              <div className="py-10 text-center text-xs text-slate-400">Loading payment proofs...</div>
            ) : utrSubmissions.length === 0 ? (
              <div className="p-10 text-center text-xs text-slate-400 border border-slate-200 rounded-xl">
                No payment proof submissions in this status.
              </div>
            ) : (
              <div className="space-y-2.5">
                {utrSubmissions.map((sub) => (
                  <div
                    key={sub.id}
                    className="p-4 border border-slate-200 rounded-xl bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-slate-900 text-sm">
                          {sub.first_name} {sub.last_name || ''}
                        </span>
                        <span className="text-2xs font-mono text-slate-500">
                          {sub.roll_number || sub.admission_number}
                        </span>
                        <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-medium text-2xs">
                          {sub.branch_code || 'MPC'} {sub.section_name ? `Sec ${sub.section_name}` : ''}
                        </span>
                      </div>
                      <p className="text-slate-600">
                        Amount: <strong className="text-slate-950 tabular-nums">{formatINR(sub.amount)}</strong>
                        {' • '}UTR: <strong className="font-mono text-slate-900">{sub.reference_number}</strong>
                        {' • '}Method: {(sub.payment_method || 'UPI').toUpperCase()}
                        {' • '}Category: {sub.fee_category_name || 'Academic Fee'}
                      </p>
                      <p className="text-2xs text-slate-400">
                        Submitted on {formatDate(sub.created_at)}
                        {sub.rejection_reason ? ` • Rejection reason: ${sub.rejection_reason}` : ''}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {(sub.proof_image_url || sub.proof_pdf_url || sub.proof_document_url) && (
                        <button
                          type="button"
                          onClick={() => setSelectedProof(sub)}
                          className="px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 font-semibold inline-flex items-center gap-1"
                        >
                          <Eye className="w-3.5 h-3.5" /> Inspect Proof
                        </button>
                      )}
                      {sub.status === 'pending_verification' && (
                        <>
                          <button
                            type="button"
                            disabled={actionLoading}
                            onClick={() => setConfirmState({ type: 'verify', id: sub.id, student: sub.student_name, amount: sub.amount })}
                            className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
                          >
                            Verify & Issue Receipt
                          </button>
                          <button
                            type="button"
                            disabled={actionLoading}
                            onClick={() => setRejectionModal(sub)}
                            className="px-3 py-1.5 rounded-lg border border-red-200 text-red-700 hover:bg-red-50 font-semibold"
                          >
                            Reject
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* =================================================================
            2. CASH PAYMENTS COLLECTION
            ================================================================= */}
        {activeTab === 'cash' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-5 border border-slate-200 rounded-2xl p-5 space-y-4">
              <h3 className="text-sm font-bold text-slate-900">1. Find Student</h3>
              <form onSubmit={handleSearchStudents} className="flex gap-2 text-xs">
                <input
                  type="text"
                  value={studentSearch}
                  onChange={(e) => setStudentSearch(e.target.value)}
                  placeholder="Name, roll no, or section..."
                  className="flex-1 px-3 py-2 rounded-xl border border-slate-200"
                />
                <button type="submit" className="px-3.5 py-2 rounded-xl bg-slate-900 text-white font-semibold">
                  {searchingStudents ? '...' : 'Search'}
                </button>
              </form>

              <div className="divide-y divide-slate-100 border border-slate-100 rounded-xl max-h-96 overflow-y-auto text-xs">
                {studentsList.map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => handleSelectStudent(st)}
                    className={`w-full text-left p-3 flex items-center justify-between transition-colors ${
                      selectedStudent?.id === st.id ? 'bg-blue-50/70' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div>
                      <span className="font-semibold text-slate-900 block">
                        {st.first_name} {st.last_name || ''}
                      </span>
                      <span className="text-2xs text-slate-500">
                        {st.roll_number || st.admission_number} • {st.branch_code || 'MPC'} {st.section_name ? `Sec ${st.section_name}` : ''}
                      </span>
                    </div>
                    <span className="font-bold text-slate-800 tabular-nums">
                      Due {formatINR(st.balance_due)}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            <form
              onSubmit={handleCollectCash}
              className="lg:col-span-7 border border-slate-200 rounded-2xl p-6 space-y-4 text-xs bg-white h-fit"
            >
              <h3 className="text-sm font-bold text-slate-900">
                2. Record Authorized Cash Payment
              </h3>

              {selectedStudent && studentLedger ? (
                <>
                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <span className="font-bold text-slate-900 text-sm block">
                        {selectedStudent.first_name} {selectedStudent.last_name || ''}
                      </span>
                      <span className="text-2xs text-slate-500">
                        {selectedStudent.roll_number || selectedStudent.admission_number} • Net Payable {formatINR(studentLedger.account?.net_payable)}
                      </span>
                    </div>
                    <div className="text-right">
                      <span className="text-2xs text-slate-500 block">Outstanding Balance</span>
                      <span className="text-lg font-extrabold text-slate-950 tabular-nums">
                        {formatINR(studentLedger.account?.balance_due)}
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">Fee Category</label>
                      <select
                        value={cashFeeHeadId}
                        onChange={(e) => setCashFeeHeadId(e.target.value)}
                        className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-white"
                      >
                        <option value="">Auto-allocate oldest due</option>
                        {(studentLedger.charges || []).map((c) => (
                          <option key={c.id} value={c.fee_head_id}>
                            {c.fee_category} (Due: {formatINR(c.balance_amount)})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">Cash Amount (₹) *</label>
                      <input
                        type="number"
                        step="0.01"
                        min="1"
                        required
                        value={cashAmount}
                        onChange={(e) => setCashAmount(e.target.value)}
                        className="w-full px-3 py-2.5 rounded-xl border border-slate-200 font-bold text-slate-950 tabular-nums"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Received From (Payer Name)</label>
                    <input
                      type="text"
                      value={payerName}
                      onChange={(e) => setPayerName(e.target.value)}
                      className="w-full px-3 py-2.5 rounded-xl border border-slate-200"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Remarks</label>
                    <input
                      type="text"
                      value={cashRemarks}
                      onChange={(e) => setCashRemarks(e.target.value)}
                      placeholder="Counter receipt notes"
                      className="w-full px-3 py-2.5 rounded-xl border border-slate-200"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={submittingCash}
                    className="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold shadow-xs disabled:opacity-50"
                  >
                    {submittingCash ? 'Recording Cash...' : `Collect ${formatINR(cashAmount || 0)} & Generate Receipt`}
                  </button>
                </>
              ) : (
                <div className="py-12 text-center text-slate-400">
                  Select a student from the left list to collect counter cash and generate an official receipt.
                </div>
              )}
            </form>
          </div>
        )}

        {/* =================================================================
            3. TRANSACTIONS & RECEIPT MANAGEMENT
            ================================================================= */}
        {activeTab === 'transactions' && (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2.5 text-xs">
              <input
                type="text"
                value={txSearch}
                onChange={(e) => setTxSearch(e.target.value)}
                placeholder="Search receipt no, UTR, or student..."
                className="px-3.5 py-2 rounded-xl border border-slate-200 flex-1 min-w-[200px]"
              />
              <select
                value={txStatusFilter}
                onChange={(e) => setTxStatusFilter(e.target.value)}
                className="px-3 py-2 rounded-xl border border-slate-200 bg-white"
              >
                <option value="all">All Statuses</option>
                <option value="verified">Verified</option>
                <option value="pending_verification">Pending Verification</option>
                <option value="rejected">Rejected</option>
              </select>
              <button type="button" onClick={loadTransactions} className="px-4 py-2 rounded-xl bg-slate-900 text-white font-semibold">
                Filter
              </button>
            </div>

            <div className="border border-slate-200 rounded-xl overflow-hidden bg-white">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold">
                  <tr>
                    <th className="py-3 px-4">Receipt</th>
                    <th className="py-3 px-4">Student</th>
                    <th className="py-3 px-4 text-right">Amount</th>
                    <th className="py-3 px-4">Method & Ref</th>
                    <th className="py-3 px-4">Date</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">PDF Receipt</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {transactions.length === 0 ? (
                    <tr>
                      <td colSpan="7" className="py-8 text-center text-slate-400">No transactions found.</td>
                    </tr>
                  ) : (
                    transactions.map((tx) => {
                      const st = resolveTransactionStatus(tx);
                      return (
                        <tr key={tx.id} className="hover:bg-slate-50/70">
                          <td className="py-3 px-4 font-mono font-semibold text-slate-900">{tx.receipt_number || '—'}</td>
                          <td className="py-3 px-4">
                            <span className="font-semibold text-slate-900 block">
                              {tx.first_name} {tx.last_name || ''}
                            </span>
                            <span className="text-2xs text-slate-400">{tx.roll_number || tx.admission_number}</span>
                          </td>
                          <td className="py-3 px-4 text-right font-bold tabular-nums">{formatINR(tx.amount)}</td>
                          <td className="py-3 px-4">
                            <span className="uppercase block">{(tx.payment_method || tx.payment_mode || 'Online').replace(/_/g, ' ')}</span>
                            <span className="text-2xs font-mono text-slate-400">{tx.transaction_reference || '—'}</span>
                          </td>
                          <td className="py-3 px-4 text-slate-600">{formatDate(tx.transaction_date)}</td>
                          <td className="py-3 px-4">
                            <span className={`px-2 py-0.5 rounded-full text-2xs font-semibold border ${st.badgeClass}`}>
                              {st.label}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-right">
                            {st.isConfirmed ? (
                              <button
                                type="button"
                                onClick={() => setActiveReceipt(tx)}
                                className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-blue-50 text-slate-700 hover:text-blue-700 font-semibold text-2xs inline-flex items-center gap-1"
                              >
                                <Printer className="w-3.5 h-3.5" /> Receipt
                              </button>
                            ) : '—'}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* =================================================================
            4. STUDENT ACCOUNTS DIRECTORY
            ================================================================= */}
        {activeTab === 'students' && (
          <div className="space-y-4">
            <form onSubmit={handleSearchStudents} className="flex gap-2 text-xs max-w-md">
              <input
                type="text"
                value={studentSearch}
                onChange={(e) => setStudentSearch(e.target.value)}
                placeholder="Search student name, roll number, section..."
                className="flex-1 px-3.5 py-2 rounded-xl border border-slate-200"
              />
              <button type="submit" className="px-4 py-2 rounded-xl bg-slate-900 text-white font-semibold">
                Search
              </button>
            </form>

            <div className="border border-slate-200 rounded-xl overflow-hidden bg-white">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold">
                  <tr>
                    <th className="py-3 px-4">Student</th>
                    <th className="py-3 px-4">Section</th>
                    <th className="py-3 px-4 text-right">Net Payable</th>
                    <th className="py-3 px-4 text-right">Paid</th>
                    <th className="py-3 px-4 text-right">Pending</th>
                    <th className="py-3 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {studentsList.map((st) => (
                    <tr key={st.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4">
                        <span className="font-semibold text-slate-900 block">
                          {st.first_name} {st.last_name || ''}
                        </span>
                        <span className="text-2xs font-mono text-slate-400">
                          {st.roll_number || st.admission_number}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-slate-600">
                        {st.branch_code || 'MPC'} {st.section_name ? `• Sec ${st.section_name}` : ''}
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums">{formatINR(st.net_payable || st.total_fee)}</td>
                      <td className="py-3 px-4 text-right text-emerald-700 font-semibold tabular-nums">{formatINR(st.total_paid)}</td>
                      <td className="py-3 px-4 text-right font-bold text-slate-950 tabular-nums">{formatINR(st.balance_due)}</td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => {
                            handleSelectStudent(st);
                            setActiveTab('cash');
                          }}
                          className="text-blue-600 hover:text-blue-800 font-semibold text-2xs"
                        >
                          Collect Cash →
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* =================================================================
            5. FEE CATEGORIES
            ================================================================= */}
        {activeTab === 'categories' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <form onSubmit={handleCreateHead} className="lg:col-span-4 border border-slate-200 rounded-2xl p-5 space-y-3.5 text-xs bg-white h-fit">
              <h3 className="text-sm font-bold text-slate-900">Create Fee Category</h3>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Category Name *</label>
                <input
                  type="text"
                  required
                  value={newHeadName}
                  onChange={(e) => setNewHeadName(e.target.value)}
                  placeholder="e.g. Record Fee"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Category Code *</label>
                <input
                  type="text"
                  required
                  value={newHeadCode}
                  onChange={(e) => setNewHeadCode(e.target.value.toUpperCase())}
                  placeholder="e.g. RECORD"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 font-mono uppercase"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Default Amount (₹)</label>
                <input
                  type="number"
                  value={newHeadAmt}
                  onChange={(e) => setNewHeadAmt(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200"
                />
              </div>
              <button
                type="submit"
                disabled={creatingHead}
                className="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold"
              >
                {creatingHead ? 'Saving...' : 'Add Category'}
              </button>
            </form>

            <div className="lg:col-span-8 border border-slate-200 rounded-2xl overflow-hidden bg-white">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold">
                  <tr>
                    <th className="py-3 px-4">Fee Category</th>
                    <th className="py-3 px-4">Code</th>
                    <th className="py-3 px-4 text-right">Default Amount</th>
                    <th className="py-3 px-4 text-center">Frequency</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {feeHeads.map((fh) => (
                    <tr key={fh.id}>
                      <td className="py-3 px-4 font-semibold text-slate-900">{fh.name}</td>
                      <td className="py-3 px-4 font-mono text-slate-500">{fh.code}</td>
                      <td className="py-3 px-4 text-right font-semibold tabular-nums">{formatINR(fh.default_amount)}</td>
                      <td className="py-3 px-4 text-center capitalize text-slate-600">{(fh.payment_frequency || 'annual').replace('_', ' ')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* =================================================================
            6. REPORTS & CASH REGISTER
            ================================================================= */}
        {activeTab === 'reports' && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="text-sm font-bold text-slate-900">Collection & Dues Reports</h3>
              <button
                type="button"
                onClick={exportPendingDuesCSV}
                className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" /> Export Pending Dues CSV
              </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Section-Wise Collection Report */}
              <div className="border border-slate-200 rounded-xl overflow-hidden bg-white">
                <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 text-xs font-bold text-slate-700">
                  Section-Wise Collection Report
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
                    {(reportsData?.sectionCollection || []).map((row, idx) => (
                      <tr key={idx}>
                        <td className="py-2.5 px-4 font-medium">{row.branch_code} • {row.section_name}</td>
                        <td className="py-2.5 px-4 text-right text-emerald-700 font-semibold tabular-nums">{formatINR(row.total_collected)}</td>
                        <td className="py-2.5 px-4 text-right text-amber-700 font-semibold tabular-nums">{formatINR(row.total_pending)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Fee Category Totals Report */}
              <div className="border border-slate-200 rounded-xl overflow-hidden bg-white">
                <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 text-xs font-bold text-slate-700">
                  Fee Category Collection Report
                </div>
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="border-b border-slate-200 text-slate-500">
                    <tr>
                      <th className="py-2.5 px-4">Category</th>
                      <th className="py-2.5 px-4 text-right">Collected</th>
                      <th className="py-2.5 px-4 text-right">Pending</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(reportsData?.categoryTotals || []).map((row) => (
                      <tr key={row.id}>
                        <td className="py-2.5 px-4 font-medium">{row.category_name}</td>
                        <td className="py-2.5 px-4 text-right text-emerald-700 font-semibold tabular-nums">{formatINR(row.total_collected)}</td>
                        <td className="py-2.5 px-4 text-right text-amber-700 font-semibold tabular-nums">{formatINR(row.total_pending)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Cash Register & Bank Deposit Reconciliation */}
            <div className="border border-slate-200 rounded-2xl p-5 bg-slate-50/60 space-y-4 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h4 className="text-sm font-bold text-slate-900">Daily Cash Register & Bank Deposit</h4>
                  <p className="text-slate-500">
                    Cash in hand: <strong className="text-slate-900 tabular-nums">{formatINR(registerData?.closing_balance ?? 0)}</strong>
                    {' • '}Collected today: <strong className="text-emerald-700 tabular-nums">{formatINR(registerData?.cash_collected ?? 0)}</strong>
                  </p>
                </div>
              </div>

              <form onSubmit={handleBankDeposit} className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <input
                  type="text"
                  value={depositBank}
                  onChange={(e) => setDepositBank(e.target.value)}
                  placeholder="Bank Name"
                  className="px-3 py-2 rounded-xl border border-slate-200 bg-white"
                  required
                />
                <input
                  type="text"
                  value={depositSlipNumber}
                  onChange={(e) => setDepositSlipNumber(e.target.value)}
                  placeholder="Deposit Slip No"
                  className="px-3 py-2 rounded-xl border border-slate-200 bg-white font-mono"
                />
                <input
                  type="number"
                  step="0.01"
                  value={depositAmount}
                  onChange={(e) => setDepositAmount(e.target.value)}
                  placeholder="Deposit Amount (₹)"
                  className="px-3 py-2 rounded-xl border border-slate-200 bg-white font-bold"
                  required
                />
                <button
                  type="submit"
                  disabled={submittingDeposit}
                  className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-semibold"
                >
                  {submittingDeposit ? 'Recording...' : 'Record Bank Deposit'}
                </button>
              </form>
            </div>
          </div>
        )}
      </div>

      {/* Proof Inspection Modal */}
      {selectedProof && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <div className="bg-white rounded-2xl max-w-xl w-full p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <span className="text-sm font-bold text-slate-900">
                Inspect Proof — UTR {selectedProof.reference_number}
              </span>
              <button type="button" onClick={() => setSelectedProof(null)}>
                <X className="w-4 h-4 text-slate-500" />
              </button>
            </div>
            {(selectedProof.proof_image_url || selectedProof.proof_document_url || '').startsWith('data:application/pdf') ||
            selectedProof.proof_pdf_url ? (
              <iframe
                src={selectedProof.proof_pdf_url || selectedProof.proof_document_url}
                title="Proof PDF"
                className="w-full h-96 rounded-xl border border-slate-200"
              />
            ) : (
              <img
                src={selectedProof.proof_image_url || selectedProof.proof_document_url}
                alt="Uploaded Payment Proof"
                className="w-full max-h-96 object-contain rounded-xl border border-slate-200 bg-slate-50"
              />
            )}
            {selectedProof.status === 'pending_verification' && (
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => handleVerifyUtr(selectedProof.id)}
                  className="px-4 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold"
                >
                  Verify & Issue Receipt
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Reject Reason Modal */}
      {rejectionModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <form onSubmit={handleRejectUtr} className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 text-xs">
            <h3 className="text-sm font-bold text-slate-900">Reject Payment Submission</h3>
            <p className="text-slate-500">
              Explain why UTR <span className="font-mono font-bold">{rejectionModal.reference_number}</span> ({formatINR(rejectionModal.amount)}) cannot be verified:
            </p>
            <textarea
              rows={3}
              required
              value={rejectionReason}
              onChange={(e) => setRejectionReason(e.target.value)}
              placeholder="e.g. Transaction ID not reflected in bank statement"
              className="w-full px-3 py-2 rounded-xl border border-slate-200"
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setRejectionModal(null)} className="px-4 py-2 rounded-lg border border-slate-200">
                Cancel
              </button>
              <button type="submit" className="px-4 py-2 rounded-lg bg-red-600 text-white font-semibold">
                Confirm Rejection
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Official Receipt Modal */}
      {activeReceipt && (
        <FeeReceiptModal receipt={activeReceipt} onClose={() => setActiveReceipt(null)} />
      )}

      {/* Critical Transaction Confirmation */}
      <ConfirmDialog
        isOpen={!!confirmState}
        onClose={() => setConfirmState(null)}
        loading={submittingCash || actionLoading}
        type={confirmState?.type === 'verify' ? 'success' : 'info'}
        title={confirmState?.type === 'verify' ? 'Verify Offline Payment Proof' : 'Confirm Counter Cash Payment'}
        message={
          confirmState?.type === 'verify'
            ? `Verify offline UTR payment of ${formatINR(confirmState?.amount || 0)} and issue an official ledger receipt?`
            : `Record authorized cash payment of ${formatINR(cashAmount || 0)} for ${selectedStudent?.first_name || 'student'} and generate receipt?`
        }
        confirmText={confirmState?.type === 'verify' ? 'Verify & Issue Receipt' : 'Collect & Issue Receipt'}
        onConfirm={() => {
          if (confirmState?.type === 'verify') {
            const targetId = confirmState.id;
            setConfirmState(null);
            handleVerifyUtr(targetId);
          } else {
            executeCashCollection();
          }
        }}
      />
    </div>
  );
};

export default AccountantDashboard;
