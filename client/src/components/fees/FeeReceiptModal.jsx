import React, { useRef } from 'react';
import { X, Printer, Download, CheckCircle2, ShieldCheck, AlertTriangle } from 'lucide-react';
import { formatINR, formatDateTime, resolveTransactionStatus } from './feeUtils';

/**
 * Professional Printable Official Fee Receipt Modal
 * Renders strictly verified payment data; blocks official paid receipt if unverified.
 */
export const FeeReceiptModal = ({ receipt, student, college, onClose }) => {
  const printRef = useRef(null);

  if (!receipt) return null;

  const snap = typeof receipt.snapshot_data === 'string'
    ? (() => { try { return JSON.parse(receipt.snapshot_data); } catch { return {}; } })()
    : (receipt.snapshot_data || {});

  const txStatus = resolveTransactionStatus(receipt);
  const isVerifiedPaid = txStatus.isConfirmed || Boolean(receipt.receipt_number && !receipt.status);

  const collegeName = college?.name || snap.collegeName || 'Apex Intermediate & Degree College';
  const collegeLogo = college?.logo_url || '';
  const collegeContact = [college?.phone, college?.email].filter(Boolean).join(' • ');

  const studentName =
    snap.studentName ||
    [student?.first_name || receipt.first_name, student?.last_name || receipt.last_name]
      .filter(Boolean)
      .join(' ') ||
    'Student';
  const rollNumber = snap.rollNumber || student?.roll_number || receipt.roll_number || student?.admission_number || '—';
  const admissionNumber = snap.admissionNumber || student?.admission_number || receipt.admission_number || '—';
  const sectionLabel =
    [snap.branch || student?.branch_code, snap.section || student?.section_name ? `Section ${snap.section || student?.section_name}` : '']
      .filter(Boolean)
      .join(' — ') || '—';
  const academicYear = snap.academic_year_name || student?.academic_year_name || '2026–2027';

  const feeCategory = snap.fee_installment_name || snap.feeCategory || receipt.notes || 'Academic Fee Payment';
  const amountPaid = Number(receipt.amount_paid ?? receipt.amount ?? snap.amountPaid ?? 0);
  const totalFeeAssigned = Number(snap.total_fee ?? student?.net_payable ?? 0);
  const previouslyPaid = Number(snap.previously_paid ?? 0);
  const remainingBalance = Number(snap.balance_remaining ?? snap.remainingBalance ?? 0);

  const receiptNo = receipt.receipt_number || receipt.official_receipt_number || snap.receiptNumber || '—';
  const transactionId = receipt.transaction_reference || receipt.razorpay_payment_id || snap.transactionReference || '—';
  const paymentMethod = (receipt.payment_method || snap.paymentMethod || 'Online').replace(/_/g, ' ').toUpperCase();
  const paymentDate = formatDateTime(receipt.receipt_date || receipt.transaction_date || snap.receiptDate);

  const handlePrintPdf = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-4 overflow-y-auto print:static print:bg-white print:p-0">
      <div className="bg-white border border-slate-200 rounded-2xl max-w-2xl w-full shadow-xl overflow-hidden my-auto print:shadow-none print:border-none print:max-w-full">
        {/* Modal Header (hidden in print) */}
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/70 print:hidden">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-blue-600" />
            <span className="text-sm font-semibold text-slate-900">Official Payment Receipt</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close receipt"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Printable Receipt Body */}
        <div ref={printRef} className="p-6 sm:p-8 space-y-6 text-slate-800">
          {!isVerifiedPaid && (
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 flex-shrink-0 text-amber-600" />
              <span>
                This transaction is currently <strong>{txStatus.label}</strong>. Official confirmed receipts are only issued for verified payments.
              </span>
            </div>
          )}

          {/* Institution Letterhead */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-200">
            <div className="flex items-center gap-3.5">
              {collegeLogo ? (
                <img src={collegeLogo} alt={collegeName} className="w-12 h-12 rounded-xl object-contain border border-slate-200 p-1" />
              ) : (
                <div className="w-11 h-11 rounded-xl bg-slate-900 text-white flex items-center justify-center font-serif font-bold text-lg flex-shrink-0">
                  {collegeName[0]}
                </div>
              )}
              <div>
                <h2 className="text-base sm:text-lg font-bold text-slate-900 tracking-tight">
                  {collegeName}
                </h2>
                {collegeContact && (
                  <p className="text-xs text-slate-500 mt-0.5">{collegeContact}</p>
                )}
              </div>
            </div>

            <div className="sm:text-right">
              <span className="text-2xs uppercase tracking-widest font-semibold text-slate-400 block">
                Receipt Number
              </span>
              <span className="font-mono text-sm font-bold text-slate-900">{receiptNo}</span>
              <div className="mt-1">
                <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-2xs font-semibold border ${txStatus.badgeClass}`}>
                  <CheckCircle2 className="w-3 h-3" />
                  {isVerifiedPaid ? 'Verified & Paid' : txStatus.label}
                </span>
              </div>
            </div>
          </div>

          {/* Student & Payment Metadata Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs bg-slate-50/70 border border-slate-200/80 rounded-xl p-4">
            <div className="space-y-1.5">
              <div className="flex justify-between sm:block">
                <span className="text-slate-400 block text-2xs uppercase tracking-wider">Student Name</span>
                <span className="font-semibold text-slate-900 text-sm">{studentName}</span>
              </div>
              <div className="flex justify-between sm:block">
                <span className="text-slate-400 block text-2xs uppercase tracking-wider">Roll / Admission No</span>
                <span className="font-mono font-medium text-slate-700">{rollNumber} ({admissionNumber})</span>
              </div>
              <div className="flex justify-between sm:block">
                <span className="text-slate-400 block text-2xs uppercase tracking-wider">Section & Academic Year</span>
                <span className="font-medium text-slate-700">{sectionLabel} • AY {academicYear}</span>
              </div>
            </div>

            <div className="space-y-1.5 sm:border-l sm:border-slate-200 sm:pl-4">
              <div className="flex justify-between sm:block">
                <span className="text-slate-400 block text-2xs uppercase tracking-wider">Payment Date & Time</span>
                <span className="font-medium text-slate-800">{paymentDate}</span>
              </div>
              <div className="flex justify-between sm:block">
                <span className="text-slate-400 block text-2xs uppercase tracking-wider">Payment Method</span>
                <span className="font-semibold text-slate-800">{paymentMethod}</span>
              </div>
              <div className="flex justify-between sm:block">
                <span className="text-slate-400 block text-2xs uppercase tracking-wider">Transaction / UTR Reference</span>
                <span className="font-mono font-medium text-slate-700 break-all">{transactionId}</span>
              </div>
            </div>
          </div>

          {/* Financial Line Items Breakdown */}
          <div className="border border-slate-200 rounded-xl overflow-hidden text-xs">
            <div className="bg-slate-50 px-4 py-2.5 border-b border-slate-200 font-semibold text-slate-600 flex justify-between">
              <span>Fee Details</span>
              <span>Amount</span>
            </div>
            <div className="divide-y divide-slate-100">
              <div className="px-4 py-3 flex justify-between items-center">
                <span className="text-slate-600">Fee Category</span>
                <span className="font-semibold text-slate-900">{feeCategory}</span>
              </div>
              {totalFeeAssigned > 0 && (
                <div className="px-4 py-2.5 flex justify-between items-center">
                  <span className="text-slate-500">Total Fee Assigned</span>
                  <span className="text-slate-700 font-medium">{formatINR(totalFeeAssigned)}</span>
                </div>
              )}
              {previouslyPaid > 0 && (
                <div className="px-4 py-2.5 flex justify-between items-center">
                  <span className="text-slate-500">Previously Paid</span>
                  <span className="text-slate-700 font-medium">{formatINR(previouslyPaid)}</span>
                </div>
              )}
              <div className="px-4 py-3.5 flex justify-between items-center bg-emerald-50/40">
                <span className="font-bold text-slate-900 text-sm">Current Payment</span>
                <span className="font-bold text-emerald-700 text-lg tabular-nums">{formatINR(amountPaid)}</span>
              </div>
              <div className="px-4 py-3 flex justify-between items-center bg-slate-50/60">
                <span className="text-slate-600 font-medium">Remaining Balance</span>
                <span className="font-bold text-slate-900 tabular-nums">{formatINR(remainingBalance)}</span>
              </div>
            </div>
          </div>

          {/* Authorized Footer */}
          <div className="pt-4 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-2xs text-slate-400">
            <p>
              Computer-generated official fee receipt. Verified electronically by {collegeName}.
            </p>
            <p className="font-mono">Ref: {receiptNo}</p>
          </div>
        </div>

        {/* Actions Footer (hidden in print) */}
        <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-3 print:hidden">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 text-xs font-semibold transition-colors"
          >
            Close
          </button>
          {isVerifiedPaid && (
            <button
              type="button"
              onClick={handlePrintPdf}
              className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center gap-2 transition-colors shadow-xs"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download / Print PDF</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export default FeeReceiptModal;
