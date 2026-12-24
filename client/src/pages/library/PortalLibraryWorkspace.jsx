import React, { useState, useEffect, useCallback } from 'react';
import { BookOpen, RefreshCw, Bookmark, DollarSign, Globe, ExternalLink, Printer } from 'lucide-react';
import apiClient from '../../api/client';
import { PageTransition } from '../../components/common/PageTransition';
import { useToast } from '../../hooks';

export default function PortalLibraryWorkspace({ role = 'student' }) {
  const toast = useToast();
  const [data, setData] = useState(null);
  const [books, setBooks] = useState([]);
  const [fines, setFines] = useState([]);
  const [search, setSearch] = useState('');

  const loadAll = useCallback(async () => {
    try {
      if (role === 'accountant') {
        const fRes = await apiClient.get('/library/v2/fines');
        setFines(fRes.data?.data || []);
        return;
      }
      const [myRes, bRes] = await Promise.all([
        apiClient.get('/library/v2/my-overview'),
        apiClient.get('/library/v2/books', { params: { search: search || undefined } }),
      ]);
      setData(myRes.data?.data || null);
      setBooks(bRes.data?.data || []);
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Could not load portal library data');
    }
  }, [role, search, toast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleRenew = async (loanId) => {
    try {
      await apiClient.post('/library/v2/circulation/renew', { loan_id: loanId, reason: 'Self-service portal renewal' });
      toast?.success('Loan renewed cleanly!');
      loadAll();
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Renewal blocked');
    }
  };

  const handleReserve = async (bookId) => {
    try {
      await apiClient.post('/library/v2/reservations', { book_id: bookId });
      toast?.success('Book reservation placed in waitlist!');
      loadAll();
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Reservation failed');
    }
  };

  const handleReconcile = async (fineId) => {
    try {
      await apiClient.post(`/library/v2/fines/${fineId}/reconcile`);
      toast?.success('Fine marked reconciled.');
      loadAll();
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Could not reconcile fine');
    }
  };

  const handleOpenDigital = async (resource) => {
    try {
      await apiClient.post(`/library/v2/digital-resources/${resource.id}/access`).catch(() => {});
      const url = String(resource.file_url || '').trim();
      if (/^(https?:\/\/|\/(?!\/))/i.test(url)) {
        window.open(url, '_blank', 'noopener,noreferrer');
      } else {
        toast?.info('Access logged. No external file URL attached to this resource.');
      }
    } catch {
      toast?.error('Could not open digital resource');
    }
  };

  if (role === 'accountant') {
    return (
      <PageTransition>
        <div className="space-y-6">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Accountant Library Fine Collections & Reconciliation</h1>
            <p className="text-sm text-slate-600">Authorized fine payment verification & financial reconciliation (book issuing/inventory restricted).</p>
          </div>
          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-slate-600 text-xs uppercase">
                <tr>
                  <th className="py-2 px-3">Ref</th>
                  <th className="py-2 px-3">Member</th>
                  <th className="py-2 px-3">Amount / Paid / Balance</th>
                  <th className="py-2 px-3">Status</th>
                  <th className="py-2 px-3">Reconciled</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {fines.map((f) => (
                  <tr key={f.id}>
                    <td className="py-2 px-3 font-mono text-xs">{f.fine_reference}</td>
                    <td className="py-2 px-3">{f.member_name} ({f.member_number})</td>
                    <td className="py-2 px-3">₹{f.calculated_amount} / Paid ₹{f.paid_amount} / Bal ₹{f.balance_amount}</td>
                    <td className="py-2 px-3">{f.status}</td>
                    <td className="py-2 px-3">
                      {f.accountant_reconciled
                        ? <span className="text-emerald-700 font-semibold text-xs">Reconciled</span>
                        : <button onClick={() => handleReconcile(f.id)} className="px-2.5 py-1 rounded bg-indigo-600 text-white text-xs">Verify</button>}
                    </td>
                  </tr>
                ))}
                {!fines.length && <tr><td colSpan={5} className="py-6 text-center text-slate-500">No library fines to reconcile.</td></tr>}
              </tbody>
            </table>
          </div>
        </div>
      </PageTransition>
    );
  }

  if (role === 'parent') {
    const children = data?.children || [];
    return (
      <PageTransition>
        <div className="space-y-6">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Student Library Activity & Fines (Parent View)</h1>
            <p className="text-sm text-slate-600">Read-only library borrowing status, due dates & pending library fines for linked students.</p>
          </div>
          {children.map((ch) => (
            <div key={ch.student_id} className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3">
              <h2 className="text-lg font-semibold text-slate-900">{ch.student_name} ({ch.admission_number}) — Card: {ch.member_number || 'Not Assigned'}</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                <div>
                  <h3 className="font-semibold text-slate-700 mb-2">Borrowed Books ({(ch.loans || []).length})</h3>
                  {(ch.loans || []).map((l) => (
                    <div key={l.id} className="p-2 bg-slate-50 rounded mb-1 flex justify-between">
                      <span>{l.book_title}</span>
                      <span className="text-xs">{l.status} (Due {String(l.due_date || '').slice(0, 10)})</span>
                    </div>
                  ))}
                </div>
                <div>
                  <h3 className="font-semibold text-slate-700 mb-2">Library Fines ({(ch.fines || []).length})</h3>
                  {(ch.fines || []).map((f) => (
                    <div key={f.id} className="p-2 bg-slate-50 rounded mb-1 flex justify-between">
                      <span>{f.fine_reference} — {f.fine_reason}</span>
                      <span className="text-xs font-semibold">Bal: ₹{f.balance_amount}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ))}
        </div>
      </PageTransition>
    );
  }

  const loans = data?.loans || [];
  const reservations = data?.reservations || [];
  const finesList = data?.fines || [];
  const digital = data?.digital_resources || [];

  return (
    <PageTransition>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">My College Library Portal</h1>
            <p className="text-sm text-slate-600">
              Card: <span className="font-semibold">{data?.membership?.member_number || 'Pending Activation'}</span> · Issued books, self-renewals, reservations, fines &amp; e-library.
            </p>
          </div>
          <button type="button" onClick={() => window.print()} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50">
            <Printer className="w-3.5 h-3.5" /> Print Summary
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3">
            <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2"><BookOpen className="w-4 h-4 text-indigo-600" /> My Borrowed Books ({loans.length})</h2>
            <div className="space-y-2">
              {loans.map((l) => (
                <div key={l.id} className="p-3 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-between text-sm">
                  <div>
                    <div className="font-semibold text-slate-900">{l.book_title}</div>
                    <div className="text-xs text-slate-500">Acc: {l.accession_number} · Due: {String(l.due_date || '').slice(0, 10)} · Status: {l.status}</div>
                  </div>
                  {['active', 'overdue'].includes(l.status) && (
                    <button onClick={() => handleRenew(l.id)} className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-indigo-600 text-white text-xs">
                      <RefreshCw className="w-3 h-3" /> Renew
                    </button>
                  )}
                </div>
              ))}
              {!loans.length && <div className="text-sm text-slate-500 py-4">No borrowed books yet.</div>}
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3">
            <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2"><DollarSign className="w-4 h-4 text-amber-600" /> My Reservations & Fines</h2>
            <div className="space-y-2 text-sm">
              {reservations.map((r) => (
                <div key={r.id} className="p-2.5 rounded-lg bg-indigo-50/50 border border-indigo-100 flex justify-between">
                  <span><Bookmark className="w-3.5 h-3.5 inline mr-1" />{r.book_title}</span>
                  <span className="text-xs font-medium">Queue #{r.queue_position} ({r.status})</span>
                </div>
              ))}
              {finesList.map((f) => (
                <div key={f.id} className="p-2.5 rounded-lg bg-red-50/50 border border-red-100 flex justify-between">
                  <span>{f.fine_reference} ({f.fine_reason})</span>
                  <span className="text-xs font-semibold text-red-700">Balance ₹{f.balance_amount}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2"><Globe className="w-4 h-4 text-emerald-600" /> Search Library Catalogue & E-Resources</h2>
            <input placeholder="Search book title / author..." className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
              value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {books.map((b) => (
              <div key={b.id} className="p-3 rounded-lg border border-slate-200 bg-slate-50 flex flex-col justify-between gap-2 text-sm">
                <div>
                  <div className="font-semibold text-slate-900">{b.title}</div>
                  <div className="text-xs text-slate-500">{b.primary_author} · Avail: {b.available_copies_live ?? 0}</div>
                </div>
                <button onClick={() => handleReserve(b.id)} className="self-start px-3 py-1 rounded bg-indigo-600 text-white text-xs">Reserve Title</button>
              </div>
            ))}
          </div>
          {digital.length > 0 && (
            <div className="pt-2 border-t border-slate-200">
              <h3 className="text-sm font-semibold text-slate-800 mb-2">Digital Learning Resources ({digital.length})</h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                {digital.map((d) => (
                  <div key={d.id} className="p-2.5 rounded border border-slate-200 text-xs flex items-center justify-between gap-2">
                    <div>
                      <div className="font-semibold text-slate-900">{d.title}</div>
                      <div className="text-slate-500">{d.category} · {d.access_type}</div>
                    </div>
                    <button type="button" onClick={() => handleOpenDigital(d)} className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-600 text-white font-medium hover:bg-emerald-700">
                      Open <ExternalLink className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </PageTransition>
  );
}
