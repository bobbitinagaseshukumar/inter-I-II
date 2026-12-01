import React, { useState, useRef } from 'react';
import {
  Upload,
  FileText,
  Image as ImageIcon,
  Camera,
  X,
  CheckCircle2,
  Clock,
  AlertCircle,
  RotateCcw,
  ShieldAlert,
} from 'lucide-react';
import apiClient from '../../api/client';
import { formatINR, formatDate } from './feeUtils';

const MAX_FILE_BYTES = 2 * 1024 * 1024; // 2MB server safe cap
const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];

/**
 * Compress raster images on canvas so screenshots from modern phones upload swiftly
 */
const compressImageToDataUrl = (file) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (ev) => {
      const img = new window.Image();
      img.onload = () => {
        const maxDim = 1400;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          if (width > height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.8));
      };
      img.onerror = () => reject(new Error('Invalid image file.'));
      img.src = ev.target.result;
    };
    reader.onerror = () => reject(new Error('Failed to read file.'));
    reader.readAsDataURL(file);
  });

const readFileAsDataUrl = (file) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (ev) => resolve(ev.target.result);
    reader.onerror = () => reject(new Error('Failed to read PDF file.'));
    reader.readAsDataURL(file);
  });

/**
 * Section 13: Offline Payment Proof Submission & Verification Status Tracker
 */
