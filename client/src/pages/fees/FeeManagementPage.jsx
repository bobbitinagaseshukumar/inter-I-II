import React, { useState, useEffect } from 'react';
import {
  Plus,
  Search,
  Download,
  RefreshCw,
  CheckCircle2,
  Clock,
  AlertCircle,
  Printer,
  Layers,
  Users,
  ShieldCheck,
  FileText,
  Eye,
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

/**
 * Principal & Administrative Fee Management Center
 * Connected to live PostgreSQL endpoints for categories, section-scoped fee publishing,
 * student agreements, proof verification, pending balances, and receipt statements.
 */
export default function FeeManagementPage() {
  const [activeTab, setActiveTab] = useState('publish'); // 'publish', 'categories', 'transactions', 'proofs', 'balances'
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState({ type: '', message: '' });

  // Live DB Metadata
  const [feeHeads, setFeeHeads] = useState([]);
  const [academicYears, setAcademicYears] = useState([]);
  const [branches, setBranches] = useState([]);
  const [studyYears, setStudyYears] = useState([]);
  const [sections, setSections] = useState([]);

  // Tab 1: Publish Fee Scope (ALL STUDENTS | SELECTED SECTIONS | SELECTED STUDENTS)
  const [scopeType, setScopeType] = useState('SELECTED SECTIONS');
  const [selectedHeadId, setSelectedHeadId] = useState('');
  const [selectedAcadYearId, setSelectedAcadYearId] = useState('');
  const [selectedBranchId, setSelectedBranchId] = useState('');
  const [selectedYearId, setSelectedYearId] = useState('');
  const [selectedSectionId, setSelectedSectionId] = useState('');
  const [feeAmount, setFeeAmount] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [isMandatory, setIsMandatory] = useState(true);
  const [isRefundable, setIsRefundable] = useState(false);
  const [remarks, setRemarks] = useState('');
  const [previewData, setPreviewData] = useState(null);
  const [publishing, setPublishing] = useState(false);

  // Selected Students Individual Agreement
  const [studentSearch, setStudentSearch] = useState('');
  const [studentsList, setStudentsList] = useState([]);
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [origFeeAmt, setOrigFeeAmt] = useState('45000');
  const [concessionAmt, setConcessionAmt] = useState('0');
  const [concessionReason, setConcessionReason] = useState('');
  const [installments, setInstallments] = useState([
    { name: 'Term 1 / Admission', amount: 20000, due_date: '2026-07-15' },
    { name: 'Term 2 / Midterm', amount: 15000, due_date: '2026-11-15' },
    { name: 'Term 3 / Pre-Final', amount: 10000, due_date: '2027-01-20' },
  ]);
  const [savingAgreement, setSavingAgreement] = useState(false);

  // Tab 2: New Fee Category
  const [newCatName, setNewCatName] = useState('');
  const [newCatCode, setNewCatCode] = useState('');
  const [newCatAmount, setNewCatAmount] = useState('');
  const [newCatFreq, setNewCatFreq] = useState('annual');
  const [creatingCat, setCreatingCat] = useState(false);

  // Tab 3, 4, 5: Transactions, Proofs, Pending Balances
  const [transactions, setTransactions] = useState([]);
  const [txSearch, setTxSearch] = useState('');
  const [txStatusFilter, setTxStatusFilter] = useState('all');
  const [proofs, setProofs] = useState([]);
  const [proofFilter, setProofFilter] = useState('pending_verification');
  const [selectedProofPreview, setSelectedProofPreview] = useState(null);
  const [rejectModalSub, setRejectModalSub] = useState(null);
  const [rejectReason, setRejectReason] = useState('');
  const [activeReceipt, setActiveReceipt] = useState(null);

  const notify = (message, type = 'success') => {
    setFeedback({ type, message });
    setTimeout(() => setFeedback({ type: '', message: '' }), 5000);
  };

  // Initial Load of Categories & Academic Structure
  const loadCoreData = async () => {
    setLoading(true);
    try {
      const [headsRes, ayRes, brRes, syRes, secRes, stRes] = await Promise.all([
        apiClient.get('/fees/heads').catch(() => ({ data: [] })),
        apiClient.get('/academics/years').catch(() => ({ data: [] })),
        apiClient.get('/academics/branches').catch(() => ({ data: [] })),
        apiClient.get('/academics/study-years').catch(() => ({ data: [] })),
        apiClient.get('/academics/sections').catch(() => ({ data: [] })),
        apiClient.get('/accountant/students?limit=50').catch(() => ({ data: { students: [] } })),
      ]);

      const heads = headsRes.data || [];
      setFeeHeads(heads);
      if (heads.length > 0 && !selectedHeadId) {
        setSelectedHeadId(String(heads[0].id));
        setFeeAmount(String(heads[0].default_amount || 0));
      }

      const ays = ayRes.data || [];
      setAcademicYears(ays);
      if (ays.length > 0 && !selectedAcadYearId) {
        const currentAy = ays.find((a) => a.is_current) || ays[0];
        setSelectedAcadYearId(String(currentAy.id));
      }

      setBranches(brRes.data || []);
      setStudyYears(syRes.data || []);
      setSections(secRes.data || []);
      setStudentsList(stRes.data?.students || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCoreData();
  }, []);

  // Load Transactions or Proofs on tab change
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

  const loadProofs = async () => {
    try {
      const res = await apiClient.get(`/payments/offline/submissions?status=${proofFilter}`);
      setProofs(res.data?.submissions || []);
    } catch {
      setProofs([]);
    }
  };

  useEffect(() => {
    if (activeTab === 'transactions') loadTransactions();
    if (activeTab === 'proofs') loadProofs();
  }, [activeTab, txStatusFilter, proofFilter]);

  const handleSearchStudents = async (e) => {
    e?.preventDefault();
    try {
      const res = await apiClient.get(`/accountant/students?query=${encodeURIComponent(studentSearch.trim())}&limit=50`);
      setStudentsList(res.data?.students || []);
    } catch {
      // Safe fallback
    }
  };

  const handlePreviewPublish = async () => {
    if (!selectedHeadId || !feeAmount || Number(feeAmount) <= 0) {
      notify('Select a fee category and enter an amount greater than ₹0.', 'error');
      return;
    }
    try {
      const res = await apiClient.post('/fees/section-preview', {
        feeHeadId: Number(selectedHeadId),
        academicYearId: selectedAcadYearId ? Number(selectedAcadYearId) : null,
        branchId: scopeType === 'SELECTED SECTIONS' && selectedBranchId ? Number(selectedBranchId) : null,
        yearId: scopeType === 'SELECTED SECTIONS' && selectedYearId ? Number(selectedYearId) : null,
        sectionId: scopeType === 'SELECTED SECTIONS' && selectedSectionId ? Number(selectedSectionId) : null,
        amountPerStudent: Number(feeAmount),
      });
      setPreviewData(res.data);
    } catch (err) {
      notify(err.message || 'Could not calculate preview.', 'error');
    }
  };

  const handlePublishFee = async (e) => {
    e.preventDefault();
    if (!selectedHeadId || !feeAmount || Number(feeAmount) <= 0) {
      notify('Valid fee category and amount are required.', 'error');
      return;
    }
    if (scopeType === 'SELECTED SECTIONS' && !selectedBranchId && !selectedSectionId && !selectedYearId) {
      notify('Please pick at least a Branch, Study Year, or Section for section-scoped fees, or switch scope to ALL STUDENTS.', 'error');
      return;
    }

    setPublishing(true);
    try {
      const res = await apiClient.post('/fees/section-assignments', {
        feeHeadId: Number(selectedHeadId),
        academicYearId: selectedAcadYearId ? Number(selectedAcadYearId) : null,
        branchId: scopeType === 'SELECTED SECTIONS' && selectedBranchId ? Number(selectedBranchId) : null,
        yearId: scopeType === 'SELECTED SECTIONS' && selectedYearId ? Number(selectedYearId) : null,
        sectionId: scopeType === 'SELECTED SECTIONS' && selectedSectionId ? Number(selectedSectionId) : null,
        amountPerStudent: Number(feeAmount),
        dueDate: dueDate || null,
        isMandatory,
        isRefundable,
        remarks: remarks.trim() || `Scope: ${scopeType}`,
      });
      notify(res.data?.message || res.message || 'Fee published accurately without duplicates.');
      setPreviewData(null);
      handleSearchStudents();
    } catch (err) {
      notify(err.message || 'Failed to publish fee.', 'error');
    } finally {
      setPublishing(false);
    }
  };

  const handleSaveStudentAgreement = async (e) => {
    e.preventDefault();
    if (!selectedStudent) return;
    const orig = Number(origFeeAmt) || 0;
    const conc = Number(concessionAmt) || 0;
    const agreed = Math.max(0, orig - conc);

    setSavingAgreement(true);
    try {
      await apiClient.post('/fees/admission-agreement', {
        studentId: selectedStudent.id,
        academicYearId: selectedAcadYearId ? Number(selectedAcadYearId) : null,
        originalFeeAmount: orig,
        concessionAmount: conc,
        concessionReason: concessionReason.trim() || 'Administrative fee agreement',
        finalAgreedAmount: agreed,
        installments,
      });
      notify(`Fee agreement (${formatINR(agreed)}) published for ${selectedStudent.first_name}.`);
      handleSearchStudents();
    } catch (err) {
      notify(err.message || 'Failed to publish agreement.', 'error');
    } finally {
      setSavingAgreement(false);
    }
  };

  const handleCreateCategory = async (e) => {
    e.preventDefault();
    if (!newCatName.trim() || !newCatCode.trim()) return;
    setCreatingCat(true);
    try {
      await apiClient.post('/fees/heads', {
        name: newCatName.trim(),
        code: newCatCode.trim().toUpperCase(),
        default_amount: Number(newCatAmount) || 0,
        payment_frequency: newCatFreq,
      });
      notify(`Fee category "${newCatName.trim()}" created.`);
      setNewCatName('');
      setNewCatCode('');
      setNewCatAmount('');
      loadCoreData();
    } catch (err) {
      notify(err.message || 'Failed to create category.', 'error');
    } finally {
      setCreatingCat(false);
    }
  };

  const handleVerifyProof = async (submissionId) => {
    try {
      const res = await apiClient.post(`/payments/offline/${submissionId}/verify`, {
        notes: 'Verified from Principal Fee Administration',
      });
      notify(res.message || 'Payment proof verified and student balance updated.');
      loadProofs();
      handleSearchStudents();
    } catch (err) {
      notify(err.message || 'Verification failed.', 'error');
    }
  };

  const handleRejectProof = async (e) => {
    e.preventDefault();
    if (!rejectModalSub || !rejectReason.trim()) return;
    try {
      await apiClient.post(`/payments/offline/${rejectModalSub.id}/reject`, {
        rejectionReason: rejectReason.trim(),
      });
      notify('Submission marked as rejected. Student balance remains unchanged.');
      setRejectModalSub(null);
      setRejectReason('');
      loadProofs();
    } catch (err) {
      notify(err.message || 'Rejection failed.', 'error');
    }
  };

  const handleExportStudentsCSV = () => {
    const headers = ['Admission No', 'Roll No', 'Student Name', 'Branch', 'Section', 'Net Fee (INR)', 'Paid (INR)', 'Pending (INR)', 'Status'];
    const rows = studentsList.map((s) => [
      s.admission_number,
      s.roll_number || '',
      `${s.first_name} ${s.last_name || ''}`.trim(),
      s.branch_code || '',
      s.section_name || '',
      Number(s.net_payable || s.total_fee || 0).toFixed(2),
      Number(s.total_paid || 0).toFixed(2),
      Number(s.balance_due || 0).toFixed(2),
      s.payment_status || 'unpaid',
    ]);
    exportRowsToCSV('Institutional_Fee_Balances.csv', headers, rows);
  };

  return (
    <div className="min-h-screen bg-white text-slate-900">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
        {/* Toast Alert */}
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

        {/* Header */}
        <header className="pb-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <span className="text-2xs font-bold uppercase tracking-widest text-blue-600">
              Principal & Admin Control
            </span>
            <h1 className="text-2xl font-bold text-slate-950 tracking-tight mt-0.5">
              Fee Administration
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Configure fee categories, publish section-specific fees, track pending balances, and audit receipts.
            </p>
          </div>

          <button
            type="button"
            onClick={handleExportStudentsCSV}
            className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 inline-flex items-center gap-2 self-start sm:self-auto"
          >
            <Download className="w-3.5 h-3.5 text-slate-500" />
            <span>Export Statements</span>
          </button>
        </header>

        {/* Clean Tab Bar */}
        <nav className="flex overflow-x-auto gap-1 border-b border-slate-200 pb-px text-xs font-semibold">
          {[
            { id: 'publish', label: 'Create & Publish Fees' },
            { id: 'categories', label: 'Fee Categories' },
            { id: 'balances', label: 'Pending Balances' },
            { id: 'transactions', label: 'All Transactions' },
            { id: 'proofs', label: 'Payment Proofs' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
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
            TAB 1: CREATE & PUBLISH FEES (ALL / SELECTED SECTIONS / STUDENTS)
            ================================================================= */}
        {activeTab === 'publish' && (
          <div className="space-y-6">
            {/* Explicit Scope Selector */}
            <div className="bg-slate-50/70 border border-slate-200 rounded-2xl p-5 space-y-3">
              <span className="text-2xs uppercase tracking-widest font-bold text-slate-400 block">
                Fee Assignment Scope
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                {[
                  { id: 'ALL STUDENTS', title: 'ALL STUDENTS', desc: 'Apply across every enrolled student campus-wide' },
                  { id: 'SELECTED SECTIONS', title: 'SELECTED SECTIONS', desc: 'Assign strictly to chosen Branch, Year, or Section' },
                  { id: 'SELECTED STUDENTS', title: 'SELECTED STUDENTS', desc: 'Custom agreed fee & installments for one student' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      setScopeType(opt.id);
                      setPreviewData(null);
                    }}
                    className={`p-3.5 rounded-xl border text-left transition-all ${
                      scopeType === opt.id
                        ? 'border-blue-600 bg-white ring-1 ring-blue-600 shadow-2xs'
                        : 'border-slate-200 bg-white/70 hover:border-slate-300'
                    }`}
                  >
                    <span className="font-bold text-slate-900 block">{opt.title}</span>
                    <span className="text-2xs text-slate-500 mt-0.5 block">{opt.desc}</span>
                  </button>
                ))}
              </div>
            </div>

            {scopeType === 'SELECTED STUDENTS' ? (
              /* Individual Student Agreement / Installment Assignment */
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-5 border border-slate-200 rounded-2xl p-5 space-y-4">
                  <h3 className="text-sm font-bold text-slate-900">1. Select Student</h3>
                  <form onSubmit={handleSearchStudents} className="flex gap-2 text-xs">
                    <input
                      type="text"
                      value={studentSearch}
                      onChange={(e) => setStudentSearch(e.target.value)}
                      placeholder="Name, roll or admission no..."
                      className="flex-1 px-3 py-2 rounded-xl border border-slate-200"
                    />
                    <button type="submit" className="px-3.5 py-2 rounded-xl bg-slate-900 text-white font-semibold">
                      Search
                    </button>
                  </form>

                  <div className="divide-y divide-slate-100 border border-slate-100 rounded-xl max-h-80 overflow-y-auto text-xs">
                    {studentsList.map((st) => (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => setSelectedStudent(st)}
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
                        <span className="text-2xs font-bold text-slate-700 tabular-nums">
                          Due: {formatINR(st.balance_due)}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                <form
                  onSubmit={handleSaveStudentAgreement}
                  className="lg:col-span-7 border border-slate-200 rounded-2xl p-5 space-y-4 text-xs"
                >
                  <h3 className="text-sm font-bold text-slate-900">
                    2. Set Student Fee & Installments {selectedStudent ? `— ${selectedStudent.first_name} ${selectedStudent.last_name || ''}` : ''}
                  </h3>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">Base Fee (₹)</label>
                      <input
                        type="number"
                        value={origFeeAmt}
                        onChange={(e) => setOrigFeeAmt(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 font-semibold"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">Concession (₹)</label>
                      <input
                        type="number"
                        value={concessionAmt}
                        onChange={(e) => setConcessionAmt(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 font-semibold"
                      />
                    </div>
                    <div className="bg-slate-50 rounded-xl p-2.5 border border-slate-200">
                      <span className="text-2xs text-slate-500 block">Final Payable</span>
                      <span className="text-base font-bold text-blue-700 tabular-nums">
                        {formatINR(Math.max(0, Number(origFeeAmt || 0) - Number(concessionAmt || 0)))}
                      </span>
                    </div>
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Installment Structure</label>
                    <div className="space-y-2">
                      {installments.map((inst, idx) => (
                        <div key={idx} className="grid grid-cols-3 gap-2">
                          <input
                            type="text"
                            value={inst.name}
                            onChange={(e) => {
                              const next = [...installments];
                              next[idx].name = e.target.value;
                              setInstallments(next);
                            }}
                            className="px-2.5 py-1.5 rounded-lg border border-slate-200"
                          />
                          <input
                            type="number"
                            value={inst.amount}
                            onChange={(e) => {
                              const next = [...installments];
                              next[idx].amount = Number(e.target.value);
                              setInstallments(next);
                            }}
                            className="px-2.5 py-1.5 rounded-lg border border-slate-200 font-semibold"
                          />
                          <input
                            type="date"
                            value={inst.due_date}
                            onChange={(e) => {
                              const next = [...installments];
                              next[idx].due_date = e.target.value;
                              setInstallments(next);
                            }}
                            className="px-2.5 py-1.5 rounded-lg border border-slate-200"
                          />
                        </div>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Agreement Remarks</label>
                    <input
                      type="text"
                      value={concessionReason}
                      onChange={(e) => setConcessionReason(e.target.value)}
                      placeholder="e.g. Approved during parent admission counseling"
                      className="w-full px-3 py-2 rounded-xl border border-slate-200"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={!selectedStudent || savingAgreement}
                    className="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold disabled:opacity-50"
                  >
                    {savingAgreement ? 'Publishing...' : 'Publish Student Fee Agreement'}
                  </button>
                </form>
              </div>
            ) : (
              /* Batch Campus / Section-Scoped Fee Publishing Form */
              <form
                onSubmit={handlePublishFee}
                className="border border-slate-200 rounded-2xl p-6 space-y-5 bg-white text-xs"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Fee Category *</label>
                    <select
                      value={selectedHeadId}
                      onChange={(e) => {
                        setSelectedHeadId(e.target.value);
                        const match = feeHeads.find((h) => String(h.id) === e.target.value);
                        if (match?.default_amount) setFeeAmount(String(match.default_amount));
                      }}
                      className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-white font-medium"
                      required
                    >
                      <option value="">Select fee category</option>
                      {feeHeads.map((h) => (
                        <option key={h.id} value={h.id}>
                          {h.name} ({h.code})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Amount Per Student (₹) *</label>
                    <input
                      type="number"
                      step="0.01"
                      min="1"
                      value={feeAmount}
                      onChange={(e) => setFeeAmount(e.target.value)}
                      className="w-full px-3 py-2.5 rounded-xl border border-slate-200 font-bold text-slate-900 tabular-nums"
                      required
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Academic Year</label>
                    <select
                      value={selectedAcadYearId}
                      onChange={(e) => setSelectedAcadYearId(e.target.value)}
                      className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-white"
                    >
                      <option value="">Current Active Year</option>
                      {academicYears.map((ay) => (
                        <option key={ay.id} value={ay.id}>{ay.name}</option>
                      ))}
                    </select>
                  </div>

                  {scopeType === 'SELECTED SECTIONS' && (
                    <>
                      <div>
                        <label className="block font-semibold text-slate-700 mb-1">Branch / Stream</label>
                        <select
                          value={selectedBranchId}
                          onChange={(e) => setSelectedBranchId(e.target.value)}
                          className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-white"
                        >
                          <option value="">All Branches</option>
                          {branches.map((b) => (
                            <option key={b.id} value={b.id}>{b.name} ({b.code})</option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block font-semibold text-slate-700 mb-1">Study Year</label>
                        <select
                          value={selectedYearId}
                          onChange={(e) => setSelectedYearId(e.target.value)}
                          className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-white"
                        >
                          <option value="">All Years</option>
                          {studyYears.map((y) => (
                            <option key={y.id} value={y.id}>{y.name}</option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block font-semibold text-slate-700 mb-1">Section</label>
                        <select
                          value={selectedSectionId}
                          onChange={(e) => setSelectedSectionId(e.target.value)}
                          className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-white"
                        >
                          <option value="">All Sections in Selection</option>
                          {sections
                            .filter((s) => (!selectedBranchId || String(s.branch_id) === String(selectedBranchId)) && (!selectedYearId || String(s.year_id) === String(selectedYearId)))
                            .map((s) => (
                              <option key={s.id} value={s.id}>Section {s.name}</option>
                            ))}
                        </select>
                      </div>
                    </>
                  )}

                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Due Date</label>
                    <input
                      type="date"
                      value={dueDate}
                      onChange={(e) => setDueDate(e.target.value)}
                      className="w-full px-3 py-2.5 rounded-xl border border-slate-200"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block font-semibold text-slate-700 mb-1">Description / Remarks</label>
                    <input
                      type="text"
                      value={remarks}
                      onChange={(e) => setRemarks(e.target.value)}
                      placeholder="e.g. Lab & Record Fee for MPC Section A"
                      className="w-full px-3 py-2.5 rounded-xl border border-slate-200"
                    />
                  </div>
                </div>

                {previewData && (
                  <div className="p-4 rounded-xl bg-blue-50/70 border border-blue-200 text-blue-900 flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <span className="font-bold block">Scope Verification Ready ({scopeType})</span>
                      <span className="text-xs text-blue-800">
                        Will assign {formatINR(previewData.amountPerStudent)} to{' '}
                        <strong>{previewData.eligibleStudentsCount}</strong> eligible student(s) (duplicates skipped automatically).
                      </span>
                    </div>
                    <span className="text-base font-bold tabular-nums">
                      Total Expected: {formatINR(previewData.totalExpectedCollection)}
                    </span>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
                  <div className="flex items-center gap-4">
                    <label className="flex items-center gap-2 cursor-pointer text-slate-700">
                      <input type="checkbox" checked={isMandatory} onChange={(e) => setIsMandatory(e.target.checked)} />
                      <span>Mandatory Fee</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer text-slate-700">
                      <input type="checkbox" checked={isRefundable} onChange={(e) => setIsRefundable(e.target.checked)} />
                      <span>Refundable</span>
                    </label>
                  </div>

                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={handlePreviewPublish}
                      className="px-4 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 font-semibold text-slate-700"
                    >
                      Preview Scope
                    </button>
                    <button
                      type="submit"
                      disabled={publishing}
                      className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold shadow-xs disabled:opacity-50"
                    >
                      {publishing ? 'Publishing...' : 'Publish Fee'}
                    </button>
                  </div>
                </div>
              </form>
            )}
          </div>
        )}

        {/* =================================================================
            TAB 2: FEE CATEGORIES (DYNAMIC DATABASE CATEGORIES)
            ================================================================= */}
        {activeTab === 'categories' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <form
              onSubmit={handleCreateCategory}
              className="lg:col-span-4 border border-slate-200 rounded-2xl p-5 space-y-4 bg-white text-xs h-fit"
            >
              <h3 className="text-sm font-bold text-slate-900">Add Fee Category</h3>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Category Name *</label>
                <input
                  type="text"
                  required
                  value={newCatName}
                  onChange={(e) => setNewCatName(e.target.value)}
                  placeholder="e.g. Record Fee"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Unique Code *</label>
                <input
                  type="text"
                  required
                  value={newCatCode}
                  onChange={(e) => setNewCatCode(e.target.value.toUpperCase())}
                  placeholder="e.g. RECORD"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 font-mono uppercase"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Default Amount (₹)</label>
                <input
                  type="number"
                  value={newCatAmount}
                  onChange={(e) => setNewCatAmount(e.target.value)}
                  placeholder="1500"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Frequency</label>
                <select
                  value={newCatFreq}
                  onChange={(e) => setNewCatFreq(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                >
                  <option value="annual">Annual</option>
                  <option value="term">Term / Semester</option>
                  <option value="one_time">One-Time</option>
                </select>
              </div>
              <button
                type="submit"
                disabled={creatingCat}
                className="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold"
              >
                {creatingCat ? 'Saving...' : 'Create Category'}
              </button>
            </form>

            <div className="lg:col-span-8 border border-slate-200 rounded-2xl overflow-hidden bg-white">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold">
                  <tr>
                    <th className="py-3 px-4">Category</th>
                    <th className="py-3 px-4">Code</th>
                    <th className="py-3 px-4">Frequency</th>
                    <th className="py-3 px-4 text-right">Default Amount</th>
                    <th className="py-3 px-4 text-center">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {feeHeads.map((h) => (
                    <tr key={h.id} className="hover:bg-slate-50/60">
                      <td className="py-3 px-4 font-semibold text-slate-900">{h.name}</td>
                      <td className="py-3 px-4 font-mono text-slate-500">{h.code}</td>
                      <td className="py-3 px-4 capitalize text-slate-600">{(h.payment_frequency || 'annual').replace('_', ' ')}</td>
                      <td className="py-3 px-4 text-right font-semibold text-slate-800 tabular-nums">
                        {formatINR(h.default_amount)}
                      </td>
                      <td className="py-3 px-4 text-center">
                        <span className="px-2 py-0.5 rounded-full text-2xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                          Active
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* =================================================================
            TAB 3: PENDING BALANCES TRACKER
            ================================================================= */}
        {activeTab === 'balances' && (
          <div className="space-y-4">
            <form onSubmit={handleSearchStudents} className="flex gap-2 text-xs max-w-md">
              <input
                type="text"
                value={studentSearch}
                onChange={(e) => setStudentSearch(e.target.value)}
                placeholder="Search student name, roll or admission no..."
                className="flex-1 px-3.5 py-2 rounded-xl border border-slate-200"
              />
              <button type="submit" className="px-4 py-2 rounded-xl bg-slate-900 text-white font-semibold">
                Filter
              </button>
            </form>

            <div className="border border-slate-200 rounded-xl overflow-hidden bg-white">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold">
                  <tr>
                    <th className="py-3 px-4">Student</th>
                    <th className="py-3 px-4">Section</th>
                    <th className="py-3 px-4 text-right">Total Assigned</th>
                    <th className="py-3 px-4 text-right">Paid</th>
                    <th className="py-3 px-4 text-right">Pending</th>
                    <th className="py-3 px-4 text-center">Status</th>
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
                      <td className="py-3 px-4 text-center">
                        <span
                          className={`px-2 py-0.5 rounded-full text-2xs font-semibold border ${
                            Number(st.balance_due) <= 0
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : Number(st.total_paid) > 0
                              ? 'bg-blue-50 text-blue-700 border-blue-200'
                              : 'bg-amber-50 text-amber-700 border-amber-200'
                          }`}
                        >
                          {Number(st.balance_due) <= 0 ? 'Paid' : Number(st.total_paid) > 0 ? 'Partial' : 'Pending'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* =================================================================
            TAB 4: ALL TRANSACTIONS & RECEIPTS
            ================================================================= */}
        {activeTab === 'transactions' && (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2.5 text-xs">
              <input
                type="text"
                value={txSearch}
                onChange={(e) => setTxSearch(e.target.value)}
                placeholder="Search receipt, UTR, or student..."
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
              <button
                type="button"
                onClick={loadTransactions}
                className="px-4 py-2 rounded-xl bg-slate-900 text-white font-semibold"
              >
                Search
              </button>
            </div>

            <div className="border border-slate-200 rounded-xl overflow-hidden bg-white">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold">
                  <tr>
                    <th className="py-3 px-4">Receipt No</th>
                    <th className="py-3 px-4">Student</th>
                    <th className="py-3 px-4 text-right">Amount</th>
                    <th className="py-3 px-4">Method & Ref</th>
                    <th className="py-3 px-4">Date</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Receipt</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {transactions.length === 0 ? (
                    <tr>
                      <td colSpan="7" className="py-8 text-center text-slate-400">No transactions recorded yet.</td>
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
            TAB 5: PAYMENT PROOFS REVIEW & VERIFICATION
            ================================================================= */}
        {activeTab === 'proofs' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <select
                value={proofFilter}
                onChange={(e) => setProofFilter(e.target.value)}
                className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold"
              >
                <option value="pending_verification">Awaiting Verification</option>
                <option value="verified">Verified</option>
                <option value="rejected">Rejected</option>
                <option value="all">All Submissions</option>
              </select>
              <button
                type="button"
                onClick={loadProofs}
                className="p-2 rounded-lg border border-slate-200 text-slate-500 hover:text-slate-800"
              >
                <RefreshCw className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              {proofs.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-400 border border-slate-200 rounded-xl">
                  No payment proofs in this queue.
                </div>
              ) : (
                proofs.map((sub) => (
                  <div
                    key={sub.id}
                    className="p-4 border border-slate-200 rounded-xl bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-slate-900 text-sm">
                          {sub.first_name} {sub.last_name || ''}
                        </span>
                        <span className="font-mono text-2xs text-slate-500">
                          {sub.roll_number || sub.admission_number}
                        </span>
                        <span className="font-bold text-blue-700 tabular-nums">{formatINR(sub.amount)}</span>
                      </div>
                      <p className="text-slate-500">
                        UTR: <span className="font-mono font-semibold text-slate-800">{sub.reference_number}</span>
                        {' • '}Method: {(sub.payment_method || 'UPI').toUpperCase()}
                        {' • '}Submitted {formatDate(sub.created_at)}
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      {(sub.proof_image_url || sub.proof_pdf_url || sub.proof_document_url) && (
                        <button
                          type="button"
                          onClick={() => setSelectedProofPreview(sub)}
                          className="px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 font-semibold inline-flex items-center gap-1"
                        >
                          <Eye className="w-3.5 h-3.5" /> Inspect Proof
                        </button>
                      )}
                      {sub.status === 'pending_verification' && (
                        <>
                          <button
                            type="button"
                            onClick={() => handleVerifyProof(sub.id)}
                            className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
                          >
                            Verify & Credit
                          </button>
                          <button
                            type="button"
                            onClick={() => setRejectModalSub(sub)}
                            className="px-3 py-1.5 rounded-lg border border-red-200 text-red-700 hover:bg-red-50 font-semibold"
                          >
                            Reject
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </div>

      {/* Proof Preview Modal */}
      {selectedProofPreview && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <div className="bg-white rounded-2xl max-w-xl w-full p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <span className="text-sm font-bold text-slate-900">
                Proof Document — UTR {selectedProofPreview.reference_number}
              </span>
              <button type="button" onClick={() => setSelectedProofPreview(null)}>
                <X className="w-4 h-4 text-slate-500" />
              </button>
            </div>
            {(selectedProofPreview.proof_image_url || selectedProofPreview.proof_document_url || '').startsWith('data:application/pdf') ||
            selectedProofPreview.proof_pdf_url ? (
              <iframe
                src={selectedProofPreview.proof_pdf_url || selectedProofPreview.proof_document_url}
                title="Payment Proof PDF"
                className="w-full h-96 rounded-xl border border-slate-200"
              />
            ) : (
              <img
                src={selectedProofPreview.proof_image_url || selectedProofPreview.proof_document_url}
                alt="Uploaded Payment Screenshot"
                className="w-full max-h-96 object-contain rounded-xl border border-slate-200 bg-slate-50"
              />
            )}
          </div>
        </div>
      )}

      {/* Reject Reason Modal */}
      {rejectModalSub && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <form onSubmit={handleRejectProof} className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 text-xs">
            <h3 className="text-sm font-bold text-slate-900">Reject Payment Submission</h3>
            <p className="text-slate-500">
              UTR <span className="font-mono font-bold">{rejectModalSub.reference_number}</span> ({formatINR(rejectModalSub.amount)}). Explain the reason clearly for the parent/student:
            </p>
            <textarea
              rows={3}
              required
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="e.g. UTR not found in college SBI bank statement"
              className="w-full px-3 py-2 rounded-xl border border-slate-200"
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setRejectModalSub(null)} className="px-4 py-2 rounded-lg border border-slate-200">
                Cancel
              </button>
              <button type="submit" className="px-4 py-2 rounded-lg bg-red-600 text-white font-semibold">
                Confirm Reject
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Official Receipt Modal */}
      {activeReceipt && (
        <FeeReceiptModal receipt={activeReceipt} onClose={() => setActiveReceipt(null)} />
      )}
    </div>
  );
}
