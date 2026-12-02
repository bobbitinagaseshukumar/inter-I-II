import React, { useState, useEffect, useCallback } from 'react';
import { UserCheck, Shield, Clock } from 'lucide-react';
import apiClient from '../../../api/client';
import { PageTransition } from '../../../components/common/PageTransition';
import { useToast } from '../../../hooks';

export default function HostelStaffAttOutpassVisitorPage({ mode = 'outpasses' }) {
  const toast = useToast();
  const [refs, setRefs] = useState({ hostels: [] });
  const [wardens, setWardens] = useState([]);
  const [staff, setStaff] = useState([]);
  const [allocs, setAllocs] = useState([]);
  const [attendance, setAttendance] = useState([]);
  const [outpasses, setOutpasses] = useState([]);
  const [visitors, setVisitors] = useState([]);

  const [wardenForm, setWardenForm] = useState({ full_name: '', warden_role: 'warden', assigned_hostel_id: '', phone: '', email: '' });
  const [staffForm, setStaffForm] = useState({ full_name: '', staff_role: 'security', hostel_id: '', phone: '', duty_schedule: '06:00 - 14:00' });
  const [visitorForm, setVisitorForm] = useState({ hostel_id: '', student_id: '', visitor_name: '', visitor_phone: '', visitor_category: 'parent', id_type: 'Aadhaar', purpose: '' });

  const loadAll = useCallback(async () => {
    try {
      const [rfRes, wRes, sRes, alRes, atRes, opRes, vsRes] = await Promise.all([
        apiClient.get('/hostel/v2/reference-options'),
        apiClient.get('/hostel/v2/wardens'),
        apiClient.get('/hostel/v2/staff'),
        apiClient.get('/hostel/v2/allocations'),
        apiClient.get('/hostel/v2/attendance'),
        apiClient.get('/hostel/v2/outpasses'),
        apiClient.get('/hostel/v2/visitors'),
      ]);
      const rf = rfRes.data?.data || { hostels: [] };
      const activeAl = (alRes.data?.data || []).filter((x) => x.status === 'active');
      setRefs(rf);
      setWardens(wRes.data?.data || []);
      setStaff(sRes.data?.data || []);
      setAllocs(activeAl);
      setAttendance(atRes.data?.data || []);
      setOutpasses(opRes.data?.data || []);
      setVisitors(vsRes.data?.data || []);
      const firstH = rf.hostels?.[0]?.id || '';
      setWardenForm((p) => ({ ...p, assigned_hostel_id: p.assigned_hostel_id || firstH }));
      setStaffForm((p) => ({ ...p, hostel_id: p.hostel_id || firstH }));
      setVisitorForm((p) => ({ ...p, hostel_id: p.hostel_id || firstH, student_id: p.student_id || activeAl[0]?.student_id || '' }));
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Could not load hostel operations & gate data');
    }
  }, [toast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleSaveWarden = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/hostel/v2/wardens', wardenForm);
      toast?.success('Warden assigned cleanly.');
      setWardenForm((p) => ({ ...p, full_name: '', phone: '', email: '' }));
      loadAll();
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Failed to save warden');
    }
  };

  const handleSaveStaff = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/hostel/v2/staff', staffForm);
      toast?.success('Hostel staff assignment saved.');
      setStaffForm((p) => ({ ...p, full_name: '', phone: '' }));
      loadAll();
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Failed to save staff');
    }
  };

  const handleOutpassAction = async (outId, action) => {
    try {
      await apiClient.post(`/hostel/v2/outpasses/${outId}/action`, { action });
      toast?.success(`Outpass updated: ${action}`);
      loadAll();
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Outpass action failed');
    }
  };

  const handleRegisterVisitor = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/hostel/v2/visitors', visitorForm);
      toast?.success('Visitor registered cleanly.');
      setVisitorForm((p) => ({ ...p, visitor_name: '', visitor_phone: '', purpose: '' }));
      loadAll();
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Visitor registration failed');
    }
  };

  const handleVisitorEvent = async (id, action) => {
    try {
      await apiClient.post(`/hostel/v2/visitors/${id}/event`, { action });
      toast?.success(`Visitor ${action} recorded.`);
      loadAll();
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Visitor gate update failed');
    }
  };

  const markRollCallPresentAll = async () => {
    if (!allocs.length || !refs.hostels?.[0]?.id) return;
    try {
      await apiClient.post('/hostel/v2/attendance', {
        hostel_id: refs.hostels[0].id,
        session_name: 'night',
        records: allocs.map((a) => ({ student_id: a.student_id, room_id: a.room_id, attendance_status: 'present' })),
      });
      toast?.success('Night roll-call attendance recorded cleanly.');
      loadAll();
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Roll call failed');
    }
  };

  return (
    <PageTransition>
      <div className="space-y-6">
        <div className="flex flex-wrap justify-between items-center gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
              <Shield className="w-6 h-6 text-indigo-600" />
              Hostel Wardens, Roll-Call Attendance, Outpass & Visitor Gate ({mode})
            </h1>
            <p className="text-sm text-slate-600">
              Warden scopes, staff shifts, night roll-call logs, parent-consented outpasses & visitor entry/exit verification.
            </p>
          </div>
          {allocs.length > 0 && (
            <button onClick={markRollCallPresentAll} className="px-3 py-2 rounded-lg bg-indigo-600 text-white text-sm font-medium">
              Mark Night Roll-Call ({allocs.length} Residents)
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <form onSubmit={handleSaveWarden} className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3">
            <h2 className="font-semibold text-slate-900 flex items-center gap-2"><UserCheck className="w-4 h-4 text-indigo-600" /> Assign Hostel Warden</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <input required placeholder="Warden Full Name" value={wardenForm.full_name} onChange={(e) => setWardenForm({ ...wardenForm, full_name: e.target.value })} className="border rounded-lg px-3 py-2" />
              <select value={wardenForm.warden_role} onChange={(e) => setWardenForm({ ...wardenForm, warden_role: e.target.value })} className="border rounded-lg px-3 py-2">
                <option value="chief_warden">Chief Warden</option>
                <option value="warden">Warden</option>
                <option value="block_warden">Block Warden</option>
                <option value="assistant_warden">Assistant Warden</option>
              </select>
              <select value={wardenForm.assigned_hostel_id} onChange={(e) => setWardenForm({ ...wardenForm, assigned_hostel_id: e.target.value })} className="border rounded-lg px-3 py-2">
                <option value="">Select Hostel</option>
                {refs.hostels?.map((h) => <option key={h.id} value={h.id}>{h.hostel_name}</option>)}
              </select>
              <input required placeholder="Phone" value={wardenForm.phone} onChange={(e) => setWardenForm({ ...wardenForm, phone: e.target.value })} className="border rounded-lg px-3 py-2" />
            </div>
            <button type="submit" className="px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm font-medium">Assign Warden</button>
          </form>

          <form onSubmit={handleSaveStaff} className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3">
            <h2 className="font-semibold text-slate-900">Assign Security / Housekeeping / Mess Staff</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <input required placeholder="Staff Name" value={staffForm.full_name} onChange={(e) => setStaffForm({ ...staffForm, full_name: e.target.value })} className="border rounded-lg px-3 py-2" />
              <select value={staffForm.staff_role} onChange={(e) => setStaffForm({ ...staffForm, staff_role: e.target.value })} className="border rounded-lg px-3 py-2">
                <option value="security">Security Guard</option>
                <option value="housekeeping">Housekeeping</option>
                <option value="mess_staff">Mess Staff</option>
                <option value="maintenance">Maintenance</option>
              </select>
              <select value={staffForm.hostel_id} onChange={(e) => setStaffForm({ ...staffForm, hostel_id: e.target.value })} className="border rounded-lg px-3 py-2">
                <option value="">Select Hostel</option>
                {refs.hostels?.map((h) => <option key={h.id} value={h.id}>{h.hostel_name}</option>)}
              </select>
              <input required placeholder="Phone" value={staffForm.phone} onChange={(e) => setStaffForm({ ...staffForm, phone: e.target.value })} className="border rounded-lg px-3 py-2" />
            </div>
            <button type="submit" className="px-4 py-2 bg-emerald-600 text-white rounded-lg text-sm font-medium">Assign Staff</button>
          </form>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm overflow-x-auto">
          <h2 className="font-semibold text-slate-900 mb-3 flex items-center gap-2"><Clock className="w-4 h-4 text-amber-600" /> Outpass Permissions, Parent Consent & Gate Logs</h2>
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-xs uppercase text-slate-600">
              <tr>
                <th className="py-2 px-3">Pass #</th>
                <th className="py-2 px-3">Student</th>
                <th className="py-2 px-3">Type / Destination</th>
                <th className="py-2 px-3">Parent Consent</th>
                <th className="py-2 px-3">Status</th>
                <th className="py-2 px-3">Gate / Warden Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {outpasses.map((op) => (
                <tr key={op.id}>
                  <td className="py-2 px-3 font-mono text-xs">{op.outpass_number}</td>
                  <td className="py-2 px-3 font-medium">{op.student_name}</td>
                  <td className="py-2 px-3">{op.outpass_type} &rarr; {op.destination}</td>
                  <td className="py-2 px-3">{op.parent_consent_status}</td>
                  <td className="py-2 px-3"><span className="px-2 py-0.5 rounded bg-slate-100 text-xs">{op.status}</span></td>
                  <td className="py-2 px-3 flex flex-wrap gap-1">
                    {op.status === 'pending' && (
                      <>
                        <button onClick={() => handleOutpassAction(op.id, 'approved')} className="px-2 py-1 bg-emerald-600 text-white rounded text-xs">Approve</button>
                        <button onClick={() => handleOutpassAction(op.id, 'rejected')} className="px-2 py-1 bg-rose-600 text-white rounded text-xs">Reject</button>
                      </>
                    )}
                    {op.status === 'approved' && (
                      <button onClick={() => handleOutpassAction(op.id, 'gate_exit')} className="px-2 py-1 bg-indigo-600 text-white rounded text-xs">Mark Gate Exit</button>
                    )}
                    {op.status === 'exited' && (
                      <button onClick={() => handleOutpassAction(op.id, 'gate_return')} className="px-2 py-1 bg-sky-600 text-white rounded text-xs">Mark Gate Return</button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <form onSubmit={handleRegisterVisitor} className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3">
          <h2 className="font-semibold text-slate-900">Visitor Verification & Gate Check-In</h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
            <select required value={visitorForm.hostel_id} onChange={(e) => setVisitorForm({ ...visitorForm, hostel_id: e.target.value })} className="border rounded-lg px-3 py-2">
              <option value="">Hostel</option>
              {refs.hostels?.map((h) => <option key={h.id} value={h.id}>{h.hostel_name}</option>)}
            </select>
            <select required value={visitorForm.student_id} onChange={(e) => setVisitorForm({ ...visitorForm, student_id: e.target.value })} className="border rounded-lg px-3 py-2">
              <option value="">Resident Student</option>
              {allocs.map((a) => <option key={a.student_id} value={a.student_id}>{a.student_name} (Rm {a.room_number})</option>)}
            </select>
            <input required placeholder="Visitor Full Name" value={visitorForm.visitor_name} onChange={(e) => setVisitorForm({ ...visitorForm, visitor_name: e.target.value })} className="border rounded-lg px-3 py-2" />
            <input required placeholder="Visitor Phone" value={visitorForm.visitor_phone} onChange={(e) => setVisitorForm({ ...visitorForm, visitor_phone: e.target.value })} className="border rounded-lg px-3 py-2" />
            <input required placeholder="Visit Purpose" value={visitorForm.purpose} onChange={(e) => setVisitorForm({ ...visitorForm, purpose: e.target.value })} className="border rounded-lg px-3 py-2 sm:col-span-2" />
          </div>
          <button type="submit" className="px-4 py-2 bg-slate-900 text-white rounded-lg text-sm font-medium">Register Visitor Pass</button>

          <div className="overflow-x-auto pt-3">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-xs uppercase text-slate-600">
                <tr><th className="py-2 px-2">Pass</th><th className="py-2 px-2">Visitor</th><th className="py-2 px-2">Student</th><th className="py-2 px-2">Status</th><th className="py-2 px-2">Gate</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {visitors.map((v) => (
                  <tr key={v.id}>
                    <td className="py-2 px-2 font-mono text-xs">{v.visitor_pass_number}</td>
                    <td className="py-2 px-2">{v.visitor_name} ({v.visitor_phone})</td>
                    <td className="py-2 px-2">{v.student_name}</td>
                    <td className="py-2 px-2 text-xs">{v.status}</td>
                    <td className="py-2 px-2 flex gap-1">
                      {['pending', 'approved'].includes(v.status) && <button type="button" onClick={() => handleVisitorEvent(v.id, 'entry')} className="px-2 py-1 bg-emerald-600 text-white rounded text-xs">Check In</button>}
                      {v.status === 'inside' && <button type="button" onClick={() => handleVisitorEvent(v.id, 'exit')} className="px-2 py-1 bg-sky-600 text-white rounded text-xs">Check Out</button>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </form>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm overflow-x-auto">
            <h3 className="font-semibold text-slate-900 mb-2">Active Wardens ({wardens.length}) & Staff ({staff.length})</h3>
            <ul className="divide-y divide-slate-100 text-sm">
              {wardens.map((w) => <li key={w.id} className="py-2 flex justify-between"><span>{w.full_name} ({w.warden_role})</span><span className="text-slate-500 text-xs">{w.hostel_name || 'All'} · {w.phone}</span></li>)}
              {staff.map((s) => <li key={s.id} className="py-2 flex justify-between"><span>{s.full_name} ({s.staff_role})</span><span className="text-slate-500 text-xs">{s.duty_schedule}</span></li>)}
            </ul>
          </div>
          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm overflow-x-auto">
            <h3 className="font-semibold text-slate-900 mb-2">Recent Roll-Call Attendance Logs</h3>
            <ul className="divide-y divide-slate-100 text-sm">
              {attendance.slice(0, 15).map((at) => (
                <li key={at.id} className="py-2 flex justify-between">
                  <span>{at.student_name} ({at.admission_number})</span>
                  <span className="text-xs px-2 py-0.5 rounded bg-slate-100">{String(at.attendance_date).slice(0, 10)} · {at.session_name}: {at.attendance_status}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </PageTransition>
  );
}
