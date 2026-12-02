import React, { useState, useEffect, useCallback } from 'react';
import { Users, Globe, DoorOpen, Armchair, Shield } from 'lucide-react';
import apiClient from '../../../api/client';
import { PageTransition } from '../../../components/common/PageTransition';
import { useToast } from '../../../hooks';

export default function LibMembersDigitalAttendancePage({ mode = 'membership' }) {
  const toast = useToast();
  const [members, setMembers] = useState([]);
  const [eligibleUsers, setEligibleUsers] = useState([]);
  const [policies, setPolicies] = useState([]);
  const [digital, setDigital] = useState([]);
  const [visits, setVisits] = useState([]);
  const [seats, setSeats] = useState([]);
  const [locations, setLocations] = useState([]);
  const [selectedUserId, setSelectedUserId] = useState('');
  const [digForm, setDigForm] = useState({
    title: '', author: '', subject: '', category: 'E-Book', resource_type: 'pdf',
    file_url: '', access_type: 'college_only', is_reference_only: true,
  });
  const [visitForm, setVisitForm] = useState({ membership_id: '', library_location_id: '', seat_id: '', purpose: 'Reading & Self-Study' });
  const [policyForm, setPolicyForm] = useState({
    code: '', name: '', member_category: 'student', max_books_allowed: 3, loan_duration_days: 14,
    max_renewals: 2, fine_amount_per_day: 2,
  });

  const loadAll = useCallback(async () => {
    try {
      const [refRes, memRes, elRes, dRes, vRes] = await Promise.all([
        apiClient.get('/library/v2/reference-options'),
        apiClient.get('/library/v2/memberships', {
          params: {
            category: mode === 'student-accounts' ? 'student' : mode === 'faculty-accounts' ? 'faculty' : undefined,
          },
        }),
        apiClient.get('/library/v2/eligible-users'),
        apiClient.get('/library/v2/digital-resources', {
          params: { category: mode === 'ebooks' ? 'E-Book' : undefined },
        }),
        apiClient.get('/library/v2/visits'),
      ]);
      const rf = refRes.data?.data || {};
      const mList = memRes.data?.data || [];
      setPolicies(rf.policies || []);
      setSeats(rf.seats || []);
      setLocations(rf.locations || []);
      setMembers(mList);
      setEligibleUsers(elRes.data?.data || []);
      setDigital(dRes.data?.data || []);
      setVisits(vRes.data?.data || []);
      setVisitForm((p) => ({
        ...p,
        membership_id: p.membership_id || mList[0]?.id || '',
        library_location_id: p.library_location_id || rf.locations?.[0]?.id || '',
      }));
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Failed to load library portal management data');
    }
  }, [mode, toast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleProvisionMember = async (e) => {
    e.preventDefault();
    if (!selectedUserId) return;
    try {
      await apiClient.post('/library/v2/memberships', { user_id: selectedUserId });
      toast?.success('Library membership created/synced cleanly.');
      setSelectedUserId('');
      loadAll();
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Could not provision membership');
    }
  };

  const handleSavePolicy = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/library/v2/policies', {
        ...policyForm,
        max_books_allowed: Number(policyForm.max_books_allowed),
        loan_duration_days: Number(policyForm.loan_duration_days),
        max_renewals: Number(policyForm.max_renewals),
        fine_amount_per_day: Number(policyForm.fine_amount_per_day),
      });
      toast?.success('Borrowing policy saved.');
      setPolicyForm({ code: '', name: '', member_category: 'student', max_books_allowed: 3, loan_duration_days: 14, max_renewals: 2, fine_amount_per_day: 2 });
      loadAll();
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Could not save policy');
    }
  };

  const handleSaveDigital = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/library/v2/digital-resources', digForm);
      toast?.success('Digital resource published cleanly.');
      setDigForm((p) => ({ ...p, title: '', author: '', file_url: '' }));
      loadAll();
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Could not save digital resource');
    }
  };

  const handleCheckIn = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/library/v2/visits/check-in', {
        ...visitForm,
        seat_id: visitForm.seat_id || null,
        library_location_id: visitForm.library_location_id || null,
      });
      toast?.success('Library visitor checked in.');
      loadAll();
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Check-in failed');
    }
  };

  const handleCheckOut = async (visitId) => {
    try {
      await apiClient.post(`/library/v2/visits/${visitId}/check-out`);
      toast?.success('Visitor checked out and seat released.');
      loadAll();
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Check-out failed');
    }
  };

  return (
    <PageTransition>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            {mode === 'student-accounts' ? 'Student Library Accounts'
              : mode === 'faculty-accounts' ? 'Faculty Library Accounts'
                : mode === 'policies' ? 'Circulation & Borrowing Policies'
                  : mode === 'digital-library' ? 'Digital Library & E-Resources Hub'
                    : mode === 'ebooks' ? 'E-Books Repository'
                      : mode === 'reference-materials' ? 'Reference & Research Collection'
                        : mode === 'attendance' ? 'Isolated Library Entry & Visit Attendance'
                          : mode === 'reading-room' ? 'Reading Room Seat Allocation'
                            : 'Library Membership Registry'}
          </h1>
          <p className="text-sm text-slate-600">Linked student & faculty accounts, digital library repository, policies & isolated reading room attendance.</p>
        </div>

        {(mode === 'membership' || mode === 'student-accounts' || mode === 'faculty-accounts') && (
          <div className="space-y-4">
            <form onSubmit={handleProvisionMember} className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm flex flex-wrap gap-3">
              <select required className="flex-1 min-w-[260px] rounded-lg border border-slate-300 px-3 py-2 text-sm" value={selectedUserId}
                onChange={(e) => setSelectedUserId(e.target.value)}>
                <option value="">Select Institutional Student / Faculty to Provision *</option>
                {eligibleUsers.filter((u) => !u.existing_membership_id).map((u) => (
                  <option key={u.id} value={u.id}>{u.full_name} ({u.role_name}) — {u.admission_number || u.employee_code || u.email}</option>
                ))}
              </select>
              <button type="submit" className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-semibold">Activate Library Membership</button>
            </form>

            <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 text-slate-600 text-xs uppercase">
                  <tr>
                    <th className="py-2 px-3">Card No</th>
                    <th className="py-2 px-3">Member</th>
                    <th className="py-2 px-3">Category / Branch</th>
                    <th className="py-2 px-3">Borrowed Limit</th>
                    <th className="py-2 px-3">Fines Due</th>
                    <th className="py-2 px-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {members.map((m) => (
                    <tr key={m.id}>
                      <td className="py-2 px-3 font-mono text-xs">{m.member_number}</td>
                      <td className="py-2 px-3 font-medium">{m.full_name} <div className="text-xs text-slate-500">{m.admission_number || m.employee_code || m.email}</div></td>
                      <td className="py-2 px-3 text-slate-600">{m.member_category} · {m.branch_name || m.department_name || 'General'}</td>
                      <td className="py-2 px-3 font-semibold">{m.active_loans_live ?? 0} / {m.max_books_allowed}</td>
                      <td className="py-2 px-3 text-red-700 font-semibold">₹{Number(m.unpaid_fines_total || 0).toFixed(2)}</td>
                      <td className="py-2 px-3"><span className="px-2 py-0.5 rounded-full text-xs bg-emerald-50 text-emerald-700">{m.status}</span></td>
                    </tr>
                  ))}
                  {!members.length && <tr><td colSpan={6} className="py-6 text-center text-slate-500">No library memberships registered yet.</td></tr>}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {mode === 'policies' && (
          <div className="space-y-4">
            <form onSubmit={handleSavePolicy} className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm grid grid-cols-1 md:grid-cols-6 gap-3">
              <input required placeholder="Code *" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" value={policyForm.code}
                onChange={(e) => setPolicyForm((p) => ({ ...p, code: e.target.value }))} />
              <input required placeholder="Policy Name *" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" value={policyForm.name}
                onChange={(e) => setPolicyForm((p) => ({ ...p, name: e.target.value }))} />
              <select className="rounded-lg border border-slate-300 px-3 py-2 text-sm" value={policyForm.member_category}
                onChange={(e) => setPolicyForm((p) => ({ ...p, member_category: e.target.value }))}>
                <option value="student">Student</option>
                <option value="faculty">Faculty</option>
                <option value="staff">Staff</option>
              </select>
              <input type="number" min="1" placeholder="Max Books" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" value={policyForm.max_books_allowed}
                onChange={(e) => setPolicyForm((p) => ({ ...p, max_books_allowed: e.target.value }))} />
              <input type="number" min="1" placeholder="Loan Days" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" value={policyForm.loan_duration_days}
                onChange={(e) => setPolicyForm((p) => ({ ...p, loan_duration_days: e.target.value }))} />
              <button type="submit" className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-semibold">Save Policy</button>
            </form>

            <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm grid grid-cols-1 md:grid-cols-3 gap-4">
              {policies.map((p) => (
                <div key={p.id} className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-1 text-sm">
                  <div className="font-semibold text-slate-900">{p.name}</div>
                  <div className="text-xs text-slate-500">{p.code} · {p.member_category} {p.branch_name ? `(${p.branch_name})` : ''}</div>
                  <div className="text-xs text-slate-700 pt-1">Max Books: {p.max_books_allowed} · Days: {p.loan_duration_days} · Fine: ₹{p.fine_amount_per_day}/day</div>
                </div>
              ))}
            </div>
          </div>
        )}

        {(mode === 'digital-library' || mode === 'ebooks' || mode === 'reference-materials') && (
          <div className="space-y-4">
            <form onSubmit={handleSaveDigital} className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm grid grid-cols-1 md:grid-cols-5 gap-3">
              <input required placeholder="Digital Resource Title *" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" value={digForm.title}
                onChange={(e) => setDigForm((p) => ({ ...p, title: e.target.value }))} />
              <input placeholder="Author / Source" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" value={digForm.author}
                onChange={(e) => setDigForm((p) => ({ ...p, author: e.target.value }))} />
              <input placeholder="PDF / Resource URL" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" value={digForm.file_url}
                onChange={(e) => setDigForm((p) => ({ ...p, file_url: e.target.value }))} />
              <select className="rounded-lg border border-slate-300 px-3 py-2 text-sm" value={digForm.access_type}
                onChange={(e) => setDigForm((p) => ({ ...p, access_type: e.target.value }))}>
                <option value="college_only">All College Members</option>
                <option value="faculty_only">Faculty Reference Only</option>
                <option value="branch_restricted">Branch Restricted</option>
                <option value="public">Public</option>
              </select>
              <button type="submit" className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-semibold">Publish E-Resource</button>
            </form>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {digital.map((d) => (
                <div key={d.id} className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm space-y-2">
                  <div className="flex justify-between items-start gap-2">
                    <h3 className="font-semibold text-slate-900 text-sm">{d.title}</h3>
                    <span className="px-2 py-0.5 text-[11px] rounded bg-indigo-50 text-indigo-700">{d.access_type}</span>
                  </div>
                  <div className="text-xs text-slate-500">{d.author || 'Institutional'} · {d.category} · {d.version_label}</div>
                  <div className="text-xs text-slate-600">Views: {d.view_count} · Downloads: {d.download_count}</div>
                </div>
              ))}
            </div>
          </div>
        )}

        {(mode === 'attendance' || mode === 'reading-room') && (
          <div className="space-y-4">
            <form onSubmit={handleCheckIn} className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm grid grid-cols-1 md:grid-cols-5 gap-3">
              <select required className="rounded-lg border border-slate-300 px-3 py-2 text-sm" value={visitForm.membership_id}
                onChange={(e) => setVisitForm((p) => ({ ...p, membership_id: e.target.value }))}>
                <option value="">Select Member *</option>
                {members.map((m) => <option key={m.id} value={m.id}>{m.member_number} — {m.full_name}</option>)}
              </select>
              <select className="rounded-lg border border-slate-300 px-3 py-2 text-sm" value={visitForm.library_location_id}
                onChange={(e) => setVisitForm((p) => ({ ...p, library_location_id: e.target.value }))}>
                {locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
              </select>
              <select className="rounded-lg border border-slate-300 px-3 py-2 text-sm" value={visitForm.seat_id}
                onChange={(e) => setVisitForm((p) => ({ ...p, seat_id: e.target.value }))}>
                <option value="">No Specific Seat (Entry Only)</option>
                {seats.filter((s) => s.status === 'available').map((s) => (
                  <option key={s.id} value={s.id}>{s.seat_code} ({s.location_code})</option>
                ))}
              </select>
              <input placeholder="Visit Purpose" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" value={visitForm.purpose}
                onChange={(e) => setVisitForm((p) => ({ ...p, purpose: e.target.value }))} />
              <button type="submit" className="px-4 py-2 rounded-lg bg-emerald-600 text-white text-sm font-semibold">Check In Visitor</button>
            </form>

            {mode === 'reading-room' && (
              <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
                <h2 className="text-base font-semibold text-slate-900 mb-3 flex items-center gap-2"><Armchair className="w-4 h-4 text-indigo-600" /> Reading Room Seats ({seats.length})</h2>
                <div className="grid grid-cols-2 sm:grid-cols-6 gap-2">
                  {seats.map((s) => (
                    <div key={s.id} className={`p-2 rounded-lg border text-xs ${s.status === 'available' ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-amber-50 border-amber-200 text-amber-800'}`}>
                      <div className="font-bold">{s.seat_code}</div>
                      <div>{s.status}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 text-slate-600 text-xs uppercase">
                  <tr>
                    <th className="py-2 px-3">Visit Code</th>
                    <th className="py-2 px-3">Visitor</th>
                    <th className="py-2 px-3">Wing / Seat</th>
                    <th className="py-2 px-3">Check-In</th>
                    <th className="py-2 px-3">Status</th>
                    <th className="py-2 px-3">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {visits.map((v) => (
                    <tr key={v.id}>
                      <td className="py-2 px-3 font-mono text-xs">{v.visit_code}</td>
                      <td className="py-2 px-3 font-medium">{v.visitor_name} ({v.member_number})</td>
                      <td className="py-2 px-3">{v.location_name || 'Main'} · {v.seat_code || 'General'}</td>
                      <td className="py-2 px-3 text-xs">{String(v.check_in_at || '').replace('T', ' ').slice(0, 16)}</td>
                      <td className="py-2 px-3"><span className="px-2 py-0.5 rounded bg-slate-100 text-xs">{v.status}</span></td>
                      <td className="py-2 px-3">
                        {v.status === 'checked_in' && (
                          <button onClick={() => handleCheckOut(v.id)} className="text-xs px-2.5 py-1 rounded bg-indigo-600 text-white">Check Out</button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </PageTransition>
  );
}
