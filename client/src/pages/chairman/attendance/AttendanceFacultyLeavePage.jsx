import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Clock, CalendarCheck, ArrowRight, CheckCircle2, XCircle, LogIn, LogOut } from 'lucide-react';
import apiClient from '../../../api/client';
import { PageTransition } from '../../../components/common/PageTransition';
import { useToast } from '../../../hooks';

export default function AttendanceFacultyLeavePage({ mode = 'faculty' }) {
  const toast = useToast();
  const [refs, setRefs] = useState({ faculty: [], branches: [], students: [] });
  const [stuOptions, setStuOptions] = useState([]);
  const [lateEarlyForm, setLateEarlyForm] = useState({
    personType: 'student',
    studentId: '',
    facultyId: '',
    attendanceDate: new Date().toISOString().slice(0, 10),
    timeValue: mode === 'early-departures' ? '14:30' : '09:20',
    scheduledTime: mode === 'early-departures' ? '16:00' : '09:00',
    reason: '',
  });
  const [facAtt, setFacAtt] = useState([]);
  const [facEvents, setFacEvents] = useState([]);
  const [facCorrections, setFacCorrections] = useState([]);
  const [stuLeaves, setStuLeaves] = useState([]);
  const [facLeaveImpact, setFacLeaveImpact] = useState([]);
  const [lateEarlyRows, setLateEarlyRows] = useState([]);
  const [facSearch, setFacSearch] = useState('');

  const [facForm, setFacForm] = useState({
    facultyId: '',
    attendanceDate: new Date().toISOString().slice(0, 10),
    status: 'Present',
    checkInTime: '08:55',
    checkOutTime: '16:15',
    remarks: '',
  });

  const [facCorrForm, setFacCorrForm] = useState({
    facultyId: '',
    attendanceDate: new Date().toISOString().slice(0, 10),
    requestedStatus: 'Present',
    requestedCheckIn: '09:00',
    requestedCheckOut: '16:30',
    reason: '',
  });

  const loadAll = useCallback(async () => {
    try {
      const rRes = await apiClient.get('/attendance/v2/reference-options');
      const rData = rRes.data?.data || rRes.data || {};
      setRefs(rData);
      if (!facForm.facultyId && rData.faculty?.[0]?.id) {
        setFacForm((p) => ({ ...p, facultyId: rData.faculty[0].id }));
        setFacCorrForm((p) => ({ ...p, facultyId: p.facultyId || rData.faculty[0].id }));
      }
      if (mode === 'faculty' || mode === 'faculty-records' || mode === 'faculty-late-arrivals') {
        const res = await apiClient.get('/attendance/v2/faculty/records', {
          params: { lateOnly: mode === 'faculty-late-arrivals' ? 'true' : undefined, search: facSearch || undefined },
        });
        const d = res.data?.data || {};
        setFacAtt(d.records || []);
        setFacEvents(d.checkEvents || []);
      } else if (mode === 'faculty-corrections') {
        const res = await apiClient.get('/attendance/v2/faculty/corrections');
        setFacCorrections(res.data?.data || []);
      } else if (mode === 'student-leaves') {
        const res = await apiClient.get('/attendance/v2/leaves');
        setStuLeaves(res.data?.data || res.data || []);
      } else if (mode === 'faculty-leaves') {
        const res = await apiClient.get('/attendance/v2/faculty-leave-impact');
        setFacLeaveImpact(res.data?.data || res.data || []);
      } else {
        const [res, stuRes] = await Promise.all([
          apiClient.get('/attendance/v2/reports', { params: { type: mode === 'early-departures' ? 'early_departure' : 'late_arrival' } }),
          apiClient.get('/attendance/v2/students').catch(() => ({ data: { data: [] } })),
        ]);
        setLateEarlyRows(res.data?.data || res.data || []);
        const slist = stuRes.data?.data || [];
        setStuOptions(slist);
        if (slist[0]?.student_id) {
          setLateEarlyForm((p) => ({ ...p, studentId: p.studentId || slist[0].student_id, facultyId: p.facultyId || rData.faculty?.[0]?.id || '' }));
        }
      }
    } catch {
      toast.error('Failed to load records');
    }
  }, [mode, facSearch]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const submitFacultyAtt = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/attendance/v2/faculty', facForm);
      toast.success('Faculty attendance recorded cleanly');
      loadAll();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to record faculty attendance');
    }
  };

  const triggerCheckEvent = async (eventType) => {
    if (!facForm.facultyId) return toast.error('Select a faculty member first');
    try {
      await apiClient.post('/attendance/v2/faculty/check-event', { facultyId: facForm.facultyId, eventType });
      toast.success(`Server-timestamped ${eventType.replace('_', '-')} recorded!`);
      loadAll();
    } catch (err) {
      toast.error(err?.response?.data?.message || `${eventType} failed`);
    }
  };

  const submitFacultyCorrection = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post(
        '/attendance/v2/faculty/corrections',
        facCorrForm,
        { headers: { 'Idempotency-Key': `fc-${Date.now()}` } }
      );
      toast.success('Faculty attendance correction submitted for review');
      setFacCorrForm((p) => ({ ...p, reason: '' }));
      loadAll();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to submit faculty correction');
    }
  };

  const decideFacultyCorrection = async (id, decision) => {
    try {
      await apiClient.post(`/attendance/v2/faculty/corrections/${id}/decision`, { decision, remarks: `${decision} via Governance` });
      toast.success(`Faculty correction ${decision.toLowerCase()}`);
      loadAll();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Decision failed');
    }
  };

  const reviewStudentLeave = async (leaveId, decision) => {
    try {
      await apiClient.post(`/attendance/v2/leaves/${leaveId}/decision`, { decision, remarks: `${decision} by administration` });
      toast.success(`Student leave application ${decision.toLowerCase()}`);
      loadAll();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Leave review failed');
    }
  };

  const submitLateEarly = async (e) => {
    e.preventDefault();
    const isEarly = mode === 'early-departures';
    try {
      await apiClient.post(isEarly ? '/attendance/v2/early-departures' : '/attendance/v2/late-arrivals', {
        studentId: lateEarlyForm.personType === 'student' ? lateEarlyForm.studentId || null : null,
        facultyId: lateEarlyForm.personType === 'faculty' ? lateEarlyForm.facultyId || null : null,
        attendanceDate: lateEarlyForm.attendanceDate,
        timeValue: lateEarlyForm.timeValue,
        scheduledTime: lateEarlyForm.scheduledTime,
        reason: lateEarlyForm.reason,
      });
      toast.success(isEarly ? 'Early departure recorded cleanly' : 'Late arrival recorded cleanly');
      setLateEarlyForm((p) => ({ ...p, reason: '' }));
      loadAll();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to save entry');
    }
  };

  const titles = {
    faculty: 'Faculty Daily Attendance & Check-In / Check-Out Console',
    'faculty-records': 'All Faculty Attendance Records & Hours Log',
    'faculty-late-arrivals': 'Faculty Late Arrivals & Shift Grace Tracking',
    'faculty-corrections': 'Faculty Attendance Corrections & Audit Workflow',
    'student-leaves': 'Student Leave Applications & Parent Requests',
    'faculty-leaves': 'Faculty Leave Integration & Affected Timetable Slots',
    'late-arrivals': 'Student Late Arrival Tracking & Grace Policy Log',
    'early-departures': 'Student Authorized Early Departure Log',
  };

  return (
    <PageTransition>
      <div className="space-y-6">
        <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-blue-600">Faculty, Leave & Punctuality</span>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 mt-0.5">{titles[mode]}</h1>
          </div>
          {mode === 'faculty-leaves' && (
            <Link to="/dashboard/chairman/timetables/substitutions" className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-xl bg-blue-600 text-white">
              Arrange Timetable Substitution <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          )}
        </div>

        {mode === 'faculty' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="space-y-4">
              <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-3 text-xs">
                <h2 className="text-sm font-bold text-slate-900">Live Check-In / Check-Out (Server Timestamp)</h2>
                <select value={facForm.facultyId} onChange={(e) => setFacForm((p) => ({ ...p, facultyId: e.target.value }))} className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white" required>
                  {refs.faculty?.map((f) => <option key={f.id} value={f.id}>{f.full_name} ({f.employee_code})</option>)}
                </select>
                <div className="grid grid-cols-2 gap-2">
                  <button type="button" onClick={() => triggerCheckEvent('CHECK_IN')} className="inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-emerald-600 text-white font-semibold"><LogIn className="w-3.5 h-3.5" /> Check In Now</button>
                  <button type="button" onClick={() => triggerCheckEvent('CHECK_OUT')} className="inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-slate-800 text-white font-semibold"><LogOut className="w-3.5 h-3.5" /> Check Out Now</button>
                </div>
              </div>

              <form onSubmit={submitFacultyAtt} className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-3">
                <h2 className="text-sm font-bold text-slate-900">Manual / Daily Entry</h2>
                <div className="grid grid-cols-2 gap-2">
                  <input type="date" value={facForm.attendanceDate} onChange={(e) => setFacForm((p) => ({ ...p, attendanceDate: e.target.value }))} className="px-3 py-2 text-xs border border-slate-200 rounded-xl" required />
                  <select value={facForm.status} onChange={(e) => setFacForm((p) => ({ ...p, status: e.target.value }))} className="px-3 py-2 text-xs border border-slate-200 rounded-xl">
                    <option value="Present">Present</option>
                    <option value="Absent">Absent</option>
                    <option value="On Leave">On Leave</option>
                    <option value="Half Day">Half Day</option>
                    <option value="Late">Late</option>
                    <option value="On Duty">On Duty</option>
                    <option value="Work From Home">Work From Home</option>
                    <option value="Holiday">Holiday</option>
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <input type="time" value={facForm.checkInTime} onChange={(e) => setFacForm((p) => ({ ...p, checkInTime: e.target.value }))} className="px-3 py-2 text-xs border border-slate-200 rounded-xl" />
                  <input type="time" value={facForm.checkOutTime} onChange={(e) => setFacForm((p) => ({ ...p, checkOutTime: e.target.value }))} className="px-3 py-2 text-xs border border-slate-200 rounded-xl" />
                </div>
                <input value={facForm.remarks} onChange={(e) => setFacForm((p) => ({ ...p, remarks: e.target.value }))} placeholder="Remarks..." className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl" />
                <button type="submit" className="w-full py-2.5 text-xs font-semibold rounded-xl bg-blue-600 text-white">Save Faculty Attendance</button>
              </form>
            </div>

            <div className="lg:col-span-2 bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs overflow-x-auto space-y-4">
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] text-slate-500 uppercase">
                    <th className="py-2 pr-3">Faculty</th>
                    <th className="py-2 pr-3">Date</th>
                    <th className="py-2 pr-3">Check In / Out</th>
                    <th className="py-2 pr-3">Hours / Late</th>
                    <th className="py-2">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {facAtt.map((r) => (
                    <tr key={r.id} className="border-b border-slate-100">
                      <td className="py-2.5 pr-3 font-semibold">{r.faculty_name} ({r.employee_code})</td>
                      <td className="py-2.5 pr-3">{String(r.attendance_date || '').slice(0, 10)}</td>
                      <td className="py-2.5 pr-3">{r.check_in_time || '—'} → {r.check_out_time || '—'}</td>
                      <td className="py-2.5 pr-3">{r.working_hours ? `${r.working_hours}h` : '—'} {r.is_late ? `• Late (${r.late_minutes}m)` : ''}</td>
                      <td className="py-2.5"><span className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${r.status === 'Present' ? 'bg-emerald-50 text-emerald-700' : r.status === 'Absent' ? 'bg-rose-50 text-rose-700' : 'bg-blue-50 text-blue-700'}`}>{r.status}</span></td>
                    </tr>
                  ))}
                  {!facAtt.length && <tr><td colSpan={5} className="py-6 text-center text-slate-400">No faculty attendance rows yet.</td></tr>}
                </tbody>
              </table>
              {Boolean(facEvents.length) && (
                <div className="pt-3 border-t border-slate-100 text-xs space-y-1.5">
                  <div className="font-bold text-slate-700">Recent Check-In / Check-Out Timestamps</div>
                  {facEvents.slice(0, 8).map((ev) => (
                    <div key={ev.id} className="flex justify-between text-slate-600">
                      <span>{ev.faculty_name} ({ev.employee_code}) — <strong>{ev.event_type}</strong> via {ev.source}</span>
                      <span>{new Date(ev.server_timestamp).toLocaleString()}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {(mode === 'faculty-records' || mode === 'faculty-late-arrivals') && (
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-4 overflow-x-auto">
            <div className="flex flex-wrap justify-between gap-2">
              <input value={facSearch} onChange={(e) => setFacSearch(e.target.value)} placeholder="Search faculty name or employee code..." className="px-3 py-2 text-xs border border-slate-200 rounded-xl min-w-[260px]" />
              <div className="text-xs text-slate-500 self-center">{facAtt.length} record(s) matched</div>
            </div>
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] text-slate-500 uppercase">
                  <th className="py-2 pr-3">Faculty / Dept</th>
                  <th className="py-2 pr-3">Date</th>
                  <th className="py-2 pr-3">Check-In → Check-Out</th>
                  <th className="py-2 pr-3">Working Hrs / Delay</th>
                  <th className="py-2">Status</th>
                </tr>
              </thead>
              <tbody>
                {facAtt.map((r) => (
                  <tr key={r.id} className="border-b border-slate-100">
                    <td className="py-2.5 pr-3 font-semibold">{r.faculty_name} ({r.employee_code}) <span className="text-slate-400">• {r.department_name}</span></td>
                    <td className="py-2.5 pr-3">{String(r.attendance_date || '').slice(0, 10)}</td>
                    <td className="py-2.5 pr-3">{r.check_in_time || '—'} → {r.check_out_time || '—'}</td>
                    <td className="py-2.5 pr-3">{r.working_hours ? `${r.working_hours}h` : '—'} {r.late_minutes > 0 ? `• +${r.late_minutes}m late` : ''}</td>
                    <td className="py-2.5 font-bold">{r.status}</td>
                  </tr>
                ))}
                {!facAtt.length && <tr><td colSpan={5} className="py-6 text-center text-slate-400">No matching faculty attendance records.</td></tr>}
              </tbody>
            </table>
          </div>
        )}

        {mode === 'faculty-corrections' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <form onSubmit={submitFacultyCorrection} className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-3 text-xs">
              <h2 className="text-sm font-bold text-slate-900">Submit Faculty Attendance Correction</h2>
              <select value={facCorrForm.facultyId} onChange={(e) => setFacCorrForm((p) => ({ ...p, facultyId: e.target.value }))} className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white" required>
                {refs.faculty?.map((f) => <option key={f.id} value={f.id}>{f.full_name} ({f.employee_code})</option>)}
              </select>
              <div className="grid grid-cols-2 gap-2">
                <input type="date" value={facCorrForm.attendanceDate} onChange={(e) => setFacCorrForm((p) => ({ ...p, attendanceDate: e.target.value }))} className="px-3 py-2 border border-slate-200 rounded-xl" required />
                <select value={facCorrForm.requestedStatus} onChange={(e) => setFacCorrForm((p) => ({ ...p, requestedStatus: e.target.value }))} className="px-3 py-2 border border-slate-200 rounded-xl">
                  <option value="Present">Present</option>
                  <option value="Late">Late</option>
                  <option value="Half Day">Half Day</option>
                  <option value="On Leave">On Leave</option>
                  <option value="On Duty">On Duty</option>
                  <option value="Work From Home">Work From Home</option>
                  <option value="Holiday">Holiday</option>
                  <option value="Absent">Absent</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input type="time" value={facCorrForm.requestedCheckIn} onChange={(e) => setFacCorrForm((p) => ({ ...p, requestedCheckIn: e.target.value }))} className="px-3 py-2 border border-slate-200 rounded-xl" />
                <input type="time" value={facCorrForm.requestedCheckOut} onChange={(e) => setFacCorrForm((p) => ({ ...p, requestedCheckOut: e.target.value }))} className="px-3 py-2 border border-slate-200 rounded-xl" />
              </div>
              <textarea value={facCorrForm.reason} onChange={(e) => setFacCorrForm((p) => ({ ...p, reason: e.target.value }))} rows={2} placeholder="Audit justification (does not auto-alter salary)..." className="w-full px-3 py-2 border border-slate-200 rounded-xl" required />
              <button type="submit" className="w-full py-2.5 rounded-xl bg-blue-600 text-white font-semibold">Submit Correction Request</button>
            </form>

            <div className="lg:col-span-2 bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] text-slate-500 uppercase">
                    <th className="py-2 pr-3">Faculty / Date</th>
                    <th className="py-2 pr-3">Change Requested</th>
                    <th className="py-2 pr-3">Reason / Payroll Safety</th>
                    <th className="py-2 pr-3">Status</th>
                    <th className="py-2">Decision</th>
                  </tr>
                </thead>
                <tbody>
                  {facCorrections.map((fc) => (
                    <tr key={fc.id} className="border-b border-slate-100">
                      <td className="py-2.5 pr-3 font-semibold">{fc.faculty_name} ({fc.employee_code}) • {String(fc.attendance_date).slice(0, 10)}</td>
                      <td className="py-2.5 pr-3">{fc.current_status || 'Unmarked'} → <strong>{fc.requested_status}</strong></td>
                      <td className="py-2.5 pr-3">{fc.reason} <div className="text-[11px] text-slate-400">{fc.payroll_impact_note}</div></td>
                      <td className="py-2.5 pr-3 font-bold">{fc.status}</td>
                      <td className="py-2.5 flex gap-1.5">
                        {fc.status === 'PENDING' && (
                          <>
                            <button onClick={() => decideFacultyCorrection(fc.id, 'APPROVED')} className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-semibold">Approve</button>
                            <button onClick={() => decideFacultyCorrection(fc.id, 'REJECTED')} className="px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 font-semibold">Reject</button>
                          </>
                        )}
                      </td>
                    </tr>
                  ))}
                  {!facCorrections.length && <tr><td colSpan={5} className="py-6 text-center text-slate-400">No faculty attendance corrections submitted.</td></tr>}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {mode === 'student-leaves' && (
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] text-slate-500 uppercase">
                  <th className="py-2 pr-3">Student</th>
                  <th className="py-2 pr-3">Leave Type & Dates</th>
                  <th className="py-2 pr-3">Reason</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2">Decision</th>
                </tr>
              </thead>
              <tbody>
                {stuLeaves.map((l) => (
                  <tr key={l.id} className="border-b border-slate-100">
                    <td className="py-2.5 pr-3 font-semibold">{l.student_name} ({l.admission_number})</td>
                    <td className="py-2.5 pr-3">{l.leave_type} • {String(l.start_date).slice(0, 10)} → {String(l.end_date).slice(0, 10)} ({l.total_days || 1}d)</td>
                    <td className="py-2.5 pr-3">{l.reason}</td>
                    <td className="py-2.5 pr-3 font-bold">{l.status}</td>
                    <td className="py-2.5 flex gap-1.5">
                      {l.status === 'PENDING' && (
                        <>
                          <button onClick={() => reviewStudentLeave(l.id, 'APPROVED')} className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-semibold">Approve</button>
                          <button onClick={() => reviewStudentLeave(l.id, 'REJECTED')} className="px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 font-semibold">Reject</button>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
                {!stuLeaves.length && <tr><td colSpan={5} className="py-6 text-center text-slate-400">No student leave applications queued.</td></tr>}
              </tbody>
            </table>
          </div>
        )}

        {mode === 'faculty-leaves' && (
          <div className="space-y-4">
            {facLeaveImpact.map((fl) => (
              <div key={fl.id} className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs text-xs space-y-2">
                <div className="flex flex-wrap justify-between items-center gap-2">
                  <div className="font-bold text-sm text-slate-900">{fl.faculty_name} ({fl.employee_code}) — {fl.leave_type_code}</div>
                  <span className="px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 font-semibold">{fl.status} • {String(fl.start_date).slice(0, 10)} → {String(fl.end_date).slice(0, 10)}</span>
                </div>
                <div className="text-slate-600">Reason: {fl.reason}</div>
                <div className="pt-2 border-t border-slate-100">
                  <span className="font-semibold text-slate-700">Affected Timetable Periods ({fl.affectedPeriods?.length || 0}):</span>
                  <div className="mt-1.5 flex flex-wrap gap-2">
                    {fl.affectedPeriods?.map((p) => (
                      <span key={p.schedule_entry_id} className={`px-2.5 py-1 rounded-lg border ${p.has_substitution ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-amber-50 border-amber-200 text-amber-900'}`}>
                        Day {p.day_of_week} • {p.period_name} • {p.section_code} ({p.subject_name}) {p.has_substitution ? '✓ Substituted' : '• Needs Sub'}
                      </span>
                    ))}
                    {!fl.affectedPeriods?.length && <span className="text-slate-400 ml-1">No scheduled classes on timetable during leave</span>}
                  </div>
                </div>
              </div>
            ))}
            {!facLeaveImpact.length && <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-xs text-slate-400">No pending or approved faculty leaves impacting the timetable.</div>}
          </div>
        )}

        {(mode === 'late-arrivals' || mode === 'early-departures') && (
          <div className="space-y-5">
            <form onSubmit={submitLateEarly} className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 text-xs items-end">
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Person Type</label>
                <select value={lateEarlyForm.personType} onChange={(e) => setLateEarlyForm((p) => ({ ...p, personType: e.target.value }))} className="w-full px-2.5 py-2 border border-slate-200 rounded-xl bg-white">
                  <option value="student">Student</option>
                  <option value="faculty">Faculty / Staff</option>
                </select>
              </div>
              <div>
                <label className="font-semibold text-slate-700 block mb-1">{lateEarlyForm.personType === 'faculty' ? 'Faculty Member' : 'Student'}</label>
                {lateEarlyForm.personType === 'faculty' ? (
                  <select value={lateEarlyForm.facultyId} onChange={(e) => setLateEarlyForm((p) => ({ ...p, facultyId: e.target.value }))} className="w-full px-2.5 py-2 border border-slate-200 rounded-xl bg-white" required>
                    {refs.faculty?.map((f) => <option key={f.id} value={f.id}>{f.full_name} ({f.employee_code})</option>)}
                  </select>
                ) : (
                  <select value={lateEarlyForm.studentId} onChange={(e) => setLateEarlyForm((p) => ({ ...p, studentId: e.target.value }))} className="w-full px-2.5 py-2 border border-slate-200 rounded-xl bg-white" required>
                    {stuOptions.map((s) => <option key={s.student_id} value={s.student_id}>{s.full_name} ({s.admission_number})</option>)}
                  </select>
                )}
              </div>
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Date</label>
                <input type="date" value={lateEarlyForm.attendanceDate} onChange={(e) => setLateEarlyForm((p) => ({ ...p, attendanceDate: e.target.value }))} className="w-full px-2.5 py-2 border border-slate-200 rounded-xl" required />
              </div>
              <div>
                <label className="font-semibold text-slate-700 block mb-1">{mode === 'early-departures' ? 'Scheduled / Actual' : 'Scheduled / Arrival'}</label>
                <div className="grid grid-cols-2 gap-1">
                  <input type="time" value={lateEarlyForm.scheduledTime} onChange={(e) => setLateEarlyForm((p) => ({ ...p, scheduledTime: e.target.value }))} className="px-1.5 py-2 border border-slate-200 rounded-xl" required />
                  <input type="time" value={lateEarlyForm.timeValue} onChange={(e) => setLateEarlyForm((p) => ({ ...p, timeValue: e.target.value }))} className="px-1.5 py-2 border border-slate-200 rounded-xl" required />
                </div>
              </div>
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Reason</label>
                <input value={lateEarlyForm.reason} onChange={(e) => setLateEarlyForm((p) => ({ ...p, reason: e.target.value }))} placeholder="Reason..." className="w-full px-2.5 py-2 border border-slate-200 rounded-xl" required />
              </div>
              <button type="submit" className="py-2 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold">
                {mode === 'early-departures' ? 'Log Early Departure' : 'Log Late Arrival'}
              </button>
            </form>

            <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] text-slate-500 uppercase">
                    <th className="py-2 pr-3">Date</th>
                    <th className="py-2 pr-3">Person</th>
                    <th className="py-2 pr-3">Time</th>
                    <th className="py-2 pr-3">Delay / Early</th>
                    <th className="py-2">Reason / Remarks</th>
                  </tr>
                </thead>
                <tbody>
                  {lateEarlyRows.map((r, i) => (
                    <tr key={i} className="border-b border-slate-100">
                      <td className="py-2 pr-3">{String(r.session_date || '').slice(0, 10)}</td>
                      <td className="py-2 pr-3 font-semibold">{r.student_name} {r.admission_number ? `(${r.admission_number})` : ''} <span className="text-[10px] uppercase text-slate-400">{r.person_type || 'student'}</span></td>
                      <td className="py-2 pr-3">{r.arrival_time || r.departure_time || 'Recorded'}</td>
                      <td className="py-2 pr-3">{r.late_minutes ? `${r.late_minutes} min late` : r.minutes_early ? `${r.minutes_early} min early` : '—'}</td>
                      <td className="py-2">{r.early_departure_reason || r.remarks || '—'}</td>
                    </tr>
                  ))}
                  {!lateEarlyRows.length && <tr><td colSpan={5} className="py-6 text-center text-slate-400">No events logged yet.</td></tr>}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </PageTransition>
  );
}
