import React, { useState, useEffect, useCallback } from 'react';
import { BookMarked, RotateCcw, RefreshCw, ArrowRightLeft } from 'lucide-react';
import apiClient from '../../../api/client';
import { PageTransition } from '../../../components/common/PageTransition';
import { useToast } from '../../../hooks';

export default function LibCirculationDeskPage({ mode = 'issue' }) {
  const toast = useToast();
  const [copies, setCopies] = useState([]);
  const [members, setMembers] = useState([]);
  const [loans, setLoans] = useState([]);
  const [search, setSearch] = useState('');
  const [issueForm, setIssueForm] = useState({ copy_id: '', membership_id: '', notes: '' });
  const [returnForm, setReturnForm] = useState({ loan_id: '', return_condition: 'Good Condition', assessed_damage_cost: 0, damage_notes: '' });

  const loadAll = useCallback(async () => {
    try {
      const [cpRes, mRes, lnRes] = await Promise.all([
        apiClient.get('/library/v2/copies', { params: { status: 'available' } }),
        apiClient.get('/library/v2/memberships', {
          params: {
            category: mode === 'issue-student' ? 'student' : mode === 'issue-faculty' ? 'faculty' : undefined,
          },
        }),
        apiClient.get('/library/v2/loans', {
          params: {
            search: search || undefined,
            status: mode === 'issued' || mode === 'returns' ? 'active' : undefined,
          },
        }),
      ]);
      const cpList = cpRes.data?.data || [];
      const mList = mRes.data?.data || [];
      const lnList = lnRes.data?.data || [];
      setCopies(cpList);
      setMembers(mList);
      setLoans(lnList);
      setIssueForm((p) => ({
        ...p,
        copy_id: p.copy_id || cpList[0]?.id || '',
        membership_id: p.membership_id || mList[0]?.id || '',
      }));
      setReturnForm((p) => ({
        ...p,
        loan_id: p.loan_id || lnList.find((x) => ['active', 'overdue'].includes(x.status))?.id || '',
      }));
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Failed to load circulation desk data');
    }
  }, [mode, search, toast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleIssue = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/library/v2/circulation/issue', issueForm);
      toast?.success('Book issued cleanly with policy due-date calculation.');
      setIssueForm((p) => ({ ...p, copy_id: '', notes: '' }));
      loadAll();
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Could not issue physical book copy');
    }
  };

  const handleReturn = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/library/v2/circulation/return', {
        ...returnForm,
        assessed_damage_cost: Number(returnForm.assessed_damage_cost || 0),
      });
      toast?.success('Book returned cleanly; inventory and fines updated.');
      setReturnForm((p) => ({ ...p, loan_id: '', assessed_damage_cost: 0, damage_notes: '' }));
      loadAll();
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Could not process book return');
    }
  };

  const handleRenew = async (loanId) => {
    try {
      await apiClient.post('/library/v2/circulation/renew', { loan_id: loanId, reason: 'Counter renewal extension' });
      toast?.success('Loan renewed and history logged.');
      loadAll();
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Renewal blocked');
    }
  };

  return (
    <PageTransition>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            {mode === 'issue-student' ? 'Student Book Issue Desk'
              : mode === 'issue-faculty' ? 'Faculty Research Issue Desk'
                : mode === 'issued' ? 'Currently Issued Books Register'
                  : mode === 'returns' ? 'Book Return & Condition Inspection Desk'
                    : mode === 'renewals' ? 'Loan Extensions & Renewal History'
                      : 'Circulation Desk (Issue & Return)'}
          </h1>
          <p className="text-sm text-slate-600">Concurrency-locked copy issuing, policy limits, return inspection & renewal timeline preservation.</p>
        </div>

        {(mode === 'issue' || mode === 'issue-student' || mode === 'issue-faculty') && (
          <form onSubmit={handleIssue} className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3">
            <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
              <BookMarked className="w-4 h-4 text-indigo-600" /> Issue Physical Copy
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
              <select required className="rounded-lg border border-slate-300 px-3 py-2 text-sm" value={issueForm.copy_id}
                onChange={(e) => setIssueForm((p) => ({ ...p, copy_id: e.target.value }))}>
                <option value="">Select Available Copy *</option>
                {copies.map((c) => <option key={c.id} value={c.id}>{c.accession_number} — {c.book_title}</option>)}
              </select>
              <select required className="rounded-lg border border-slate-300 px-3 py-2 text-sm" value={issueForm.membership_id}
                onChange={(e) => setIssueForm((p) => ({ ...p, membership_id: e.target.value }))}>
                <option value="">Select Active Member *</option>
                {members.map((m) => <option key={m.id} value={m.id}>{m.member_number} — {m.full_name} ({m.member_category})</option>)}
              </select>
              <input placeholder="Circulation Notes" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" value={issueForm.notes}
                onChange={(e) => setIssueForm((p) => ({ ...p, notes: e.target.value }))} />
              <button type="submit" className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700">Issue Book</button>
            </div>
          </form>
        )}

        {(mode === 'returns' || mode === 'issue') && (
          <form onSubmit={handleReturn} className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3">
            <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
              <RotateCcw className="w-4 h-4 text-emerald-600" /> Receive Returned Copy
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
              <select required className="rounded-lg border border-slate-300 px-3 py-2 text-sm" value={returnForm.loan_id}
                onChange={(e) => setReturnForm((p) => ({ ...p, loan_id: e.target.value }))}>
                <option value="">Select Active Loan *</option>
                {loans.filter((l) => ['active', 'overdue'].includes(l.status)).map((l) => (
                  <option key={l.id} value={l.id}>{l.loan_number} — {l.book_title} ({l.borrower_name})</option>
                ))}
              </select>
              <select className="rounded-lg border border-slate-300 px-3 py-2 text-sm" value={returnForm.return_condition}
                onChange={(e) => setReturnForm((p) => ({ ...p, return_condition: e.target.value }))}>
                <option value="Good Condition">Good Condition</option>
                <option value="Minor Damage">Minor Damage</option>
                <option value="Major Damage">Major Damage</option>
                <option value="Missing Pages">Missing Pages</option>
                <option value="Lost">Lost</option>
              </select>
              <input type="number" min={0} placeholder="Damage Fee ₹" className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                value={returnForm.assessed_damage_cost} onChange={(e) => setReturnForm((p) => ({ ...p, assessed_damage_cost: e.target.value }))} />
              <input placeholder="Inspection Remarks" className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                value={returnForm.damage_notes} onChange={(e) => setReturnForm((p) => ({ ...p, damage_notes: e.target.value }))} />
              <button type="submit" className="px-4 py-2 rounded-lg bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700">Accept Return</button>
            </div>
          </form>
        )}

        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
              <ArrowRightLeft className="w-4 h-4 text-slate-600" /> Circulation Loans ({loans.length})
            </h2>
            <input placeholder="Search loan / member / book..." className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
              value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-slate-600 text-xs uppercase">
                <tr>
                  <th className="py-2 px-3">Loan & Accession</th>
                  <th className="py-2 px-3">Book Title</th>
                  <th className="py-2 px-3">Borrower</th>
                  <th className="py-2 px-3">Original / Current Due</th>
                  <th className="py-2 px-3">Renewals</th>
                  <th className="py-2 px-3">Status</th>
                  <th className="py-2 px-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loans.map((l) => (
                  <tr key={l.id}>
                    <td className="py-2 px-3 font-mono text-xs">{l.loan_number}<div className="text-slate-500">{l.accession_number}</div></td>
                    <td className="py-2 px-3 font-medium text-slate-900">{l.book_title}</td>
                    <td className="py-2 px-3 text-slate-700">{l.borrower_name} <div className="text-xs text-slate-500">{l.member_number}</div></td>
                    <td className="py-2 px-3 text-xs text-slate-600">
                      Orig: {String(l.original_due_date || l.due_date || '').slice(0, 10)}<br />
                      Due: <span className="font-semibold text-slate-900">{String(l.due_date || '').slice(0, 10)}</span>
                    </td>
                    <td className="py-2 px-3">{l.renewal_count || 0}</td>
                    <td className="py-2 px-3">
                      <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${l.status === 'overdue' ? 'bg-red-100 text-red-700' : l.status === 'returned' ? 'bg-emerald-100 text-emerald-700' : 'bg-indigo-100 text-indigo-700'}`}>
                        {l.status}
                      </span>
                    </td>
                    <td className="py-2 px-3">
                      {['active', 'overdue'].includes(l.status) && (
                        <button onClick={() => handleRenew(l.id)} className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-slate-100 hover:bg-slate-200 text-xs font-medium">
                          <RefreshCw className="w-3 h-3" /> Renew
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
                {!loans.length && <tr><td colSpan={7} className="py-6 text-center text-slate-500">No circulation loan records yet.</td></tr>}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </PageTransition>
  );
}
