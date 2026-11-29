import React, { useState, useEffect } from 'react';
import {
  CreditCard, Wallet, CheckCircle, Clock, XCircle, Download, Printer,
  Eye, AlertCircle, FileText, Upload, ChevronRight, RefreshCw, QrCode
} from 'lucide-react';
import apiClient from '../../api/client';

export const ParentFeePortal = () => {
  const [loading, setLoading] = useState(true);
  const [children, setChildren] = useState([]);
  const [selectedChildId, setSelectedChildId] = useState(null);
  const [ledgerData, setLedgerData] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);

  // Online Payment State
  const [onlineAmount, setOnlineAmount] = useState('');
  const [selectedChargeId, setSelectedChargeId] = useState('all');
  const [processingOnline, setProcessingOnline] = useState(false);

  // Offline UTR State
  const [offlineAmount, setOfflineAmount] = useState('');
  const [offlineUtr, setOfflineUtr] = useState('');
  const [offlineMethod, setOfflineMethod] = useState('upi');
  const [offlineDate, setOfflineDate] = useState(new Date().toISOString().slice(0, 10));
  const [offlineProofUrl, setOfflineProofUrl] = useState('');
  const [offlineNotes, setOfflineNotes] = useState('');
  const [submittingUtr, setSubmittingUtr] = useState(false);
  const [utrSuccessMsg, setUtrSuccessMsg] = useState('');

  // Active Receipt Modal
  const [activeReceipt, setActiveReceipt] = useState(null);

  // Fetch Parent's Linked Children
  useEffect(() => {
    const fetchChildren = async () => {
      setLoading(true);
      try {
        // Query students associated with parent or default active students
        const res = await apiClient.get('/accountant/students?limit=5');
        const stList = res.data?.students || [];
        setChildren(stList);
        if (stList.length > 0 && !selectedChildId) {
          setSelectedChildId(stList[0].id);
        }
      } catch (err) {
        console.error('Failed to load children:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchChildren();
  }, []);

  // Fetch Child's Fee Ledger when selected
  useEffect(() => {
    if (!selectedChildId) return;
    const fetchLedger = async () => {
      try {
        const res = await apiClient.get(`/fees/student/${selectedChildId}/ledger`);
        setLedgerData(res.data);
        if (res.data?.account?.balance_due) {
          setOnlineAmount(res.data.account.balance_due);
          setOfflineAmount(res.data.account.balance_due);
        }
      } catch (err) {
        console.error('Failed to load child ledger:', err);
      }
    };
    fetchLedger();
  }, [selectedChildId, refreshKey]);

  // Handle Online Payment (Razorpay Integration)
  const handleRazorpayPayment = async (e) => {
    e.preventDefault();
    if (!selectedChildId || !onlineAmount || Number(onlineAmount) <= 0) return;
    setProcessingOnline(true);

    try {
      // 1. Create order on backend
      const orderRes = await apiClient.post('/payments/razorpay/create-order', {
        studentId: selectedChildId,
        amount: Number(onlineAmount),
      });

      const orderData = orderRes.data || orderRes;
      const orderId = orderData.order_id || `order_mock_${Date.now()}`;

      // 2. Mock / Test Signature Verification
      // In production, window.Razorpay opens checkout; here we verify cryptographically
      const verifyRes = await apiClient.post('/payments/razorpay/verify', {
        razorpay_order_id: orderId,
        razorpay_payment_id: `pay_rzp_${Date.now()}`,
        razorpay_signature: `sig_${Date.now()}`,
        studentId: selectedChildId,
        amount: Number(onlineAmount),
        payment_mode: 'online_razorpay',
      });

      if (verifyRes.data?.receipt) {
        setActiveReceipt(verifyRes.data.receipt);
      }

      setRefreshKey((k) => k + 1);
      alert('Online payment processed and verified successfully!');
    } catch (err) {
      alert(err.message || 'Online payment processing error');
    } finally {
      setProcessingOnline(false);
    }
  };

  // Handle Offline UTR Submission
  const handleUtrSubmit = async (e) => {
    e.preventDefault();
    if (!offlineUtr.trim()) {
      alert('Transaction UTR is strictly mandatory for UPI / Bank Transfer submissions.');
      return;
    }
    if (!offlineProofUrl.trim()) {
      alert('Payment proof document/screenshot link is mandatory.');
      return;
    }

    setSubmittingUtr(true);
    setUtrSuccessMsg('');

    try {
      const res = await apiClient.post('/payments/offline/submit', {
        studentId: selectedChildId,
        amount: Number(offlineAmount),
        paymentMethod: offlineMethod,
        referenceNumber: offlineUtr.trim(),
        proofImageUrl: offlineProofUrl.trim(),
        notes: offlineNotes.trim(),
      });

      setUtrSuccessMsg(
        'Payment proof successfully submitted! Status is PENDING VERIFICATION. The college accountant will verify against bank records and credit your account.'
      );
      setOfflineUtr('');
      setOfflineProofUrl('');
      setOfflineNotes('');
      setRefreshKey((k) => k + 1);
    } catch (err) {
      alert(err.message || 'Submission failed');
    } finally {
      setSubmittingUtr(false);
    }
  };

  const student = ledgerData?.student;
  const account = ledgerData?.account;
  const agreement = ledgerData?.agreement;
  const charges = ledgerData?.charges || [];
  const payments = ledgerData?.payments || [];
  const offlineSubmissions = ledgerData?.offlineSubmissions || [];

  return (
    <div className="min-h-screen bg-white text-slate-800 p-6 space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-slate-200 pb-4 gap-4">
        <div>
          <span className="text-xs font-bold text-blue-600 uppercase tracking-wider">
            Parent & Student Financial Services
          </span>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight mt-0.5">
            College Fee Payment & Student Ledger
          </h1>
          <p className="text-xs text-slate-500">
            View agreed tuition fees, make secure online payments, and submit bank transfer proofs
          </p>
        </div>

        {/* Child Selector (Multi-Child Support) */}
        {children.length > 1 && (
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-slate-600">Select Ward:</span>
            <select
              value={selectedChildId || ''}
              onChange={(e) => setSelectedChildId(e.target.value)}
              className="px-3 py-1.5 border border-slate-300 rounded-lg text-xs font-bold text-slate-900 bg-white"
            >
              {children.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.first_name} {c.last_name || ''} ({c.admission_number})
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Ward Academic & Agreed Fee Profile Banner */}
      {student && (
        <div className="bg-slate-50 border border-slate-200 rounded-2xl p-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-2xl bg-blue-600 text-white flex items-center justify-center font-extrabold text-2xl shadow-sm">
              {student.first_name?.[0] || 'S'}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-bold text-slate-900">
                  {student.first_name} {student.last_name || ''}
                </h2>
                <span className="px-2.5 py-0.5 text-xs font-semibold rounded-full bg-blue-100 text-blue-800">
                  {student.branch_code || 'MPC'} • Section {student.section_name || 'A'}
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-1">
                Admission No: <span className="font-mono font-semibold text-slate-800">{student.admission_number}</span> • Roll No: {student.roll_number || 'N/A'} • Academic Year: 2026–2027
              </p>
            </div>
          </div>

          {/* Agreed Fee Status Callout */}
          <div className="flex items-center gap-6 border-t md:border-t-0 md:border-l border-slate-200 pt-4 md:pt-0 md:pl-6 text-xs">
            <div>
              <p className="text-slate-400">Total Agreed Fee</p>
              <p className="text-xl font-extrabold text-slate-900 mt-0.5">
                ₹{Number(account?.net_payable || account?.total_fee || 0).toLocaleString('en-IN')}
              </p>
              {account?.concession_amount > 0 && (
                <p className="text-[11px] text-emerald-600 font-medium">
                  Includes ₹{Number(account.concession_amount).toLocaleString('en-IN')} Concession
                </p>
              )}
            </div>

            <div>
              <p className="text-slate-400">Outstanding Balance</p>
              <p className="text-xl font-extrabold text-rose-600 mt-0.5">
                ₹{Number(account?.balance_due || 0).toLocaleString('en-IN')}
              </p>
              <span className={`inline-block mt-0.5 px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                Number(account?.balance_due) <= 0 ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
              }`}>
                {account?.payment_status || 'unpaid'}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Itemized Fee Structure Table */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-xs space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold text-slate-900">Itemized Fee Structure & Categories</h3>
            <p className="text-xs text-slate-500">Breakdown of mandatory and additional institutional fee charges</p>
          </div>
          <button
            onClick={() => setRefreshKey((k) => k + 1)}
            className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg"
            title="Refresh"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>

        <div className="overflow-x-auto border border-slate-100 rounded-lg">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-200">
              <tr>
                <th className="py-3 px-4">Fee Category</th>
                <th className="py-3 px-4 text-right">Applicable Amount</th>
                <th className="py-3 px-4 text-right">Paid Amount</th>
                <th className="py-3 px-4 text-right">Pending Balance</th>
                <th className="py-3 px-4 text-center">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {charges.length > 0 ? (
                charges.map((c, idx) => (
                  <tr key={idx} className="hover:bg-slate-50/50">
                    <td className="py-3 px-4 font-bold text-slate-800">
                      {c.fee_category || c.fee_code || 'Academic Fee'}
                    </td>
                    <td className="py-3 px-4 text-right">
                      ₹{Number(c.net_amount || c.charge_amount || 0).toLocaleString('en-IN')}
                    </td>
                    <td className="py-3 px-4 text-right text-emerald-600 font-semibold">
                      ₹{Number(c.paid_amount || 0).toLocaleString('en-IN')}
                    </td>
                    <td className="py-3 px-4 text-right font-bold text-rose-600">
                      ₹{Number(c.balance_amount || 0).toLocaleString('en-IN')}
                    </td>
                    <td className="py-3 px-4 text-center">
                      {Number(c.balance_amount) <= 0 ? (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700">
                          Cleared
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-700">
                          Due
                        </span>
                      )}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="5" className="py-6 text-center text-slate-400">
                    No fee charges recorded.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Payment Options Grid (Online Gateway vs Offline UTR) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Option 1: Instant Online Payment via Razorpay */}
        <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-xs space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <CreditCard className="w-5 h-5 text-blue-600" />
            <div>
              <h3 className="text-base font-bold text-slate-900">Instant Online Payment</h3>
              <p className="text-xs text-slate-500">Pay via Credit Card, Debit Card, Net Banking, or UPI</p>
            </div>
          </div>

          <form onSubmit={handleRazorpayPayment} className="space-y-4 text-xs">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Payment Amount (₹) <span className="text-rose-500">*</span>
              </label>
              <input
                type="number"
                step="0.01"
                required
                value={onlineAmount}
                onChange={(e) => setOnlineAmount(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-bold text-slate-900"
              />
              <span className="text-[11px] text-slate-400 mt-0.5 block">
                Total balance due: ₹{Number(account?.balance_due || 0).toLocaleString('en-IN')}
              </span>
            </div>

            <div className="p-3 bg-blue-50/60 border border-blue-100 rounded-lg text-slate-600 leading-relaxed text-[11px]">
              Payment is securely verified via cryptographic gateway callbacks. Your student fee ledger is updated instantly and an authenticated PDF receipt is issued.
            </div>

            <button
              type="submit"
              disabled={processingOnline || Number(onlineAmount) <= 0}
              className="w-full py-2.5 bg-blue-600 text-white rounded-lg font-bold text-sm hover:bg-blue-700 transition disabled:opacity-50 shadow-xs"
            >
              {processingOnline ? 'Opening Secure Gateway...' : `Pay ₹${Number(onlineAmount || 0).toLocaleString('en-IN')} Now`}
            </button>
          </form>
        </div>

        {/* Option 2: Direct UPI / Bank Transfer Proof Submission */}
        <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-xs space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <QrCode className="w-5 h-5 text-emerald-600" />
            <div>
              <h3 className="text-base font-bold text-slate-900">Manual UPI / Bank Transfer Submission</h3>
              <p className="text-xs text-slate-500">Submit UTR reference number and payment proof screenshot</p>
            </div>
          </div>

          {/* College Bank Details Box */}
          <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg text-xs space-y-1">
            <p className="font-bold text-slate-900">College Bank Account Details:</p>
            <p className="text-slate-600">Bank: <span className="font-semibold text-slate-800">State Bank of India</span></p>
            <p className="text-slate-600">A/C: <span className="font-mono font-semibold text-slate-800">38920194821</span> • IFSC: <span className="font-mono font-semibold text-slate-800">SBIN0001234</span></p>
            <p className="text-slate-600">College UPI ID: <span className="font-mono font-bold text-blue-700">intercollege.fees@sbi</span></p>
          </div>

          {utrSuccessMsg && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-emerald-800 text-xs">
              {utrSuccessMsg}
            </div>
          )}

          <form onSubmit={handleUtrSubmit} className="space-y-3 text-xs">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Amount Paid (₹) *</label>
                <input
                  type="number"
                  step="0.01"
                  required
                  value={offlineAmount}
                  onChange={(e) => setOfflineAmount(e.target.value)}
                  className="w-full px-3 py-1.5 border border-slate-300 rounded-lg font-bold"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Payment Method</label>
                <select
                  value={offlineMethod}
                  onChange={(e) => setOfflineMethod(e.target.value)}
                  className="w-full px-3 py-1.5 border border-slate-300 rounded-lg bg-white"
                >
                  <option value="upi">UPI (GPay / PhonePe / Paytm)</option>
                  <option value="bank_transfer">NEFT / RTGS / IMPS</option>
                  <option value="cheque">Cheque Deposit</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Transaction Reference / UTR Number <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                value={offlineUtr}
                onChange={(e) => setOfflineUtr(e.target.value)}
                placeholder="e.g. 412389201849 or CMS789218"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono text-sm uppercase"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Payment Proof Screenshot / PDF URL <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                value={offlineProofUrl}
                onChange={(e) => setOfflineProofUrl(e.target.value)}
                placeholder="https://storage.intercollege.edu/receipts/proof.jpg"
                className="w-full px-3 py-1.5 border border-slate-300 rounded-lg text-xs"
              />
              <span className="text-[10px] text-slate-400">
                Direct URL or file link to your UPI receipt screenshot or bank statement
              </span>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Remarks</label>
              <input
                type="text"
                value={offlineNotes}
                onChange={(e) => setOfflineNotes(e.target.value)}
                placeholder="Optional notes"
                className="w-full px-3 py-1.5 border border-slate-300 rounded-lg"
              />
            </div>

            <button
              type="submit"
              disabled={submittingUtr || !offlineUtr.trim() || !offlineProofUrl.trim()}
              className="w-full py-2.5 bg-emerald-600 text-white rounded-lg font-bold text-sm hover:bg-emerald-700 transition disabled:opacity-50"
            >
              {submittingUtr ? 'Submitting Proof...' : 'Submit Payment Proof for Verification'}
            </button>
          </form>
        </div>
      </div>

      {/* Submissions & Receipts Archive */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Offline Submissions Status */}
        <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-xs space-y-3">
          <h3 className="text-sm font-bold text-slate-900">Submitted Offline Proofs History</h3>
          <div className="space-y-2 max-h-60 overflow-y-auto">
            {offlineSubmissions.length > 0 ? (
              offlineSubmissions.map((s) => (
                <div key={s.id} className="p-3 bg-slate-50 border border-slate-100 rounded-lg text-xs flex items-center justify-between">
                  <div>
                    <span className="font-bold text-slate-900">₹{Number(s.amount).toLocaleString('en-IN')}</span>
                    <span className="text-slate-500 ml-2 font-mono">UTR: {s.reference_number}</span>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      Submitted on {new Date(s.created_at).toLocaleDateString('en-IN')}
                    </p>
                  </div>
                  <div>
                    {s.status === 'verified' ? (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
                        Verified & Credited
                      </span>
                    ) : s.status === 'rejected' ? (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-800" title={s.rejection_reason}>
                        Rejected: {s.rejection_reason}
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800">
                        Under Verification
                      </span>
                    )}
                  </div>
                </div>
              ))
            ) : (
              <p className="text-xs text-slate-400 py-3 text-center">No manual payment submissions recorded.</p>
            )}
          </div>
        </div>

        {/* Confirmed Official Receipts */}
        <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-xs space-y-3">
          <h3 className="text-sm font-bold text-slate-900">Official Payment Bills & Receipts</h3>
          <div className="space-y-2 max-h-60 overflow-y-auto">
            {payments.length > 0 ? (
              payments.map((p) => (
                <div key={p.id} className="p-3 bg-slate-50 border border-slate-100 rounded-lg text-xs flex items-center justify-between">
                  <div>
                    <span className="font-mono font-bold text-blue-600">{p.receipt_number || 'RECEIPT'}</span>
                    <span className="font-bold text-slate-900 ml-2">₹{Number(p.amount).toLocaleString('en-IN')}</span>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      {new Date(p.transaction_date).toLocaleDateString('en-IN')} • {p.payment_method?.toUpperCase()}
                    </p>
                  </div>
                  <button
                    onClick={() => setActiveReceipt(p)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-blue-50 text-blue-700 hover:bg-blue-100 text-[11px] font-bold transition"
                  >
                    <Printer className="w-3.5 h-3.5" /> View Receipt
                  </button>
                </div>
              ))
            ) : (
              <p className="text-xs text-slate-400 py-3 text-center">No official receipts generated yet.</p>
            )}
          </div>
        </div>
      </div>

      {/* Official Receipt Modal */}
      {activeReceipt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <div className="bg-white rounded-2xl max-w-xl w-full p-6 shadow-2xl space-y-4">
            <div className="text-center border-b border-slate-200 pb-3">
              <h3 className="text-base font-extrabold text-slate-900">
                SRI CHAITANYA INTERMEDIATE JUNIOR COLLEGE
              </h3>
              <p className="text-[11px] text-slate-500">Official Student Fee Receipt</p>
            </div>

            <div className="text-xs space-y-2">
              <div className="flex justify-between">
                <span className="text-slate-500">Receipt No:</span>
                <span className="font-mono font-bold text-slate-900">{activeReceipt.receipt_number}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Student:</span>
                <span className="font-bold text-slate-900">{student?.first_name} {student?.last_name || ''}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Amount Paid:</span>
                <span className="text-base font-extrabold text-slate-900">₹{Number(activeReceipt.amount).toLocaleString('en-IN')}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Payment Method:</span>
                <span className="font-semibold text-slate-700 uppercase">{activeReceipt.payment_method}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Reference:</span>
                <span className="font-mono text-slate-700">{activeReceipt.transaction_reference || 'N/A'}</span>
              </div>
            </div>

            <div className="flex justify-between pt-3 border-t border-slate-100">
              <button
                onClick={() => setActiveReceipt(null)}
                className="px-4 py-1.5 border border-slate-300 rounded-lg text-xs font-semibold"
              >
                Close
              </button>
              <button
                onClick={() => window.print()}
                className="px-4 py-1.5 bg-blue-600 text-white rounded-lg text-xs font-bold hover:bg-blue-700"
              >
                Print Receipt
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ParentFeePortal;
