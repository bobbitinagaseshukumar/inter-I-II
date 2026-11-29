import React, { useState, useEffect } from 'react';
import {
  Wallet, CreditCard, ArrowUpRight, Search, CheckCircle, XCircle, Clock,
  FileText, Printer, Download, Eye, AlertCircle, RefreshCw, ChevronRight,
  Building, User, DollarSign, ShieldCheck, ArrowDownRight, Plus, Upload, Filter
} from 'lucide-react';
import apiClient from '../../api/client';

export const AccountantDashboard = () => {
  const [activeTab, setActiveTab] = useState('overview');
  const [loading, setLoading] = useState(true);
  const [dashboardData, setDashboardData] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);

  // Quick Cash Collection States
  const [studentSearch, setStudentSearch] = useState('');
  const [searchingStudents, setSearchingStudents] = useState(false);
  const [searchResults, setSearchResults] = useState([]);
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [studentLedger, setStudentLedger] = useState(null);
  const [cashAmount, setCashAmount] = useState('');
  const [payerName, setPayerName] = useState('');
  const [cashRemarks, setCashRemarks] = useState('');
  const [submittingCash, setSubmittingCash] = useState(false);

  // UTR Verification States
  const [utrSubmissions, setUtrSubmissions] = useState([]);
  const [utrFilter, setUtrFilter] = useState('pending_verification');
  const [loadingUtr, setLoadingUtr] = useState(false);
  const [selectedProof, setSelectedProof] = useState(null);
  const [rejectionModal, setRejectionModal] = useState(null); // submission object
  const [rejectionReason, setRejectionReason] = useState('');
  const [actionLoading, setActionLoading] = useState(false);

  // Cash Register & Bank Deposit States
  const [registerData, setRegisterData] = useState(null);
  const [depositModal, setDepositModal] = useState(false);
  const [depositAmount, setDepositAmount] = useState('');
  const [depositBank, setDepositBank] = useState('State Bank of India (SBI)');
  const [depositSlipNumber, setDepositSlipNumber] = useState('');
  const [depositSlipUrl, setDepositSlipUrl] = useState('');
  const [submittingDeposit, setSubmittingDeposit] = useState(false);

  // Receipt Modal State
  const [activeReceipt, setActiveReceipt] = useState(null);
  const [receiptSearch, setReceiptSearch] = useState('');

  // Custom Fields State
  const [customFields, setCustomFields] = useState([]);
  const [newFieldKey, setNewFieldKey] = useState('');
  const [newFieldLabel, setNewFieldLabel] = useState('');
  const [newFieldType, setNewFieldType] = useState('text');

  // Load Dashboard Data
  useEffect(() => {
    const fetchDashboard = async () => {
      setLoading(true);
      try {
        const res = await apiClient.get('/accountant/dashboard');
        if (res.data) setDashboardData(res.data);
      } catch (err) {
        console.error('Failed to load accountant dashboard:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchDashboard();
  }, [refreshKey]);

  // Load UTR Submissions
  useEffect(() => {
    if (activeTab === 'utr_verification') {
      const fetchUtr = async () => {
        setLoadingUtr(true);
        try {
          const res = await apiClient.get(`/payments/offline/submissions?status=${utrFilter}`);
          setUtrSubmissions(res.data?.submissions || []);
        } catch (err) {
          console.error('Failed to load UTR submissions:', err);
        } finally {
          setLoadingUtr(false);
        }
      };
      fetchUtr();
    }
  }, [activeTab, utrFilter, refreshKey]);

  // Load Cash Register
  useEffect(() => {
    if (activeTab === 'cash_register') {
      const fetchRegister = async () => {
        try {
          const res = await apiClient.get('/accountant/cash-register');
          setRegisterData(res.data || null);
        } catch (err) {
          console.error('Failed to load register:', err);
        }
      };
      fetchRegister();
    }
  }, [activeTab, refreshKey]);

  // Load Custom Fields
  useEffect(() => {
    if (activeTab === 'custom_fields') {
      const fetchFields = async () => {
        try {
          const res = await apiClient.get('/accountant/custom-fields');
          setCustomFields(res.data || []);
        } catch (err) {
          console.error('Failed to load custom fields:', err);
        }
      };
      fetchFields();
    }
  }, [activeTab]);

  // Search Students for Cash Collection
  const handleSearchStudents = async (e) => {
    e.preventDefault();
    if (!studentSearch.trim()) return;
    setSearchingStudents(true);
    try {
      const res = await apiClient.get(`/accountant/students?query=${encodeURIComponent(studentSearch.trim())}`);
      setSearchResults(res.data?.students || []);
    } catch (err) {
      console.error('Student search failed:', err);
    } finally {
      setSearchingStudents(false);
    }
  };

  // Select Student & Load Ledger
  const handleSelectStudent = async (student) => {
    setSelectedStudent(student);
    try {
      const res = await apiClient.get(`/fees/student/${student.id}/ledger`);
      setStudentLedger(res.data || null);
      if (res.data?.account?.balance_due) {
        setCashAmount(res.data.account.balance_due);
      }
    } catch (err) {
      console.error('Failed to load student ledger:', err);
    }
  };

  // Submit Cash Collection
  const handleCollectCash = async (e) => {
    e.preventDefault();
    if (!selectedStudent || !cashAmount || Number(cashAmount) <= 0) return;
    setSubmittingCash(true);
    try {
      const res = await apiClient.post('/accountant/cash-collection', {
        studentId: selectedStudent.id,
        amount: Number(cashAmount),
        payerName: payerName || `${selectedStudent.first_name} ${selectedStudent.last_name || ''}`,
        remarks: cashRemarks,
      });
      if (res.data?.receipt) {
        setActiveReceipt(res.data.receipt);
      }
      // Refresh ledger & dashboard
      handleSelectStudent(selectedStudent);
      setRefreshKey((k) => k + 1);
      setCashRemarks('');
    } catch (err) {
      alert(err.message || 'Failed to record cash payment');
    } finally {
      setSubmittingCash(false);
    }
  };

  // Verify UTR Payment
  const handleVerifyUtr = async (submissionId) => {
    if (!window.confirm('Confirm that this UTR transaction has been verified against the college bank/UPI account?')) return;
    setActionLoading(true);
    try {
      const res = await apiClient.post(`/payments/offline/${submissionId}/verify`, {
        notes: 'Verified by counter accountant against live bank records',
      });
      if (res.data?.receipt) {
        setActiveReceipt(res.data.receipt);
      }
      setRefreshKey((k) => k + 1);
    } catch (err) {
      alert(err.message || 'Verification failed');
    } finally {
      setActionLoading(false);
    }
  };

  // Reject UTR Payment
  const handleRejectUtr = async (e) => {
    e.preventDefault();
    if (!rejectionModal || !rejectionReason.trim()) return;
    setActionLoading(true);
    try {
      await apiClient.post(`/payments/offline/${rejectionModal.id}/reject`, {
        rejectionReason: rejectionReason.trim(),
      });
      setRejectionModal(null);
      setRejectionReason('');
      setRefreshKey((k) => k + 1);
    } catch (err) {
      alert(err.message || 'Rejection failed');
    } finally {
      setActionLoading(false);
    }
  };

  // Record Bank Deposit
  const handleRecordDeposit = async (e) => {
    e.preventDefault();
    if (!depositAmount || Number(depositAmount) <= 0) return;
    setSubmittingDeposit(true);
    try {
      await apiClient.post('/accountant/cash-deposits', {
        cashRegisterId: registerData?.id,
        bankName: depositBank,
        depositSlipNumber,
        amount: Number(depositAmount),
        depositSlipUrl: depositSlipUrl || 'https://storage.intercollege.edu/slips/deposit-sample.pdf',
        notes: 'Regular bank cash remittance by accountant',
      });
      setDepositModal(false);
      setDepositAmount('');
      setDepositSlipNumber('');
      setRefreshKey((k) => k + 1);
    } catch (err) {
      alert(err.message || 'Deposit recording failed');
    } finally {
      setSubmittingDeposit(false);
    }
  };

  // Add Custom Field
  const handleAddCustomField = async (e) => {
    e.preventDefault();
    if (!newFieldKey || !newFieldLabel) return;
    try {
      const res = await apiClient.post('/accountant/custom-fields', {
        fieldKey: newFieldKey,
        fieldLabel: newFieldLabel,
        fieldType: newFieldType,
      });
      setCustomFields([...customFields, res.data]);
      setNewFieldKey('');
      setNewFieldLabel('');
    } catch (err) {
      alert(err.message || 'Failed to add custom field');
    }
  };

  return (
    <div className="min-h-screen bg-white text-slate-800">
      {/* Top Header Bar */}
      <header className="border-b border-slate-200 bg-white sticky top-0 z-30 px-6 py-4">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center font-bold text-lg shadow-sm">
              ₹
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl font-bold text-slate-900 tracking-tight">Accountant Financial Counter</h1>
                <span className="px-2.5 py-0.5 text-xs font-semibold rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                  Live Register Active
                </span>
              </div>
              <p className="text-xs text-slate-500">
                Official Cash Register • UTR Verification Desk • Student Ledgers • Receipts
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs">
              <Building className="w-4 h-4 text-slate-500" />
              <span className="text-slate-600">Counter:</span>
              <span className="font-semibold text-slate-900">Main Campus Counter 1</span>
            </div>
            <button
              onClick={() => setRefreshKey((k) => k + 1)}
              className="p-2 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-lg transition"
              title="Refresh Data"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="max-w-7xl mx-auto mt-4 flex items-center gap-2 overflow-x-auto border-t border-slate-100 pt-3 text-sm">
          {[
            { id: 'overview', label: 'Financial Overview', icon: DollarSign },
            { id: 'cash_collection', label: 'Cash Payment Entry', icon: Wallet },
            { id: 'utr_verification', label: 'UTR Verification Desk', icon: ShieldCheck, badge: dashboardData?.pendingUtrVerificationsCount },
            { id: 'cash_register', label: 'Cash Register & Bank Deposits', icon: Building },
            { id: 'all_receipts', label: 'Receipts & Audit', icon: FileText },
            { id: 'custom_fields', label: 'Custom Financial Fields', icon: Plus },
          ].map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium whitespace-nowrap transition-all ${
                  isActive
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{tab.label}</span>
                {tab.badge > 0 && (
                  <span className={`px-2 py-0.5 text-xs rounded-full font-bold ${
                    isActive ? 'bg-white text-blue-700' : 'bg-amber-100 text-amber-800'
                  }`}>
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </header>

      {/* Main Content Area */}
      <main className="max-w-7xl mx-auto p-6">
        {/* ========================================================= */}
        {/* TAB 1: FINANCIAL OVERVIEW */}
        {/* ========================================================= */}
        {activeTab === 'overview' && (
          <div className="space-y-6">
            {/* KPI Cards Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs">
                <div className="flex items-center justify-between text-slate-500 text-xs font-semibold uppercase tracking-wider">
                  <span>Today's Total Collection</span>
                  <DollarSign className="w-4 h-4 text-emerald-600" />
                </div>
                <div className="mt-2 text-2xl font-bold text-slate-900">
                  ₹{Number(dashboardData?.todayCollection || 0).toLocaleString('en-IN')}
                </div>
                <div className="mt-2 flex items-center gap-2 text-xs text-slate-500">
                  <span className="font-semibold text-emerald-600">Cash: ₹{Number(dashboardData?.todayCash || 0).toLocaleString('en-IN')}</span>
                  <span>•</span>
                  <span>Online: ₹{Number(dashboardData?.todayOnline || 0).toLocaleString('en-IN')}</span>
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs">
                <div className="flex items-center justify-between text-slate-500 text-xs font-semibold uppercase tracking-wider">
                  <span>Total Outstanding Fees</span>
                  <AlertCircle className="w-4 h-4 text-rose-600" />
                </div>
                <div className="mt-2 text-2xl font-bold text-slate-900">
                  ₹{Number(dashboardData?.totalOutstanding || 0).toLocaleString('en-IN')}
                </div>
                <div className="mt-2 text-xs text-slate-500">
                  {dashboardData?.studentsPendingCount || 0} students with pending dues
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs">
                <div className="flex items-center justify-between text-slate-500 text-xs font-semibold uppercase tracking-wider">
                  <span>Pending UTR Verification</span>
                  <Clock className="w-4 h-4 text-amber-600" />
                </div>
                <div className="mt-2 text-2xl font-bold text-amber-600">
                  {dashboardData?.pendingUtrVerificationsCount || 0} Submissions
                </div>
                <div className="mt-2 text-xs text-slate-500">
                  Claimed Amount: ₹{Number(dashboardData?.pendingUtrTotalAmount || 0).toLocaleString('en-IN')}
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs">
                <div className="flex items-center justify-between text-slate-500 text-xs font-semibold uppercase tracking-wider">
                  <span>Cash-in-Hand Available</span>
                  <Wallet className="w-4 h-4 text-blue-600" />
                </div>
                <div className="mt-2 text-2xl font-bold text-blue-700">
                  ₹{Number(dashboardData?.pendingCashReconciliation || 0).toLocaleString('en-IN')}
                </div>
                <div className="mt-2 text-xs text-slate-500">
                  Register Status: <span className="font-semibold text-emerald-600">Active</span>
                </div>
              </div>
            </div>

            {/* Recent Confirmed Transactions Table */}
            <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-xs">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="text-base font-bold text-slate-900">Recent Confirmed Collections</h2>
                  <p className="text-xs text-slate-500">Latest confirmed payments across cash, gateway, and verified UTRs</p>
                </div>
                <span className="text-xs text-slate-400">Live Database Feed</span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500 bg-slate-50/50">
                      <th className="py-3 px-4">Receipt #</th>
                      <th className="py-3 px-4">Student Name</th>
                      <th className="py-3 px-4">Admission No</th>
                      <th className="py-3 px-4">Branch/Sec</th>
                      <th className="py-3 px-4">Payment Method</th>
                      <th className="py-3 px-4 text-right">Amount</th>
                      <th className="py-3 px-4 text-center">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {dashboardData?.recentTransactions && dashboardData.recentTransactions.length > 0 ? (
                      dashboardData.recentTransactions.map((tx) => (
                        <tr key={tx.id} className="hover:bg-slate-50/60 transition">
                          <td className="py-3 px-4 font-mono text-xs font-medium text-blue-600">
                            {tx.receipt_number || 'N/A'}
                          </td>
                          <td className="py-3 px-4 font-medium text-slate-900">
                            {tx.first_name} {tx.last_name || ''}
                          </td>
                          <td className="py-3 px-4 text-xs text-slate-600 font-mono">
                            {tx.admission_number}
                          </td>
                          <td className="py-3 px-4 text-xs text-slate-600">
                            {tx.branch_code || 'MPC'} - {tx.section_name || 'A'}
                          </td>
                          <td className="py-3 px-4 text-xs">
                            <span className="px-2 py-0.5 rounded uppercase font-semibold text-[10px] bg-slate-100 text-slate-700">
                              {tx.payment_method}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-right font-bold text-slate-900">
                            ₹{Number(tx.amount).toLocaleString('en-IN')}
                          </td>
                          <td className="py-3 px-4 text-center">
                            <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">
                              <CheckCircle className="w-3 h-3" /> Confirmed
                            </span>
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan="7" className="py-8 text-center text-slate-400 text-xs">
                          No recent transactions recorded today yet.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Branch Collection Progress */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-xs">
                <h3 className="text-sm font-bold text-slate-900 mb-1">Branch-Wise Collection Breakdown</h3>
                <p className="text-xs text-slate-500 mb-4">Total fees collected categorized by academic branch</p>
                <div className="space-y-3">
                  {dashboardData?.branchBreakdown && dashboardData.branchBreakdown.length > 0 ? (
                    dashboardData.branchBreakdown.map((b, idx) => (
                      <div key={idx} className="flex items-center justify-between text-xs py-1.5 border-b border-slate-100">
                        <div>
                          <span className="font-semibold text-slate-900">{b.branch_name}</span>
                          <span className="text-slate-400 ml-1">({b.branch_code})</span>
                          <span className="text-slate-500 ml-2">Sec: {b.section_name || 'A'}</span>
                        </div>
                        <div className="font-bold text-slate-800">
                          ₹{Number(b.collected_amount).toLocaleString('en-IN')}
                        </div>
                      </div>
                    ))
                  ) : (
                    <p className="text-xs text-slate-400">No branch breakdown available yet.</p>
                  )}
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-xs">
                <h3 className="text-sm font-bold text-slate-900 mb-1">Accountant Counter Compliance</h3>
                <p className="text-xs text-slate-500 mb-4">Mandatory internal audit controls and reconciliation rules</p>
                <ul className="space-y-2.5 text-xs text-slate-600">
                  <li className="flex items-start gap-2">
                    <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span>Every cash transaction automatically generates a cryptographically unique receipt.</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span>UTR submissions must be checked against live bank credit before approval.</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span>Bank remittances reduce physical cash in hand and update the general journal.</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span>Historical transactions are immutable; adjustments require authorized reversal entries.</span>
                  </li>
                </ul>
              </div>
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* TAB 2: COUNTER CASH COLLECTION */}
        {/* ========================================================= */}
        {activeTab === 'cash_collection' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Left 2 Cols: Student Search & Ledger Details */}
            <div className="lg:col-span-2 space-y-6">
              <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-xs">
                <h2 className="text-base font-bold text-slate-900 mb-1">Search Student for Fee Collection</h2>
                <p className="text-xs text-slate-500 mb-4">Find student by Admission Number, Roll Number, or Full Name</p>

                <form onSubmit={handleSearchStudents} className="flex gap-2">
                  <div className="relative flex-1">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                    <input
                      type="text"
                      value={studentSearch}
                      onChange={(e) => setStudentSearch(e.target.value)}
                      placeholder="e.g. ADM-2026-001 or Rahul..."
                      className="w-full pl-9 pr-4 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={searchingStudents}
                    className="px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-semibold hover:bg-blue-700 transition"
                  >
                    {searchingStudents ? 'Searching...' : 'Search'}
                  </button>
                </form>

                {/* Search Results Dropdown/List */}
                {searchResults.length > 0 && !selectedStudent && (
                  <div className="mt-4 border border-slate-200 rounded-lg divide-y divide-slate-100 max-h-60 overflow-y-auto">
                    {searchResults.map((st) => (
                      <div
                        key={st.id}
                        onClick={() => handleSelectStudent(st)}
                        className="p-3 hover:bg-blue-50/50 cursor-pointer flex items-center justify-between text-xs transition"
                      >
                        <div>
                          <span className="font-bold text-slate-900">{st.first_name} {st.last_name || ''}</span>
                          <span className="text-slate-500 ml-2 font-mono">Adm: {st.admission_number}</span>
                          <span className="text-slate-500 ml-2">Roll: {st.roll_number || 'N/A'}</span>
                          <span className="text-slate-600 ml-2 font-medium">({st.branch_code} - Sec {st.section_name || 'A'})</span>
                        </div>
                        <div className="text-right">
                          <span className="text-slate-500">Balance: </span>
                          <span className="font-bold text-rose-600">₹{Number(st.balance_due || 0).toLocaleString('en-IN')}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Selected Student Ledger Overview */}
              {selectedStudent && studentLedger && (
                <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-xs space-y-6">
                  {/* Student Card */}
                  <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 rounded-full bg-slate-100 border border-slate-200 flex items-center justify-center font-bold text-slate-600">
                        {selectedStudent.first_name?.[0] || 'S'}
                      </div>
                      <div>
                        <h3 className="text-base font-bold text-slate-900">
                          {selectedStudent.first_name} {selectedStudent.last_name || ''}
                        </h3>
                        <p className="text-xs text-slate-500">
                          Adm: <span className="font-mono text-slate-800">{selectedStudent.admission_number}</span> • Roll: {selectedStudent.roll_number || 'N/A'} • {studentLedger.student?.branch_name} ({studentLedger.student?.section_name || 'A'})
                        </p>
                      </div>
                    </div>

                    <button
                      onClick={() => {
                        setSelectedStudent(null);
                        setStudentLedger(null);
                      }}
                      className="text-xs text-slate-400 hover:text-slate-600 underline"
                    >
                      Clear Selection
                    </button>
                  </div>

                  {/* Summary Metric Strip */}
                  <div className="grid grid-cols-4 gap-3 bg-slate-50 p-4 rounded-lg text-center text-xs">
                    <div>
                      <p className="text-slate-500">Agreed Total Fee</p>
                      <p className="text-base font-bold text-slate-900 mt-0.5">
                        ₹{Number(studentLedger.account?.net_payable || studentLedger.account?.total_fee || 0).toLocaleString('en-IN')}
                      </p>
                    </div>
                    <div>
                      <p className="text-slate-500">Concession</p>
                      <p className="text-base font-bold text-emerald-600 mt-0.5">
                        ₹{Number(studentLedger.account?.concession_amount || 0).toLocaleString('en-IN')}
                      </p>
                    </div>
                    <div>
                      <p className="text-slate-500">Total Paid</p>
                      <p className="text-base font-bold text-blue-600 mt-0.5">
                        ₹{Number(studentLedger.account?.total_paid || 0).toLocaleString('en-IN')}
                      </p>
                    </div>
                    <div>
                      <p className="text-slate-500">Remaining Balance</p>
                      <p className="text-base font-bold text-rose-600 mt-0.5">
                        ₹{Number(studentLedger.account?.balance_due || 0).toLocaleString('en-IN')}
                      </p>
                    </div>
                  </div>

                  {/* Itemized Fee Charges Table */}
                  <div>
                    <h4 className="text-xs font-bold uppercase text-slate-500 mb-2">Itemized Fee Charges</h4>
                    <div className="overflow-x-auto border border-slate-200 rounded-lg">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-200">
                          <tr>
                            <th className="py-2.5 px-3">Fee Category</th>
                            <th className="py-2.5 px-3 text-right">Payable</th>
                            <th className="py-2.5 px-3 text-right">Paid</th>
                            <th className="py-2.5 px-3 text-right">Balance</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {studentLedger.charges && studentLedger.charges.length > 0 ? (
                            studentLedger.charges.map((c, i) => (
                              <tr key={i} className="hover:bg-slate-50/50">
                                <td className="py-2.5 px-3 font-medium text-slate-800">
                                  {c.fee_category || c.fee_code || 'Fee Charge'}
                                </td>
                                <td className="py-2.5 px-3 text-right">
                                  ₹{Number(c.net_amount || c.charge_amount || 0).toLocaleString('en-IN')}
                                </td>
                                <td className="py-2.5 px-3 text-right text-emerald-600 font-medium">
                                  ₹{Number(c.paid_amount || 0).toLocaleString('en-IN')}
                                </td>
                                <td className="py-2.5 px-3 text-right font-bold text-rose-600">
                                  ₹{Number(c.balance_amount || 0).toLocaleString('en-IN')}
                                </td>
                              </tr>
                            ))
                          ) : (
                            <tr>
                              <td colSpan="4" className="py-3 text-center text-slate-400">
                                No individual charges assigned.
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Right 1 Col: Quick Cash Collection Form */}
            <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-xs h-fit space-y-4">
              <div className="border-b border-slate-100 pb-3">
                <h3 className="text-base font-bold text-slate-900">Record Cash Payment</h3>
                <p className="text-xs text-slate-500">Collect physical cash and issue authenticated receipt</p>
              </div>

              {!selectedStudent ? (
                <div className="p-6 text-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-lg">
                  Select a student from the search panel to enable cash collection.
                </div>
              ) : (
                <form onSubmit={handleCollectCash} className="space-y-4 text-xs">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Cash Amount Received (₹) <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      required
                      value={cashAmount}
                      onChange={(e) => setCashAmount(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Payer Name</label>
                    <input
                      type="text"
                      value={payerName}
                      onChange={(e) => setPayerName(e.target.value)}
                      placeholder="e.g. Parent / Guardian Name"
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Counter Remarks</label>
                    <textarea
                      rows="2"
                      value={cashRemarks}
                      onChange={(e) => setCashRemarks(e.target.value)}
                      placeholder="e.g. Term 1 partial cash receipt..."
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>

                  <div className="bg-amber-50 border border-amber-200 p-3 rounded-lg text-[11px] text-amber-800">
                    Recording cash immediately increases today's physical cash balance in the register and creates a ledger credit.
                  </div>

                  <button
                    type="submit"
                    disabled={submittingCash || Number(cashAmount) <= 0}
                    className="w-full py-2.5 bg-emerald-600 text-white rounded-lg font-bold text-sm hover:bg-emerald-700 transition disabled:opacity-50"
                  >
                    {submittingCash ? 'Recording Payment...' : 'Confirm & Collect Cash'}
                  </button>
                </form>
              )}
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* TAB 3: UTR VERIFICATION DESK */}
        {/* ========================================================= */}
        {activeTab === 'utr_verification' && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
              <div>
                <h2 className="text-base font-bold text-slate-900">Parent UTR & Bank Transfer Verification Desk</h2>
                <p className="text-xs text-slate-500">
                  Verify offline UPI & bank transfer submissions before balance deduction
                </p>
              </div>

              {/* Status Filter Tabs */}
              <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg text-xs font-medium">
                {['pending_verification', 'verified', 'rejected', 'all'].map((st) => (
                  <button
                    key={st}
                    onClick={() => setUtrFilter(st)}
                    className={`px-3 py-1.5 rounded-md capitalize transition ${
                      utrFilter === st
                        ? 'bg-white text-slate-900 font-bold shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {st.replace('_', ' ')}
                  </button>
                ))}
              </div>
            </div>

            {/* Submissions Table */}
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-xs">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-200">
                    <tr>
                      <th className="py-3 px-4">Student</th>
                      <th className="py-3 px-4">Admission No</th>
                      <th className="py-3 px-4">Branch/Sec</th>
                      <th className="py-3 px-4">Method & UTR</th>
                      <th className="py-3 px-4">Proof Document</th>
                      <th className="py-3 px-4 text-right">Amount Claimed</th>
                      <th className="py-3 px-4 text-center">Status</th>
                      <th className="py-3 px-4 text-center">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {loadingUtr ? (
                      <tr>
                        <td colSpan="8" className="py-8 text-center text-slate-400">
                          Loading UTR submissions...
                        </td>
                      </tr>
                    ) : utrSubmissions.length > 0 ? (
                      utrSubmissions.map((sub) => (
                        <tr key={sub.id} className="hover:bg-slate-50/50 transition">
                          <td className="py-3 px-4 font-bold text-slate-900">
                            {sub.first_name} {sub.last_name || ''}
                          </td>
                          <td className="py-3 px-4 font-mono text-slate-600">
                            {sub.admission_number}
                          </td>
                          <td className="py-3 px-4 text-slate-600">
                            {sub.branch_code} - {sub.section_name || 'A'}
                          </td>
                          <td className="py-3 px-4">
                            <span className="font-semibold text-slate-800 uppercase">{sub.payment_method}</span>
                            <div className="font-mono text-blue-600 text-[11px] font-bold">
                              UTR: {sub.reference_number}
                            </div>
                            {sub.bank_name && <span className="text-slate-400 text-[10px]">Bank: {sub.bank_name}</span>}
                          </td>
                          <td className="py-3 px-4">
                            {sub.proof_document_url || sub.proof_image_url || sub.proof_pdf_url ? (
                              <button
                                onClick={() => setSelectedProof(sub.proof_document_url || sub.proof_image_url || sub.proof_pdf_url)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-blue-50 text-blue-700 hover:bg-blue-100 text-xs font-semibold transition"
                              >
                                <Eye className="w-3.5 h-3.5" /> View Proof
                              </button>
                            ) : (
                              <span className="text-slate-400 text-[11px]">No proof uploaded</span>
                            )}
                          </td>
                          <td className="py-3 px-4 text-right font-bold text-slate-900 text-sm">
                            ₹{Number(sub.amount).toLocaleString('en-IN')}
                          </td>
                          <td className="py-3 px-4 text-center">
                            {sub.status === 'verified' ? (
                              <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700">
                                Verified
                              </span>
                            ) : sub.status === 'rejected' ? (
                              <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-rose-50 text-rose-700" title={sub.rejection_reason}>
                                Rejected
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-700">
                                Pending
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-4 text-center">
                            {sub.status === 'pending_verification' ? (
                              <div className="flex items-center justify-center gap-2">
                                <button
                                  onClick={() => handleVerifyUtr(sub.id)}
                                  disabled={actionLoading}
                                  className="px-2.5 py-1 bg-emerald-600 text-white rounded text-xs font-bold hover:bg-emerald-700 transition"
                                >
                                  Verify
                                </button>
                                <button
                                  onClick={() => setRejectionModal(sub)}
                                  disabled={actionLoading}
                                  className="px-2.5 py-1 bg-rose-600 text-white rounded text-xs font-bold hover:bg-rose-700 transition"
                                >
                                  Reject
                                </button>
                              </div>
                            ) : (
                              <span className="text-slate-400 text-[11px]">Processed</span>
                            )}
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan="8" className="py-8 text-center text-slate-400">
                          No submissions found in this state.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* TAB 4: CASH REGISTER & BANK DEPOSIT */}
        {/* ========================================================= */}
        {activeTab === 'cash_register' && (
          <div className="space-y-6">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <div>
                <h2 className="text-base font-bold text-slate-900">Physical Cash Register & Reconciliation</h2>
                <p className="text-xs text-slate-500">Track physical cash received, cash deposited into the bank, and closing balance</p>
              </div>

              <button
                onClick={() => setDepositModal(true)}
                className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg text-xs font-bold hover:bg-blue-700 transition shadow-xs"
              >
                <ArrowUpRight className="w-4 h-4" /> Deposit Cash into Bank
              </button>
            </div>

            {/* Daily Register Strip */}
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-5 text-center">
                <span className="text-xs text-slate-500 font-semibold uppercase">Opening Balance</span>
                <p className="text-2xl font-bold text-slate-800 mt-1">
                  ₹{Number(registerData?.opening_balance || 0).toLocaleString('en-IN')}
                </p>
              </div>

              <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-5 text-center">
                <span className="text-xs text-emerald-700 font-semibold uppercase">Cash Collected Today</span>
                <p className="text-2xl font-bold text-emerald-700 mt-1">
                  + ₹{Number(registerData?.cash_collected || 0).toLocaleString('en-IN')}
                </p>
              </div>

              <div className="bg-blue-50 border border-blue-200 rounded-xl p-5 text-center">
                <span className="text-xs text-blue-700 font-semibold uppercase">Deposited to Bank</span>
                <p className="text-2xl font-bold text-blue-700 mt-1">
                  - ₹{Number(registerData?.cash_deposited || 0).toLocaleString('en-IN')}
                </p>
              </div>

              <div className="bg-purple-50 border border-purple-200 rounded-xl p-5 text-center">
                <span className="text-xs text-purple-700 font-semibold uppercase">Cash in Hand (Closing)</span>
                <p className="text-2xl font-bold text-purple-800 mt-1">
                  ₹{Number(registerData?.closing_balance || 0).toLocaleString('en-IN')}
                </p>
              </div>
            </div>

            {/* Reconciliation Guidelines */}
            <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-xs">
              <h3 className="text-sm font-bold text-slate-900 mb-2">Cash Book & Liquidity Rules</h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                When cash is deposited into the college bank account, it reduces the physical cash-in-hand balance and is debited to the College Bank Account.
                It is strictly treated as an inter-account transfer, not a second student fee collection.
              </p>
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* TAB 5: ALL RECEIPTS & SEARCH */}
        {/* ========================================================= */}
        {activeTab === 'all_receipts' && (
          <div className="space-y-6">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <div>
                <h2 className="text-base font-bold text-slate-900">Official Payment Receipts Archive</h2>
                <p className="text-xs text-slate-500">Search and verify generated fee receipts by receipt number or student name</p>
              </div>

              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={receiptSearch}
                  onChange={(e) => setReceiptSearch(e.target.value)}
                  placeholder="Receipt # e.g. REC-2026..."
                  className="pl-9 pr-3 py-1.5 border border-slate-300 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-xs">
              <p className="text-xs text-slate-500 mb-4">
                To view or print any receipt, enter the unique receipt number in the search bar or click on any transaction from the overview tab.
              </p>
              <div className="flex gap-2">
                <button
                  onClick={async () => {
                    if (!receiptSearch.trim()) return;
                    try {
                      const res = await apiClient.get(`/receipts/${receiptSearch.trim()}`);
                      setActiveReceipt(res.data);
                    } catch (err) {
                      alert('Receipt not found.');
                    }
                  }}
                  className="px-4 py-2 bg-blue-600 text-white rounded-lg text-xs font-bold hover:bg-blue-700 transition"
                >
                  Retrieve Receipt
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* TAB 6: CUSTOM FINANCIAL FIELDS */}
        {/* ========================================================= */}
        {activeTab === 'custom_fields' && (
          <div className="space-y-6">
            <div className="border-b border-slate-100 pb-4">
              <h2 className="text-base font-bold text-slate-900">Configurable Accountant Record Fields</h2>
              <p className="text-xs text-slate-500">Add dynamic financial data fields without altering database schema</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Existing Fields */}
              <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-xs">
                <h3 className="text-sm font-bold text-slate-900 mb-3">Active Accounting Fields</h3>
                <div className="space-y-2">
                  {customFields.map((f) => (
                    <div key={f.id} className="p-3 bg-slate-50 border border-slate-100 rounded-lg flex items-center justify-between text-xs">
                      <div>
                        <p className="font-bold text-slate-900">{f.field_label}</p>
                        <p className="font-mono text-slate-500 text-[10px]">key: {f.field_key} • type: {f.field_type}</p>
                      </div>
                      <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-blue-50 text-blue-700">
                        {f.is_required ? 'Required' : 'Optional'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Add New Field Form */}
              <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-xs">
                <h3 className="text-sm font-bold text-slate-900 mb-3">Create New Custom Field</h3>
                <form onSubmit={handleAddCustomField} className="space-y-3 text-xs">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Field Label</label>
                    <input
                      type="text"
                      required
                      value={newFieldLabel}
                      onChange={(e) => {
                        setNewFieldLabel(e.target.value);
                        setNewFieldKey(e.target.value.toLowerCase().replace(/[^a-z0-9]/g, '_'));
                      }}
                      placeholder="e.g. Bank Branch Location"
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Field Key (Auto)</label>
                    <input
                      type="text"
                      required
                      value={newFieldKey}
                      onChange={(e) => setNewFieldKey(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono text-slate-600"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Field Type</label>
                    <select
                      value={newFieldType}
                      onChange={(e) => setNewFieldType(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
                    >
                      <option value="text">Text</option>
                      <option value="number">Number</option>
                      <option value="date">Date</option>
                    </select>
                  </div>

                  <button
                    type="submit"
                    className="w-full py-2 bg-blue-600 text-white rounded-lg font-bold text-xs hover:bg-blue-700 transition"
                  >
                    Save Field Definition
                  </button>
                </form>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* ========================================================= */}
      {/* MODAL 1: OFFICIAL RECEIPT VIEWER / PRINTER */}
      {/* ========================================================= */}
      {activeReceipt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-8 shadow-2xl space-y-6 max-h-[90vh] overflow-y-auto">
            {/* Printable Receipt Paper */}
            <div id="official-receipt-print" className="border border-slate-200 rounded-xl p-6 bg-white space-y-6">
              {/* College Header */}
              <div className="text-center border-b border-slate-200 pb-4">
                <div className="w-12 h-12 rounded-xl bg-blue-700 text-white mx-auto flex items-center justify-center font-bold text-xl mb-2">
                  SC
                </div>
                <h2 className="text-xl font-extrabold text-slate-900 tracking-tight">
                  SRI CHAITANYA INTERMEDIATE JUNIOR COLLEGE
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Affiliated to Board of Intermediate Education • Main Campus, Highway Road
                </p>
                <div className="mt-2 inline-block px-3 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[11px] font-bold uppercase tracking-wider">
                  Official Fee Payment Receipt
                </div>
              </div>

              {/* Receipt Metadata Grid */}
              <div className="grid grid-cols-2 text-xs gap-3">
                <div>
                  <span className="text-slate-400">Receipt No: </span>
                  <span className="font-mono font-bold text-slate-900">{activeReceipt.receipt_number || activeReceipt.receiptNumber}</span>
                </div>
                <div className="text-right">
                  <span className="text-slate-400">Date: </span>
                  <span className="font-semibold text-slate-800">
                    {new Date(activeReceipt.receipt_date || Date.now()).toLocaleDateString('en-IN')}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400">Student Name: </span>
                  <span className="font-bold text-slate-900">
                    {activeReceipt.snapshot_data?.studentName || activeReceipt.first_name || 'Student'}
                  </span>
                </div>
                <div className="text-right">
                  <span className="text-slate-400">Admission No: </span>
                  <span className="font-mono font-bold text-slate-900">
                    {activeReceipt.snapshot_data?.admissionNumber || activeReceipt.admission_number}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400">Payment Mode: </span>
                  <span className="font-semibold text-slate-800 uppercase">{activeReceipt.payment_method}</span>
                </div>
                <div className="text-right">
                  <span className="text-slate-400">Ref / UTR: </span>
                  <span className="font-mono text-slate-800">{activeReceipt.transaction_reference || 'N/A'}</span>
                </div>
              </div>

              {/* Amount Breakdown Box */}
              <div className="bg-slate-50 rounded-lg p-4 border border-slate-200">
                <div className="flex items-center justify-between text-xs py-1">
                  <span className="text-slate-600">Total Confirmed Payment Received:</span>
                  <span className="text-lg font-extrabold text-slate-900">
                    ₹{Number(activeReceipt.amount_paid || activeReceipt.amountPaid || 0).toLocaleString('en-IN')}
                  </span>
                </div>
                {activeReceipt.snapshot_data?.remainingBalance !== undefined && (
                  <div className="flex items-center justify-between text-xs py-1 border-t border-slate-200 mt-2 pt-2">
                    <span className="text-slate-500">Remaining Balance Due:</span>
                    <span className="font-bold text-rose-600">
                      ₹{Number(activeReceipt.snapshot_data?.remainingBalance || 0).toLocaleString('en-IN')}
                    </span>
                  </div>
                )}
              </div>

              {/* Institutional Seal & Signatures */}
              <div className="flex items-end justify-between pt-6 text-[11px] text-slate-500">
                <div>
                  <p className="font-semibold text-slate-700">Sri Chaitanya Accounts Branch</p>
                  <p className="text-[10px] text-slate-400">System verified & logged into general ledger</p>
                </div>
                <div className="text-center">
                  <div className="w-24 border-b border-slate-400 mb-1 mx-auto"></div>
                  <p className="font-semibold text-slate-700">Authorized Signatory</p>
                </div>
              </div>
            </div>

            {/* Modal Actions */}
            <div className="flex items-center justify-between">
              <button
                onClick={() => setActiveReceipt(null)}
                className="px-4 py-2 border border-slate-300 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-50 transition"
              >
                Close
              </button>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-600 text-white rounded-lg text-xs font-bold hover:bg-blue-700 transition"
                >
                  <Printer className="w-4 h-4" /> Print Official Bill
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* MODAL 2: PROOF IMAGE / PDF PREVIEW */}
      {/* ========================================================= */}
      {selectedProof && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <div className="bg-white rounded-2xl max-w-3xl w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-sm font-bold text-slate-900">Uploaded Payment Proof Evidence</h3>
              <button
                onClick={() => setSelectedProof(null)}
                className="text-xs text-slate-400 hover:text-slate-600"
              >
                ✕ Close
              </button>
            </div>

            <div className="max-h-[70vh] overflow-y-auto flex items-center justify-center p-4 bg-slate-50 rounded-xl">
              {selectedProof.endsWith('.pdf') ? (
                <iframe src={selectedProof} className="w-full h-96 border rounded-lg" title="PDF Receipt Proof" />
              ) : (
                <img src={selectedProof} alt="Payment Proof" className="max-w-full max-h-96 object-contain rounded-lg shadow-xs" />
              )}
            </div>

            <div className="flex justify-end">
              <a
                href={selectedProof}
                target="_blank"
                rel="noreferrer"
                download
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-slate-800 text-white rounded-lg text-xs font-semibold hover:bg-slate-900 transition"
              >
                <Download className="w-4 h-4" /> Download Original File
              </a>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* MODAL 3: REJECTION REASON PROMPT */}
      {/* ========================================================= */}
      {rejectionModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="border-b border-slate-100 pb-3">
              <h3 className="text-sm font-bold text-rose-700">Reject Payment Submission</h3>
              <p className="text-xs text-slate-500 mt-1">
                A formal rejection reason is required and will be dispatched to the parent.
              </p>
            </div>

            <form onSubmit={handleRejectUtr} className="space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Rejection Reason <span className="text-rose-500">*</span>
                </label>
                <textarea
                  rows="3"
                  required
                  value={rejectionReason}
                  onChange={(e) => setRejectionReason(e.target.value)}
                  placeholder="e.g. UTR not reflected in college bank statement; incorrect amount claimed..."
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs focus:ring-2 focus:ring-rose-500"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setRejectionModal(null);
                    setRejectionReason('');
                  }}
                  className="px-4 py-2 border border-slate-300 rounded-lg text-xs font-semibold hover:bg-slate-50 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={actionLoading || !rejectionReason.trim()}
                  className="px-4 py-2 bg-rose-600 text-white rounded-lg text-xs font-bold hover:bg-rose-700 transition"
                >
                  {actionLoading ? 'Rejecting...' : 'Confirm Rejection'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* MODAL 4: BANK DEPOSIT MODAL */}
      {/* ========================================================= */}
      {depositModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="border-b border-slate-100 pb-3">
              <h3 className="text-sm font-bold text-slate-900">Record Cash Deposit into Bank</h3>
              <p className="text-xs text-slate-500 mt-1">
                Remit physical cash-in-hand to college bank account
              </p>
            </div>

            <form onSubmit={handleRecordDeposit} className="space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Remittance Amount (₹) <span className="text-rose-500">*</span>
                </label>
                <input
                  type="number"
                  step="0.01"
                  required
                  value={depositAmount}
                  onChange={(e) => setDepositAmount(e.target.value)}
                  max={registerData?.closing_balance || 9999999}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-bold"
                />
                <span className="text-[11px] text-slate-400">
                  Max available cash: ₹{Number(registerData?.closing_balance || 0).toLocaleString('en-IN')}
                </span>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Bank Name</label>
                <input
                  type="text"
                  required
                  value={depositBank}
                  onChange={(e) => setDepositBank(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Deposit Slip / Challan Number</label>
                <input
                  type="text"
                  value={depositSlipNumber}
                  onChange={(e) => setDepositSlipNumber(e.target.value)}
                  placeholder="e.g. SLIP-SBI-2026-904"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs font-mono"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setDepositModal(false)}
                  className="px-4 py-2 border border-slate-300 rounded-lg text-xs font-semibold hover:bg-slate-50 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingDeposit || Number(depositAmount) <= 0}
                  className="px-4 py-2 bg-blue-600 text-white rounded-lg text-xs font-bold hover:bg-blue-700 transition"
                >
                  {submittingDeposit ? 'Recording...' : 'Record Remittance'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default AccountantDashboard;
