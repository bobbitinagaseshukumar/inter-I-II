import React, { useState, useEffect, useCallback } from 'react';
import { Banknote, Landmark, Receipt, CheckCircle2, Lock, AlertTriangle, Printer, CreditCard } from 'lucide-react';
import apiClient from '../../../api/client';
import { PageTransition } from '../../../components/common/PageTransition';
import { useToast } from '../../../hooks';

const inr = (v) => `₹${Number(v || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export default function FeePaymentsCashTreasuryPage({ mode = 'cash-collection' }) {
  const toast = useToast();
  const [students, setStudents] = useState([]);
  const [registers, setRegisters] = useState([]);
  const [collections, setCollections] = useState([]);
  const [outstanding, setOutstanding] = useState([]);
  const [receipts, setReceipts] = useState([]);
  const [reconcil, setReconcil] = useState({ deposits: [], handovers: [] });
  const [pendingUtr, setPendingUtr] = useState([]);
  const [cashForm, setCashForm] = useState({ studentId: '', payerName: '', amountReceived: 5000, remarks: 'Cash fee counter payment' });
  const [openRegForm, setOpenRegForm] = useState({ registerName: 'Main Counter Register', openingBalance: 0 });
  const [closeCash, setCloseCash] = useState({ actualCountedCash: '', discrepancyReason: '' });
  const [depositForm, setDepositForm] = useState({ bankName: 'State Bank of India', bankAccountNumber: '10023456789', depositSlipNumber: '', amount: '', notes: '' });
  const [handoverForm, setHandoverForm] = useState({ recipientName: 'Chairman Office Custodian', amount: '', remarks: '' });
  const [activeReceipt, setActiveReceipt] = useState(null);

  const loadData = useCallback(async () => {
    try {
      const [outRes, regRes, colRes, recRes, recoRes, utrRes] = await Promise.all([
        apiClient.get('/fees/v2/outstanding'),
        apiClient.get('/fees/v2/cash-registers'),
        apiClient.get('/fees/v2/cash-collections'),
        apiClient.get('/fees/v2/receipts'),
        apiClient.get('/fees/v2/reconciliation'),
        apiClient.get('/payments/offline/pending').catch(() => ({ data: { data: [] } })),
      ]);
      const oList = outRes.data?.data || outRes.data || [];
      setOutstanding(oList);
      setStudents(oList);
      if (!cashForm.studentId && oList[0]?.student_id) {
        setCashForm((p) => ({ ...p, studentId: oList[0].student_id, payerName: oList[0].student_name }));
      }
      setRegisters(regRes.data?.data || regRes.data || []);
      setCollections(colRes.data?.data || colRes.data || []);
      setReceipts(recRes.data?.data || recRes.data || []);
      setReconcil(recoRes.data?.data || recoRes.data || { deposits: [], handovers: [] });
      setPendingUtr(utrRes.data?.data || utrRes.data || []);
    } catch {
      toast.error('Failed to load treasury operations data');
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openRegister = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/fees/v2/cash-registers/open', { ...openRegForm, openingBalance: Number(openRegForm.openingBalance) });
      toast.success('Cash register session opened');
      loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Unable to open cash register');
    }
  };

  const closeRegister = async (regId) => {
    try {
      const res = await apiClient.post(`/fees/v2/cash-registers/${regId}/close`, {
        actualCountedCash: Number(closeCash.actualCountedCash),
        discrepancyReason: closeCash.discrepancyReason,
      });
      const r = res.data?.data || {};
      toast.success(r.discrepancy_flagged ? `Register closed WITH DISCREPANCY (${inr(r.discrepancy_amount)}) — Flagged for Chairman` : 'Cash register reconciled & closed cleanly');
      loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Cash register closing failed');
    }
  };

  const collectCash = async (e) => {
    e.preventDefault();
    try {
      const res = await apiClient.post('/fees/v2/cash-collections', {
        ...cashForm,
        amountReceived: Number(cashForm.amountReceived),
      });
      const d = res.data?.data || {};
      toast.success(`Cash collected & receipt ${d.receipt?.receipt_number || ''} generated`);
      if (d.receipt) setActiveReceipt(d.receipt);
      loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Cash collection rejected');
    }
  };

  const submitHandover = async (regId) => {
    try {
      await apiClient.post('/fees/v2/cash-handovers', { cashRegisterId: regId, recipientName: handoverForm.recipientName, amount: Number(handoverForm.amount), remarks: handoverForm.remarks });
      toast.success('Cash custody handover recorded (not counted as second student payment)');
      loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Handover failed');
    }
  };

  const submitBankDeposit = async (regId) => {
    try {
      await apiClient.post('/fees/v2/bank-deposits', { cashRegisterId: regId, ...depositForm, amount: Number(depositForm.amount) });
      toast.success('Bank deposit slip recorded awaiting Chairman verification');
      loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Bank deposit failed');
    }
  };

  const verifyUtr = async (id, approve) => {
    try {
      await apiClient.post(`/payments/offline/${id}/${approve ? 'verify' : 'reject'}`, { remarks: approve ? 'Verified by treasury desk' : 'Invalid reference' });
      toast.success(approve ? 'Payment verified & receipt generated' : 'Payment submission rejected');
      loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Verification failed');
    }
  };

  const openReg = registers.find((r) => r.status === 'open');
  const titles = {
    'online-payments': 'Online Gateway Payment Orders & Verifications',
    'cash-collection': 'Physical Cash Collection Desk',
    'cash-register': 'Accountant Cash Register & Bank Handovers / Deposits',
    verification: 'Payment Evidence & UTR Verification Queue',
    receipts: 'Official Payment Receipts Archive & Verification',
    pending: 'Pending & Unverified Payments Monitor',
    outstanding: 'Institutional Outstanding Student Balances',
  };

  return (
    <PageTransition>
      <div className="space-y-6">
        <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm print:hidden">
          <h1 className="text-xl font-bold text-slate-900">{titles[mode] || 'Fee Payments & Cash Treasury'}</h1>
          <p className="text-xs text-slate-500 mt-1">Cash collections are tracked separately from online gateway transactions; deposits/handovers never double-count fee income</p>
        </div>

        {mode === 'cash-collection' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <form onSubmit={collectCash} className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3">
              <h2 className="text-sm font-bold text-slate-800 flex items-center gap-2"><Banknote className="w-4 h-4 text-emerald-600" /> Record Counter Cash Payment</h2>
              {!openReg && (
                <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-[11px] text-amber-800">
                  No open Cash Register session. Open one below before collecting cash.
                </div>
              )}
              <select required className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs" value={cashForm.studentId} onChange={(e) => { const st = students.find((x) => x.student_id === e.target.value); setCashForm({ ...cashForm, studentId: e.target.value, payerName: st?.student_name || '' }); }}>
                <option value="">Select student account...</option>
                {students.map((s) => <option key={s.student_id} value={s.student_id}>{s.admission_number} — {s.student_name} (Due: {inr(s.balance_due)})</option>)}
              </select>
              <input required placeholder="Payer / Parent Name" className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs" value={cashForm.payerName} onChange={(e) => setCashForm({ ...cashForm, payerName: e.target.value })} />
              <input type="number" min="1" required placeholder="Cash Received (INR)" className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-bold" value={cashForm.amountReceived} onChange={(e) => setCashForm({ ...cashForm, amountReceived: e.target.value })} />
              <input placeholder="Remarks" className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs" value={cashForm.remarks} onChange={(e) => setCashForm({ ...cashForm, remarks: e.target.value })} />
              <button type="submit" disabled={!openReg} className="w-full py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold disabled:opacity-50">Collect Cash & Issue Receipt</button>
            </form>

            <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 p-5 shadow-sm overflow-x-auto">
              <h2 className="text-sm font-bold text-slate-800 mb-3">Physical Cash Collections Log</h2>
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                    <th className="p-2.5">Coll #</th>
                    <th className="p-2.5">Receipt #</th>
                    <th className="p-2.5">Student</th>
                    <th className="p-2.5">Amount</th>
                    <th className="p-2.5">Custody</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {collections.map((c) => (
                    <tr key={c.id}>
                      <td className="p-2.5 font-mono font-bold">{c.collection_number}</td>
                      <td className="p-2.5 font-mono text-indigo-700">{c.receipt_number}</td>
                      <td className="p-2.5 font-semibold">{c.student_name}</td>
                      <td className="p-2.5 font-bold text-emerald-700">{inr(c.amount_received)}</td>
                      <td className="p-2.5 text-[11px]">{c.is_deposited ? 'Deposited' : c.is_handed_over ? 'Handed Over' : 'Held in Register'}</td>
                    </tr>
                  ))}
                  {!collections.length && <tr><td colSpan={5} className="p-8 text-center text-slate-400">No physical cash collections recorded yet.</td></tr>}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {(mode === 'cash-register' || mode === 'cash-collection') && (
          <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm space-y-5">
            <h2 className="text-sm font-bold text-slate-800 flex items-center gap-2"><Landmark className="w-4 h-4 text-indigo-600" /> Accountant Cash Register, Handovers & Bank Deposits</h2>
            {!openReg ? (
              <form onSubmit={openRegister} className="flex flex-wrap gap-3 items-center text-xs bg-slate-50 p-4 rounded-xl border border-slate-200">
                <input required className="rounded border border-slate-300 px-3 py-2" value={openRegForm.registerName} onChange={(e) => setOpenRegForm({ ...openRegForm, registerName: e.target.value })} />
                <input type="number" min="0" placeholder="Opening Cash" className="rounded border border-slate-300 px-3 py-2 w-40" value={openRegForm.openingBalance} onChange={(e) => setOpenRegForm({ ...openRegForm, openingBalance: e.target.value })} />
                <button type="submit" className="px-4 py-2 rounded-lg bg-indigo-600 text-white font-semibold">Open New Cash Register Session</button>
              </form>
            ) : (
              <div className="p-4 rounded-xl border-2 border-indigo-200 bg-indigo-50/40 space-y-4 text-xs">
                <div className="flex flex-wrap justify-between items-center gap-2">
                  <div>
                    <span className="font-bold text-indigo-900">ACTIVE REGISTER: {openReg.session_code}</span>
                    <div className="text-slate-600 mt-0.5">Opening {inr(openReg.opening_balance)} + Collected {inr(openReg.cash_collected)} − Handed Over {inr(openReg.cash_handed_over)} − Deposited {inr(openReg.cash_deposited)} = <strong>Expected {inr(openReg.expected_closing_cash)}</strong></div>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2 border-t border-indigo-200">
                  <div className="space-y-2 bg-white p-3 rounded-lg border border-slate-200">
                    <p className="font-bold text-slate-800">Record Cash Handover</p>
                    <input placeholder="Recipient Name" className="w-full rounded border border-slate-300 px-2.5 py-1.5" value={handoverForm.recipientName} onChange={(e) => setHandoverForm({ ...handoverForm, recipientName: e.target.value })} />
                    <input type="number" placeholder="Handover Amount" className="w-full rounded border border-slate-300 px-2.5 py-1.5" value={handoverForm.amount} onChange={(e) => setHandoverForm({ ...handoverForm, amount: e.target.value })} />
                    <button onClick={() => submitHandover(openReg.id)} className="w-full py-1.5 rounded bg-slate-800 text-white font-semibold">Record Handover</button>
                  </div>

                  <div className="space-y-2 bg-white p-3 rounded-lg border border-slate-200">
                    <p className="font-bold text-slate-800">Record Bank Deposit</p>
                    <input placeholder="Bank Name" className="w-full rounded border border-slate-300 px-2.5 py-1.5" value={depositForm.bankName} onChange={(e) => setDepositForm({ ...depositForm, bankName: e.target.value })} />
                    <div className="grid grid-cols-2 gap-1.5">
                      <input placeholder="Slip #" className="rounded border border-slate-300 px-2 py-1.5" value={depositForm.depositSlipNumber} onChange={(e) => setDepositForm({ ...depositForm, depositSlipNumber: e.target.value })} />
                      <input type="number" placeholder="Amount" className="rounded border border-slate-300 px-2 py-1.5" value={depositForm.amount} onChange={(e) => setDepositForm({ ...depositForm, amount: e.target.value })} />
                    </div>
                    <button onClick={() => submitBankDeposit(openReg.id)} className="w-full py-1.5 rounded bg-indigo-600 text-white font-semibold">Submit Bank Deposit</button>
                  </div>

                  <div className="space-y-2 bg-white p-3 rounded-lg border border-slate-200">
                    <p className="font-bold text-slate-800 flex items-center gap-1"><Lock className="w-3.5 h-3.5 text-rose-600" /> Close & Count Register</p>
                    <input type="number" placeholder="Actual Physical Counted Cash" className="w-full rounded border border-slate-300 px-2.5 py-1.5 font-bold" value={closeCash.actualCountedCash} onChange={(e) => setCloseCash({ ...closeCash, actualCountedCash: e.target.value })} />
                    <input placeholder="Discrepancy reason (if variance != 0)" className="w-full rounded border border-slate-300 px-2.5 py-1.5" value={closeCash.discrepancyReason} onChange={(e) => setCloseCash({ ...closeCash, discrepancyReason: e.target.value })} />
                    <button onClick={() => closeRegister(openReg.id)} className="w-full py-1.5 rounded bg-rose-600 text-white font-semibold">Close Cash Register</button>
                  </div>
                </div>
              </div>
            )}

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                    <th className="p-2.5">Session</th>
                    <th className="p-2.5">Date / Accountant</th>
                    <th className="p-2.5">Collected</th>
                    <th className="p-2.5">Expected Close</th>
                    <th className="p-2.5">Actual Counted</th>
                    <th className="p-2.5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {registers.map((r) => (
                    <tr key={r.id}>
                      <td className="p-2.5 font-mono font-bold">{r.session_code || String(r.id).slice(0, 8)}</td>
                      <td className="p-2.5">{String(r.session_date).slice(0, 10)} • {r.accountant_email}</td>
                      <td className="p-2.5 font-bold text-emerald-700">{inr(r.cash_collected)}</td>
                      <td className="p-2.5">{inr(r.expected_closing_cash)}</td>
                      <td className="p-2.5 font-bold">{r.actual_counted_cash !== null ? inr(r.actual_counted_cash) : '—'}</td>
                      <td className="p-2.5">
                        {r.discrepancy_flagged ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-700"><AlertTriangle className="w-3 h-3" /> Variance {inr(r.discrepancy_amount)}</span>
                        ) : (
                          <span className="uppercase text-[10px] font-bold text-slate-700">{r.status}</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {(mode === 'verification' || mode === 'pending' || mode === 'online-payments') && (
          <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm space-y-4">
            <h2 className="text-sm font-bold text-slate-800 flex items-center gap-2"><CreditCard className="w-4 h-4 text-indigo-600" /> Pending UTR / Evidence & Online Payment Verification</h2>
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <th className="p-2.5">Student / Payer</th>
                  <th className="p-2.5">Method</th>
                  <th className="p-2.5">UTR / Ref</th>
                  <th className="p-2.5">Amount</th>
                  <th className="p-2.5">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {pendingUtr.map((u) => (
                  <tr key={u.id}>
                    <td className="p-2.5 font-semibold">{u.student_name || u.payer_name || u.student_id}</td>
                    <td className="p-2.5 uppercase">{u.payment_method}</td>
                    <td className="p-2.5 font-mono">{u.reference_number}</td>
                    <td className="p-2.5 font-bold">{inr(u.amount)}</td>
                    <td className="p-2.5 flex gap-2">
                      <button onClick={() => verifyUtr(u.id, true)} className="px-2.5 py-1 rounded bg-emerald-600 text-white font-semibold">Verify</button>
                      <button onClick={() => verifyUtr(u.id, false)} className="px-2.5 py-1 rounded bg-rose-600 text-white font-semibold">Reject</button>
                    </td>
                  </tr>
                ))}
                {!pendingUtr.length && <tr><td colSpan={5} className="p-8 text-center text-slate-400">No pending offline/UTR submissions awaiting verification.</td></tr>}
              </tbody>
            </table>
          </div>
        )}

        {mode === 'receipts' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 p-5 shadow-sm overflow-x-auto print:hidden">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                    <th className="p-2.5">Receipt #</th>
                    <th className="p-2.5">Student</th>
                    <th className="p-2.5">Method</th>
                    <th className="p-2.5">Paid</th>
                    <th className="p-2.5">Date</th>
                    <th className="p-2.5">Print</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {receipts.map((rc) => (
                    <tr key={rc.id}>
                      <td className="p-2.5 font-mono font-bold text-indigo-700">{rc.receipt_number}</td>
                      <td className="p-2.5 font-semibold">{rc.student_name} ({rc.admission_number})</td>
                      <td className="p-2.5 uppercase text-[10px]">{rc.payment_method}</td>
                      <td className="p-2.5 font-bold text-emerald-700">{inr(rc.amount_paid)}</td>
                      <td className="p-2.5">{String(rc.receipt_date).slice(0, 10)}</td>
                      <td className="p-2.5"><button onClick={() => setActiveReceipt(rc)} className="px-2 py-1 rounded bg-slate-900 text-white text-[11px] font-semibold">View Receipt</button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="bg-white rounded-xl border-2 border-slate-800 p-6 shadow-sm space-y-3 text-xs">
              {activeReceipt ? (
                <>
                  <div className="flex justify-between items-start border-b pb-3">
                    <div>
                      <p className="font-bold text-indigo-700 uppercase text-[10px] flex items-center gap-1"><Receipt className="w-3.5 h-3.5" /> Official Fee Receipt</p>
                      <h3 className="text-base font-extrabold">{activeReceipt.snapshot_data?.collegeName || 'College Portal'}</h3>
                      <p className="font-mono font-bold text-slate-700">{activeReceipt.receipt_number}</p>
                    </div>
                    <button onClick={() => window.print()} className="print:hidden px-3 py-1.5 rounded bg-slate-900 text-white font-semibold flex items-center gap-1"><Printer className="w-3.5 h-3.5" /> Print</button>
                  </div>
                  <div>Student: <strong>{activeReceipt.snapshot_data?.studentName || activeReceipt.student_name}</strong> ({activeReceipt.snapshot_data?.admissionNumber || activeReceipt.admission_number})</div>
                  <div>Amount Paid: <strong className="text-emerald-700 text-sm">{inr(activeReceipt.amount_paid)}</strong> via <strong>{activeReceipt.payment_method}</strong></div>
                  <div>Remaining Balance: <strong>{inr(activeReceipt.snapshot_data?.remainingBalance ?? 0)}</strong></div>
                </>
              ) : (
                <div className="p-8 text-center text-slate-400">Select any receipt to preview & print with institutional branding.</div>
              )}
            </div>
          </div>
        )}

        {mode === 'outstanding' && (
          <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <th className="p-2.5">Admission #</th>
                  <th className="p-2.5">Student / Phone</th>
                  <th className="p-2.5">Branch / Sec</th>
                  <th className="p-2.5">Payable</th>
                  <th className="p-2.5">Verified Paid</th>
                  <th className="p-2.5">Outstanding</th>
                  <th className="p-2.5">Next Due</th>
                  <th className="p-2.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {outstanding.map((o) => (
                  <tr key={o.id}>
                    <td className="p-2.5 font-mono font-bold">{o.admission_number}</td>
                    <td className="p-2.5 font-semibold">{o.student_name}<div className="text-[10px] text-slate-500">{o.primary_phone}</div></td>
                    <td className="p-2.5">{o.branch_code} {o.section_code ? `/ ${o.section_code}` : ''}</td>
                    <td className="p-2.5 font-bold">{inr(o.net_payable)}</td>
                    <td className="p-2.5 text-emerald-700 font-bold">{inr(o.total_paid)}</td>
                    <td className="p-2.5 text-rose-700 font-extrabold">{inr(o.balance_due)}</td>
                    <td className="p-2.5">{o.next_due_date ? String(o.next_due_date).slice(0, 10) : '—'}</td>
                    <td className="p-2.5 uppercase text-[10px] font-bold">{o.payment_status || o.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </PageTransition>
  );
}
