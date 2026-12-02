import React, { useState, useEffect, useCallback } from 'react';
import { Store, FileText, CreditCard, Banknote, Landmark, Printer, Plus } from 'lucide-react';
import apiClient from '../../../api/client';
import { PageTransition } from '../../../components/common/PageTransition';
import { useToast } from '../../../hooks';

const inr = (v) => `₹${Number(v || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export default function ExpenseVendorsProcurementPage({ mode = 'processing' }) {
  const toast = useToast();
  const [vendors, setVendors] = useState([]);
  const [invoices, setInvoices] = useState([]);
  const [payable, setPayable] = useState([]);
  const [payments, setPayments] = useState([]);
  const [vouchers, setVouchers] = useState([]);
  const [activeVoucher, setActiveVoucher] = useState(null);
  const [venForm, setVenForm] = useState({ vendorName: '', vendorType: 'Supplier', contactPerson: '', phone: '', email: '', bankName: '', bankAccountNumber: '' });
  const [invForm, setInvForm] = useState({ vendorId: '', invoiceNumber: '', invoiceAmount: 5000, taxAmount: 0, expenseRequestId: '' });
  const [payForm, setPayForm] = useState({ expenseRequestId: '', payeeName: '', amount: '', paymentMethod: mode === 'cash-expenses' ? 'cash' : 'bank_transfer', transactionReference: '', remarks: '' });

  const loadData = useCallback(async () => {
    try {
      const [vRes, iRes, pRes, histRes, vchRes] = await Promise.all([
        apiClient.get('/expenses/v2/vendors').catch(() => ({ data: { data: [] } })),
        apiClient.get('/expenses/v2/invoices').catch(() => ({ data: { data: [] } })),
        apiClient.get('/expenses/v2/payable-requests').catch(() => ({ data: { data: [] } })),
        apiClient.get('/expenses/v2/payments').catch(() => ({ data: { data: [] } })),
        apiClient.get('/expenses/v2/vouchers').catch(() => ({ data: { data: [] } })),
      ]);
      const vList = vRes.data?.data || vRes.data || [];
      setVendors(vList);
      setInvoices(iRes.data?.data || iRes.data || []);
      const payList = pRes.data?.data || pRes.data || [];
      setPayable(payList);
      setPayments(histRes.data?.data || histRes.data || []);
      setVouchers(vchRes.data?.data || vchRes.data || []);
      if (vList[0]?.id) setInvForm((p) => ({ ...p, vendorId: p.vendorId || vList[0].id }));
      if (payList[0]?.id && !payForm.expenseRequestId) {
        setPayForm((p) => ({ ...p, expenseRequestId: payList[0].id, payeeName: payList[0].vendor_name || payList[0].title, amount: payList[0].remaining_payable }));
      }
    } catch {
      toast.error('Failed to load vendor & payment workbench');
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const addVendor = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/expenses/v2/vendors', venForm);
      toast.success('Vendor saved cleanly (bank account masked)');
      setVenForm({ vendorName: '', vendorType: 'Supplier', contactPerson: '', phone: '', email: '', bankName: '', bankAccountNumber: '' });
      loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Vendor validation failed');
    }
  };

  const addInvoice = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/expenses/v2/invoices', { ...invForm, invoiceAmount: Number(invForm.invoiceAmount), taxAmount: Number(invForm.taxAmount), expenseRequestId: invForm.expenseRequestId || null });
      toast.success('Vendor invoice recorded');
      setInvForm((p) => ({ ...p, invoiceNumber: '' }));
      loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Duplicate or invalid invoice rejected');
    }
  };

  const processPayment = async (e) => {
    e.preventDefault();
    try {
      const res = await apiClient.post('/expenses/v2/payments', { ...payForm, amount: Number(payForm.amount) });
      const d = res.data?.data || {};
      toast.success(`Expense paid (${d.voucher?.voucher_number || ''}) cleanly!`);
      if (d.voucher) setActiveVoucher(d.voucher);
      loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Disbursement blocked');
    }
  };

  return (
    <PageTransition>
      <div className="space-y-6">
        <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm print:hidden">
          <h1 className="text-xl font-bold text-slate-900 capitalize">{mode.replace(/-/g, ' ')} — Procurement, Vendors & Disbursements</h1>
          <p className="text-xs text-slate-500 mt-1">Only approved expenses enter disbursement; cash expenses deduct directly from the open Accountant Cash Register</p>
        </div>

        {mode === 'vendors' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <form onSubmit={addVendor} className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3 text-xs">
              <h2 className="text-sm font-bold text-slate-800 flex items-center gap-2"><Plus className="w-4 h-4 text-indigo-600" /> Register Vendor</h2>
              <input required placeholder="Vendor Name" className="w-full rounded border border-slate-300 px-3 py-2" value={venForm.vendorName} onChange={(e) => setVenForm({ ...venForm, vendorName: e.target.value })} />
              <input placeholder="Phone" className="w-full rounded border border-slate-300 px-3 py-2" value={venForm.phone} onChange={(e) => setVenForm({ ...venForm, phone: e.target.value })} />
              <input placeholder="Bank Name" className="w-full rounded border border-slate-300 px-3 py-2" value={venForm.bankName} onChange={(e) => setVenForm({ ...venForm, bankName: e.target.value })} />
              <input placeholder="Bank Account # (Stored Masked)" className="w-full rounded border border-slate-300 px-3 py-2" value={venForm.bankAccountNumber} onChange={(e) => setVenForm({ ...venForm, bankAccountNumber: e.target.value })} />
              <button type="submit" className="w-full py-2 rounded-lg bg-indigo-600 text-white font-semibold">Save Vendor</button>
            </form>
            <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 p-5 shadow-sm overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                    <th className="p-2.5">Code</th>
                    <th className="p-2.5">Vendor</th>
                    <th className="p-2.5">Contact</th>
                    <th className="p-2.5">Masked Bank Account</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {vendors.map((v) => (
                    <tr key={v.id}>
                      <td className="p-2.5 font-mono font-bold">{v.vendor_code}</td>
                      <td className="p-2.5 font-semibold">{v.vendor_name}</td>
                      <td className="p-2.5">{v.phone || '—'}</td>
                      <td className="p-2.5 font-mono">{v.bank_name} {v.bank_account_masked}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {mode === 'invoices' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <form onSubmit={addInvoice} className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3 text-xs">
              <h2 className="text-sm font-bold text-slate-800 flex items-center gap-2"><FileText className="w-4 h-4 text-indigo-600" /> Upload Vendor Invoice</h2>
              <select required className="w-full rounded border border-slate-300 px-3 py-2" value={invForm.vendorId} onChange={(e) => setInvForm({ ...invForm, vendorId: e.target.value })}>
                {vendors.map((v) => <option key={v.id} value={v.id}>{v.vendor_name}</option>)}
              </select>
              <input required placeholder="Invoice # (Duplicate Check Active)" className="w-full rounded border border-slate-300 px-3 py-2" value={invForm.invoiceNumber} onChange={(e) => setInvForm({ ...invForm, invoiceNumber: e.target.value })} />
              <input type="number" required placeholder="Invoice Amount" className="w-full rounded border border-slate-300 px-3 py-2" value={invForm.invoiceAmount} onChange={(e) => setInvForm({ ...invForm, invoiceAmount: e.target.value })} />
              <button type="submit" className="w-full py-2 rounded-lg bg-indigo-600 text-white font-semibold">Record Invoice</button>
            </form>
            <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 p-5 shadow-sm overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                    <th className="p-2.5">Invoice #</th>
                    <th className="p-2.5">Vendor</th>
                    <th className="p-2.5">Amount</th>
                    <th className="p-2.5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {invoices.map((i) => (
                    <tr key={i.id}>
                      <td className="p-2.5 font-mono font-bold">{i.invoice_number}</td>
                      <td className="p-2.5">{i.vendor_name}</td>
                      <td className="p-2.5 font-bold">{inr(i.invoice_amount)}</td>
                      <td className="p-2.5 uppercase text-[10px] font-bold">{i.verification_status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {['processing', 'cash-expenses', 'bank-expenses', 'procurement'].includes(mode) && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <form onSubmit={processPayment} className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3 text-xs print:hidden">
              <h2 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                {payForm.paymentMethod === 'cash' ? <Banknote className="w-4 h-4 text-emerald-600" /> : <Landmark className="w-4 h-4 text-indigo-600" />}
                Process Approved Expense Payment
              </h2>
              <select required className="w-full rounded border border-slate-300 px-3 py-2" value={payForm.expenseRequestId} onChange={(e) => { const item = payable.find((x) => x.id === e.target.value); setPayForm({ ...payForm, expenseRequestId: e.target.value, payeeName: item?.vendor_name || item?.title || '', amount: item?.remaining_payable || '' }); }}>
                <option value="">Select approved request...</option>
                {payable.map((p) => <option key={p.id} value={p.id}>{p.request_number} — {p.title} (Bal: {inr(p.remaining_payable)})</option>)}
              </select>
              <input required placeholder="Payee Name" className="w-full rounded border border-slate-300 px-3 py-2" value={payForm.payeeName} onChange={(e) => setPayForm({ ...payForm, payeeName: e.target.value })} />
              <div className="grid grid-cols-2 gap-2">
                <input type="number" min="1" required placeholder="Amount" className="rounded border border-slate-300 px-3 py-2 font-bold" value={payForm.amount} onChange={(e) => setPayForm({ ...payForm, amount: e.target.value })} />
                <select className="rounded border border-slate-300 px-3 py-2" value={payForm.paymentMethod} onChange={(e) => setPayForm({ ...payForm, paymentMethod: e.target.value })}>
                  <option value="bank_transfer">Bank Transfer</option>
                  <option value="cash">Cash (Open Register)</option>
                  <option value="upi">UPI</option>
                  <option value="cheque">Cheque</option>
                </select>
              </div>
              {payForm.paymentMethod !== 'cash' && (
                <input required placeholder="Bank UTR / Cheque Reference #" className="w-full rounded border border-slate-300 px-3 py-2" value={payForm.transactionReference} onChange={(e) => setPayForm({ ...payForm, transactionReference: e.target.value })} />
              )}
              <button type="submit" disabled={!payable.length} className="w-full py-2 rounded-lg bg-emerald-600 text-white font-semibold disabled:opacity-50">Disburse & Generate Voucher</button>
            </form>

            <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 p-5 shadow-sm overflow-x-auto space-y-4">
              {activeVoucher && (
                <div className="p-4 rounded-xl border-2 border-slate-800 space-y-2 text-xs">
                  <div className="flex justify-between items-center border-b pb-2">
                    <span className="font-extrabold">OFFICIAL EXPENSE VOUCHER — {activeVoucher.voucher_number}</span>
                    <button onClick={() => window.print()} className="print:hidden px-3 py-1 rounded bg-slate-900 text-white flex items-center gap-1"><Printer className="w-3 h-3" /> Print Voucher</button>
                  </div>
                  <div>Request: <strong>{activeVoucher.snapshot_data?.requestNumber}</strong> ({activeVoucher.snapshot_data?.title})</div>
                  <div>Payee: <strong>{activeVoucher.snapshot_data?.payeeName}</strong> • Amount: <strong className="text-rose-700">{inr(activeVoucher.amount)}</strong> ({activeVoucher.snapshot_data?.paymentMethod})</div>
                </div>
              )}
              <table className="w-full text-left border-collapse text-xs print:hidden">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                    <th className="p-2.5">Voucher / Pay #</th>
                    <th className="p-2.5">Request</th>
                    <th className="p-2.5">Payee</th>
                    <th className="p-2.5">Method</th>
                    <th className="p-2.5">Paid</th>
                    <th className="p-2.5">Print</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {payments.map((p) => (
                    <tr key={p.id}>
                      <td className="p-2.5 font-mono font-bold text-indigo-700">{p.voucher_number || p.payment_number}</td>
                      <td className="p-2.5">{p.request_number} — {p.request_title}</td>
                      <td className="p-2.5 font-semibold">{p.payee_name}</td>
                      <td className="p-2.5 uppercase text-[10px]">{p.payment_method}</td>
                      <td className="p-2.5 font-bold text-rose-700">{inr(p.amount)}</td>
                      <td className="p-2.5">
                        <button onClick={() => setActiveVoucher(vouchers.find((v) => v.expense_payment_id === p.id) || null)} className="px-2 py-1 rounded bg-slate-900 text-white text-[10px] font-semibold">Voucher</button>
                      </td>
                    </tr>
                  ))}
                  {!payments.length && <tr><td colSpan={6} className="p-8 text-center text-slate-400">No expense disbursements recorded yet.</td></tr>}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </PageTransition>
  );
}
