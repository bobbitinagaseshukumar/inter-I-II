import React, { useState, useEffect } from 'react';
import {
  X,
  CreditCard,
  Smartphone,
  Building2,
  Wallet,
  CheckCircle2,
  AlertCircle,
  Lock,
  ArrowRight,
  Download,
  Mail,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import apiClient from '../../api/client';
import { formatINR, formatDateTime } from './feeUtils';

const METHOD_ICONS = {
  upi: Smartphone,
  card: CreditCard,
  netbanking: Building2,
  wallet: Wallet,
};

/**
 * Load Razorpay Web Checkout script dynamically only when gatewayLive is true
 */
const loadRazorpaySdk = () =>
  new Promise((resolve) => {
    if (window.Razorpay) {
      resolve(true);
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });

/**
 * Fintech Fee Checkout Drawer (Desktop Drawer / Mobile Full Sheet)
 */
export const FeeCheckoutDrawer = ({
  isOpen,
  onClose,
  student,
  account,
  selectedCharge, // null if paying total outstanding, or specific charge object
  gatewayConfig,
  onPaymentVerified,
  onViewReceipt,
}) => {
  // Determine fee target & bounds
  const feeTitle = selectedCharge
    ? selectedCharge.fee_category || selectedCharge.fee_code || 'Selected Fee'
    : 'Total Outstanding Fees';

  const assignedAmount = selectedCharge
    ? Number(selectedCharge.net_amount ?? selectedCharge.charge_amount ?? 0)
    : Number(account?.net_payable ?? account?.total_fee ?? 0);

  const previouslyPaid = selectedCharge
    ? Number(selectedCharge.paid_amount ?? 0)
    : Number(account?.total_paid ?? 0);

  const remainingAmount = selectedCharge
    ? Number(selectedCharge.balance_amount ?? Math.max(0, assignedAmount - previouslyPaid))
    : Number(account?.balance_due ?? 0);

  const partialAllowed = gatewayConfig?.partialPaymentAllowed !== false;
  const minPayment = Math.min(remainingAmount, Number(gatewayConfig?.minPaymentAmount || 100));

  const [amountMode, setAmountMode] = useState('full'); // 'full' | 'custom'
  const [customAmount, setCustomAmount] = useState(String(remainingAmount));
  const [selectedMethod, setSelectedMethod] = useState('upi');
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState('');
  const [successData, setSuccessData] = useState(null); // { receipt, payment, previousBalance, newBalance }

  // Reset state whenever drawer opens with a new target
  useEffect(() => {
    if (isOpen) {
      setAmountMode('full');
      setCustomAmount(String(remainingAmount));
      setSelectedMethod(gatewayConfig?.supportedMethods?.[0]?.id || 'upi');
      setError('');
      setSuccessData(null);
      setProcessing(false);
    }
  }, [isOpen, selectedCharge?.id, remainingAmount]);

  if (!isOpen || !student) return null;

  const payingNow = amountMode === 'full' ? remainingAmount : Number(customAmount) || 0;
  const balanceAfter = Math.max(0, remainingAmount - payingNow);

  const validatePaymentAmount = () => {
    if (remainingAmount <= 0) return 'There is no remaining due amount to pay.';
    if (isNaN(payingNow) || payingNow <= 0) return 'Payment amount must be greater than ₹0.';
    if (payingNow > remainingAmount) {
      return `Payment cannot exceed the remaining balance of ${formatINR(remainingAmount)}.`;
    }
    if (amountMode === 'custom' && payingNow < minPayment) {
      return `Minimum permitted partial payment is ${formatINR(minPayment)}.`;
    }
    return '';
  };

  const supportedMethods = (gatewayConfig?.supportedMethods || []).filter((m) => m.enabled);
  const collegeName = gatewayConfig?.college?.name || 'Apex Intermediate & Degree College';

  const handleProceedPayment = async (e) => {
    e.preventDefault();
    const validationError = validatePaymentAmount();
    if (validationError) {
      setError(validationError);
      return;
    }

    setError('');
    setProcessing(true);

    try {
      // 1. Create Payment Order on Backend
      const orderRes = await apiClient.post('/payments/razorpay/create-order', {
        studentId: student.id,
        feeHeadId: selectedCharge?.fee_head_id || null,
        chargeId: selectedCharge?.id || null,
        paymentMethod: selectedMethod,
        amount: payingNow,
        customerInfo: {
          phone: student.primary_phone,
          email: student.college_email,
        },
      });

      const orderData = orderRes.data || orderRes;

      // 2. If live Razorpay keys are active on backend, open official Razorpay Checkout
      if (orderData.gateway_live && orderData.key) {
        const sdkLoaded = await loadRazorpaySdk();
        if (!sdkLoaded || !window.Razorpay) {
          throw new Error('Unable to load Razorpay payment gateway script. Please check your connection.');
        }

        const rzp = new window.Razorpay({
          key: orderData.key,
          amount: Math.round(payingNow * 100),
          currency: orderData.currency || 'INR',
          name: collegeName,
          description: `${feeTitle} — ${student.first_name} ${student.last_name || ''}`,
          order_id: orderData.order_id,
          prefill: {
            name: `${student.first_name || ''} ${student.last_name || ''}`.trim(),
            email: orderData.email,
            contact: orderData.contact,
          },
          method: {
            upi: selectedMethod === 'upi',
            card: selectedMethod === 'card',
            netbanking: selectedMethod === 'netbanking',
            wallet: selectedMethod === 'wallet',
          },
          handler: async (rzpResponse) => {
            try {
              const verifyRes = await apiClient.post('/payments/razorpay/verify', {
                razorpay_order_id: rzpResponse.razorpay_order_id,
                razorpay_payment_id: rzpResponse.razorpay_payment_id,
                razorpay_signature: rzpResponse.razorpay_signature,
                studentId: student.id,
                feeHeadId: selectedCharge?.fee_head_id || null,
                chargeId: selectedCharge?.id || null,
                amount: payingNow,
                payment_mode: 'online_razorpay',
                payment_channel: selectedMethod,
              });
              const resultData = verifyRes.data || verifyRes;
              setSuccessData({
                receipt: resultData.receipt,
                payment: resultData.payment,
                previousBalance: remainingAmount,
                newBalance: balanceAfter,
                methodUsed: selectedMethod.toUpperCase(),
              });
              onPaymentVerified?.();
            } catch (verErr) {
              setError(verErr.message || 'Payment verification failed. Contact college accounts if debited.');
            } finally {
              setProcessing(false);
            }
          },
          modal: {
            ondismiss: () => {
              setProcessing(false);
              setError('Payment checkout was cancelled before completion.');
            },
          },
        });
        rzp.open();
        return;
      }

      // 3. Test/Sandbox gateway mode (when live RAZORPAY_KEY_ID is not yet configured in backend)
      const verifyRes = await apiClient.post('/payments/razorpay/verify', {
        razorpay_order_id: orderData.order_id,
        razorpay_payment_id: `pay_test_${Date.now()}`,
        razorpay_signature: `sig_test_${orderData.order_id}`,
        studentId: student.id,
        feeHeadId: selectedCharge?.fee_head_id || null,
        chargeId: selectedCharge?.id || null,
        amount: payingNow,
        payment_mode: 'online_razorpay',
        payment_channel: selectedMethod,
      });

      const resultData = verifyRes.data || verifyRes;
      setSuccessData({
        receipt: resultData.receipt,
        payment: resultData.payment,
        previousBalance: remainingAmount,
        newBalance: balanceAfter,
        methodUsed: selectedMethod.toUpperCase(),
      });
      onPaymentVerified?.();
      setProcessing(false);
    } catch (err) {
      setError(err.message || 'Payment initiation failed. Please try again.');
      setProcessing(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/45 backdrop-blur-[2px]">
      <div
        className="w-full max-w-lg bg-white h-full shadow-2xl border-l border-slate-200 flex flex-col overflow-hidden animate-in slide-in-from-right duration-200"
        role="dialog"
        aria-modal="true"
        aria-label="Fee Payment Checkout"
      >
        {/* Top Drawer Bar */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-white flex-shrink-0">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              {successData ? 'Payment Confirmed' : 'Fee Checkout'}
            </h2>
            <p className="text-xs text-slate-500">
              {student.first_name} {student.last_name || ''} • {student.roll_number || student.admission_number}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close checkout"
            className="p-2 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {successData ? (
            /* =========================================================
               PAYMENT SUCCESS SCREEN (Lightweight, Tasteful, Clear)
               ========================================================= */
            <div className="space-y-6 motion-pop-in">
              <div className="text-center pt-2 pb-4 border-b border-slate-100">
                <div className="w-14 h-14 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center mx-auto mb-3">
                  <CheckCircle2 className="w-8 h-8" />
                </div>
                <h3 className="text-xl font-bold text-slate-900">Payment Successful</h3>
                <p className="text-xs text-slate-500 mt-1">
                  Your fee payment has been verified and recorded to your ledger.
                </p>
                <div className="mt-4 text-3xl font-extrabold text-slate-900 tabular-nums">
                  {formatINR(successData.receipt?.amount_paid || payingNow)}
                </div>
              </div>

              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2.5 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-500">Student</span>
                  <span className="font-semibold text-slate-900">
                    {student.first_name} {student.last_name || ''}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Fee Category</span>
                  <span className="font-semibold text-slate-900">{feeTitle}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Receipt Number</span>
                  <span className="font-mono font-bold text-blue-600">
                    {successData.receipt?.receipt_number}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Transaction ID</span>
                  <span className="font-mono text-slate-700 break-all">
                    {successData.receipt?.transaction_reference}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Payment Method</span>
                  <span className="font-semibold text-slate-800">{successData.methodUsed}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Date & Time</span>
                  <span className="text-slate-700">
                    {formatDateTime(successData.receipt?.receipt_date || new Date())}
                  </span>
                </div>
                <div className="pt-2 border-t border-slate-200 flex justify-between">
                  <span className="text-slate-500">Previous Balance</span>
                  <span className="text-slate-600 tabular-nums">{formatINR(successData.previousBalance)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="font-semibold text-slate-800">New Balance</span>
                  <span className="font-bold text-emerald-700 tabular-nums">{formatINR(successData.newBalance)}</span>
                </div>
              </div>

              <div className="p-3 rounded-xl bg-blue-50/70 border border-blue-100 text-xs text-blue-800 flex items-center gap-2.5">
                <Mail className="w-4 h-4 text-blue-600 flex-shrink-0" />
                <span>A copy of this receipt has been logged for institutional email delivery.</span>
              </div>

              <div className="flex flex-col sm:flex-row gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => onViewReceipt?.(successData.receipt)}
                  className="flex-1 py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center justify-center gap-2 shadow-xs transition-colors"
                >
                  <Download className="w-4 h-4" />
                  <span>Download Receipt</span>
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="py-2.5 px-5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold transition-colors"
                >
                  Done
                </button>
              </div>
            </div>
          ) : (
            /* =========================================================
               CHECKOUT SUMMARY, AMOUNT SELECTION & GATEWAY METHODS
               ========================================================= */
            <form onSubmit={handleProceedPayment} className="space-y-6">
              {error && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 text-red-600 flex-shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              {/* 1. Payment Summary */}
              <div className="bg-slate-50/80 border border-slate-200 rounded-xl p-4 space-y-2.5 text-xs">
                <span className="text-2xs uppercase tracking-wider font-bold text-slate-400 block">
                  Payment Summary
                </span>
                <div className="flex justify-between">
                  <span className="text-slate-500">Student & Section</span>
                  <span className="font-semibold text-slate-900">
                    {student.first_name} {student.last_name || ''} • {student.branch_code || 'MPC'} {student.section_name ? `(${student.section_name})` : ''}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Fee Category</span>
                  <span className="font-semibold text-slate-900">{feeTitle}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Assigned Fee</span>
                  <span className="text-slate-700 tabular-nums">{formatINR(assignedAmount)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Previously Paid</span>
                  <span className="text-emerald-700 font-medium tabular-nums">{formatINR(previouslyPaid)}</span>
                </div>
                <div className="flex justify-between pt-2 border-t border-slate-200">
                  <span className="font-semibold text-slate-700">Remaining Amount</span>
                  <span className="font-bold text-slate-900 tabular-nums">{formatINR(remainingAmount)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="font-semibold text-blue-700">Paying Now</span>
                  <span className="font-bold text-blue-700 text-sm tabular-nums">{formatINR(payingNow)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Due After This Payment</span>
                  <span className="font-semibold text-slate-700 tabular-nums">{formatINR(balanceAfter)}</span>
                </div>
              </div>

              {/* 2. Amount Selection */}
              <div className="space-y-3">
                <label className="text-xs font-bold text-slate-900 block">
                  Select Payment Amount
                </label>

                <div className="grid grid-cols-1 gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      setAmountMode('full');
                      setError('');
                    }}
                    className={`p-3.5 rounded-xl border text-left flex items-center justify-between transition-all ${
                      amountMode === 'full'
                        ? 'border-blue-600 bg-blue-50/50 ring-1 ring-blue-600'
                        : 'border-slate-200 bg-white hover:border-slate-300'
                    }`}
                  >
                    <div>
                      <span className="text-xs font-semibold text-slate-900 block">Pay Full Remaining Amount</span>
                      <span className="text-2xs text-slate-500">Clears {feeTitle.toLowerCase()} in full</span>
                    </div>
                    <span className="text-sm font-bold text-slate-900 tabular-nums">{formatINR(remainingAmount)}</span>
                  </button>

                  {partialAllowed && remainingAmount > minPayment && (
                    <div
                      onClick={() => setAmountMode('custom')}
                      className={`p-3.5 rounded-xl border transition-all cursor-pointer ${
                        amountMode === 'custom'
                          ? 'border-blue-600 bg-blue-50/50 ring-1 ring-blue-600'
                          : 'border-slate-200 bg-white hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <div>
                          <span className="text-xs font-semibold text-slate-900 block">Enter Custom Amount</span>
                          <span className="text-2xs text-slate-500">
                            Min {formatINR(minPayment)} • Max {formatINR(remainingAmount)}
                          </span>
                        </div>
                      </div>

                      {amountMode === 'custom' && (
                        <div className="mt-3 flex items-center gap-2">
                          <span className="text-sm font-bold text-slate-500">₹</span>
                          <input
                            type="number"
                            step="0.01"
                            min={minPayment}
                            max={remainingAmount}
                            value={customAmount}
                            onChange={(e) => setCustomAmount(e.target.value)}
                            className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm font-bold text-slate-900 focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100 tabular-nums"
                            placeholder="Enter amount"
                            autoFocus
                          />
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* 3. Payment Method Selection (Supported & Enabled Only) */}
              <div className="space-y-3">
                <label className="text-xs font-bold text-slate-900 block">
                  Payment Method (Razorpay Gateway)
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {supportedMethods.map((method) => {
                    const Icon = METHOD_ICONS[method.id] || CreditCard;
                    const isSelected = selectedMethod === method.id;
                    return (
                      <button
                        type="button"
                        key={method.id}
                        onClick={() => setSelectedMethod(method.id)}
                        className={`p-3 rounded-xl border text-left flex items-center gap-3 transition-all ${
                          isSelected
                            ? 'border-blue-600 bg-blue-50/50 ring-1 ring-blue-600'
                            : 'border-slate-200 bg-white hover:border-slate-300'
                        }`}
                      >
                        <div className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 ${isSelected ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-600'}`}>
                          <Icon className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <span className="text-xs font-semibold text-slate-900 block truncate">
                            {method.id === 'upi' ? 'UPI Payment' : method.label.split('(')[0].trim()}
                          </span>
                          <span className="text-2xs text-slate-500 block truncate">
                            {method.id === 'upi' ? 'GPay, PhonePe, Paytm' : 'Instant verification'}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Transparent UPI Experience Box */}
                {selectedMethod === 'upi' && (
                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-slate-900">UPI Instant Checkout</span>
                      <span className="font-bold text-blue-600 tabular-nums">{formatINR(payingNow)}</span>
                    </div>
                    <p className="text-2xs text-slate-600 leading-relaxed">
                      {gatewayConfig?.gatewayLive
                        ? 'Proceeding will open Razorpay UPI where a live payment session QR code and supported UPI app intents are generated securely for this transaction.'
                        : 'Gateway is running in sandbox mode (no live Razorpay merchant key configured yet). Proceeding creates a verified sandbox payment order and updates your ledger.'}
                    </p>
                  </div>
                )}
              </div>

              {/* Secure Checkout Note */}
              <div className="flex items-center gap-2 text-2xs text-slate-500 pt-1">
                <ShieldCheck className="w-4 h-4 text-slate-400 flex-shrink-0" />
                <span>
                  Processed via integrated {gatewayConfig?.gateway || 'Razorpay'} payment flow. Balance updates only upon verified confirmation.
                </span>
              </div>

              {/* Primary CTA */}
              <button
                type="submit"
                disabled={processing || remainingAmount <= 0}
                className="w-full py-3 px-5 rounded-xl bg-blue-600 hover:bg-blue-700 active:scale-[0.99] text-white font-semibold text-sm shadow-sm flex items-center justify-center gap-2 transition-all disabled:opacity-50"
              >
                {processing ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>{gatewayConfig?.gatewayLive ? 'Opening Gateway...' : 'Verifying Payment...'}</span>
                  </>
                ) : (
                  <>
                    <Lock className="w-4 h-4" />
                    <span>Pay {formatINR(payingNow)} Securely</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};

export default FeeCheckoutDrawer;
