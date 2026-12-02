import React, { useState, useEffect, useCallback } from 'react';
import { Percent, RotateCcw, Bell, FileSpreadsheet, ShieldCheck, Settings, History, Download, CheckCircle2, XCircle, AlertTriangle } from 'lucide-react';
import apiClient from '../../../api/client';
import { PageTransition } from '../../../components/common/PageTransition';
import { useToast } from '../../../hooks';

const inr = (v) => `₹${Number(v || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const REPORT_CATALOG = [
  { id: 'daily_collection', label: 'Daily Fee Collection (All Verified)' },
  { id: 'daily_cash', label: 'Daily Cash Collection' },
  { id: 'daily_online', label: 'Daily Online Collection' },
  { id: 'outstanding_fees', label: 'Outstanding Fees Register' },
  { id: 'branch_collection', label: 'Branch-Wise Collection Summary' },
  { id: 'cash_register_summary', label: 'Accountant Cash Register Summary' },
  { id: 'cash_handovers', label: 'Cash Handovers Log' },
  { id: 'bank_deposits', label: 'Bank Deposit Report' },
  { id: 'pending_deposits', label: 'Pending Bank Deposits' },
  { id: 'discrepancies', label: 'Cash Discrepancy Audit Report' },
  { id: 'refunds', label: 'Refund Transactions Report' },
  { id: 'concessions', label: 'Discounts & Scholarships Report' },
  { id: 'accountant_activity', label: 'Accountant Financial Activity Log' },
];

export default function FeeAdjustmentsGovReportsPage({ mode = 'reconciliation' }) {
  const toast = useToast();
  const [refs, setRefs] = useState({ scholarships: [] });
  const [students, setStudents] = useState([]);
  const [concessions, setConcessions] = useState([]);
  const [refunds, setRefunds] = useState([]);
  const [lateFees, setLateFees] = useState([]);
  const [reconcil, setReconcil] = useState({ studentPaymentsSummary: {}, cashCustodySummary: {}, registers: [], handovers: [], deposits: [] });
  const [reportType, setReportType] = useState(mode === 'daily-reports' ? 'daily_collection' : mode === 'accountant-reports' ? 'cash_register_summary' : 'branch_collection');
  const [reportRows, setReportRows] = useState([]);
  const [auditRows, setAuditRows] = useState([]);
  const [conForm, setConForm] = useState({ studentId: '', scholarshipId: '', concessionName: 'Merit Concession', concessionType: 'management_waiver', amount: 2500, reason: '' });
  const [lateForm, setLateForm] = useState({ studentId: '', lateFeeAmount: 250, reason: 'Overdue installment charge' });
  const [remMsg, setRemMsg] = useState('');
  const [settingsForm, setSettingsForm] = useState({
    concessionChairmanApprovalThreshold: 5000,
    allowPrincipalDirectAgreementApproval: true,
    allowStudentOnlinePayment: true,
    allowAdvancePayment: true,
    allowMultiInstallmentAllocation: true,
    reminderCooldownHours: 24,
  });

  const loadData = useCallback(async () => {
    try {
      const [rRes, stRes] = await Promise.all([
        apiClient.get('/fees/v2/reference-options'),
        apiClient.get('/fees/v2/outstanding'),
      ]);
      const rData = rRes.data?.data || rRes.data || {};
      const stList = stRes.data?.data || stRes.data || [];
      setRefs(rData);
      setStudents(stList);
      if (stList[0]?.student_id) {
        setConForm((p) => ({ ...p, studentId: p.studentId || stList[0].student_id }));
        setLateForm((p) => ({ ...p, studentId: p.studentId || stList[0].student_id }));
      }
      if (rData.settings) {
        setSettingsForm({
          concessionChairmanApprovalThreshold: Number(rData.settings.concession_chairman_approval_threshold || 5000),
          allowPrincipalDirectAgreementApproval: Boolean(rData.settings.allow_principal_direct_agreement_approval),
          allowStudentOnlinePayment: Boolean(rData.settings.allow_student_online_payment),
          allowAdvancePayment: Boolean(rData.settings.allow_advance_payment),
          allowMultiInstallmentAllocation: Boolean(rData.settings.allow_multi_installment_allocation),
          reminderCooldownHours: Number(rData.settings.reminder_cooldown_hours || 24),
        });
      }

      if (['discounts', 'concessions'].includes(mode)) {
        const res = await apiClient.get('/fees/v2/concessions');
        setConcessions(res.data?.data || res.data || []);
      } else if (mode === 'refunds') {
        const res = await apiClient.get('/fees/v2/refunds');
        setRefunds(res.data?.data || res.data || []);
      } else if (mode === 'late-fees') {
        const res = await apiClient.get('/fees/v2/late-fees');
        setLateFees((res.data?.data || res.data)?.records || []);
      } else if (mode === 'reconciliation') {
        const res = await apiClient.get('/fees/v2/reconciliation');
        setReconcil(res.data?.data || res.data || {});
      } else if (mode === 'history') {
        const res = await apiClient.get('/fees/v2/audit-history');
        setAuditRows(res.data?.data || res.data || []);
      } else if (['reports', 'daily-reports', 'accountant-reports'].includes(mode)) {
        const res = await apiClient.get('/fees/v2/reports', { params: { type: reportType } });
        setReportRows(res.data?.data || res.data || []);
      }
    } catch {
      toast.error('Failed to load financial governance data');
    }
  }, [mode, reportType]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const submitConcession = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/fees/v2/concessions', {
        ...conForm,
        scholarshipId: conForm.scholarshipId ? Number(conForm.scholarshipId) : null,
        amount: Number(conForm.amount),
      });
      toast.success('Concession / scholarship submitted cleanly');
      loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Concession rejected');
    }
  };

  const reviewConcession = async (id, decision) => {
    try {
      await apiClient.post(`/fees/v2/concessions/${id}/review`, { decision });
      toast.success(`Concession ${decision}`);
      loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Review failed');
    }
  };

  const refundAction = async (id, step) => {
    try {
      if (step === 'approve' || step === 'rejected') {
        await apiClient.post(`/fees/v2/refunds/${id}/approve`, { decision: step === 'approve' ? 'approved' : 'rejected' });
      } else {
        await apiClient.post(`/fees/v2/refunds/${id}/process`, { refundChannel: 'bank_transfer', transactionReference: `RFD-${Date.now().toString().slice(-6)}` });
      }
      toast.success('Refund workflow updated');
      loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Refund action failed');
    }
  };

  const applyLateFee = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/fees/v2/late-fees/apply', { ...lateForm, lateFeeAmount: Number(lateForm.lateFeeAmount) });
      toast.success('Late fee applied cleanly');
      loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to apply late fee');
    }
  };

  const waiveLateFee = async (id) => {
    try {
      await apiClient.post(`/fees/v2/late-fees/${id}/waive`, { reason: 'Authorized institutional waiver' });
      toast.success('Late fee waived');
      loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Waiver failed');
    }
  };

  const sendReminders = async () => {
    try {
      const res = await apiClient.post('/fees/v2/reminders/send', { reminderType: 'overdue', customMessage: remMsg || undefined });
      const d = res.data?.data || {};
      toast.success(`Payment reminders dispatched (${d.sentCount || 0} notified, cooldown protected)`);
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Reminder dispatch failed');
    }
  };

  const reviewDiscrepancy = async (regId) => {
    try {
      await apiClient.post(`/fees/v2/cash-registers/${regId}/review-discrepancy`, { reviewNotes: 'Chairman reviewed variance' });
      toast.success('Cash discrepancy marked reviewed');
      loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Review failed');
    }
  };

  const verifyCustody = async (kind, id) => {
    try {
      const url = kind === 'handover' ? `/fees/v2/cash-handovers/${id}/confirm` : `/fees/v2/bank-deposits/${id}/verify`;
      await apiClient.post(url, kind === 'handover' ? { decision: 'confirmed' } : { decision: 'verified' });
      toast.success(`${kind === 'handover' ? 'Cash handover' : 'Bank deposit'} confirmed cleanly`);
      loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Confirmation failed');
    }
  };

  const saveSettings = async (e) => {
    e.preventDefault();
    try {
      await apiClient.put('/fees/v2/settings', settingsForm);
      toast.success('Financial governance settings updated');
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to update settings');
    }
  };

  const exportCsv = () => {
    if (!reportRows.length) return toast.error('No rows to export');
    const cols = Object.keys(reportRows[0]).filter((k) => typeof reportRows[0][k] !== 'object' || reportRows[0][k] === null);
    const csv = [cols.join(','), ...reportRows.map((r) => cols.map((c) => JSON.stringify(r[c] ?? '')).join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `fee_report_${reportType}.csv`;
    a.click();
  };

  return (
    <PageTransition>
      <div className="space-y-6">
        <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm">
          <h1 className="text-xl font-bold text-slate-900 capitalize">{mode.replace(/-/g, ' ')} — Institutional Financial Governance</h1>
          <p className="text-xs text-slate-500 mt-1">Concessions stay separate from collected cash, refunds link strictly to verified payments, and cash custody never double-counts</p>
        </div>

        {['discounts', 'concessions'].includes(mode) && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <form onSubmit={submitConcession} className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3 text-xs">
              <h2 className="text-sm font-bold text-slate-800 flex items-center gap-2"><Percent className="w-4 h-4 text-indigo-600" /> Apply Discount / Scholarship</h2>
              <select required className="w-full rounded border border-slate-300 px-3 py-2" value={conForm.studentId} onChange={(e) => setConForm({ ...conForm, studentId: e.target.value })}>
                <option value="">Select student...</option>
                {students.map((s) => <option key={s.student_id} value={s.student_id}>{s.admission_number} — {s.student_name} (Bal: {inr(s.balance_due)})</option>)}
              </select>
              <select className="w-full rounded border border-slate-300 px-3 py-2" value={conForm.concessionType} onChange={(e) => setConForm({ ...conForm, concessionType: e.target.value })}>
                <option value="management_waiver">Management Discount</option>
                <option value="merit_scholarship">Merit Scholarship</option>
                <option value="need_based">Need-Based Concession</option>
                <option value="special_concession">Special Concession</option>
              </select>
              <select className="w-full rounded border border-slate-300 px-3 py-2" value={conForm.scholarshipId} onChange={(e) => setConForm({ ...conForm, scholarshipId: e.target.value })}>
                <option value="">No Scholarship Program Link</option>
                {(refs.scholarships || []).map((sc) => <option key={sc.id} value={sc.id}>{sc.name}</option>)}
              </select>
              <input required placeholder="Concession Title" className="w-full rounded border border-slate-300 px-3 py-2" value={conForm.concessionName} onChange={(e) => setConForm({ ...conForm, concessionName: e.target.value })} />
              <input type="number" min="1" required placeholder="Amount (INR)" className="w-full rounded border border-slate-300 px-3 py-2 font-bold" value={conForm.amount} onChange={(e) => setConForm({ ...conForm, amount: e.target.value })} />
              <input required placeholder="Reason / Reference" className="w-full rounded border border-slate-300 px-3 py-2" value={conForm.reason} onChange={(e) => setConForm({ ...conForm, reason: e.target.value })} />
              <button type="submit" className="w-full py-2 rounded-lg bg-indigo-600 text-white font-semibold">Submit Concession for Approval</button>
            </form>
            <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 p-5 shadow-sm overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                    <th className="p-2.5">Student</th>
                    <th className="p-2.5">Title & Type</th>
                    <th className="p-2.5">Amount</th>
                    <th className="p-2.5">Status</th>
                    <th className="p-2.5">Review</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {concessions.map((c) => (
                    <tr key={c.id}>
                      <td className="p-2.5 font-semibold">{c.student_name} ({c.admission_number})</td>
                      <td className="p-2.5">{c.concession_name} <span className="text-[10px] uppercase text-slate-500">({c.concession_type})</span></td>
                      <td className="p-2.5 font-bold text-indigo-700">{inr(c.amount)}</td>
                      <td className="p-2.5 uppercase text-[10px] font-bold">{c.status}</td>
                      <td className="p-2.5 flex gap-1">
                        {c.status === 'pending' && (
                          <>
                            <button onClick={() => reviewConcession(c.id, 'approved')} className="px-2 py-1 rounded bg-emerald-600 text-white font-semibold">Approve</button>
                            <button onClick={() => reviewConcession(c.id, 'rejected')} className="px-2 py-1 rounded bg-rose-600 text-white font-semibold">Reject</button>
                          </>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {mode === 'refunds' && (
          <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm overflow-x-auto">
            <h2 className="text-sm font-bold text-slate-800 mb-3 flex items-center gap-2"><RotateCcw className="w-4 h-4 text-rose-600" /> Fee Refunds & Reversals Queue</h2>
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <th className="p-2.5">Refund #</th>
                  <th className="p-2.5">Student / Payment #</th>
                  <th className="p-2.5">Requested / Original</th>
                  <th className="p-2.5">Status</th>
                  <th className="p-2.5">Workflow</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {refunds.map((rr) => (
                  <tr key={rr.id}>
                    <td className="p-2.5 font-mono font-bold">{rr.refund_number}</td>
                    <td className="p-2.5 font-semibold">{rr.student_name} • {rr.payment_number}</td>
                    <td className="p-2.5"><strong>{inr(rr.requested_amount)}</strong> / {inr(rr.original_payment_amount)}</td>
                    <td className="p-2.5 uppercase text-[10px] font-bold">{rr.status}</td>
                    <td className="p-2.5 flex gap-1.5">
                      {rr.status === 'pending' && (
                        <>
                          <button onClick={() => refundAction(rr.id, 'approve')} className="px-2.5 py-1 rounded bg-emerald-600 text-white font-semibold">Chairman Approve</button>
                          <button onClick={() => refundAction(rr.id, 'rejected')} className="px-2.5 py-1 rounded bg-rose-600 text-white font-semibold">Reject</button>
                        </>
                      )}
                      {rr.status === 'approved' && (
                        <button onClick={() => refundAction(rr.id, 'process')} className="px-2.5 py-1 rounded bg-indigo-600 text-white font-semibold">Process Disbursement</button>
                      )}
                    </td>
                  </tr>
                ))}
                {!refunds.length && <tr><td colSpan={5} className="p-8 text-center text-slate-400">No refund requests logged yet.</td></tr>}
              </tbody>
            </table>
          </div>
        )}

        {mode === 'late-fees' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <form onSubmit={applyLateFee} className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3 text-xs">
              <h2 className="text-sm font-bold text-slate-800">Apply Policy-Driven Late Fee</h2>
              <select required className="w-full rounded border border-slate-300 px-3 py-2" value={lateForm.studentId} onChange={(e) => setLateForm({ ...lateForm, studentId: e.target.value })}>
                {students.map((s) => <option key={s.student_id} value={s.student_id}>{s.admission_number} — {s.student_name}</option>)}
              </select>
              <input type="number" required className="w-full rounded border border-slate-300 px-3 py-2" value={lateForm.lateFeeAmount} onChange={(e) => setLateForm({ ...lateForm, lateFeeAmount: e.target.value })} />
              <input required className="w-full rounded border border-slate-300 px-3 py-2" value={lateForm.reason} onChange={(e) => setLateForm({ ...lateForm, reason: e.target.value })} />
              <button type="submit" className="w-full py-2 rounded-lg bg-amber-600 text-white font-semibold">Apply Late Fee Charge</button>
            </form>
            <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 p-5 shadow-sm overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                    <th className="p-2.5">Student</th>
                    <th className="p-2.5">Amount</th>
                    <th className="p-2.5">Basis / Reason</th>
                    <th className="p-2.5">Status</th>
                    <th className="p-2.5">Waiver</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {lateFees.map((lf) => (
                    <tr key={lf.id}>
                      <td className="p-2.5 font-semibold">{lf.student_name} ({lf.admission_number})</td>
                      <td className="p-2.5 font-bold">{inr(lf.late_fee_amount)}</td>
                      <td className="p-2.5">{lf.reason}</td>
                      <td className="p-2.5 uppercase font-bold text-[10px]">{lf.status}</td>
                      <td className="p-2.5">{lf.status === 'applied' && <button onClick={() => waiveLateFee(lf.id)} className="px-2 py-1 rounded bg-slate-800 text-white font-semibold">Waive</button>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {mode === 'reminders' && (
          <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm space-y-4 max-w-2xl text-xs">
            <h2 className="text-sm font-bold text-slate-800 flex items-center gap-2"><Bell className="w-4 h-4 text-indigo-600" /> Dispatch Payment Reminders (Cooldown & Paid-Account Safe)</h2>
            <textarea rows={3} placeholder="Optional custom fee reminder message..." className="w-full rounded-lg border border-slate-300 p-3" value={remMsg} onChange={(e) => setRemMsg(e.target.value)} />
            <button onClick={sendReminders} className="px-4 py-2 rounded-lg bg-indigo-600 text-white font-semibold">Send Reminders to Pending Balances</button>
          </div>
        )}

        {mode === 'reconciliation' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
                <p className="text-xs text-slate-500">Verified Student Fee Collections</p>
                <p className="text-lg font-extrabold text-emerald-700 mt-1">{inr(reconcil.studentPaymentsSummary?.verified_student_collections)}</p>
              </div>
              <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
                <p className="text-xs text-slate-500">Custody Handovers + Bank Deposits (Zero Double-Count)</p>
                <p className="text-lg font-extrabold text-indigo-700 mt-1">{inr(Number(reconcil.cashCustodySummary?.total_handed_over || 0) + Number(reconcil.cashCustodySummary?.total_bank_deposited || 0))}</p>
              </div>
              <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
                <p className="text-xs text-slate-500">Open Register Cash Custody / Discrepancies</p>
                <p className="text-lg font-extrabold text-slate-900 mt-1">{inr(reconcil.cashCustodySummary?.currently_held_cash)} ({reconcil.cashCustodySummary?.discrepancy_count || 0} flags)</p>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3">
                <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2"><ShieldCheck className="w-4 h-4 text-indigo-600" /> Bank Deposits & Cash Handover Confirmation</h3>
                {(reconcil.deposits || []).map((d) => (
                  <div key={d.id} className="flex justify-between items-center p-2.5 rounded-lg border border-slate-200 text-xs">
                    <div>
                      <div className="font-bold">{d.deposit_code} — {d.bank_name} ({d.deposit_slip_number})</div>
                      <div className="text-slate-500">{d.accountant_email} • {inr(d.amount)} • {d.verification_status}</div>
                    </div>
                    {d.verification_status === 'pending_verification' && (
                      <button onClick={() => verifyCustody('deposit', d.id)} className="px-2.5 py-1 rounded bg-emerald-600 text-white font-semibold">Chairman Verify</button>
                    )}
                  </div>
                ))}
                {(reconcil.handovers || []).map((h) => (
                  <div key={h.id} className="flex justify-between items-center p-2.5 rounded-lg border border-slate-200 text-xs">
                    <div>
                      <div className="font-bold">{h.movement_number} → {h.recipient_name}</div>
                      <div className="text-slate-500">{h.accountant_email} • {inr(h.amount)} • {h.confirmation_status}</div>
                    </div>
                    {h.confirmation_status === 'pending_confirmation' && (
                      <button onClick={() => verifyCustody('handover', h.id)} className="px-2.5 py-1 rounded bg-indigo-600 text-white font-semibold">Confirm Handover</button>
                    )}
                  </div>
                ))}
              </div>

              <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3">
                <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2"><AlertTriangle className="w-4 h-4 text-rose-600" /> Cash Register Discrepancy Reviews</h3>
                {(reconcil.registers || []).filter((r) => r.discrepancy_flagged).map((r) => (
                  <div key={r.id} className="flex justify-between items-center p-2.5 rounded-lg border border-rose-200 bg-rose-50/40 text-xs">
                    <div>
                      <div className="font-bold text-rose-800">{r.session_code} Variance: {inr(r.discrepancy_amount)}</div>
                      <div className="text-slate-600">Reason: {r.discrepancy_reason || 'None provided'} • Status: {r.status}</div>
                    </div>
                    {!r.chairman_reviewed_at && (
                      <button onClick={() => reviewDiscrepancy(r.id)} className="px-2.5 py-1 rounded bg-rose-600 text-white font-semibold">Mark Reviewed</button>
                    )}
                  </div>
                ))}
                {!(reconcil.registers || []).some((r) => r.discrepancy_flagged) && <p className="text-xs text-slate-400">All cash register sessions reconciled with zero discrepancy flags.</p>}
              </div>
            </div>
          </div>
        )}

        {(['reports', 'daily-reports', 'accountant-reports'].includes(mode) || mode === 'history') && (
          <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm space-y-4">
            <div className="flex flex-wrap justify-between items-center gap-3">
              {mode === 'history' ? (
                <span className="text-xs font-bold text-slate-700 flex items-center gap-1.5"><History className="w-4 h-4 text-indigo-600" /> Immutable Fee Audit History</span>
              ) : (
                <select className="rounded-lg border border-slate-300 px-3 py-2 text-xs bg-white" value={reportType} onChange={(e) => setReportType(e.target.value)}>
                  {REPORT_CATALOG.map((rc) => <option key={rc.id} value={rc.id}>{rc.label}</option>)}
                </select>
              )}
              {mode !== 'history' && (
                <button onClick={exportCsv} className="px-3.5 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold flex items-center gap-1.5"><Download className="w-3.5 h-3.5" /> Export CSV</button>
              )}
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                    {(mode === 'history' ? auditRows[0] : reportRows[0]) && Object.keys(mode === 'history' ? auditRows[0] : reportRows[0]).slice(0, 7).map((k) => <th key={k} className="p-2 capitalize">{k.replace(/_/g, ' ')}</th>)}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(mode === 'history' ? auditRows : reportRows).slice(0, 100).map((row, idx) => (
                    <tr key={idx}>
                      {Object.keys((mode === 'history' ? auditRows[0] : reportRows[0])).slice(0, 7).map((k) => (
                        <td key={k} className="p-2">{typeof row[k] === 'object' ? JSON.stringify(row[k]) : String(row[k] ?? '—')}</td>
                      ))}
                    </tr>
                  ))}
                  {!(mode === 'history' ? auditRows : reportRows).length && <tr><td colSpan={7} className="p-8 text-center text-slate-400">No records matched for this query.</td></tr>}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {mode === 'settings' && (
          <form onSubmit={saveSettings} className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm max-w-2xl space-y-4 text-xs">
            <h2 className="text-sm font-bold text-slate-800 flex items-center gap-2"><Settings className="w-4 h-4 text-indigo-600" /> Financial Authorities & Payment Policy Settings</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="font-semibold text-slate-600 block mb-1">Chairman Approval Required Above Concession (INR)</label>
                <input type="number" className="w-full rounded-lg border border-slate-300 px-3 py-2" value={settingsForm.concessionChairmanApprovalThreshold} onChange={(e) => setSettingsForm({ ...settingsForm, concessionChairmanApprovalThreshold: Number(e.target.value) })} />
              </div>
              <div>
                <label className="font-semibold text-slate-600 block mb-1">Reminder Cooldown Interval (Hours)</label>
                <input type="number" className="w-full rounded-lg border border-slate-300 px-3 py-2" value={settingsForm.reminderCooldownHours} onChange={(e) => setSettingsForm({ ...settingsForm, reminderCooldownHours: Number(e.target.value) })} />
              </div>
              <label className="flex items-center gap-2 font-medium"><input type="checkbox" checked={settingsForm.allowStudentOnlinePayment} onChange={(e) => setSettingsForm({ ...settingsForm, allowStudentOnlinePayment: e.target.checked })} /> Allow Student Self-Service Online Payments</label>
              <label className="flex items-center gap-2 font-medium"><input type="checkbox" checked={settingsForm.allowMultiInstallmentAllocation} onChange={(e) => setSettingsForm({ ...settingsForm, allowMultiInstallmentAllocation: e.target.checked })} /> Enable Multi-Installment Allocation</label>
            </div>
            <button type="submit" className="px-4 py-2 rounded-lg bg-indigo-600 text-white font-semibold">Save Financial Policy</button>
          </form>
        )}
      </div>
    </PageTransition>
  );
}
