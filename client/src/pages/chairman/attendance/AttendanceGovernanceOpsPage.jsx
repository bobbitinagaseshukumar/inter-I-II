import React, { useState, useEffect, useCallback } from 'react';
import { Bell, RefreshCw, Download, Printer, ShieldCheck, Calendar } from 'lucide-react';
import apiClient from '../../../api/client';
import { PageTransition } from '../../../components/common/PageTransition';
import { useToast } from '../../../hooks';

export default function AttendanceGovernanceOpsPage({ mode = 'corrections' }) {
  const toast = useToast();
  const [refs, setRefs] = useState({ academicYears: [], sections: [], faculty: [], policy: {}, settings: {} });
  const [corrections, setCorrections] = useState([]);
  const [approvals, setApprovals] = useState({ pendingSessions: [], pendingLeaves: [], pendingCorrections: [] });
  const [alerts, setAlerts] = useState([]);
  const [calendar, setCalendar] = useState({ month: new Date().getMonth() + 1, year: new Date().getFullYear(), holidays: [], studentDays: [], facultyDays: [] });
  const [calFilter, setCalFilter] = useState({
    month: new Date().getMonth() + 1,
    year: new Date().getFullYear(),
    academicYearId: '',
    sectionId: '',
    facultyId: '',
    view: 'student',
  });
  const [reportType, setReportType] = useState('daily_student');
  const [reportRows, setReportRows] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [expandedAuditId, setExpandedAuditId] = useState(null);
  const [policyForm, setPolicyForm] = useState({});
  const [settingsForm, setSettingsForm] = useState({});

  const loadData = useCallback(async () => {
    try {
      const rRes = await apiClient.get('/attendance/v2/reference-options');
      const rData = rRes.data?.data || rRes.data || {};
      setRefs(rData);
      setPolicyForm(rData.policy || {});
      setSettingsForm(rData.settings || {});

      if (mode === 'corrections') {
        const res = await apiClient.get('/attendance/v2/corrections');
        setCorrections(res.data?.data || res.data || []);
      } else if (mode === 'approvals') {
        const res = await apiClient.get('/attendance/v2/approvals');
        setApprovals(res.data?.data || res.data || { pendingSessions: [], pendingLeaves: [], pendingCorrections: [] });
      } else if (mode === 'notifications') {
        const res = await apiClient.get('/attendance/v2/alerts');
        setAlerts(res.data?.data || res.data || []);
      } else if (mode === 'calendar') {
        const res = await apiClient.get('/attendance/v2/calendar', {
          params: {
            month: calFilter.month,
            year: calFilter.year,
            academicYearId: calFilter.academicYearId || undefined,
            sectionId: calFilter.sectionId || undefined,
            facultyId: calFilter.view === 'faculty' ? calFilter.facultyId || rData.faculty?.[0]?.id || undefined : undefined,
          },
        });
        setCalendar(res.data?.data || res.data || { holidays: [], studentDays: [], facultyDays: [] });
      } else if (mode === 'reports') {
        const res = await apiClient.get('/attendance/v2/reports', { params: { type: reportType } });
        setReportRows(res.data?.data || res.data || []);
      } else if (mode === 'activity') {
        const res = await apiClient.get('/attendance/v2/audit-logs');
        setAuditLogs(res.data?.data || res.data || []);
      }
    } catch {
      toast.error('Failed to load attendance governance records');
    }
  }, [mode, reportType, calFilter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const decideCorrection = async (id, decision) => {
    try {
      await apiClient.post(`/attendance/v2/corrections/${id}/decision`, { decision, remarks: `${decision} after verification` });
      toast.success(`Correction ${decision.toLowerCase()} cleanly`);
      loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Action failed');
    }
  };

  const decideSession = async (id, decision) => {
    try {
      await apiClient.post(`/attendance/v2/approvals/sessions/${id}`, { decision, remarks: `${decision} via Queue` });
      toast.success(`Session ${decision.toLowerCase()}`);
      loadData();
    } catch {
      toast.error('Session approval failed');
    }
  };

  const lockOrReopenSession = async (sessionId, action) => {
    let reason = 'Session locked after verification';
    if (action === 'REOPEN') {
      reason = window.prompt('Enter mandatory audit reason to reopen locked attendance session:');
      if (!reason || reason.trim().length < 3) return toast.error('Reopening requires a valid audit reason');
    }
    try {
      await apiClient.post(`/attendance/v2/sessions/${sessionId}/lock`, { action, reason });
      toast.success(action === 'LOCK' ? 'Attendance session locked cleanly' : 'Attendance session reopened with audit log');
      loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to update session lock state');
    }
  };

  const retryAlert = async (alertId) => {
    try {
      await apiClient.post(`/attendance/v2/alerts/${alertId}/retry`);
      toast.success('Notification retry triggered');
      loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Retry failed');
    }
  };

  const savePolicySettings = async (e) => {
    e.preventDefault();
    try {
      await apiClient.put('/attendance/v2/policy-settings', {
        minimumPercentage: Number(policyForm.minimum_percentage ?? 75),
        warningPercentage: Number(policyForm.warning_percentage ?? 80),
        criticalPercentage: Number(policyForm.critical_percentage ?? 65),
        countApprovedLeavesAsPresent: Boolean(policyForm.count_approved_leaves_as_present),
        excludeApprovedLeaveFromDenominator: Boolean(policyForm.exclude_approved_leave_from_denominator),
        lateGraceMinutes: Number(policyForm.late_grace_minutes ?? 15),
        earlyDepartureGraceMinutes: Number(policyForm.early_departure_grace_minutes ?? 15),
        requireDailyApproval: Boolean(policyForm.require_daily_approval),
        autoAbsentAlert: Boolean(policyForm.auto_absent_alert),
        defaultMethod: settingsForm.default_method || 'manual',
        enableQrAttendance: Boolean(settingsForm.enable_qr_attendance),
        enableBiometricInterface: Boolean(settingsForm.enable_biometric_interface),
        allowStudentCorrectionRequest: Boolean(settingsForm.allow_student_correction_request),
        allowParentLeaveRequest: Boolean(settingsForm.allow_parent_leave_request),
        subjectMinimumPercentage: Number(policyForm.subject_minimum_percentage ?? 75),
        halfDayCredit: Number(policyForm.half_day_credit ?? 0.5),
        facultyShiftStart: String(settingsForm.faculty_shift_start || '09:00').slice(0, 5),
        facultyShiftEnd: String(settingsForm.faculty_shift_end || '16:30').slice(0, 5),
        submissionDeadlineTime: String(settingsForm.submission_deadline_time || '11:30').slice(0, 5),
        autoLockAfterHours: Number(settingsForm.auto_lock_after_hours ?? 24),
        countOdAsPresent: Boolean(policyForm.count_od_as_present ?? true),
        countMedicalLeaveAsPresent: Boolean(policyForm.count_medical_leave_as_present ?? true),
        qrTokenTtlSeconds: Number(policyForm.qr_token_ttl_seconds ?? 180),
        calculationMethod: policyForm.calculation_method || 'hybrid',
        notifyOnAbsent: Boolean(settingsForm.notify_on_absent ?? true),
        notifyOnLate: Boolean(settingsForm.notify_on_late ?? true),
        notifyOnLeaveDecision: Boolean(settingsForm.notify_on_leave_decision ?? true),
        notifyOnCorrectionDecision: Boolean(settingsForm.notify_on_correction_decision ?? true),
        notifyOnShortage: Boolean(settingsForm.notify_on_shortage ?? true),
        notifyChannelInApp: Boolean(settingsForm.notify_channel_in_app ?? true),
        notifyChannelEmail: Boolean(settingsForm.notify_channel_email ?? true),
        notifyChannelSms: Boolean(settingsForm.notify_channel_sms ?? false),
        notifyChannelWhatsapp: Boolean(settingsForm.notify_channel_whatsapp ?? false),
      });
      toast.success('Attendance policy & settings saved');
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to save policy');
    }
  };

  const exportCsv = () => {
    if (!reportRows.length) return toast.error('No records to export');
    const cols = Object.keys(reportRows[0]);
    const safeCell = (v) => {
      const s = String(v ?? '');
      const clean = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
      return `"${clean.replace(/"/g, '""')}"`;
    };
    const lines = [cols.join(','), ...reportRows.map((r) => cols.map((c) => safeCell(r[c])).join(','))];
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `attendance_report_${reportType}.csv`;
    a.click();
  };

  const renderCalendarGrid = () => {
    const yr = Number(calendar.year || calFilter.year);
    const mo = Number(calendar.month || calFilter.month);
    const firstDay = new Date(yr, mo - 1, 1).getDay();
    const daysInMonth = new Date(yr, mo, 0).getDate();
    const cells = [];
    for (let i = 0; i < firstDay; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) cells.push(`${yr}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`);

    const holMap = new Map();
    (calendar.holidays || []).forEach((h) => {
      const start = String(h.start_date).slice(0, 10);
      const end = String(h.end_date || h.start_date).slice(0, 10);
      cells.forEach((dt) => { if (dt && dt >= start && dt <= end) holMap.set(dt, h); });
    });
    const stuMap = new Map((calendar.studentDays || []).map((d) => [String(d.date).slice(0, 10), d]));
    const facMap = new Map((calendar.facultyDays || []).map((d) => [String(d.date).slice(0, 10), d]));

    return (
      <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-4 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex rounded-xl border border-slate-200 p-1 bg-slate-50">
            <button onClick={() => setCalFilter((p) => ({ ...p, view: 'student' }))} className={`px-3 py-1 rounded-lg font-semibold ${calFilter.view === 'student' ? 'bg-white shadow-2xs text-blue-700' : 'text-slate-600'}`}>Student Calendar</button>
            <button onClick={() => setCalFilter((p) => ({ ...p, view: 'faculty', facultyId: p.facultyId || refs.faculty?.[0]?.id || '' }))} className={`px-3 py-1 rounded-lg font-semibold ${calFilter.view === 'faculty' ? 'bg-white shadow-2xs text-blue-700' : 'text-slate-600'}`}>Faculty Calendar</button>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select value={calFilter.month} onChange={(e) => setCalFilter((p) => ({ ...p, month: Number(e.target.value) }))} className="px-2.5 py-1.5 border border-slate-200 rounded-xl bg-white">
              {['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'].map((m, idx) => <option key={m} value={idx + 1}>{m}</option>)}
            </select>
            <input type="number" value={calFilter.year} onChange={(e) => setCalFilter((p) => ({ ...p, year: Number(e.target.value) }))} className="w-20 px-2.5 py-1.5 border border-slate-200 rounded-xl" />
            {calFilter.view === 'student' ? (
              <>
                <select value={calFilter.academicYearId} onChange={(e) => setCalFilter((p) => ({ ...p, academicYearId: e.target.value }))} className="px-2.5 py-1.5 border border-slate-200 rounded-xl bg-white">
                  <option value="">All Academic Years</option>
                  {refs.academicYears?.map((y) => <option key={y.id} value={y.id}>{y.name}</option>)}
                </select>
                <select value={calFilter.sectionId} onChange={(e) => setCalFilter((p) => ({ ...p, sectionId: e.target.value }))} className="px-2.5 py-1.5 border border-slate-200 rounded-xl bg-white">
                  <option value="">All Sections</option>
                  {refs.sections?.map((s) => <option key={s.id} value={s.id}>{s.code || s.name}</option>)}
                </select>
              </>
            ) : (
              <select value={calFilter.facultyId} onChange={(e) => setCalFilter((p) => ({ ...p, facultyId: e.target.value }))} className="px-2.5 py-1.5 border border-slate-200 rounded-xl bg-white">
                {refs.faculty?.map((f) => <option key={f.id} value={f.id}>{f.full_name} ({f.employee_code})</option>)}
              </select>
            )}
          </div>
        </div>

        <div className="flex flex-wrap gap-3 text-[11px] font-semibold">
          <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-emerald-500" /> Present</span>
          <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-rose-500" /> Absent</span>
          <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-blue-500" /> Approved Leave</span>
          <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-amber-500" /> Late</span>
          <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-orange-400" /> Half Day</span>
          <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-purple-400" /> Holiday</span>
          <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-slate-300" /> Not Marked</span>
        </div>

        <div className="grid grid-cols-7 gap-2 text-center font-bold text-[11px] text-slate-500">
          {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => <div key={d}>{d}</div>)}
        </div>
        <div className="grid grid-cols-7 gap-2">
          {cells.map((dt, idx) => {
            if (!dt) return <div key={`empty-${idx}`} className="h-20 rounded-xl bg-slate-50/40" />;
            const hol = holMap.get(dt);
            const stu = stuMap.get(dt);
            const fac = facMap.get(dt);
            const dayNum = Number(dt.slice(8, 10));
            let bg = 'bg-slate-50 border-slate-200';
            if (hol) bg = 'bg-purple-50 border-purple-200';
            else if (calFilter.view === 'faculty' && fac) {
              const st = String(fac.status).toLowerCase();
              bg = st === 'present' ? 'bg-emerald-50 border-emerald-200' : st === 'absent' ? 'bg-rose-50 border-rose-200' : st === 'late' ? 'bg-amber-50 border-amber-200' : st.includes('leave') ? 'bg-blue-50 border-blue-200' : 'bg-orange-50 border-orange-200';
            } else if (calFilter.view === 'student' && stu) {
              bg = (stu.present_count || 0) >= (stu.absent_count || 0) ? 'bg-emerald-50 border-emerald-200' : 'bg-rose-50 border-rose-200';
            }

            return (
              <div key={dt} className={`min-h-[82px] p-2 rounded-xl border ${bg} flex flex-col justify-between`}>
                <div className="font-bold text-slate-800">{dayNum}</div>
                <div className="text-[10px] leading-tight">
                  {hol && <div className="font-bold text-purple-800 truncate">{hol.holiday_name}</div>}
                  {calFilter.view === 'faculty' && fac && (
                    <div className="font-semibold text-slate-700">{fac.status}{fac.check_in_time ? ` (${String(fac.check_in_time).slice(0, 5)})` : ''}</div>
                  )}
                  {calFilter.view === 'student' && stu && (
                    <div className="space-y-0.5 text-slate-700">
                      <div className="text-emerald-700 font-semibold">{stu.present_count ?? 0} P</div>
                      <div className="text-rose-700 font-semibold">{stu.absent_count ?? 0} A • {stu.leave_count ?? 0} L</div>
                    </div>
                  )}
                  {!hol && !stu && calFilter.view === 'student' && <div className="text-slate-400">Not marked</div>}
                  {!hol && !fac && calFilter.view === 'faculty' && <div className="text-slate-400">Not marked</div>}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  const titles = {
    corrections: 'Attendance Correction Request Review Queue',
    approvals: 'Unified Attendance Session, Leave & Correction Approvals',
    calendar: 'Monthly Attendance Calendar & Holiday Synchronization',
    notifications: 'Attendance Alert Dispatch & Failed Delivery Retry',
    reports: '18-Type Official Attendance Reports & Export',
    settings: 'Institutional Attendance Policy, Grace & QR/Biometric Settings',
    activity: 'Immutable Attendance Modification Audit Trail',
  };

  return (
    <PageTransition>
      <div className="space-y-6">
        <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-2xs">
          <span className="text-[11px] font-bold uppercase tracking-wider text-blue-600">Attendance Governance</span>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 mt-0.5">{titles[mode]}</h1>
        </div>

        {mode === 'corrections' && (
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] text-slate-500 uppercase">
                  <th className="py-2 pr-3">Student</th>
                  <th className="py-2 pr-3">Date / Section</th>
                  <th className="py-2 pr-3">Change Requested</th>
                  <th className="py-2 pr-3">Reason</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2">Decision</th>
                </tr>
              </thead>
              <tbody>
                {corrections.map((c) => (
                  <tr key={c.id} className="border-b border-slate-100">
                    <td className="py-2.5 pr-3 font-semibold">{c.student_name} ({c.admission_number})</td>
                    <td className="py-2.5 pr-3">{String(c.session_date || '').slice(0, 10)} • {c.section_code}</td>
                    <td className="py-2.5 pr-3 font-bold">{c.previous_status} → {c.requested_status}</td>
                    <td className="py-2.5 pr-3">{c.reason}</td>
                    <td className="py-2.5 pr-3">{c.status}</td>
                    <td className="py-2.5 flex gap-1.5">
                      {c.status === 'PENDING' && (
                        <>
                          <button onClick={() => decideCorrection(c.id, 'APPROVED')} className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-semibold">Approve & Apply</button>
                          <button onClick={() => decideCorrection(c.id, 'REJECTED')} className="px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 font-semibold">Reject</button>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
                {!corrections.length && <tr><td colSpan={6} className="py-6 text-center text-slate-400">No attendance correction requests submitted.</td></tr>}
              </tbody>
            </table>
          </div>
        )}

        {mode === 'approvals' && (
          <div className="space-y-4">
            <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs text-xs space-y-2">
              <h2 className="text-sm font-bold text-slate-900">Pending Attendance Sessions ({approvals.pendingSessions?.length || 0})</h2>
              {approvals.pendingSessions?.map((s) => (
                <div key={s.id} className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl border border-slate-200">
                  <div><strong>{s.branch_code} {s.section_code}</strong> • {String(s.session_date).slice(0, 10)} • {s.subject_name || 'Daily Roll Call'}</div>
                  <div className="flex gap-1.5">
                    <button onClick={() => decideSession(s.id, 'APPROVED')} className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-semibold">Approve</button>
                    <button onClick={() => decideSession(s.id, 'RETURNED')} className="px-2.5 py-1 rounded-lg bg-amber-50 text-amber-800 font-semibold">Return for Correction</button>
                  </div>
                </div>
              ))}
              {!approvals.pendingSessions?.length && <p className="text-slate-400">No sessions pending approval.</p>}
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs text-xs space-y-2">
              <h2 className="text-sm font-bold text-slate-900">Recent Attendance Sessions — Locking & Authorized Reopening ({approvals.recentSessions?.length || 0})</h2>
              <div className="space-y-2 max-h-96 overflow-y-auto">
                {(approvals.recentSessions || []).map((s) => (
                  <div key={s.id} className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl border border-slate-200">
                    <div>
                      <strong>{s.branch_code} {s.section_code}</strong> • {String(s.session_date).slice(0, 10)} {s.session_period ? `• P${s.session_period}` : '• Daily'} • {s.subject_name || 'Daily Roll Call'} ({s.marked_count} marks)
                      {s.is_cancelled_class && <span className="ml-2 px-2 py-0.5 rounded bg-amber-100 text-amber-800 font-semibold">Cancelled Class</span>}
                      {s.reopen_reason && <div className="text-[11px] text-slate-500">Last Reopen Reason: {s.reopen_reason}</div>}
                    </div>
                    <div className="flex items-center gap-2">
                      <span className={`px-2 py-0.5 rounded-full font-bold ${s.is_locked ? 'bg-rose-50 text-rose-700' : 'bg-emerald-50 text-emerald-700'}`}>
                        {s.is_locked ? 'LOCKED' : 'OPEN'}
                      </span>
                      {s.is_locked ? (
                        <button onClick={() => lockOrReopenSession(s.id, 'REOPEN')} className="px-2.5 py-1 rounded-lg bg-amber-600 text-white font-semibold">Reopen (With Reason)</button>
                      ) : (
                        <button onClick={() => lockOrReopenSession(s.id, 'LOCK')} className="px-2.5 py-1 rounded-lg bg-slate-800 text-white font-semibold">Lock Session</button>
                      )}
                    </div>
                  </div>
                ))}
                {!approvals.recentSessions?.length && <p className="text-slate-400">No attendance sessions recorded yet.</p>}
              </div>
            </div>
          </div>
        )}

        {mode === 'calendar' && renderCalendarGrid()}

        {mode === 'notifications' && (
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] text-slate-500 uppercase">
                  <th className="py-2 pr-3">Alert Type / Student</th>
                  <th className="py-2 pr-3">Recipient</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2 pr-3">Retries</th>
                  <th className="py-2">Action</th>
                </tr>
              </thead>
              <tbody>
                {alerts.map((a) => (
                  <tr key={a.id} className="border-b border-slate-100">
                    <td className="py-2 pr-3 font-semibold">{a.alert_type} • {a.student_name || '—'}</td>
                    <td className="py-2 pr-3">{a.recipient_email || a.recipient_role}</td>
                    <td className="py-2 pr-3 font-bold">{a.delivery_status}</td>
                    <td className="py-2 pr-3">{a.retry_count}</td>
                    <td className="py-2">
                      {a.delivery_status === 'FAILED' && a.recipient_email && (
                        <button onClick={() => retryAlert(a.id)} className="px-2.5 py-1 rounded-lg bg-blue-600 text-white font-semibold">Retry Send</button>
                      )}
                    </td>
                  </tr>
                ))}
                {!alerts.length && <tr><td colSpan={5} className="py-6 text-center text-slate-400">No automated absence or shortage alerts triggered yet.</td></tr>}
              </tbody>
            </table>
          </div>
        )}

        {mode === 'reports' && (
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <select value={reportType} onChange={(e) => setReportType(e.target.value)} className="px-3 py-2 text-xs border border-slate-200 rounded-xl bg-white">
                <optgroup label="Student Attendance Reports">
                  <option value="daily_student">1. Daily Attendance Report</option>
                  <option value="monthly_student">2. Monthly Student Attendance</option>
                  <option value="branch_wise">3. Branch-wise Attendance</option>
                  <option value="section_wise">4. Section-wise Attendance</option>
                  <option value="subject_wise">5. Subject-wise & Period Attendance</option>
                  <option value="semester_wise">6. Semester / Year-wise Attendance</option>
                  <option value="individual_student">7. Individual Student Attendance</option>
                  <option value="shortage">8. Attendance Shortage Report</option>
                  <option value="absentee">9. Daily Absentee Report</option>
                  <option value="late_arrival">10. Late Arrival Report</option>
                  <option value="leaves">11. Student Leave Report</option>
                  <option value="correction_history">12. Attendance Correction Report</option>
                  <option value="early_departure">13. Early Departure Report</option>
                  <option value="consecutive_absence">14. Consecutive Absence Alert Report</option>
                  <option value="not_marked">15. Attendance Not Marked Today</option>
                </optgroup>
                <optgroup label="Faculty Attendance Reports">
                  <option value="daily_faculty">16. Daily Faculty Attendance</option>
                  <option value="monthly_faculty">17. Monthly Faculty Attendance</option>
                  <option value="department_faculty">18. Department-wise Faculty Attendance</option>
                  <option value="individual_faculty">19. Individual Faculty Attendance</option>
                  <option value="faculty_late">20. Faculty Late Arrival Report</option>
                  <option value="faculty_early_departure">21. Faculty Early Departure Report</option>
                  <option value="faculty_leaves">22. Faculty Leave Report</option>
                  <option value="working_hours">23. Faculty Working Hours Report</option>
                </optgroup>
                <optgroup label="Governance & Hardware">
                  <option value="approval_report">24. Attendance Approval Report</option>
                  <option value="biometric_sync">25. Biometric Sync Health Log</option>
                </optgroup>
              </select>
              <div className="flex gap-2">
                <button onClick={() => window.print()} className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold border border-slate-200 rounded-xl"><Printer className="w-3.5 h-3.5" /> Print</button>
                <button onClick={exportCsv} className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold bg-blue-600 text-white rounded-xl"><Download className="w-3.5 h-3.5" /> Export Excel/CSV</button>
              </div>
            </div>
            <div className="overflow-x-auto">
              {reportRows.length > 0 ? (
                <table className="w-full text-xs text-left">
                  <thead>
                    <tr className="border-b border-slate-200 text-[11px] text-slate-500 uppercase">
                      {Object.keys(reportRows[0]).slice(0, 7).map((k) => <th key={k} className="py-2 pr-3">{k.replace(/_/g, ' ')}</th>)}
                    </tr>
                  </thead>
                  <tbody>
                    {reportRows.slice(0, 50).map((row, i) => (
                      <tr key={i} className="border-b border-slate-100">
                        {Object.keys(reportRows[0]).slice(0, 7).map((k) => <td key={k} className="py-2 pr-3">{String(row[k] ?? '—').slice(0, 60)}</td>)}
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : <p className="text-xs text-slate-400 py-6 text-center">No records matched for this report.</p>}
            </div>
          </div>
        )}

        {mode === 'settings' && (
          <form onSubmit={savePolicySettings} className="bg-white border border-slate-200 rounded-2xl p-6 shadow-2xs max-w-2xl space-y-4 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="font-semibold text-slate-700">Required Minimum %</label>
                <input type="number" step="0.5" value={policyForm.minimum_percentage ?? 75} onChange={(e) => setPolicyForm((p) => ({ ...p, minimum_percentage: e.target.value }))} className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl" />
              </div>
              <div>
                <label className="font-semibold text-slate-700">Warning Threshold %</label>
                <input type="number" step="0.5" value={policyForm.warning_percentage ?? 80} onChange={(e) => setPolicyForm((p) => ({ ...p, warning_percentage: e.target.value }))} className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl" />
              </div>
              <div>
                <label className="font-semibold text-slate-700">Critical Threshold %</label>
                <input type="number" step="0.5" value={policyForm.critical_percentage ?? 65} onChange={(e) => setPolicyForm((p) => ({ ...p, critical_percentage: e.target.value }))} className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl" />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="font-semibold text-slate-700">Late Arrival Grace (Mins)</label>
                <input type="number" value={policyForm.late_grace_minutes ?? 15} onChange={(e) => setPolicyForm((p) => ({ ...p, late_grace_minutes: e.target.value }))} className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl" />
              </div>
              <div>
                <label className="font-semibold text-slate-700">Early Departure Grace (Mins)</label>
                <input type="number" value={policyForm.early_departure_grace_minutes ?? 15} onChange={(e) => setPolicyForm((p) => ({ ...p, early_departure_grace_minutes: e.target.value }))} className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl" />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="font-semibold text-slate-700">Subject Minimum %</label>
                <input type="number" step="0.5" value={policyForm.subject_minimum_percentage ?? 75} onChange={(e) => setPolicyForm((p) => ({ ...p, subject_minimum_percentage: e.target.value }))} className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl" />
              </div>
              <div>
                <label className="font-semibold text-slate-700">Faculty Shift Start / End</label>
                <div className="grid grid-cols-2 gap-1.5 mt-1">
                  <input type="time" value={String(settingsForm.faculty_shift_start || '09:00').slice(0, 5)} onChange={(e) => setSettingsForm((p) => ({ ...p, faculty_shift_start: e.target.value }))} className="px-2 py-2 border border-slate-200 rounded-xl" />
                  <input type="time" value={String(settingsForm.faculty_shift_end || '16:30').slice(0, 5)} onChange={(e) => setSettingsForm((p) => ({ ...p, faculty_shift_end: e.target.value }))} className="px-2 py-2 border border-slate-200 rounded-xl" />
                </div>
              </div>
              <div>
                <label className="font-semibold text-slate-700">Submission Deadline / Auto-Lock (hrs)</label>
                <div className="grid grid-cols-2 gap-1.5 mt-1">
                  <input type="time" value={String(settingsForm.submission_deadline_time || '11:30').slice(0, 5)} onChange={(e) => setSettingsForm((p) => ({ ...p, submission_deadline_time: e.target.value }))} className="px-2 py-2 border border-slate-200 rounded-xl" />
                  <input type="number" value={settingsForm.auto_lock_after_hours ?? 24} onChange={(e) => setSettingsForm((p) => ({ ...p, auto_lock_after_hours: e.target.value }))} className="px-2 py-2 border border-slate-200 rounded-xl" />
                </div>
              </div>
            </div>
            <label className="flex items-center gap-2"><input type="checkbox" checked={Boolean(policyForm.count_approved_leaves_as_present)} onChange={(e) => setPolicyForm((p) => ({ ...p, count_approved_leaves_as_present: e.target.checked }))} /> Count approved leaves as attended</label>
            <label className="flex items-center gap-2"><input type="checkbox" checked={Boolean(policyForm.count_od_as_present ?? true)} onChange={(e) => setPolicyForm((p) => ({ ...p, count_od_as_present: e.target.checked }))} /> Count On Duty (OD) as attended</label>
            <label className="flex items-center gap-2"><input type="checkbox" checked={Boolean(policyForm.count_medical_leave_as_present ?? true)} onChange={(e) => setPolicyForm((p) => ({ ...p, count_medical_leave_as_present: e.target.checked }))} /> Count Medical Leave as attended</label>
            <label className="flex items-center gap-2"><input type="checkbox" checked={Boolean(policyForm.exclude_approved_leave_from_denominator)} onChange={(e) => setPolicyForm((p) => ({ ...p, exclude_approved_leave_from_denominator: e.target.checked }))} /> Exclude approved leave days from denominator</label>
            <div className="pt-3 border-t border-slate-200 space-y-2">
              <div className="font-bold text-slate-800">Notification Triggers & Channels</div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <label className="flex items-center gap-2"><input type="checkbox" checked={Boolean(settingsForm.notify_on_absent ?? true)} onChange={(e) => setSettingsForm((p) => ({ ...p, notify_on_absent: e.target.checked }))} /> Alert on Absent</label>
                <label className="flex items-center gap-2"><input type="checkbox" checked={Boolean(settingsForm.notify_on_late ?? true)} onChange={(e) => setSettingsForm((p) => ({ ...p, notify_on_late: e.target.checked }))} /> Alert on Late Arrival</label>
                <label className="flex items-center gap-2"><input type="checkbox" checked={Boolean(settingsForm.notify_on_leave_decision ?? true)} onChange={(e) => setSettingsForm((p) => ({ ...p, notify_on_leave_decision: e.target.checked }))} /> Alert on Leave Decision</label>
                <label className="flex items-center gap-2"><input type="checkbox" checked={Boolean(settingsForm.notify_on_shortage ?? true)} onChange={(e) => setSettingsForm((p) => ({ ...p, notify_on_shortage: e.target.checked }))} /> Alert on Attendance Shortage</label>
                <label className="flex items-center gap-2"><input type="checkbox" checked={Boolean(settingsForm.notify_channel_in_app ?? true)} onChange={(e) => setSettingsForm((p) => ({ ...p, notify_channel_in_app: e.target.checked }))} /> Channel: In-App</label>
                <label className="flex items-center gap-2"><input type="checkbox" checked={Boolean(settingsForm.notify_channel_email ?? true)} onChange={(e) => setSettingsForm((p) => ({ ...p, notify_channel_email: e.target.checked }))} /> Channel: Email (Brevo)</label>
                <label className="flex items-center gap-2"><input type="checkbox" checked={Boolean(settingsForm.notify_channel_sms ?? false)} onChange={(e) => setSettingsForm((p) => ({ ...p, notify_channel_sms: e.target.checked }))} /> Channel: SMS (Provider Required)</label>
                <label className="flex items-center gap-2"><input type="checkbox" checked={Boolean(settingsForm.notify_channel_whatsapp ?? false)} onChange={(e) => setSettingsForm((p) => ({ ...p, notify_channel_whatsapp: e.target.checked }))} /> Channel: WhatsApp (Provider Required)</label>
              </div>
            </div>
            <label className="flex items-center gap-2"><input type="checkbox" checked={Boolean(policyForm.auto_absent_alert)} onChange={(e) => setPolicyForm((p) => ({ ...p, auto_absent_alert: e.target.checked }))} /> Enable automated absence & late notifications</label>
            <label className="flex items-center gap-2"><input type="checkbox" checked={Boolean(settingsForm.enable_qr_attendance)} onChange={(e) => setSettingsForm((p) => ({ ...p, enable_qr_attendance: e.target.checked }))} /> Enable time-limited dynamic QR self-check-in tokens</label>
            <label className="flex items-center gap-2"><input type="checkbox" checked={Boolean(settingsForm.enable_biometric_interface)} onChange={(e) => setSettingsForm((p) => ({ ...p, enable_biometric_interface: e.target.checked }))} /> Enable standardized biometric integration push gateway</label>
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-slate-600">Biometric Hardware Interface: <strong>Ready (No hardware terminal currently connected)</strong></div>
            <button type="submit" className="px-5 py-2.5 font-semibold rounded-xl bg-blue-600 text-white">Save Attendance Policy & Methods</button>
          </form>
        )}

        {mode === 'activity' && (
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] text-slate-500 uppercase">
                  <th className="py-2 pr-3">Timestamp</th>
                  <th className="py-2 pr-3">Action</th>
                  <th className="py-2 pr-3">Student</th>
                  <th className="py-2 pr-3">Actor</th>
                  <th className="py-2">Reason</th>
                </tr>
              </thead>
              <tbody>
                {auditLogs.map((l) => (
                  <React.Fragment key={l.id}>
                    <tr className="border-b border-slate-100 hover:bg-slate-50 cursor-pointer" onClick={() => setExpandedAuditId(expandedAuditId === l.id ? null : l.id)}>
                      <td className="py-2 pr-3">{l.changed_at ? new Date(l.changed_at).toLocaleString() : '—'}</td>
                      <td className="py-2 pr-3 font-bold uppercase text-[11px]">{l.action}</td>
                      <td className="py-2 pr-3">{l.student_name || '—'}</td>
                      <td className="py-2 pr-3">{l.changed_by_email}</td>
                      <td className="py-2">{l.reason || '—'}</td>
                    </tr>
                    {expandedAuditId === l.id && (
                      <tr className="bg-slate-50 border-b border-slate-200">
                        <td colSpan={5} className="p-3">
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-[11px] font-mono">
                            <div className="p-2.5 rounded-lg bg-white border border-slate-200 overflow-x-auto">
                              <div className="font-sans font-bold text-slate-500 uppercase mb-1">Previous Data</div>
                              <pre className="whitespace-pre-wrap">{l.previous_values ? JSON.stringify(l.previous_values, null, 2) : 'None (New record)'}</pre>
                            </div>
                            <div className="p-2.5 rounded-lg bg-white border border-slate-200 overflow-x-auto">
                              <div className="font-sans font-bold text-emerald-700 uppercase mb-1">New Data</div>
                              <pre className="whitespace-pre-wrap">{l.new_values ? JSON.stringify(l.new_values, null, 2) : '—'}</pre>
                            </div>
                          </div>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                ))}
                {!auditLogs.length && <tr><td colSpan={5} className="py-6 text-center text-slate-400">No attendance audit events recorded yet.</td></tr>}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </PageTransition>
  );
}
