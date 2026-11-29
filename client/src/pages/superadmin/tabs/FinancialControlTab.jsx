import React, { useState, useEffect } from 'react';
import {
  DollarSign, Wallet, CreditCard, Users, BookOpen, Layers,
  CheckCircle, AlertCircle, RefreshCw, Eye, Plus, ArrowRight,
  TrendingUp, Building, ShieldCheck, FileText, ChevronRight
} from 'lucide-react';
import apiClient from '../../../api/client';

export const FinancialControlTab = () => {
  const [subTab, setSubTab] = useState('overview'); // 'overview', 'negotiation', 'section_fees', 'ledgers'
  const [loading, setLoading] = useState(true);
  const [overview, setOverview] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);

  // Student Search for Negotiation & Ledgers
  const [searchQuery, setSearchQuery] = useState('');
  const [students, setStudents] = useState([]);
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [studentLedger, setStudentLedger] = useState(null);

  // Fee Negotiation Form State
  const [origFee, setOrigFee] = useState(45000);
  const [concessionAmt, setConcessionAmt] = useState(5000);
  const [concessionReason, setConcessionReason] = useState('Merit Scholarship / Principal Special Concession');
  const [agreedFee, setAgreedFee] = useState(40000);
  const [installments, setInstallments] = useState([
    { name: 'Term 1 / Admission', amount: 20000, due_date: '2026-06-30' },
    { name: 'Term 2', amount: 10000, due_date: '2026-10-31' },
    { name: 'Term 3', amount: 10000, due_date: '2027-01-31' },
  ]);
  const [specialTerms, setSpecialTerms] = useState('Approved by Principal during admission discussion');
  const [parentEmail, setParentEmail] = useState('');
  const [savingAgreement, setSavingAgreement] = useState(false);
  const [agreementSuccess, setAgreementSuccess] = useState('');

  // Section-Wise Fee Assignment State
  const [feeCategories, setFeeCategories] = useState([
    { id: 1, name: 'Tuition Fee', code: 'TUITION' },
    { id: 4, name: 'Record Fee', code: 'RECORD' },
    { id: 5, name: 'Functions Fee', code: 'FUNCTIONS' },
    { id: 6, name: 'Examination Fee', code: 'EXAM' },
    { id: 7, name: 'Laboratory Fee', code: 'LAB' },
  ]);
  const [selectedHeadId, setSelectedHeadId] = useState(4); // Record Fee
  const [newCategoryName, setNewCategoryName] = useState('');
  const [newCategoryCode, setNewCategoryCode] = useState('');
  const [selectedBranch, setSelectedBranch] = useState(1); // MPC
  const [selectedYear, setSelectedYear] = useState(1); // 1st Year
  const [selectedSection, setSelectedSection] = useState(1); // Section A
  const [sectionFeeAmount, setSectionFeeAmount] = useState(500);
  const [sectionDueDate, setSectionDueDate] = useState('2026-08-31');
  const [previewResult, setPreviewResult] = useState(null);
  const [assigningSectionFee, setAssigningSectionFee] = useState(false);
  const [sectionSuccessMsg, setSectionSuccessMsg] = useState('');

  // Load Overview Data
  useEffect(() => {
    const fetchOverview = async () => {
      setLoading(true);
      try {
        const res = await apiClient.get('/chairman/finance/dashboard');
        setOverview(res.data || null);
      } catch (err) {
        console.error('Failed to load chairman finance overview:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchOverview();
  }, [refreshKey]);

  // Load Students for Selection
  useEffect(() => {
    const fetchStudents = async () => {
      try {
        const res = await apiClient.get('/accountant/students?limit=25');
        const stList = res.data?.students || [];
        setStudents(stList);
        if (stList.length > 0 && !selectedStudent) {
          setSelectedStudent(stList[0]);
        }
      } catch (err) {
        console.error('Failed to load students:', err);
      }
    };
    fetchStudents();
  }, []);

  // Update agreed fee calculation automatically
  useEffect(() => {
    const orig = Number(origFee) || 0;
    const conc = Number(concessionAmt) || 0;
    setAgreedFee(Math.max(0, orig - conc));
  }, [origFee, concessionAmt]);

  // Preview Section Assignment
  const handlePreviewSection = async () => {
    try {
      const res = await apiClient.post('/fees/section-preview', {
        feeHeadId: selectedHeadId,
        branchId: selectedBranch,
        yearId: selectedYear,
        sectionId: selectedSection,
        amountPerStudent: Number(sectionFeeAmount),
      });
      setPreviewResult(res.data);
    } catch (err) {
      console.error('Preview failed:', err);
    }
  };

  // Submit Section Fee Assignment
  const handleAssignSectionFee = async (e) => {
    e.preventDefault();
    setAssigningSectionFee(true);
    setSectionSuccessMsg('');
    try {
      const res = await apiClient.post('/fees/section-assignments', {
        feeHeadId: selectedHeadId,
        branchId: selectedBranch,
        yearId: selectedYear,
        sectionId: selectedSection,
        amountPerStudent: Number(sectionFeeAmount),
        dueDate: sectionDueDate,
        remarks: 'Assigned via Principal Financial Management Console',
      });
      setSectionSuccessMsg(res.data?.message || 'Section fee successfully assigned to enrolled students!');
      setRefreshKey((k) => k + 1);
    } catch (err) {
      alert(err.message || 'Section fee assignment failed');
    } finally {
      setAssigningSectionFee(false);
    }
  };

  // Save Individual Admission Agreement
  const handleSaveAgreement = async (e) => {
    e.preventDefault();
    if (!selectedStudent) return;
    setSavingAgreement(true);
    setAgreementSuccess('');

    try {
      await apiClient.post('/fees/admission-agreement', {
        studentId: selectedStudent.id,
        originalFeeAmount: Number(origFee),
        concessionAmount: Number(concessionAmt),
        concessionReason: concessionReason.trim(),
        finalAgreedAmount: Number(agreedFee),
        installments,
        specialTerms,
        parentEmail,
      });
      setAgreementSuccess(`Agreed fee of ₹${agreedFee.toLocaleString('en-IN')} successfully assigned to ${selectedStudent.first_name}!`);
      setRefreshKey((k) => k + 1);
    } catch (err) {
      alert(err.message || 'Failed to save fee agreement');
    } finally {
      setSavingAgreement(false);
    }
  };

  // View Student Ledger Modal / Details
  const handleOpenLedger = async (st) => {
    try {
      const res = await apiClient.get(`/fees/student/${st.id}/ledger`);
      setStudentLedger(res.data);
    } catch (err) {
      console.error('Failed to load ledger:', err);
    }
  };

  return (
    <div className="space-y-6">
      {/* Sub Navigation Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-slate-200 pb-3 gap-3">
        <div className="flex items-center gap-2 overflow-x-auto text-xs">
          {[
            { id: 'overview', label: 'Chairman Financial Overview', icon: DollarSign },
            { id: 'negotiation', label: 'Admission Fee Negotiation', icon: Users },
            { id: 'section_fees', label: 'Section-Wise Dynamic Fees', icon: Layers },
            { id: 'ledgers', label: 'Student Master Ledgers', icon: BookOpen },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = subTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setSubTab(tab.id)}
                className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg font-bold transition ${
                  active
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        <button
          onClick={() => setRefreshKey((k) => k + 1)}
          className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg shrink-0 self-end sm:self-auto"
          title="Refresh"
        >
          <RefreshCw className="w-4 h-4" />
        </button>
      </div>

      {/* ========================================================= */}
      {/* 1. CHAIRMAN FINANCIAL OVERVIEW */}
      {/* ========================================================= */}
      {subTab === 'overview' && (
        <div className="space-y-6">
          {/* High-Level Financial Metrics Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs">
              <span className="text-xs text-slate-500 font-semibold uppercase">Total Fees Assigned</span>
              <p className="text-2xl font-extrabold text-slate-900 mt-1">
                ₹{Number(overview?.totalFeesAssigned || 0).toLocaleString('en-IN')}
              </p>
              <p className="text-[11px] text-slate-400 mt-1">Institutional Gross Receivable</p>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs">
              <span className="text-xs text-slate-500 font-semibold uppercase">Total Fees Collected</span>
              <p className="text-2xl font-extrabold text-emerald-600 mt-1">
                ₹{Number(overview?.totalFeesCollected || 0).toLocaleString('en-IN')}
              </p>
              <div className="flex gap-2 text-[11px] text-slate-500 mt-1">
                <span>Cash: ₹{Number(overview?.totalCashCollected || 0).toLocaleString('en-IN')}</span>
                <span>•</span>
                <span>Online: ₹{Number(overview?.totalOnlinePayments || 0).toLocaleString('en-IN')}</span>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs">
              <span className="text-xs text-slate-500 font-semibold uppercase">Total Outstanding Fees</span>
              <p className="text-2xl font-extrabold text-rose-600 mt-1">
                ₹{Number(overview?.totalOutstanding || 0).toLocaleString('en-IN')}
              </p>
              <p className="text-[11px] text-slate-400 mt-1">Unpaid Student Balances</p>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs">
              <span className="text-xs text-slate-500 font-semibold uppercase">Liquid Cash in Hand</span>
              <p className="text-2xl font-extrabold text-blue-600 mt-1">
                ₹{Number(overview?.cashInHandBalance || 0).toLocaleString('en-IN')}
              </p>
              <p className="text-[11px] text-slate-400 mt-1">
                Bank Deposits: ₹{Number(overview?.bankDepositTotal || 0).toLocaleString('en-IN')}
              </p>
            </div>
          </div>

          {/* Detailed Financial Breakdowns */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Branch Collection Progress */}
            <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-xs space-y-3">
              <h3 className="text-sm font-bold text-slate-900">Branch-Wise Collection Performance</h3>
              <div className="space-y-3">
                {overview?.branchBreakdown && overview.branchBreakdown.length > 0 ? (
                  overview.branchBreakdown.map((b, idx) => (
                    <div key={idx} className="flex items-center justify-between text-xs py-2 border-b border-slate-100">
                      <div>
                        <span className="font-bold text-slate-900">{b.branch_name}</span>
                        <span className="text-slate-400 ml-1">({b.branch_code})</span>
                        <p className="text-[11px] text-slate-500">Paying Students: {b.paying_students_count || 0}</p>
                      </div>
                      <div className="text-right">
                        <span className="font-extrabold text-slate-900">
                          ₹{Number(b.collected_amount).toLocaleString('en-IN')}
                        </span>
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="text-xs text-slate-400 py-3 text-center">No branch metrics available.</p>
                )}
              </div>
            </div>

            {/* Accountant Performance */}
            <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-xs space-y-3">
              <h3 className="text-sm font-bold text-slate-900">Accountant Counter Collection Records</h3>
              <div className="space-y-3">
                {overview?.accountantSummary && overview.accountantSummary.length > 0 ? (
                  overview.accountantSummary.map((a, idx) => (
                    <div key={idx} className="flex items-center justify-between text-xs py-2 border-b border-slate-100">
                      <div>
                        <span className="font-bold text-slate-900">{a.accountant_name || 'Counter Accountant'}</span>
                        <p className="text-[11px] text-slate-500">Transactions Handled: {a.collection_count}</p>
                      </div>
                      <div className="text-right">
                        <span className="font-extrabold text-blue-700">
                          ₹{Number(a.total_collected).toLocaleString('en-IN')}
                        </span>
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="text-xs text-slate-400 py-3 text-center">No accountant summaries logged yet.</p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* 2. PRINCIPAL ADMISSION FEE NEGOTIATION */}
      {/* ========================================================= */}
      {subTab === 'negotiation' && (
        <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-xs space-y-6">
          <div className="border-b border-slate-100 pb-4">
            <h3 className="text-base font-bold text-slate-900">
              Principal-Controlled Student Fee Negotiation & Agreement
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              Set customized negotiated fee amounts during new admission. Modifying one student's agreed fee leaves all other students' fee accounts unaltered.
            </p>
          </div>

          {agreementSuccess && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-emerald-800 text-xs">
              {agreementSuccess}
            </div>
          )}

          <form onSubmit={handleSaveAgreement} className="space-y-4 text-xs">
            {/* Student Selector */}
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Select Student for Agreement *</label>
              <select
                value={selectedStudent?.id || ''}
                onChange={(e) => {
                  const st = students.find((x) => x.id === e.target.value);
                  setSelectedStudent(st);
                  if (st) setParentEmail(st.college_email || '');
                }}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs bg-white font-medium"
              >
                {students.map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.first_name} {st.last_name || ''} ({st.admission_number}) • {st.branch_code} - Sec {st.section_name || 'A'}
                  </option>
                ))}
              </select>
            </div>

            {/* Fee Calculations Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 bg-slate-50 p-4 rounded-xl border border-slate-100">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Standard College Fee (₹)</label>
                <input
                  type="number"
                  step="0.01"
                  required
                  value={origFee}
                  onChange={(e) => setOrigFee(e.target.value)}
                  className="w-full px-3 py-1.5 border border-slate-300 rounded-lg font-bold"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Principal Concession (₹)</label>
                <input
                  type="number"
                  step="0.01"
                  value={concessionAmt}
                  onChange={(e) => setConcessionAmt(e.target.value)}
                  className="w-full px-3 py-1.5 border border-slate-300 rounded-lg font-bold text-emerald-600"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Final Agreed Payable Fee (₹)</label>
                <input
                  type="number"
                  readOnly
                  value={agreedFee}
                  className="w-full px-3 py-1.5 border border-slate-200 bg-white rounded-lg font-extrabold text-blue-700 text-base"
                />
              </div>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Concession / Discount Reason</label>
              <input
                type="text"
                value={concessionReason}
                onChange={(e) => setConcessionReason(e.target.value)}
                placeholder="e.g. Merit 95%+ in 10th grade, Special Sports Waiver..."
                className="w-full px-3 py-2 border border-slate-300 rounded-lg"
              />
            </div>

            {/* Installments Config */}
            <div>
              <label className="block font-semibold text-slate-700 mb-2">Agreed Payment Installments</label>
              <div className="space-y-2">
                {installments.map((inst, idx) => (
                  <div key={idx} className="flex items-center gap-3">
                    <input
                      type="text"
                      value={inst.name}
                      onChange={(e) => {
                        const copy = [...installments];
                        copy[idx].name = e.target.value;
                        setInstallments(copy);
                      }}
                      className="flex-1 px-3 py-1.5 border border-slate-300 rounded-lg"
                    />
                    <input
                      type="number"
                      value={inst.amount}
                      onChange={(e) => {
                        const copy = [...installments];
                        copy[idx].amount = Number(e.target.value);
                        setInstallments(copy);
                      }}
                      className="w-32 px-3 py-1.5 border border-slate-300 rounded-lg font-bold"
                    />
                    <input
                      type="date"
                      value={inst.due_date}
                      onChange={(e) => {
                        const copy = [...installments];
                        copy[idx].due_date = e.target.value;
                        setInstallments(copy);
                      }}
                      className="w-36 px-3 py-1.5 border border-slate-300 rounded-lg"
                    />
                  </div>
                ))}
              </div>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Special Terms & Principal Remarks</label>
              <textarea
                rows="2"
                value={specialTerms}
                onChange={(e) => setSpecialTerms(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg"
              />
            </div>

            <button
              type="submit"
              disabled={savingAgreement}
              className="px-6 py-2.5 bg-blue-600 text-white rounded-lg font-bold text-xs hover:bg-blue-700 transition disabled:opacity-50"
            >
              {savingAgreement ? 'Saving Agreement...' : 'Save & Lock Agreed Fee Agreement'}
            </button>
          </form>
        </div>
      )}

      {/* ========================================================= */}
      {/* 3. SECTION-WISE DYNAMIC FEE CREATION */}
      {/* ========================================================= */}
      {subTab === 'section_fees' && (
        <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-xs space-y-6">
          <div className="border-b border-slate-100 pb-4">
            <h3 className="text-base font-bold text-slate-900">
              Create New Dynamic Fee & Section-Wise Assignment
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              Define specialized fees (Record Fee, Functions Fee, Lab Consumables) and assign directly to exact branches and sections.
            </p>
          </div>

          {sectionSuccessMsg && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-emerald-800 text-xs">
              {sectionSuccessMsg}
            </div>
          )}

          <form onSubmit={handleAssignSectionFee} className="space-y-4 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Fee Category *</label>
                <select
                  value={selectedHeadId}
                  onChange={(e) => setSelectedHeadId(Number(e.target.value))}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white font-medium"
                >
                  {feeCategories.map((fc) => (
                    <option key={fc.id} value={fc.id}>
                      {fc.name} ({fc.code})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Amount Per Student (₹) *</label>
                <input
                  type="number"
                  step="0.01"
                  required
                  value={sectionFeeAmount}
                  onChange={(e) => setSectionFeeAmount(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg font-bold"
                />
              </div>
            </div>

            {/* Target Branch & Section Hierarchy */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 bg-slate-50 p-4 rounded-xl border border-slate-100">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Target Branch</label>
                <select
                  value={selectedBranch}
                  onChange={(e) => setSelectedBranch(Number(e.target.value))}
                  className="w-full px-3 py-1.5 border border-slate-300 rounded-lg bg-white"
                >
                  <option value={1}>MPC (Mathematics, Physics, Chemistry)</option>
                  <option value={2}>BiPC (Biology, Physics, Chemistry)</option>
                  <option value={3}>CEC (Commerce, Economics, Civics)</option>
                  <option value={4}>MEC (Mathematics, Economics, Commerce)</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Study Year</label>
                <select
                  value={selectedYear}
                  onChange={(e) => setSelectedYear(Number(e.target.value))}
                  className="w-full px-3 py-1.5 border border-slate-300 rounded-lg bg-white"
                >
                  <option value={1}>1st Year (Junior)</option>
                  <option value={2}>2nd Year (Senior)</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Section</label>
                <select
                  value={selectedSection}
                  onChange={(e) => setSelectedSection(Number(e.target.value))}
                  className="w-full px-3 py-1.5 border border-slate-300 rounded-lg bg-white"
                >
                  <option value={1}>Section A</option>
                  <option value={2}>Section B</option>
                  <option value={3}>Section C</option>
                </select>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={handlePreviewSection}
                className="px-4 py-2 border border-blue-600 text-blue-600 rounded-lg font-bold text-xs hover:bg-blue-50 transition"
              >
                Calculate Cohort Preview
              </button>
            </div>

            {/* Preview Box */}
            {previewResult && (
              <div className="p-4 bg-blue-50/60 border border-blue-200 rounded-xl space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-900">Eligible Enrolled Students:</span>
                  <span className="font-bold text-blue-700">{previewResult.eligibleStudentsCount} Students</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-900">Total Expected Collection:</span>
                  <span className="text-base font-extrabold text-emerald-700">
                    ₹{Number(previewResult.totalExpectedCollection).toLocaleString('en-IN')}
                  </span>
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={assigningSectionFee}
              className="px-6 py-2.5 bg-emerald-600 text-white rounded-lg font-bold text-xs hover:bg-emerald-700 transition disabled:opacity-50"
            >
              {assigningSectionFee ? 'Assigning to Students...' : 'Confirm & Apply Section Charges'}
            </button>
          </form>
        </div>
      )}

      {/* ========================================================= */}
      {/* 4. STUDENT MASTER LEDGERS */}
      {/* ========================================================= */}
      {subTab === 'ledgers' && (
        <div className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-xs">
            <h3 className="text-base font-bold text-slate-900 mb-1">Student Master Fee Ledgers Explorer</h3>
            <p className="text-xs text-slate-500 mb-4">Inspect any student's complete chronological ledger and itemized charges</p>

            <div className="overflow-x-auto border border-slate-100 rounded-lg">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-200">
                  <tr>
                    <th className="py-2.5 px-3">Student Name</th>
                    <th className="py-2.5 px-3">Admission No</th>
                    <th className="py-2.5 px-3">Branch/Sec</th>
                    <th className="py-2.5 px-3 text-right">Total Fee</th>
                    <th className="py-2.5 px-3 text-right">Paid</th>
                    <th className="py-2.5 px-3 text-right">Balance</th>
                    <th className="py-2.5 px-3 text-center">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {students.map((st) => (
                    <tr key={st.id} className="hover:bg-slate-50/50">
                      <td className="py-2.5 px-3 font-bold text-slate-900">
                        {st.first_name} {st.last_name || ''}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-slate-600">{st.admission_number}</td>
                      <td className="py-2.5 px-3 text-slate-600">{st.branch_code} - {st.section_name || 'A'}</td>
                      <td className="py-2.5 px-3 text-right">₹{Number(st.total_fee || 0).toLocaleString('en-IN')}</td>
                      <td className="py-2.5 px-3 text-right text-emerald-600">₹{Number(st.total_paid || 0).toLocaleString('en-IN')}</td>
                      <td className="py-2.5 px-3 text-right font-bold text-rose-600">₹{Number(st.balance_due || 0).toLocaleString('en-IN')}</td>
                      <td className="py-2.5 px-3 text-center">
                        <button
                          onClick={() => handleOpenLedger(st)}
                          className="px-2.5 py-1 bg-blue-50 text-blue-700 hover:bg-blue-100 rounded font-semibold text-[11px]"
                        >
                          View Ledger
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Student Ledger Drawer / Modal */}
          {studentLedger && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
              <div className="bg-white rounded-2xl max-w-3xl w-full p-6 shadow-2xl space-y-4 max-h-[85vh] overflow-y-auto">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <h3 className="text-base font-bold text-slate-900">
                    Student Fee Ledger: {studentLedger.student?.first_name} {studentLedger.student?.last_name || ''}
                  </h3>
                  <button onClick={() => setStudentLedger(null)} className="text-xs text-slate-400 hover:text-slate-600">✕ Close</button>
                </div>

                {/* Charges */}
                <div>
                  <h4 className="text-xs font-bold uppercase text-slate-500 mb-2">Itemized Charges</h4>
                  <div className="border border-slate-200 rounded-lg overflow-hidden">
                    <table className="w-full text-xs text-left">
                      <thead className="bg-slate-50 text-slate-500 border-b">
                        <tr>
                          <th className="py-2 px-3">Category</th>
                          <th className="py-2 px-3 text-right">Payable</th>
                          <th className="py-2 px-3 text-right">Paid</th>
                          <th className="py-2 px-3 text-right">Balance</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {studentLedger.charges?.map((c, i) => (
                          <tr key={i}>
                            <td className="py-2 px-3 font-medium">{c.fee_category}</td>
                            <td className="py-2 px-3 text-right">₹{Number(c.net_amount || 0).toLocaleString('en-IN')}</td>
                            <td className="py-2 px-3 text-right text-emerald-600">₹{Number(c.paid_amount || 0).toLocaleString('en-IN')}</td>
                            <td className="py-2 px-3 text-right font-bold text-rose-600">₹{Number(c.balance_amount || 0).toLocaleString('en-IN')}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Ledger Chronological Entries */}
                <div>
                  <h4 className="text-xs font-bold uppercase text-slate-500 mb-2">Chronological Ledger Entries</h4>
                  <div className="border border-slate-200 rounded-lg overflow-hidden max-h-48 overflow-y-auto">
                    <table className="w-full text-xs text-left">
                      <thead className="bg-slate-50 text-slate-500 border-b">
                        <tr>
                          <th className="py-2 px-3">Date</th>
                          <th className="py-2 px-3">Description</th>
                          <th className="py-2 px-3 text-right">Debit</th>
                          <th className="py-2 px-3 text-right">Credit</th>
                          <th className="py-2 px-3 text-right">Balance</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {studentLedger.ledgerEntries?.map((l, i) => (
                          <tr key={i}>
                            <td className="py-2 px-3 text-slate-500">{new Date(l.created_at).toLocaleDateString('en-IN')}</td>
                            <td className="py-2 px-3">{l.description}</td>
                            <td className="py-2 px-3 text-right text-rose-600">{Number(l.debit) > 0 ? `₹${Number(l.debit).toLocaleString('en-IN')}` : '-'}</td>
                            <td className="py-2 px-3 text-right text-emerald-600">{Number(l.credit) > 0 ? `₹${Number(l.credit).toLocaleString('en-IN')}` : '-'}</td>
                            <td className="py-2 px-3 text-right font-bold">₹{Number(l.running_balance).toLocaleString('en-IN')}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default FinancialControlTab;
