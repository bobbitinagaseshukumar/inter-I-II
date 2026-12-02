import React, { useState, useEffect, useCallback } from 'react';
import { Bell, RefreshCw, Download, Printer, ShieldCheck, Calendar } from 'lucide-react';
import apiClient from '../../../api/client';
import { PageTransition } from '../../../components/common/PageTransition';
import { useToast } from '../../../hooks';

export default function AttendanceGovernanceOpsPage({ mode = 'corrections' }) {
  const toast = useToast();
  const [refs, setRefs] = useState({ policy: {}, settings: {} });
  const [corrections, setCorrections] = useState([]);
  const [approvals, setApprovals] = useState({ pendingSessions: [], pendingLeaves: [], pendingCorrections: [] });
  const [alerts, setAlerts] = useState([]);
  const [calendar, setCalendar] = useState({ holidays: [], studentDays: [] });
  const [reportType, setReportType] = useState('daily_student');
  const [reportRows, setReportRows] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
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
        const res = await apiClient.get('/attendance/v2/calendar');
        setCalendar(res.data?.data || res.data || { holidays: [], studentDays: [] });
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
  }, [mode, reportType]);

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
      });
      toast.success('Attendance policy & settings saved');
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to save policy');
    }
  };

  const exportCsv = () => {
    if (!reportRows.length) return toast.error('No records to export');
    const cols = Object.keys(reportRows[0]);
    const lines = [cols.join(','), ...reportRows.map((r) => cols.map((c) => `"${String(r[c] ?? '').replace(/"/g, '""')}"`).join(','))];
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `attendance_report_${reportType}.csv`;
    a.click();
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

        {mode === 'calendar' && (
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-4 text-xs">
            <div className="font-bold text-slate-800">Month {calendar.month}/{calendar.year} — Holidays ({calendar.holidays?.length || 0}) • Recorded Days ({calendar.studentDays?.length || 0})</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {calendar.holidays?.map((h) => (
                <div key={h.id} className="p-3 rounded-xl bg-amber-50 border border-amber-200">
                  <div className="font-bold text-amber-900">{h.holiday_name}</div>
                  <div className="text-amber-700">{String(h.start_date).slice(0, 10)} • {h.day_category}</div>
                </div>
              ))}
              {calendar.studentDays?.map((d, i) => (
                <div key={i} className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="font-bold text-slate-900">{d.date}</div>
                  <div className="text-slate-600">Present: {d.present_count ?? (d.status === 'Present' ? 1 : 0)} • Absent: {d.absent_count ?? (d.status === 'Absent' ? 1 : 0)}</div>
                </div>
              ))}
            </div>
          </div>
        )}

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
                <option value="daily_student">1. Daily Student Attendance</option>
                <option value="daily_faculty">2. Daily Faculty Attendance</option>
                <option value="monthly_faculty">4. Monthly Faculty Attendance</option>
                <option value="branch_wise">5. Branch-wise Attendance</option>
                <option value="section_wise">6. Section-wise Attendance</option>
                <option value="subject_wise">7. Subject-wise & Period Attendance</option>
                <option value="shortage">11. Attendance Shortage Report</option>
                <option value="consecutive_absence">12. Consecutive Absence Alert Report</option>
                <option value="leaves">13. Student Leave Report</option>
                <option value="late_arrival">14. Late Arrival Report</option>
                <option value="early_departure">15. Early Departure Report</option>
                <option value="correction_history">16. Correction History</option>
                <option value="not_marked">17. Attendance Not Marked Today</option>
                <option value="approval_report">18. Attendance Approval Report</option>
                <option value="biometric_sync">19. Biometric Sync Health Log</option>
                <option value="faculty_late">20. Faculty Late Arrivals Report</option>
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
            <label className="flex items-center gap-2"><input type="checkbox" checked={Boolean(policyForm.exclude_approved_leave_from_denominator)} onChange={(e) => setPolicyForm((p) => ({ ...p, exclude_approved_leave_from_denominator: e.target.checked }))} /> Exclude approved leave days from denominator</label>
            <label className="flex items-center gap-2"><input type="checkbox" checked={Boolean(policyForm.auto_absent_alert)} onChange={(e) => setPolicyForm((p) => ({ ...p, auto_absent_alert: e.target.checked }))} /> Send automatic parent & student alerts on absence</label>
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
                  <tr key={l.id} className="border-b border-slate-100">
                    <td className="py-2 pr-3">{l.changed_at ? new Date(l.changed_at).toLocaleString() : '—'}</td>
                    <td className="py-2 pr-3 font-bold">{l.action}</td>
                    <td className="py-2 pr-3">{l.student_name || '—'}</td>
                    <td className="py-2 pr-3">{l.changed_by_email}</td>
                    <td className="py-2">{l.reason || '—'}</td>
                  </tr>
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
