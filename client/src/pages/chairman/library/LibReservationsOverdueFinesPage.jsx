import React, { useState, useEffect, useCallback } from 'react';
import { Bookmark, Clock, DollarSign, ShieldCheck, Download } from 'lucide-react';
import apiClient from '../../../api/client';
import { PageTransition } from '../../../components/common/PageTransition';
import { useToast } from '../../../hooks';

const sanitizeCsvCell = (val) => {
  const s = String(val ?? '');
  return `"${(/^[=+\-@\t\r]/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`;
};

export default function LibReservationsOverdueFinesPage({ mode = 'fines' }) {
  const toast = useToast();
  const [books, setBooks] = useState([]);
  const [members, setMembers] = useState([]);
  const [reservations, setReservations] = useState([]);
  const [loans, setLoans] = useState([]);
  const [fines, setFines] = useState([]);
  const [resForm, setResForm] = useState({ book_id: '', membership_id: '' });
  const [payForm, setPayForm] = useState({ fine_id: '', amount_paid: '', payment_method: 'cash', transaction_reference: '' });
  const [waiveForm, setWaiveForm] = useState({ fine_id: '', waive_amount: '', reason: '' });

  const loadAll = useCallback(async () => {
    try {
      const [bRes, mRes, rRes, lRes, fRes] = await Promise.all([
        apiClient.get('/library/v2/books'),
        apiClient.get('/library/v2/memberships'),
        apiClient.get('/library/v2/reservations'),
        apiClient.get('/library/v2/loans', { params: { overdueOnly: mode === 'overdue' ? 'true' : undefined } }),
        apiClient.get('/library/v2/fines'),
      ]);
      const bList = bRes.data?.data || [];
      const mList = mRes.data?.data || [];
      const fList = fRes.data?.data || [];
      setBooks(bList);
      setMembers(mList);
      setReservations(rRes.data?.data || []);
      setLoans(lRes.data?.data || []);
      setFines(fList);
      setResForm((p) => ({ ...p, book_id: p.book_id || bList[0]?.id || '', membership_id: p.membership_id || mList[0]?.id || '' }));
      const firstUnpaid = fList.find((f) => ['unpaid', 'partially_paid'].includes(f.status));
      setPayForm((p) => ({ ...p, fine_id: p.fine_id || firstUnpaid?.id || '' }));
      setWaiveForm((p) => ({ ...p, fine_id: p.fine_id || firstUnpaid?.id || '' }));
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Failed to load library fines & queue data');
    }
  }, [mode, toast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleCreateReservation = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/library/v2/reservations', resForm);
      toast?.success('Book reservation queued with FIFO priority.');
      loadAll();
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Could not queue reservation');
    }
  };

  const handleCancelReservation = async (id) => {
    try {
      await apiClient.post(`/library/v2/reservations/${id}/cancel`, { reason: 'Cancelled from desk' });
      toast?.success('Reservation cancelled.');
      loadAll();
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Failed to cancel reservation');
    }
  };

  const handlePayFine = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/library/v2/fines/payments', { ...payForm, amount_paid: Number(payForm.amount_paid) });
      toast?.success('Fine payment recorded & receipt issued.');
      setPayForm((p) => ({ ...p, amount_paid: '', transaction_reference: '' }));
      loadAll();
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Could not record fine payment');
    }
  };

  const handleRequestWaiver = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/library/v2/fines/waivers', { ...waiveForm, waive_amount: Number(waiveForm.waive_amount) });
      toast?.success('Fine waiver request logged.');
      setWaiveForm((p) => ({ ...p, waive_amount: '', reason: '' }));
      loadAll();
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Could not submit fine waiver');
    }
  };

  const handleDecideWaiver = async (waiverId, decision) => {
    try {
      await apiClient.patch(`/library/v2/fines/waivers/${waiverId}`, { decision });
      toast?.success(`Waiver ${decision}.`);
      loadAll();
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Could not decide waiver');
    }
  };

  const exportFinesCsv = () => {
    if (!fines.length) return toast?.error('No fines to export');
    const rows = [
      ['Ref', 'Member', 'Member #', 'Reason', 'Total', 'Paid', 'Waived', 'Balance', 'Status'],
      ...fines.map((f) => [
        f.fine_reference, f.member_name, f.member_number, f.fine_reason,
        f.calculated_amount, f.paid_amount, f.waived_amount, f.balance_amount, f.status,
      ]),
    ];
    const csv = rows.map((r) => r.map(sanitizeCsvCell).join(',')).join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }));
    a.download = `library_fines_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
  };

  return (
    <PageTransition>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">
              {mode === 'reservations' || mode === 'queue' ? 'Book Reservations & Fair Waitlist Queue'
                : mode === 'overdue' ? 'Overdue Loans & Auto-Fine Tracking'
                  : mode === 'waivers' ? 'Fine Waiver Requests & Approvals'
                    : mode === 'fine-collection' ? 'Fine Payment Collection & Receipts'
                      : 'Library Fines Ledger'}
            </h1>
            <p className="text-sm text-slate-600">FIFO waitlist reservations, overdue scanning, fine payments &amp; Chairman/Principal waiver authorizations.</p>
          </div>
          <button type="button" onClick={exportFinesCsv} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 text-xs font-semibold hover:bg-slate-50">
            <Download className="w-3.5 h-3.5" /> Export Fines CSV
          </button>
        </div>

        {(mode === 'reservations' || mode === 'queue') && (
          <div className="space-y-4">
            <form onSubmit={handleCreateReservation} className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm grid grid-cols-1 md:grid-cols-3 gap-3">
              <select required className="rounded-lg border border-slate-300 px-3 py-2 text-sm" value={resForm.book_id}
                onChange={(e) => setResForm((p) => ({ ...p, book_id: e.target.value }))}>
                <option value="">Select Book Title *</option>
                {books.map((b) => <option key={b.id} value={b.id}>{b.title}</option>)}
              </select>
              <select required className="rounded-lg border border-slate-300 px-3 py-2 text-sm" value={resForm.membership_id}
                onChange={(e) => setResForm((p) => ({ ...p, membership_id: e.target.value }))}>
                <option value="">Select Member *</option>
                {members.map((m) => <option key={m.id} value={m.id}>{m.member_number} — {m.full_name}</option>)}
              </select>
              <button type="submit" className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-semibold">Join Reservation Queue</button>
            </form>

            <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 text-slate-600 text-xs uppercase">
                  <tr>
                    <th className="py-2 px-3">Queue #</th>
                    <th className="py-2 px-3">Book Title</th>
                    <th className="py-2 px-3">Member</th>
                    <th className="py-2 px-3">Held Copy</th>
                    <th className="py-2 px-3">Status</th>
                    <th className="py-2 px-3">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {reservations.map((r) => (
                    <tr key={r.id}>
                      <td className="py-2 px-3 font-mono text-xs">#{r.queue_position} · {r.reservation_number}</td>
                      <td className="py-2 px-3 font-medium">{r.book_title}</td>
                      <td className="py-2 px-3">{r.member_name} ({r.member_number})</td>
                      <td className="py-2 px-3 text-xs">{r.assigned_accession || 'Waiting return'}</td>
                      <td className="py-2 px-3"><span className="px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 text-xs">{r.status}</span></td>
                      <td className="py-2 px-3">
                        {['requested', 'queued', 'available_for_collection'].includes(r.status) && (
                          <button onClick={() => handleCancelReservation(r.id)} className="text-xs px-2.5 py-1 rounded bg-red-50 text-red-700">Cancel</button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {mode === 'overdue' && (
          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm overflow-x-auto">
            <h2 className="text-base font-semibold text-slate-900 mb-3 flex items-center gap-2">
              <Clock className="w-4 h-4 text-red-600" /> Overdue Loans ({loans.length})
            </h2>
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-slate-600 text-xs uppercase">
                <tr>
                  <th className="py-2 px-3">Loan</th>
                  <th className="py-2 px-3">Book / Copy</th>
                  <th className="py-2 px-3">Borrower</th>
                  <th className="py-2 px-3">Due Date</th>
                  <th className="py-2 px-3">Days Overdue</th>
                  <th className="py-2 px-3">Accrued Fine</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loans.map((l) => (
                  <tr key={l.id}>
                    <td className="py-2 px-3 font-mono text-xs">{l.loan_number}</td>
                    <td className="py-2 px-3 font-medium">{l.book_title} ({l.accession_number})</td>
                    <td className="py-2 px-3">{l.borrower_name}</td>
                    <td className="py-2 px-3">{String(l.due_date || '').slice(0, 10)}</td>
                    <td className="py-2 px-3 text-red-600 font-semibold">{l.computed_overdue_days}d</td>
                    <td className="py-2 px-3 font-semibold">₹{Number(l.fine_accrued || 0).toFixed(2)}</td>
                  </tr>
                ))}
                {!loans.length && <tr><td colSpan={6} className="py-6 text-center text-slate-500">No overdue loans detected.</td></tr>}
              </tbody>
            </table>
          </div>
        )}

        {(mode === 'fines' || mode === 'fine-collection' || mode === 'waivers') && (
          <div className="space-y-5">
            {mode !== 'waivers' && (
              <form onSubmit={handlePayFine} className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm grid grid-cols-1 md:grid-cols-4 gap-3">
                <select required className="rounded-lg border border-slate-300 px-3 py-2 text-sm" value={payForm.fine_id}
                  onChange={(e) => setPayForm((p) => ({ ...p, fine_id: e.target.value }))}>
                  <option value="">Select Unpaid Fine *</option>
                  {fines.filter((f) => ['unpaid', 'partially_paid'].includes(f.status)).map((f) => (
                    <option key={f.id} value={f.id}>{f.fine_reference} — {f.member_name} (Bal ₹{f.balance_amount})</option>
                  ))}
                </select>
                <input required type="number" step="0.01" min="1" placeholder="Amount ₹ *" className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  value={payForm.amount_paid} onChange={(e) => setPayForm((p) => ({ ...p, amount_paid: e.target.value }))} />
                <select className="rounded-lg border border-slate-300 px-3 py-2 text-sm" value={payForm.payment_method}
                  onChange={(e) => setPayForm((p) => ({ ...p, payment_method: e.target.value }))}>
                  <option value="cash">Cash Counter</option>
                  <option value="upi_counter">UPI Counter</option>
                  <option value="existing_fee_portal">College Fee Portal</option>
                  <option value="bank_transfer">Bank Transfer</option>
                </select>
                <button type="submit" className="px-4 py-2 rounded-lg bg-emerald-600 text-white text-sm font-semibold">Collect & Issue Receipt</button>
              </form>
            )}

            {mode === 'waivers' && (
              <form onSubmit={handleRequestWaiver} className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm grid grid-cols-1 md:grid-cols-4 gap-3">
                <select required className="rounded-lg border border-slate-300 px-3 py-2 text-sm" value={waiveForm.fine_id}
                  onChange={(e) => setWaiveForm((p) => ({ ...p, fine_id: e.target.value }))}>
                  <option value="">Select Fine *</option>
                  {fines.filter((f) => ['unpaid', 'partially_paid'].includes(f.status)).map((f) => (
                    <option key={f.id} value={f.id}>{f.fine_reference} — {f.member_name} (Bal ₹{f.balance_amount})</option>
                  ))}
                </select>
                <input required type="number" min="1" placeholder="Waive Amount ₹ *" className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  value={waiveForm.waive_amount} onChange={(e) => setWaiveForm((p) => ({ ...p, waive_amount: e.target.value }))} />
                <input required placeholder="Waiver Justification *" className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  value={waiveForm.reason} onChange={(e) => setWaiveForm((p) => ({ ...p, reason: e.target.value }))} />
                <button type="submit" className="px-4 py-2 rounded-lg bg-amber-600 text-white text-sm font-semibold">Submit Waiver</button>
              </form>
            )}

            <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 text-slate-600 text-xs uppercase">
                  <tr>
                    <th className="py-2 px-3">Ref</th>
                    <th className="py-2 px-3">Member</th>
                    <th className="py-2 px-3">Reason & Book</th>
                    <th className="py-2 px-3">Total / Paid / Waived</th>
                    <th className="py-2 px-3">Balance</th>
                    <th className="py-2 px-3">Status & Waivers</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {fines.map((f) => (
                    <tr key={f.id}>
                      <td className="py-2 px-3 font-mono text-xs">{f.fine_reference}</td>
                      <td className="py-2 px-3">{f.member_name} ({f.member_number})</td>
                      <td className="py-2 px-3">{f.fine_reason} <div className="text-xs text-slate-500">{f.book_title || '—'}</div></td>
                      <td className="py-2 px-3 text-xs">Total ₹{f.calculated_amount} · Paid ₹{f.paid_amount} · Waived ₹{f.waived_amount}</td>
                      <td className="py-2 px-3 font-semibold text-red-700">₹{f.balance_amount}</td>
                      <td className="py-2 px-3 space-y-1">
                        <span className="px-2 py-0.5 rounded-full text-xs bg-slate-100">{f.status}</span>
                        {(f.waiver_requests || []).filter((w) => w.status === 'pending').map((w) => (
                          <div key={w.id} className="flex gap-1 pt-1">
                            <button onClick={() => handleDecideWaiver(w.id, 'approved')} className="text-[11px] px-2 py-0.5 rounded bg-emerald-600 text-white">Approve ₹{w.waive_amount}</button>
                            <button onClick={() => handleDecideWaiver(w.id, 'rejected')} className="text-[11px] px-2 py-0.5 rounded bg-red-600 text-white">Reject</button>
                          </div>
                        ))}
                      </td>
                    </tr>
                  ))}
                  {!fines.length && <tr><td colSpan={6} className="py-6 text-center text-slate-500">No library fine records yet.</td></tr>}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </PageTransition>
  );
}
