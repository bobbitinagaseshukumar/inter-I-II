import React, { useState, useEffect, useCallback } from 'react';
import { QrCode, AlertTriangle } from 'lucide-react';
import apiClient from '../../api/client';
import { PageTransition } from '../../components/common/PageTransition';
import { useToast } from '../../hooks';

export default function PortalAttendanceViewer({ roleMode = 'student' }) {
  const toast = useToast();
  const [data, setData] = useState(null);
  const [children, setChildren] = useState([]);
  const [selectedChildId, setSelectedChildId] = useState('');
  const [calendar, setCalendar] = useState({ month: new Date().getMonth() + 1, year: new Date().getFullYear(), holidays: [], studentDays: [] });
  const [calMonth, setCalMonth] = useState(new Date().getMonth() + 1);
  const [calYear, setCalYear] = useState(new Date().getFullYear());
  const [qrInput, setQrInput] = useState('');
  const [leaveForm, setLeaveForm] = useState({ leaveType: 'Medical', startDate: '', endDate: '', reason: '' });
  const [corrForm, setCorrForm] = useState({ sessionId: '', requestedStatus: 'Present', reason: '' });

  const loadProfile = useCallback(async (targetChildId = '') => {
    try {
      let targetId = targetChildId || selectedChildId || 'me';
      if (roleMode === 'parent' && !children.length) {
        const chRes = await apiClient.get('/attendance/v2/parent/children').catch(() => ({ data: { data: [] } }));
        const wards = chRes.data?.data || [];
        setChildren(wards);
        if (wards[0]?.student_id && !targetChildId) {
          targetId = wards[0].student_id;
          setSelectedChildId(wards[0].student_id);
        }
      }
      const res = await apiClient.get(`/attendance/v2/students/${targetId || 'me'}`);
      const stuData = res.data?.data || res.data || null;
      setData(stuData);

      if (stuData?.student?.id) {
        const calRes = await apiClient.get('/attendance/v2/calendar', {
          params: { month: calMonth, year: calYear, studentId: stuData.student.id },
        }).catch(() => null);
        if (calRes?.data?.data) setCalendar(calRes.data.data);
      }
    } catch {
      setData(null);
    }
  }, [roleMode, selectedChildId, children.length, calMonth, calYear]);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  const submitQr = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/attendance/v2/qr/scan', { tokenCode: qrInput.trim() });
      toast.success('QR attendance marked Present!');
      setQrInput('');
      loadProfile();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Invalid or expired QR token');
    }
  };

  const submitLeave = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post(
        '/attendance/v2/leaves',
        { studentId: data?.student?.id, ...leaveForm },
        { headers: { 'Idempotency-Key': `slv-${Date.now()}` } }
      );
      toast.success('Leave application submitted (Pending Principal/Faculty review)');
      setLeaveForm({ leaveType: 'Medical', startDate: '', endDate: '', reason: '' });
      loadProfile();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not submit leave request');
    }
  };

  const submitCorrection = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post(
        '/attendance/v2/corrections',
        { studentId: data?.student?.id, ...corrForm },
        { headers: { 'Idempotency-Key': `scorr-${Date.now()}` } }
      );
      toast.success('Correction request queued for authorized approval');
      setCorrForm({ sessionId: '', requestedStatus: 'Present', reason: '' });
      loadProfile();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Correction request rejected');
    }
  };

  const metrics = data?.metrics || {};
  const firstDay = new Date(calYear, calMonth - 1, 1).getDay();
  const daysInMonth = new Date(calYear, calMonth, 0).getDate();
  const calCells = [];
  for (let i = 0; i < firstDay; i++) calCells.push(null);
  for (let d = 1; d <= daysInMonth; d++) calCells.push(`${calYear}-${String(calMonth).padStart(2, '0')}-${String(d).padStart(2, '0')}`);
  const dayStatusMap = new Map();
  (calendar.studentDays || []).forEach((d) => dayStatusMap.set(String(d.date).slice(0, 10), d.status));
  const holidayMap = new Map();
  (calendar.holidays || []).forEach((h) => {
    const start = String(h.start_date).slice(0, 10);
    const end = String(h.end_date || h.start_date).slice(0, 10);
    calCells.forEach((dt) => { if (dt && dt >= start && dt <= end) holidayMap.set(dt, h.holiday_name); });
  });

  return (
    <PageTransition>
      <div className="space-y-6">
        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-blue-600">
              {roleMode === 'parent' ? "Linked Child's Attendance" : 'My Personal Attendance'}
            </span>
            <h1 className="text-xl font-bold text-slate-900 mt-0.5">
              {data?.student ? `${data.student.first_name} ${data.student.last_name || ''} (${data.student.admission_number})` : 'Attendance Summary'}
            </h1>
            {data?.student && (
              <div className="text-xs text-slate-500">{data.student.branch_code} • {data.student.section_code}</div>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {roleMode === 'parent' && children.length > 1 && (
              <select
                value={selectedChildId}
                onChange={(e) => {
                  setSelectedChildId(e.target.value);
                  loadProfile(e.target.value);
                }}
                className="px-3 py-1.5 text-xs border border-slate-200 rounded-xl bg-white font-semibold"
              >
                {children.map((c) => (
                  <option key={c.student_id} value={c.student_id}>
                    {c.full_name} ({c.branch_code || ''} {c.section_code || ''})
                  </option>
                ))}
              </select>
            )}
            <div className={`px-3.5 py-2 rounded-xl text-xs font-bold ${metrics.shortageCategory === 'Safe' ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'}`}>
              {metrics.percentage ?? 100}% • {metrics.shortageCategory || 'Safe'}
            </div>
          </div>
        </div>

        {metrics.shortageCategory && metrics.shortageCategory !== 'Safe' && (
          <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-xs text-rose-900 flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 text-rose-700 flex-shrink-0 mt-0.5" />
            <div>
              <strong>Attendance Shortage Warning ({metrics.shortageCategory}):</strong> Current attendance is {metrics.percentage}% against required {metrics.requiredPercentage ?? 75}%.
              {metrics.classesNeededForMinimum > 0 && ` Attending the next ${metrics.classesNeededForMinimum} consecutive eligible class(es) will restore eligibility threshold.`}
            </div>
          </div>
        )}

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          <div className="bg-white border border-slate-200 rounded-2xl p-4"><div className="text-xs text-slate-500">Present</div><div className="text-2xl font-bold text-emerald-700 mt-1">{metrics.presentDays ?? 0}</div></div>
          <div className="bg-white border border-slate-200 rounded-2xl p-4"><div className="text-xs text-slate-500">Absent</div><div className="text-2xl font-bold text-rose-700 mt-1">{metrics.absentDays ?? 0}</div></div>
          <div className="bg-white border border-slate-200 rounded-2xl p-4"><div className="text-xs text-slate-500">Approved Leave</div><div className="text-2xl font-bold text-blue-700 mt-1">{metrics.approvedLeaveDays ?? 0}</div></div>
          <div className="bg-white border border-slate-200 rounded-2xl p-4"><div className="text-xs text-slate-500">Late Arrivals</div><div className="text-2xl font-bold text-amber-700 mt-1">{metrics.lateArrivals ?? 0}</div></div>
          <div className="bg-white border border-slate-200 rounded-2xl p-4"><div className="text-xs text-slate-500">Eligible Classes</div><div className="text-2xl font-bold text-slate-900 mt-1">{metrics.totalEligibleClasses ?? 0}</div></div>
        </div>

        {metrics.formulaExplanation && (
          <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 text-xs text-slate-700">
            <strong>Calculation Policy:</strong> {metrics.formulaExplanation}
          </div>
        )}

        {/* Monthly Attendance Calendar */}
        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-3 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-slate-900">Monthly Attendance Calendar</h2>
            <div className="flex items-center gap-2">
              <select value={calMonth} onChange={(e) => setCalMonth(Number(e.target.value))} className="px-2.5 py-1 border border-slate-200 rounded-lg bg-white">
                {['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'].map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
              </select>
              <input type="number" value={calYear} onChange={(e) => setCalYear(Number(e.target.value))} className="w-20 px-2.5 py-1 border border-slate-200 rounded-lg" />
            </div>
          </div>
          <div className="grid grid-cols-7 gap-1.5 text-center font-bold text-[10px] text-slate-500">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => <div key={d}>{d}</div>)}
          </div>
          <div className="grid grid-cols-7 gap-1.5">
            {calCells.map((dt, idx) => {
              if (!dt) return <div key={`e-${idx}`} className="h-12" />;
              const st = String(dayStatusMap.get(dt) || '').toLowerCase();
              const hol = holidayMap.get(dt);
              let cls = 'bg-slate-50 border-slate-200 text-slate-600';
              if (hol) cls = 'bg-purple-50 border-purple-200 text-purple-800';
              else if (st === 'present' || st === 'on duty') cls = 'bg-emerald-50 border-emerald-200 text-emerald-800';
              else if (st === 'absent') cls = 'bg-rose-50 border-rose-200 text-rose-800';
              else if (st.includes('leave')) cls = 'bg-blue-50 border-blue-200 text-blue-800';
              else if (st === 'late') cls = 'bg-amber-50 border-amber-200 text-amber-800';
              else if (st === 'half day') cls = 'bg-orange-50 border-orange-200 text-orange-800';
              return (
                <div key={dt} title={hol || dayStatusMap.get(dt) || 'Not Marked'} className={`h-12 p-1.5 rounded-lg border ${cls} flex flex-col justify-between text-[10px]`}>
                  <span className="font-bold">{Number(dt.slice(8, 10))}</span>
                  <span className="truncate font-semibold">{hol ? 'Holiday' : dayStatusMap.get(dt) || '—'}</span>
                </div>
              );
            })}
          </div>
        </div>

        {Boolean(data?.subjectBreakdown?.length) && (
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-3">
            <h2 className="text-sm font-bold text-slate-900">Subject-Wise Attendance Percentage</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
              {data.subjectBreakdown.map((sb) => (
                <div key={sb.subject_id || sb.subject_code} className="p-3 rounded-xl border border-slate-200 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <div className="font-bold text-slate-900">{sb.subject_name}</div>
                    <span className={`px-2 py-0.5 rounded-full font-bold ${sb.percentage >= sb.requiredPercentage ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'}`}>
                      {sb.percentage}%
                    </span>
                  </div>
                  <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                    <div className={`h-full rounded-full ${sb.percentage >= sb.requiredPercentage ? 'bg-emerald-500' : 'bg-rose-500'}`} style={{ width: `${Math.min(100, sb.percentage)}%` }} />
                  </div>
                  <div className="text-[11px] text-slate-500">{sb.attendedClasses} / {sb.totalEligibleClasses} classes held</div>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {roleMode === 'student' && (
            <form onSubmit={submitQr} className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-3 text-xs">
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5"><QrCode className="w-4 h-4 text-blue-600" /> Mark Self Attendance via Class QR Token</h2>
              <div className="flex gap-2">
                <input value={qrInput} onChange={(e) => setQrInput(e.target.value)} placeholder="Enter time-limited QR Token from faculty..." className="flex-1 px-3 py-2 border border-slate-200 rounded-xl" required />
                <button type="submit" className="px-4 py-2 rounded-xl bg-blue-600 text-white font-semibold">Verify & Mark</button>
              </div>
            </form>
          )}

          <form onSubmit={submitLeave} className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-3 text-xs">
            <h2 className="text-sm font-bold text-slate-900">Submit Leave Application</h2>
            <div className="grid grid-cols-3 gap-2">
              <select value={leaveForm.leaveType} onChange={(e) => setLeaveForm((p) => ({ ...p, leaveType: e.target.value }))} className="px-2.5 py-2 border border-slate-200 rounded-xl">
                <option value="Medical">Medical</option><option value="Personal">Personal</option><option value="Family Emergency">Family Emergency</option><option value="On Duty">On Duty</option><option value="Other">Other</option>
              </select>
              <input type="date" value={leaveForm.startDate} onChange={(e) => setLeaveForm((p) => ({ ...p, startDate: e.target.value }))} className="px-2.5 py-2 border border-slate-200 rounded-xl" required />
              <input type="date" value={leaveForm.endDate} onChange={(e) => setLeaveForm((p) => ({ ...p, endDate: e.target.value }))} className="px-2.5 py-2 border border-slate-200 rounded-xl" required />
            </div>
            <div className="flex gap-2">
              <input value={leaveForm.reason} onChange={(e) => setLeaveForm((p) => ({ ...p, reason: e.target.value }))} placeholder="Reason for leave..." className="flex-1 px-3 py-2 border border-slate-200 rounded-xl" required />
              <button type="submit" className="px-4 py-2 rounded-xl bg-slate-900 text-white font-semibold">Submit Leave</button>
            </div>
          </form>
        </div>

        {/* Leave Requests Status */}
        {Boolean(data?.leaves?.length) && (
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-2 text-xs">
            <h2 className="text-sm font-bold text-slate-900">My Leave Applications</h2>
            <div className="divide-y divide-slate-100">
              {data.leaves.map((l) => (
                <div key={l.id} className="py-2 flex flex-wrap justify-between items-center gap-2">
                  <div><strong className="uppercase">{l.leave_type}</strong> • {String(l.start_date).slice(0, 10)} → {String(l.end_date).slice(0, 10)} ({l.reason})</div>
                  <span className={`px-2 py-0.5 rounded-full font-bold uppercase text-[10px] ${String(l.status).toLowerCase() === 'approved' ? 'bg-emerald-50 text-emerald-700' : String(l.status).toLowerCase() === 'rejected' ? 'bg-rose-50 text-rose-700' : 'bg-amber-50 text-amber-700'}`}>{l.status}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Correction Request + History */}
        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-4">
          <h2 className="text-sm font-bold text-slate-900">Attendance History & Corrections</h2>
          <div className="space-y-2 max-h-72 overflow-y-auto">
            {(data?.history || []).map((h) => (
              <div key={h.id} className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl border border-slate-200 text-xs">
                <div>
                  <div className="font-bold text-slate-900">{String(h.session_date || '').slice(0, 10)} {h.session_period ? `• Period ${h.session_period}` : '• Daily'}</div>
                  <div className="text-slate-500">{h.subject_name || 'General'}</div>
                </div>
                <div className="flex items-center gap-2">
                  <span className={`px-2 py-0.5 rounded-full font-bold ${String(h.status).toLowerCase() === 'present' ? 'bg-emerald-50 text-emerald-700' : String(h.status).toLowerCase() === 'absent' ? 'bg-rose-50 text-rose-700' : 'bg-blue-50 text-blue-700'}`}>{h.status}</span>
                  {String(h.status).toLowerCase() === 'absent' && roleMode === 'student' && (
                    <button onClick={() => setCorrForm({ sessionId: h.session_id, requestedStatus: 'Present', reason: '' })} className="px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 font-semibold">
                      Request Correction
                    </button>
                  )}
                </div>
              </div>
            ))}
            {!data?.history?.length && <p className="text-xs text-slate-400 py-4 text-center">No attendance history recorded yet.</p>}
          </div>

          {corrForm.sessionId && (
            <form onSubmit={submitCorrection} className="p-4 rounded-xl bg-amber-50 border border-amber-200 flex flex-col sm:flex-row gap-2 text-xs">
              <input value={corrForm.reason} onChange={(e) => setCorrForm((p) => ({ ...p, reason: e.target.value }))} placeholder="Explain why attendance correction is requested..." className="flex-1 px-3 py-2 bg-white border border-amber-300 rounded-xl" required />
              <button type="submit" className="px-4 py-2 rounded-xl bg-amber-700 text-white font-semibold">Submit Correction Request</button>
            </form>
          )}
        </div>
      </div>
    </PageTransition>
  );
}
