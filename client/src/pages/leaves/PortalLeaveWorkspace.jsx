import React, { useState, useEffect, useCallback } from 'react';
import { CalendarCheck, Plus, Clock, Award, RotateCcw } from 'lucide-react';
import apiClient from '../../api/client';
import { PageTransition } from '../../components/common/PageTransition';
import { useToast } from '../../hooks';

export default function PortalLeaveWorkspace({ roleMode = 'student' }) {
  const toast = useToast();
  const [refs, setRefs] = useState({ leaveTypes: [] });
  const [children, setChildren] = useState([]);
  const [selectedChildId, setSelectedChildId] = useState('');
  const [requests, setRequests] = useState([]);
  const [permissions, setPermissions] = useState([]);
  const [odList, setOdList] = useState([]);
  const [balances, setBalances] = useState([]);
  const [holidays, setHolidays] = useState([]);
  const [tab, setTab] = useState('leave'); // leave | permission | od | holidays

  const [leaveForm, setLeaveForm] = useState({
    leaveTypeCode: roleMode === 'faculty' ? 'CL' : 'PL',
    startDate: new Date().toISOString().slice(0, 10),
    endDate: new Date().toISOString().slice(0, 10),
    reason: '',
    emergencyContact: '',
    parentConfirmed: roleMode === 'parent',
    isEmergency: false,
  });

  const [permForm, setPermForm] = useState({
    permissionDate: new Date().toISOString().slice(0, 10),
    fromTime: '14:00',
    toTime: '15:30',
    permissionCategory: 'Early Departure',
    reason: '',
    contactDetails: '',
  });

  const [odForm, setOdForm] = useState({
    odType: roleMode === 'faculty' ? 'University Duty' : 'Competition / Sports',
    eventName: '',
    purpose: '',
    startDate: new Date().toISOString().slice(0, 10),
    endDate: new Date().toISOString().slice(0, 10),
    location: '',
    organizer: '',
  });

  const loadAll = useCallback(async () => {
    try {
      const [rRes, reqRes, pRes, odRes, holRes] = await Promise.all([
        apiClient.get('/leaves/v2/reference-options'),
        apiClient.get('/leaves/v2/requests'),
        apiClient.get('/leaves/v2/permissions'),
        apiClient.get('/leaves/v2/on-duty'),
        apiClient.get('/leaves/v2/holidays'),
      ]);
      setRefs(rRes.data?.data || { leaveTypes: [] });
      setRequests(reqRes.data?.data || []);
      setPermissions(pRes.data?.data || []);
      setOdList(odRes.data?.data || []);
      setHolidays(holRes.data?.data || []);

      if (roleMode === 'parent') {
        const ch = await apiClient.get('/attendance/v2/parent/children').catch(() => ({ data: { data: [] } }));
        const wards = ch.data?.data || [];
        setChildren(wards);
        if (wards[0]?.student_id && !selectedChildId) setSelectedChildId(wards[0].student_id);
      } else if (roleMode === 'faculty' || roleMode === 'staff') {
        const bal = await apiClient.get('/leaves/v2/balances').catch(() => ({ data: { data: { accounts: [] } } }));
        setBalances(bal.data?.data?.accounts || []);
      }
    } catch {
      toast.error('Failed to load your leave portal');
    }
  }, [roleMode, selectedChildId]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const submitLeave = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post(
        '/leaves/v2/requests',
        {
          personType: roleMode,
          studentId: roleMode === 'parent' ? selectedChildId : undefined,
          ...leaveForm,
        },
        { headers: { 'Idempotency-Key': `plv-${Date.now()}` } }
      );
      toast.success('Leave application submitted (Pending Approval)');
      setLeaveForm((p) => ({ ...p, reason: '' }));
      loadAll();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Leave submission rejected');
    }
  };

  const submitPerm = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post(
        '/leaves/v2/permissions',
        { personType: roleMode === 'parent' ? 'student' : roleMode, studentId: roleMode === 'parent' ? selectedChildId : undefined, ...permForm },
        { headers: { 'Idempotency-Key': `pprm-${Date.now()}` } }
      );
      toast.success('Permission request submitted');
      setPermForm((p) => ({ ...p, reason: '' }));
      loadAll();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Permission submission rejected');
    }
  };

  const submitOd = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post(
        '/leaves/v2/on-duty',
        { personType: roleMode === 'parent' ? 'student' : roleMode, studentId: roleMode === 'parent' ? selectedChildId : undefined, ...odForm },
        { headers: { 'Idempotency-Key': `pod-${Date.now()}` } }
      );
      toast.success('On-Duty (OD) request submitted');
      setOdForm((p) => ({ ...p, eventName: '', purpose: '' }));
      loadAll();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'OD submission rejected');
    }
  };

  const requestCancel = async (reqRow) => {
    const reason = window.prompt(`Reason to request cancellation for ${reqRow.request_number || 'leave'}:`);
    if (!reason || reason.trim().length < 3) return;
    try {
      await apiClient.post('/leaves/v2/cancellations', { sourceTable: reqRow.source_table, leaveRequestId: reqRow.id, reason });
      toast.success('Cancellation request queued for approval');
      loadAll();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Cancellation request failed');
    }
  };

  const applicableTypes = (refs.leaveTypes || []).filter((lt) => (lt.applicable_person_types || []).includes(roleMode) || roleMode === 'faculty');

  return (
    <PageTransition>
      <div className="space-y-6">
        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-blue-600">{roleMode.toUpperCase()} SELF-SERVICE</span>
            <h1 className="text-xl font-bold text-slate-900 mt-0.5">
              {roleMode === 'parent' ? 'Child Leave, Permission & Holiday Portal' : 'My Leave, Permission & On-Duty Portal'}
            </h1>
          </div>
          <div className="inline-flex rounded-xl border border-slate-200 p-1 bg-slate-50 text-xs">
            {['leave', 'permission', 'od', 'holidays'].map((k) => (
              <button key={k} onClick={() => setTab(k)} className={`px-3 py-1 rounded-lg font-semibold capitalize ${tab === k ? 'bg-white shadow-2xs text-blue-700' : 'text-slate-600'}`}>
                {k === 'od' ? 'On-Duty' : k}
              </button>
            ))}
          </div>
        </div>

        {(roleMode === 'faculty' || roleMode === 'staff') && Boolean(balances.length) && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            {balances.map((b) => (
              <div key={b.id} className="bg-white border border-slate-200 rounded-2xl p-4">
                <div className="font-semibold text-slate-500">{b.leave_code} — {b.leave_name}</div>
                <div className="text-2xl font-bold text-emerald-700 mt-1">{b.available_balance}d</div>
                <div className="text-[11px] text-slate-400">Used: {b.used_days}d</div>
              </div>
            ))}
          </div>
        )}

        {tab === 'leave' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <form onSubmit={submitLeave} className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-3 text-xs">
              <h2 className="text-sm font-bold text-slate-900">Apply for Leave</h2>
              {roleMode === 'parent' && (
                <select value={selectedChildId} onChange={(e) => setSelectedChildId(e.target.value)} className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white" required>
                  {children.map((c) => <option key={c.student_id} value={c.student_id}>{c.full_name} ({c.branch_code} {c.section_code})</option>)}
                </select>
              )}
              <select value={leaveForm.leaveTypeCode} onChange={(e) => setLeaveForm((p) => ({ ...p, leaveTypeCode: e.target.value }))} className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white">
                {applicableTypes.map((lt) => <option key={lt.id} value={lt.code}>{lt.code} — {lt.name}</option>)}
              </select>
              <div className="grid grid-cols-2 gap-2">
                <input type="date" value={leaveForm.startDate} onChange={(e) => setLeaveForm((p) => ({ ...p, startDate: e.target.value }))} className="px-3 py-2 border border-slate-200 rounded-xl" required />
                <input type="date" value={leaveForm.endDate} onChange={(e) => setLeaveForm((p) => ({ ...p, endDate: e.target.value }))} className="px-3 py-2 border border-slate-200 rounded-xl" required />
              </div>
              <input value={leaveForm.emergencyContact} onChange={(e) => setLeaveForm((p) => ({ ...p, emergencyContact: e.target.value }))} placeholder="Emergency Contact Number" className="w-full px-3 py-2 border border-slate-200 rounded-xl" />
              <textarea value={leaveForm.reason} onChange={(e) => setLeaveForm((p) => ({ ...p, reason: e.target.value }))} rows={3} placeholder="Reason for leave..." className="w-full px-3 py-2 border border-slate-200 rounded-xl" required />
              <button type="submit" className="w-full py-2.5 rounded-xl bg-blue-600 text-white font-semibold">Submit Application</button>
            </form>

            <div className="lg:col-span-2 bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-2.5 text-xs">
              <h2 className="text-sm font-bold text-slate-900">Submitted Leave History ({requests.length})</h2>
              {requests.map((r) => (
                <div key={`${r.source_table}-${r.id}`} className="p-3 rounded-xl border border-slate-200 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="font-bold text-slate-900">{r.request_number} • {r.leave_type_name || r.leave_type_code || r.leave_type}</div>
                    <div className="text-slate-500">{String(r.start_date).slice(0, 10)} → {String(r.end_date).slice(0, 10)} ({r.working_days ?? r.total_days}d) • {r.reason}</div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={`px-2 py-0.5 rounded-full font-bold ${r.status === 'APPROVED' ? 'bg-emerald-50 text-emerald-700' : r.status === 'REJECTED' ? 'bg-rose-50 text-rose-700' : 'bg-amber-50 text-amber-800'}`}>{r.status}</span>
                    {r.status !== 'CANCELLED' && (
                      <button onClick={() => requestCancel(r)} className="px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 font-semibold">Cancel</button>
                    )}
                  </div>
                </div>
              ))}
              {!requests.length && <p className="text-slate-400 py-6 text-center">No leave requests found.</p>}
            </div>
          </div>
        )}

        {tab === 'permission' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <form onSubmit={submitPerm} className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-3 text-xs">
              <h2 className="text-sm font-bold text-slate-900">Request Short-Duration Permission</h2>
              <input type="date" value={permForm.permissionDate} onChange={(e) => setPermForm((p) => ({ ...p, permissionDate: e.target.value }))} className="w-full px-3 py-2 border border-slate-200 rounded-xl" required />
              <div className="grid grid-cols-2 gap-2">
                <input type="time" value={permForm.fromTime} onChange={(e) => setPermForm((p) => ({ ...p, fromTime: e.target.value }))} className="px-3 py-2 border border-slate-200 rounded-xl" required />
                <input type="time" value={permForm.toTime} onChange={(e) => setPermForm((p) => ({ ...p, toTime: e.target.value }))} className="px-3 py-2 border border-slate-200 rounded-xl" required />
              </div>
              <select value={permForm.permissionCategory} onChange={(e) => setPermForm((p) => ({ ...p, permissionCategory: e.target.value }))} className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white">
                <option value="Early Departure">Early Departure</option>
                <option value="Late Arrival">Late Arrival</option>
                <option value="Medical Appointment">Medical Appointment</option>
                <option value="Personal Permission">Short Personal Permission</option>
              </select>
              <textarea value={permForm.reason} onChange={(e) => setPermForm((p) => ({ ...p, reason: e.target.value }))} rows={2} placeholder="Reason..." className="w-full px-3 py-2 border border-slate-200 rounded-xl" required />
              <button type="submit" className="w-full py-2.5 rounded-xl bg-blue-600 text-white font-semibold">Submit Permission</button>
            </form>
            <div className="lg:col-span-2 bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-2.5 text-xs">
              <h2 className="text-sm font-bold text-slate-900">Permission Requests ({permissions.length})</h2>
              {permissions.map((p) => (
                <div key={p.id} className="p-3 rounded-xl border border-slate-200 flex justify-between">
                  <div><strong>{p.request_number}</strong> • {String(p.permission_date).slice(0, 10)} ({String(p.from_time).slice(0, 5)}–{String(p.to_time).slice(0, 5)}) • {p.reason}</div>
                  <span className="font-bold">{p.status}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === 'od' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <form onSubmit={submitOd} className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-3 text-xs">
              <h2 className="text-sm font-bold text-slate-900">Submit On-Duty (OD) Application</h2>
              <input value={odForm.eventName} onChange={(e) => setOdForm((p) => ({ ...p, eventName: e.target.value }))} placeholder="Event / Official Duty Name" className="w-full px-3 py-2 border border-slate-200 rounded-xl" required />
              <div className="grid grid-cols-2 gap-2">
                <input type="date" value={odForm.startDate} onChange={(e) => setOdForm((p) => ({ ...p, startDate: e.target.value }))} className="px-3 py-2 border border-slate-200 rounded-xl" required />
                <input type="date" value={odForm.endDate} onChange={(e) => setOdForm((p) => ({ ...p, endDate: e.target.value }))} className="px-3 py-2 border border-slate-200 rounded-xl" required />
              </div>
              <input value={odForm.location} onChange={(e) => setOdForm((p) => ({ ...p, location: e.target.value }))} placeholder="Location / Venue" className="w-full px-3 py-2 border border-slate-200 rounded-xl" />
              <textarea value={odForm.purpose} onChange={(e) => setOdForm((p) => ({ ...p, purpose: e.target.value }))} rows={2} placeholder="Official purpose..." className="w-full px-3 py-2 border border-slate-200 rounded-xl" required />
              <button type="submit" className="w-full py-2.5 rounded-xl bg-blue-600 text-white font-semibold">Submit OD Request</button>
            </form>
            <div className="lg:col-span-2 bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-2.5 text-xs">
              <h2 className="text-sm font-bold text-slate-900">On-Duty History ({odList.length})</h2>
              {odList.map((o) => (
                <div key={o.id} className="p-3 rounded-xl border border-slate-200 flex justify-between">
                  <div><strong>{o.request_number}</strong> • {o.event_name} ({String(o.start_date).slice(0, 10)})</div>
                  <span className="font-bold">{o.status}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === 'holidays' && (
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
            {holidays.filter((h) => h.is_active).map((h) => (
              <div key={h.id} className="p-3.5 rounded-xl bg-amber-50 border border-amber-200">
                <div className="font-bold text-amber-950">{h.holiday_name}</div>
                <div className="text-amber-800">{String(h.start_date).slice(0, 10)} → {String(h.end_date).slice(0, 10)} • {h.holiday_type}</div>
              </div>
            ))}
          </div>
        )}
      </div>
    </PageTransition>
  );
}
