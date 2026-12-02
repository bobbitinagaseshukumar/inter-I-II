import React, { useState, useEffect, useCallback } from 'react';
import { Wallet, CreditCard, CheckCircle2, Receipt, Printer, Calendar, FileText } from 'lucide-react';
import apiClient from '../../api/client';
import { PageTransition } from '../../components/common/PageTransition';
import { useToast } from '../../hooks';

const inr = (v) => `₹${Number(v || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export default function PortalFeePaymentViewer({ roleMode = 'parent' }) {
  const toast = useToast();
  const [data, setData] = useState({ linkedStudents: [], activeStudentId: '', account: null, agreement: null, installments: [], payments: [], receipts: [], ledger: [], settings: {} });
  const [selectedStudentId, setSelectedStudentId] = useState('');
  const [payAmount, setPayAmount] = useState('');
  const [payInstallmentId, setPayInstallmentId] = useState('');
  const [activeReceipt, setActiveReceipt] = useState(null);

  const loadPortal = useCallback(async (stuId = '') => {
    try {
      const res = await apiClient.get('/fees/v2/portal/my-fees', { params: stuId ? { studentId: stuId } : {} });
      const d = res.data?.data || res.data || {};
      setData(d);
      if (d.activeStudentId) setSelectedStudentId(d.activeStudentId);
      const firstDue = (d.installments || []).find((i) => Number(i.balance_amount) > 0);
      if (firstDue) {
        setPayInstallmentId(String(firstDue.id));
        setPayAmount(String(firstDue.balance_amount));
      } else if (d.account?.balance_due) {
        setPayAmount(String(d.account.balance_due));
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Unable to load student fee portal');
    }
  }, []);

  useEffect(() => {
    loadPortal();
  }, [loadPortal]);

  const initiateGatewayCheckout = async (e) => {
    e.preventDefault();
    if (!selectedStudentId || Number(payAmount) <= 0) return toast.error('Enter a valid payable amount');
    try {
      const ordRes = await apiClient.post('/fees/v2/online-payments/order', {
        studentId: selectedStudentId,
        installmentId: payInstallmentId ? Number(payInstallmentId) : null,
        amount: Number(payAmount),
        paymentMethod: 'upi',
      });
      const ord = ordRes.data?.data || {};
      if (window.Razorpay && ord.gatewayLive) {
        const rzp = new window.Razorpay({
          key: ord.key,
          amount: Math.round(Number(ord.amount) * 100),
          currency: 'INR',
          order_id: ord.razorpay_order_id,
          handler: async (rsp) => {
            await apiClient.post('/fees/v2/online-payments/verify', {
              razorpayOrderId: rsp.razorpay_order_id,
              razorpayPaymentId: rsp.razorpay_payment_id,
              razorpaySignature: rsp.razorpay_signature,
              studentId: selectedStudentId,
              installmentId: payInstallmentId ? Number(payInstallmentId) : null,
            });
            toast.success('Online payment verified & official receipt issued!');
            loadPortal(selectedStudentId);
          },
        });
        rzp.open();
      } else {
        toast.info(`Payment order ${ord.razorpay_order_id} created cleanly (live gateway keys required for browser checkout modal).`);
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Unable to initiate payment order');
    }
  };

  const confirmAgreement = async () => {
    if (!data.agreement?.id) return;
    try {
      await apiClient.post(`/fees/v2/agreements/${data.agreement.id}/workflow`, { action: 'PARENT_ACCEPT', notes: 'Confirmed via Parent Fee Portal' });
      toast.success('Fee agreement confirmed cleanly');
      loadPortal(selectedStudentId);
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Confirmation failed');
    }
  };

  const acc = data.account;
  const ag = data.agreement;

  return (
    <PageTransition>
      <div className="space-y-6">
        <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm flex flex-wrap justify-between items-center gap-4 print:hidden">
          <div>
            <h1 className="text-xl font-bold text-slate-900">{roleMode === 'parent' ? 'Parent Fee & Online Payment Portal' : 'Student Fee & Receipt Ledger'}</h1>
            <p className="text-xs text-slate-500 mt-1">Scoped strictly to authorized student fee accounts — real ledger balances & verifiable receipts</p>
          </div>
          {data.linkedStudents?.length > 1 && (
            <select className="rounded-lg border border-slate-300 px-3 py-2 text-xs" value={selectedStudentId} onChange={(e) => loadPortal(e.target.value)}>
              {data.linkedStudents.map((s) => <option key={s.id} value={s.id}>{s.full_name} ({s.admission_number})</option>)}
            </select>
          )}
        </div>

        {acc ? (
          <>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
                <p className="text-[11px] font-semibold text-slate-500">Standard / Net Agreed Fee</p>
                <p className="text-lg font-extrabold text-slate-900 mt-1">{inr(acc.net_payable)}</p>
              </div>
              <div className="bg-white rounded-xl border border-emerald-200 p-4 shadow-sm">
                <p className="text-[11px] font-semibold text-slate-500">Total Verified Paid</p>
                <p className="text-lg font-extrabold text-emerald-700 mt-1">{inr(acc.total_paid)}</p>
              </div>
              <div className="bg-white rounded-xl border border-rose-200 p-4 shadow-sm">
                <p className="text-[11px] font-semibold text-slate-500">Outstanding Balance</p>
                <p className="text-lg font-extrabold text-rose-700 mt-1">{inr(acc.balance_due)}</p>
              </div>
              <div className="bg-white rounded-xl border border-indigo-200 p-4 shadow-sm">
                <p className="text-[11px] font-semibold text-slate-500">Approved Concessions</p>
                <p className="text-lg font-extrabold text-indigo-700 mt-1">{inr(acc.concession_amount)}</p>
              </div>
            </div>

            {ag && ag.workflow_status === 'shared_with_parent' && roleMode === 'parent' && (
              <div className="bg-indigo-50 border border-indigo-200 rounded-xl p-4 flex flex-wrap justify-between items-center gap-3">
                <div className="text-xs text-indigo-900">
                  <strong>Fee Agreement {ag.agreement_number}</strong> shared by Principal (Agreed Fee: {inr(ag.final_agreed_amount)}). Review installments and confirm.
                </div>
                <button onClick={confirmAgreement} className="px-4 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-semibold flex items-center gap-1.5"><CheckCircle2 className="w-3.5 h-3.5" /> Confirm Agreement</button>
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 p-5 shadow-sm overflow-x-auto">
                <h2 className="text-sm font-bold text-slate-800 mb-3 flex items-center gap-2"><Calendar className="w-4 h-4 text-indigo-600" /> Installment Payment Schedule</h2>
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                      <th className="p-2.5">Installment</th>
                      <th className="p-2.5">Due Date</th>
                      <th className="p-2.5">Total</th>
                      <th className="p-2.5">Paid</th>
                      <th className="p-2.5">Remaining</th>
                      <th className="p-2.5">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(data.installments || []).map((i) => (
                      <tr key={i.id}>
                        <td className="p-2.5 font-semibold">{i.installment_name || `Installment #${i.installment_number}`}</td>
                        <td className="p-2.5">{String(i.due_date).slice(0, 10)}</td>
                        <td className="p-2.5 font-bold">{inr(i.amount)}</td>
                        <td className="p-2.5 text-emerald-700 font-bold">{inr(i.paid_amount)}</td>
                        <td className="p-2.5 text-rose-700 font-bold">{inr(i.balance_amount)}</td>
                        <td className="p-2.5 uppercase text-[10px] font-bold">{i.status}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {(roleMode === 'parent' || data.settings?.allow_student_online_payment) && Number(acc.balance_due) > 0 && (
                <form onSubmit={initiateGatewayCheckout} className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3 text-xs print:hidden">
                  <h2 className="text-sm font-bold text-slate-800 flex items-center gap-2"><CreditCard className="w-4 h-4 text-emerald-600" /> Pay Fees Online (UPI / Card / NetBanking)</h2>
                  <select className="w-full rounded border border-slate-300 px-3 py-2" value={payInstallmentId} onChange={(e) => { setPayInstallmentId(e.target.value); const inst = data.installments.find((x) => String(x.id) === e.target.value); if (inst) setPayAmount(String(inst.balance_amount)); }}>
                    <option value="">General Outstanding Balance</option>
                    {data.installments.filter((i) => Number(i.balance_amount) > 0).map((i) => <option key={i.id} value={i.id}>{i.installment_name} (Due: {inr(i.balance_amount)})</option>)}
                  </select>
                  <input type="number" min="1" max={Number(acc.balance_due)} required className="w-full rounded border border-slate-300 px-3 py-2 font-bold" value={payAmount} onChange={(e) => setPayAmount(e.target.value)} />
                  <button type="submit" className="w-full py-2.5 rounded-lg bg-emerald-600 text-white font-bold flex items-center justify-center gap-1.5"><Wallet className="w-4 h-4" /> Proceed to Secure Payment Gateway</button>
                </form>
              )}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm overflow-x-auto print:hidden">
                <h2 className="text-sm font-bold text-slate-800 mb-3 flex items-center gap-2"><Receipt className="w-4 h-4 text-indigo-600" /> Verified Receipts</h2>
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                      <th className="p-2">Receipt #</th>
                      <th className="p-2">Date</th>
                      <th className="p-2">Method</th>
                      <th className="p-2">Amount</th>
                      <th className="p-2">View</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(data.receipts || []).map((rc) => (
                      <tr key={rc.id}>
                        <td className="p-2 font-mono font-bold text-indigo-700">{rc.receipt_number}</td>
                        <td className="p-2">{String(rc.receipt_date).slice(0, 10)}</td>
                        <td className="p-2 uppercase text-[10px]">{rc.payment_method}</td>
                        <td className="p-2 font-bold text-emerald-700">{inr(rc.amount_paid)}</td>
                        <td className="p-2"><button onClick={() => setActiveReceipt(rc)} className="px-2 py-1 rounded bg-slate-900 text-white text-[11px] font-semibold">Print Receipt</button></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm overflow-x-auto">
                {activeReceipt ? (
                  <div className="space-y-2 text-xs">
                    <div className="flex justify-between items-center border-b pb-2">
                      <span className="font-extrabold">{activeReceipt.snapshot_data?.collegeName || 'Official Fee Receipt'} — {activeReceipt.receipt_number}</span>
                      <button onClick={() => window.print()} className="print:hidden px-2.5 py-1 rounded bg-slate-900 text-white flex items-center gap-1"><Printer className="w-3 h-3" /> Print</button>
                    </div>
                    <div>Paid Amount: <strong className="text-emerald-700">{inr(activeReceipt.amount_paid)}</strong> via {activeReceipt.payment_method}</div>
                    <div>Remaining Balance: <strong>{inr(activeReceipt.snapshot_data?.remainingBalance ?? acc.balance_due)}</strong></div>
                  </div>
                ) : (
                  <>
                    <h2 className="text-sm font-bold text-slate-800 mb-3 flex items-center gap-2"><FileText className="w-4 h-4 text-slate-600" /> Financial Ledger Trail</h2>
                    <div className="space-y-1.5 text-xs">
                      {(data.ledger || []).slice(0, 10).map((le) => (
                        <div key={le.id} className="flex justify-between p-2 rounded bg-slate-50 border border-slate-100">
                          <span>{le.description}</span>
                          <span className="font-bold">Bal: {inr(le.running_balance)}</span>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </div>
            </div>
          </>
        ) : (
          <div className="bg-white rounded-xl border border-slate-200 p-10 text-center text-xs text-slate-400">
            No active student fee account or agreement linked yet.
          </div>
        )}
      </div>
    </PageTransition>
  );
}