export const OfflineProofSection = ({
  studentId,
  charges = [],
  submissions = [],
  collegeBankInfo,
  defaultAmount = '',
  onSubmitted,
}) => {
  const [selectedFeeHeadId, setSelectedFeeHeadId] = useState(
    charges.find((c) => Number(c.balance_amount) > 0)?.fee_head_id || ''
  );
  const [amount, setAmount] = useState(defaultAmount ? String(defaultAmount) : '');
  const [paymentDate, setPaymentDate] = useState(new Date().toISOString().slice(0, 10));
  const [paymentMethod, setPaymentMethod] = useState('upi');
  const [referenceNumber, setReferenceNumber] = useState('');
  const [notes, setNotes] = useState('');

  // File upload state
  const [uploadedFile, setUploadedFile] = useState(null); // { name, type, size, dataUrl }
  const [uploadProgress, setUploadProgress] = useState(0);
  const [fileError, setFileError] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [submitSuccess, setSubmitSuccess] = useState('');

  const galleryInputRef = useRef(null);
  const cameraInputRef = useRef(null);

  const handleFileSelect = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setFileError('');
    setUploadProgress(15);

    if (!ALLOWED_MIME_TYPES.includes(file.type)) {
      setFileError('Unsupported format. Please upload JPG, PNG, WebP image or a PDF receipt.');
      setUploadProgress(0);
      return;
    }

    if (file.type === 'application/pdf' && file.size > MAX_FILE_BYTES) {
      setFileError('PDF file must be 2 MB or smaller.');
      setUploadProgress(0);
      return;
    }

    try {
      setUploadProgress(45);
      const dataUrl =
        file.type === 'application/pdf'
          ? await readFileAsDataUrl(file)
          : await compressImageToDataUrl(file);

      // Verify compressed payload is safe
      if (dataUrl.length > 1.8 * 1024 * 1024) {
        setFileError('File size after processing is still too large. Please select a smaller screenshot/PDF.');
        setUploadProgress(0);
        return;
      }

      setUploadProgress(100);
      setUploadedFile({
        name: file.name,
        type: file.type,
        size: file.size,
        dataUrl,
      });
    } catch (err) {
      setFileError(err.message || 'Could not process uploaded file.');
      setUploadProgress(0);
    }
  };

  const handleRemoveFile = () => {
    setUploadedFile(null);
    setUploadProgress(0);
    setFileError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitError('');
    setSubmitSuccess('');

    const numericAmt = Number(amount);
    if (!numericAmt || numericAmt <= 0) {
      setSubmitError('Please enter a valid payment amount greater than ₹0.');
      return;
    }
    if (!referenceNumber.trim()) {
      setSubmitError('UTR / Transaction reference number is required.');
      return;
    }
    if (!uploadedFile?.dataUrl) {
      setSubmitError('Please upload a payment screenshot or PDF receipt as proof.');
      return;
    }

    setSubmitting(true);
    try {
      const isPdf = uploadedFile.type === 'application/pdf';
      await apiClient.post('/payments/offline/submit', {
        studentId,
        feeHeadId: selectedFeeHeadId ? Number(selectedFeeHeadId) : null,
        amount: numericAmt,
        paymentMethod,
        referenceNumber: referenceNumber.trim(),
        notes: `${notes.trim()}${paymentDate ? ` (Paid on ${paymentDate})` : ''}`.trim(),
        proofImageUrl: isPdf ? null : uploadedFile.dataUrl,
        proofPdfUrl: isPdf ? uploadedFile.dataUrl : null,
        documentName: uploadedFile.name,
      });

      setSubmitSuccess(
        'Payment proof submitted. Status is Awaiting Verification — your fee balance will update once the Accountant or Principal verifies this transaction.'
      );
      setReferenceNumber('');
      setNotes('');
      handleRemoveFile();
      onSubmitted?.();
    } catch (err) {
      setSubmitError(err.message || 'Failed to submit payment proof.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResubmitFromRejected = (sub) => {
    setAmount(String(sub.amount || ''));
    if (sub.fee_head_id) setSelectedFeeHeadId(sub.fee_head_id);
    setPaymentMethod(sub.payment_method || 'upi');
    setReferenceNumber('');
    setNotes(`Resubmission referencing UTR ${sub.reference_number}`);
    setSubmitError('');
    setSubmitSuccess('');
  };

  return (
    <section className="pt-8 border-t border-slate-200 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <span className="text-2xs uppercase tracking-widest font-bold text-slate-400">
            Offline & Manual Transfers
          </span>
          <h2 className="text-lg font-bold text-slate-900 mt-0.5">Submit Payment Proof</h2>
          <p className="text-xs text-slate-500">
            Paid directly via bank transfer, UPI ID, or cheque? Upload your receipt for accountant verification.
          </p>
        </div>

        {collegeBankInfo && (
          <div className="text-2xs bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-slate-600 space-y-0.5">
            <div>
              <span className="font-semibold text-slate-800">{collegeBankInfo.bank_name || 'Bank Transfer'}:</span>{' '}
              A/C <span className="font-mono text-slate-800">{collegeBankInfo.account_number}</span> • IFSC{' '}
              <span className="font-mono text-slate-800">{collegeBankInfo.ifsc}</span>
            </div>
            <div>
              UPI ID: <span className="font-mono font-semibold text-blue-700">{collegeBankInfo.upi_id}</span>
            </div>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Submission Form (7 Cols) */}
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4 shadow-xs"
        >
          {submitError && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-red-600 flex-shrink-0 mt-0.5" />
              <span>{submitError}</span>
            </div>
          )}

          {submitSuccess && (
            <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-start gap-2.5">
              <Clock className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
              <span>{submitSuccess}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Fee Category</label>
              <select
                value={selectedFeeHeadId}
                onChange={(e) => setSelectedFeeHeadId(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-white text-slate-800 focus:outline-none focus:border-blue-600"
              >
                <option value="">General Fee Allocation</option>
                {charges.map((c) => (
                  <option key={c.id || c.fee_head_id} value={c.fee_head_id}>
                    {c.fee_category} (Due: {formatINR(c.balance_amount)})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Payment Amount (₹) <span className="text-red-500">*</span>
              </label>
              <input
                type="number"
                step="0.01"
                min="1"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="e.g. 5000"
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-slate-900 font-semibold focus:outline-none focus:border-blue-600 tabular-nums"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Payment Date</label>
              <input
                type="date"
                value={paymentDate}
                onChange={(e) => setPaymentDate(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-slate-800 focus:outline-none focus:border-blue-600"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Payment Method</label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-white text-slate-800 focus:outline-none focus:border-blue-600"
              >
                <option value="upi">UPI Transfer</option>
                <option value="bank_transfer">Bank Transfer (NEFT / RTGS / IMPS)</option>
                <option value="cheque">Cheque / DD Deposit</option>
              </select>
            </div>
          </div>

          <div className="text-xs">
            <label className="block font-semibold text-slate-700 mb-1">
              UTR / Reference Number <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              required
              value={referenceNumber}
              onChange={(e) => setReferenceNumber(e.target.value)}
              placeholder="e.g. 412389201849 or IMPS90218"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 font-mono text-slate-900 uppercase focus:outline-none focus:border-blue-600"
            />
          </div>

          {/* File Upload Area (Gallery + Camera Capture + PDF) */}
          <div className="text-xs space-y-2">
            <label className="block font-semibold text-slate-700">
              Payment Screenshot or Receipt PDF <span className="text-red-500">*</span>
            </label>

            <input
              ref={galleryInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,application/pdf"
              onChange={handleFileSelect}
              className="hidden"
            />
            <input
              ref={cameraInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handleFileSelect}
              className="hidden"
            />

            {!uploadedFile ? (
              <div className="border-2 border-dashed border-slate-200 hover:border-blue-300 rounded-xl p-5 text-center bg-slate-50/50 transition-colors space-y-3">
                <Upload className="w-6 h-6 text-slate-400 mx-auto" />
                <div>
                  <p className="font-medium text-slate-700">Upload screenshot from gallery or receipt PDF</p>
                  <p className="text-2xs text-slate-400 mt-0.5">JPG, PNG, WebP or PDF (max 2 MB)</p>
                </div>

                <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => galleryInputRef.current?.click()}
                    className="px-3.5 py-2 rounded-lg bg-white border border-slate-300 hover:border-blue-500 text-slate-700 font-semibold inline-flex items-center gap-1.5 shadow-2xs transition-colors"
                  >
                    <ImageIcon className="w-3.5 h-3.5 text-blue-600" />
                    <span>Choose File / Gallery</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => cameraInputRef.current?.click()}
                    className="px-3.5 py-2 rounded-lg bg-white border border-slate-300 hover:border-blue-500 text-slate-700 font-semibold inline-flex items-center gap-1.5 shadow-2xs transition-colors"
                  >
                    <Camera className="w-3.5 h-3.5 text-slate-600" />
                    <span>Take Photo</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="border border-slate-200 rounded-xl p-3.5 bg-slate-50/60 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  {uploadedFile.type === 'application/pdf' ? (
                    <div className="w-12 h-12 rounded-lg bg-red-50 border border-red-200 text-red-600 flex items-center justify-center flex-shrink-0">
                      <FileText className="w-6 h-6" />
                    </div>
                  ) : (
                    <img
                      src={uploadedFile.dataUrl}
                      alt="Uploaded proof preview"
                      className="w-12 h-12 rounded-lg object-cover border border-slate-200 flex-shrink-0"
                    />
                  )}
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-900 truncate">{uploadedFile.name}</p>
                    <p className="text-2xs text-emerald-700 font-medium">
                      Ready to submit ({Math.max(1, Math.round(uploadedFile.size / 1024))} KB)
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 flex-shrink-0">
                  <button
                    type="button"
                    onClick={() => galleryInputRef.current?.click()}
                    className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-2xs font-semibold text-slate-700"
                  >
                    Replace
                  </button>
                  <button
                    type="button"
                    onClick={handleRemoveFile}
                    aria-label="Remove uploaded proof"
                    className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-red-50 text-slate-500 hover:text-red-600"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}

            {uploadProgress > 0 && uploadProgress < 100 && (
              <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                <div
                  className="h-full bg-blue-600 transition-all duration-300"
                  style={{ width: `${uploadProgress}%` }}
                />
              </div>
            )}

            {fileError && (
              <p className="text-2xs text-red-600 font-medium">{fileError}</p>
            )}
          </div>

          <div className="text-xs">
            <label className="block font-semibold text-slate-700 mb-1">Notes (Optional)</label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Paid via SBI YONO for Tuition installment"
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-slate-800 focus:outline-none focus:border-blue-600"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 px-5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs transition-colors disabled:opacity-50"
          >
            {submitting ? 'Submitting Proof...' : 'Submit Payment Proof for Verification'}
          </button>
        </form>

        {/* Right: Submitted Proofs Verification Feed (5 Cols) */}
        <div className="lg:col-span-5 bg-slate-50/70 border border-slate-200 rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900">Submitted Proofs Status</h3>
            <span className="text-2xs text-slate-500 font-medium">{submissions.length} total</span>
          </div>

          <div className="space-y-3 max-h-[420px] overflow-y-auto pr-1">
            {submissions.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-400">
                No offline payment proofs submitted yet.
              </div>
            ) : (
              submissions.map((sub) => {
                const status = sub.status || 'pending_verification';
                const isVerified = status === 'verified';
                const isRejected = status === 'rejected';
                return (
                  <div
                    key={sub.id}
                    className="bg-white border border-slate-200 rounded-xl p-3.5 space-y-2 text-xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="font-bold text-slate-900 text-sm tabular-nums">
                          {formatINR(sub.amount)}
                        </span>
                        <span className="text-2xs text-slate-500 block">
                          {sub.fee_category_name || 'Fee Payment'} • {(sub.payment_method || 'UPI').toUpperCase()}
                        </span>
                      </div>

                      {isVerified ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-2xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                          <CheckCircle2 className="w-3 h-3" /> Verified
                        </span>
                      ) : isRejected ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-2xs font-semibold bg-red-50 text-red-700 border border-red-200">
                          <ShieldAlert className="w-3 h-3" /> Rejected
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-2xs font-semibold bg-amber-50 text-amber-700 border border-amber-200">
                          <Clock className="w-3 h-3" /> Awaiting verification
                        </span>
                      )}
                    </div>

                    <div className="text-2xs text-slate-500 flex flex-wrap gap-x-3 gap-y-0.5">
                      <span>
                        UTR: <strong className="font-mono text-slate-700">{sub.reference_number}</strong>
                      </span>
                      <span>Date: {formatDate(sub.created_at)}</span>
                    </div>

                    {sub.verified_by_name && (
                      <div className="text-2xs text-slate-500">
                        Verified by: <span className="font-medium text-slate-700">{sub.verified_by_name}</span>
                        {sub.verified_at ? ` on ${formatDate(sub.verified_at)}` : ''}
                      </div>
                    )}

                    {isRejected && sub.rejection_reason && (
                      <div className="p-2.5 rounded-lg bg-red-50/70 border border-red-100 text-2xs text-red-800 space-y-1.5">
                        <p>
                          <strong>Accountant Note:</strong> {sub.rejection_reason}
                        </p>
                        <button
                          type="button"
                          onClick={() => handleResubmitFromRejected(sub)}
                          className="inline-flex items-center gap-1 font-semibold text-red-700 hover:text-red-900 underline"
                        >
                          <RotateCcw className="w-3 h-3" /> Resubmit Proof
                        </button>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </section>
  );
};

export default OfflineProofSection;
