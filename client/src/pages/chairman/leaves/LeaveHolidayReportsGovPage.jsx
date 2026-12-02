import React, { useState, useEffect, useCallback } from 'react';
import { Calendar, Plus, Download, Printer, Trash2 } from 'lucide-react';
import apiClient from '../../../api/client';
import { PageTransition } from '../../../components/common/PageTransition';
import { useToast } from '../../../hooks';

export default function LeaveHolidayReportsGovPage({ mode = 'calendar' }) {
  const toast = useToast();
  const [calendar, setCalendar] = useState({ holidays: [], studentLeaves: [], facultyLeaves: [], odSchedules: [] });
  const [holidays, setHolidays] = useState([]);
  const [reports, setReports] = useState([]);
  const [reportType, setReportType] = useState('student_leave');
  const [notifications, setNotifications] = useState([]);
  const [activity, setActivity] = useState({ approvalHistory: [], activityLogs: [] });
  const [settingsForm, setSettingsForm] = useState({});

  const [holForm, setHolForm] = useState({
    holidayName: '',
    holidayType: 'Public Holiday',
    startDate: new Date().toISOString().slice(0, 10),
    endDate: new Date().toISOString().slice(0, 10),
    description: '',
    status: 'published',
  });

  const loadData = useCallback(async () => {
    try {
      const rRes = await apiClient.get('/leaves/v2/reference-options');
      setSettingsForm(rRes.data?.data?.settings || {});

      if (mode === 'calendar') {
        const res = await apiClient.get('/leaves/v2/calendar');
        setCalendar(res.data?.data || { holidays: [], studentLeaves: [], facultyLeaves: [], odSchedules: [] });
      } else if (mode === 'holidays') {
        const res = await apiClient.get('/leaves/v2/holidays');
        setHolidays(res.data?.data || []);
      } else if (mode === 'reports') {
        const res = await apiClient.get('/leaves/v2/reports', { params: { type: reportType } });
        setReports(res.data?.data || []);
      } else if (mode === 'notifications') {
        const res = await apiClient.get('/leaves/v2/notifications');
        setNotifications(res.data?.data || []);
      } else if (mode === 'activity') {
        const res = await apiClient.get('/leaves/v2/activity');
        setActivity(res.data?.data || { approvalHistory: [], activityLogs: [] });
      }
    } catch {
      toast.error('Failed to load leave governance records');
    }
  }, [mode, reportType]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const createHoliday = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/leaves/v2/holidays', holForm);
      toast.success('Holiday saved to institutional calendar');
      setHolForm((p) => ({ ...p, holidayName: '', description: '' }));
      loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not create holiday');
    }
  };

  const archiveHoliday = async (id) => {
    try {
      await apiClient.post(`/leaves/v2/holidays/${id}/cancel`, { reason: 'Cancelled by institutional authority' });
      toast.success('Holiday cancelled safely with change history preserved');
      loadData();
    } catch {
      toast.error('Failed to cancel holiday');
    }
  };

  const saveSettings = async (e) => {
    e.preventDefault();
    try {
      await apiClient.put('/leaves/v2/settings', {
        studentApprovalRoute: settingsForm.student_approval_route,
        parentApprovalRoute: settingsForm.parent_approval_route,
        facultyApprovalRoute: settingsForm.faculty_approval_route,
        staffApprovalRoute: settingsForm.staff_approval_route,
        allowSelfApproval: Boolean(settingsForm.allow_self_approval),
        emergencyTempApprovalEnabled: Boolean(settingsForm.emergency_temp_approval_enabled),
        studentOdEnabled: Boolean(settingsForm.student_od_enabled),
        excludeHolidaysInLeaveDays: Boolean(settingsForm.exclude_holidays_in_leave_days),
      });
      toast.success('Leave settings & approval workflows updated');
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to update settings');
    }
  };

  const exportCsv = () => {
    if (!reports.length) return toast.error('No records to export');
    const cols = Object.keys(reports[0]);
    const lines = [cols.join(','), ...reports.map((r) => cols.map((c) => `"${String(r[c] ?? '').replace(/"/g, '""')}"`).join(','))];
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `leave_report_${reportType}.csv`;
    a.click();
  };

  const titles = {
    calendar: 'Unified Leave, OD & Holiday Calendar',
    holidays: 'College Holiday & Special Working Day Management',
    reports: '20-Type Official Leave, OD & Holiday Reports',
    notifications: 'Leave Email & In-App Notification Dispatch Log',
    settings: 'Configurable Leave Approval Routes & System Settings',
    activity: 'Immutable Leave Approval & Audit Activity Trail',
  };

  return (
    <PageTransition>
      <div className="space-y-6">
        <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-2xs">
          <span className="text-[11px] font-bold uppercase tracking-wider text-blue-600">Leave Governance & Calendar</span>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 mt-0.5">{titles[mode]}</h1>
        </div>

        {mode === 'calendar' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 text-xs">
            <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-2.5">
              <h2 className="text-sm font-bold text-slate-900">Published Holidays ({calendar.holidays?.length || 0})</h2>
              {(calendar.holidays || []).map((h) => (
                <div key={h.id} className="p-3 rounded-xl bg-amber-50 border border-amber-200 flex justify-between">
                  <div><strong>{h.holiday_name}</strong> ({h.holiday_type})</div>
                  <div>{String(h.start_date).slice(0, 10)}</div>
                </div>
              ))}
            </div>
            <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-2.5">
              <h2 className="text-sm font-bold text-slate-900">Approved Leaves & OD Schedules</h2>
              {(calendar.studentLeaves || []).map((s) => (
                <div key={s.id} className="p-2.5 rounded-xl bg-blue-50/50 border border-blue-200 flex justify-between">
                  <span>{s.person_name} ({s.branch_code}) — {s.leave_type}</span>
                  <span>{String(s.start_date).slice(0, 10)} → {String(s.end_date).slice(0, 10)}</span>
                </div>
              ))}
              {(calendar.facultyLeaves || []).map((f) => (
                <div key={f.id} className="p-2.5 rounded-xl bg-indigo-50/50 border border-indigo-200 flex justify-between">
                  <span>{f.person_name} — {f.leave_label}</span>
                  <span>{String(f.start_date).slice(0, 10)} → {String(f.end_date).slice(0, 10)}</span>
                </div>
              ))}
              {(calendar.odSchedules || []).map((o) => (
                <div key={o.id} className="p-2.5 rounded-xl bg-emerald-50/50 border border-emerald-200 flex justify-between">
                  <span>OD: {o.event_name} ({o.person_type})</span>
                  <span>{String(o.start_date).slice(0, 10)}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {mode === 'holidays' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <form onSubmit={createHoliday} className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-3 text-xs">
              <h2 className="text-sm font-bold text-slate-900">Declare / Publish Holiday</h2>
              <input value={holForm.holidayName} onChange={(e) => setHolForm((p) => ({ ...p, holidayName: e.target.value }))} placeholder="Holiday Name (e.g. Sankranti)" className="w-full px-3 py-2 border border-slate-200 rounded-xl" required />
              <select value={holForm.holidayType} onChange={(e) => setHolForm((p) => ({ ...p, holidayType: e.target.value }))} className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white">
                <option value="Public Holiday">Public Holiday</option>
                <option value="Festival Holiday">Festival Holiday</option>
                <option value="National Holiday">National Holiday</option>
                <option value="Examination Holiday">Examination Holiday</option>
                <option value="Vacation">Vacation Period</option>
                <option value="Special Working Day">Special Working Day</option>
              </select>
              <div className="grid grid-cols-2 gap-2">
                <input type="date" value={holForm.startDate} onChange={(e) => setHolForm((p) => ({ ...p, startDate: e.target.value }))} className="px-3 py-2 border border-slate-200 rounded-xl" required />
                <input type="date" value={holForm.endDate} onChange={(e) => setHolForm((p) => ({ ...p, endDate: e.target.value }))} className="px-3 py-2 border border-slate-200 rounded-xl" required />
              </div>
              <textarea value={holForm.description} onChange={(e) => setHolForm((p) => ({ ...p, description: e.target.value }))} rows={2} placeholder="Circular notes..." className="w-full px-3 py-2 border border-slate-200 rounded-xl" />
              <button type="submit" className="w-full py-2.5 rounded-xl bg-blue-600 text-white font-semibold">Publish to Calendar</button>
            </form>

            <div className="lg:col-span-2 bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead><tr className="border-b border-slate-200 text-[11px] text-slate-500 uppercase"><th className="py-2 pr-3">Holiday</th><th className="py-2 pr-3">Type / Dates</th><th className="py-2 pr-3">Status</th><th className="py-2">Action</th></tr></thead>
                <tbody>
                  {holidays.map((h) => (
                    <tr key={h.id} className="border-b border-slate-100">
                      <td className="py-2.5 pr-3 font-semibold">{h.holiday_name}</td>
                      <td className="py-2.5 pr-3">{h.holiday_type} • {String(h.start_date).slice(0, 10)} → {String(h.end_date).slice(0, 10)} ({h.total_days}d)</td>
                      <td className="py-2.5 pr-3 font-bold uppercase">{h.is_active ? h.status : 'cancelled'}</td>
                      <td className="py-2.5">{h.is_active && <button onClick={() => archiveHoliday(h.id)} className="px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 font-semibold">Cancel</button>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {mode === 'reports' && (
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <select value={reportType} onChange={(e) => setReportType(e.target.value)} className="px-3 py-2 text-xs border border-slate-200 rounded-xl bg-white">
                <option value="student_leave">1. Student Leave Report</option>
                <option value="parent_leave">2. Parent Leave Application Report</option>
                <option value="faculty_leave">3. Faculty Leave Report</option>
                <option value="staff_leave">4. Staff Leave Report</option>
                <option value="pending_approval">5. Pending Approval Report</option>
                <option value="approved_leave">6. Approved Leave Report</option>
                <option value="rejected_leave">7. Rejected Leave Report</option>
                <option value="emergency_leave">8. Emergency Leave Report</option>
                <option value="leave_balance">9. Leave Balance Ledger Report</option>
                <option value="permission_report">11. Short-Duration Permission Report</option>
                <option value="od_report">12. On-Duty (OD) Report</option>
                <option value="holiday_report">13. Institutional Holiday Report</option>
                <option value="cancellation_report">16. Leave Cancellation Report</option>
                <option value="extension_report">17. Leave Extension Report</option>
                <option value="approval_activity">20. Leave Approval Activity Report</option>
              </select>
              <div className="flex gap-2">
                <button onClick={() => window.print()} className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold border border-slate-200 rounded-xl"><Printer className="w-3.5 h-3.5" /> Print</button>
                <button onClick={exportCsv} className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold bg-blue-600 text-white rounded-xl"><Download className="w-3.5 h-3.5" /> Export CSV/Excel</button>
              </div>
            </div>
            <div className="overflow-x-auto">
              {reports.length > 0 ? (
                <table className="w-full text-xs text-left">
                  <thead><tr className="border-b border-slate-200 text-[11px] text-slate-500 uppercase">{Object.keys(reports[0]).slice(0, 6).map((k) => <th key={k} className="py-2 pr-3">{k.replace(/_/g, ' ')}</th>)}</tr></thead>
                  <tbody>
                    {reports.slice(0, 60).map((r, i) => (
                      <tr key={i} className="border-b border-slate-100">{Object.keys(reports[0]).slice(0, 6).map((k) => <td key={k} className="py-2 pr-3">{String(r[k] ?? '—').slice(0, 55)}</td>)}</tr>
                    ))}
                  </tbody>
                </table>
              ) : <p className="text-xs text-slate-400 py-8 text-center">No records matched for this report.</p>}
            </div>
          </div>
        )}

        {mode === 'notifications' && (
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead><tr className="border-b border-slate-200 text-[11px] text-slate-500 uppercase"><th className="py-2 pr-3">Entity</th><th className="py-2 pr-3">Recipient</th><th className="py-2 pr-3">Subject / Status</th><th className="py-2">Timestamp</th></tr></thead>
              <tbody>
                {notifications.map((n) => (
                  <tr key={n.id} className="border-b border-slate-100">
                    <td className="py-2 pr-3 font-semibold">{n.entity_type}</td>
                    <td className="py-2 pr-3">{n.recipient_email || 'In-App Only'}</td>
                    <td className="py-2 pr-3">{n.subject} • <strong>{n.delivery_status}</strong></td>
                    <td className="py-2">{new Date(n.created_at).toLocaleString()}</td>
                  </tr>
                ))}
                {!notifications.length && <tr><td colSpan={4} className="py-6 text-center text-slate-400">No leave notifications logged yet.</td></tr>}
              </tbody>
            </table>
          </div>
        )}

        {mode === 'settings' && (
          <form onSubmit={saveSettings} className="bg-white border border-slate-200 rounded-2xl p-6 shadow-2xs max-w-2xl space-y-4 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div><label className="font-semibold">Student Approval Route</label><input value={settingsForm.student_approval_route || ''} onChange={(e) => setSettingsForm((p) => ({ ...p, student_approval_route: e.target.value }))} className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl" /></div>
              <div><label className="font-semibold">Parent Approval Route</label><input value={settingsForm.parent_approval_route || ''} onChange={(e) => setSettingsForm((p) => ({ ...p, parent_approval_route: e.target.value }))} className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl" /></div>
              <div><label className="font-semibold">Faculty Approval Route</label><input value={settingsForm.faculty_approval_route || ''} onChange={(e) => setSettingsForm((p) => ({ ...p, faculty_approval_route: e.target.value }))} className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl" /></div>
              <div><label className="font-semibold">Staff Approval Route</label><input value={settingsForm.staff_approval_route || ''} onChange={(e) => setSettingsForm((p) => ({ ...p, staff_approval_route: e.target.value }))} className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl" /></div>
            </div>
            <label className="flex items-center gap-2"><input type="checkbox" checked={Boolean(settingsForm.exclude_holidays_in_leave_days)} onChange={(e) => setSettingsForm((p) => ({ ...p, exclude_holidays_in_leave_days: e.target.checked }))} /> Exclude published holidays when calculating leave days</label>
            <label className="flex items-center gap-2"><input type="checkbox" checked={Boolean(settingsForm.student_od_enabled)} onChange={(e) => setSettingsForm((p) => ({ ...p, student_od_enabled: e.target.checked }))} /> Enable Student Self-Service On-Duty (OD) Requests</label>
            <label className="flex items-center gap-2"><input type="checkbox" checked={Boolean(settingsForm.emergency_temp_approval_enabled)} onChange={(e) => setSettingsForm((p) => ({ ...p, emergency_temp_approval_enabled: e.target.checked }))} /> Allow emergency fast-track requests</label>
            <button type="submit" className="px-5 py-2.5 rounded-xl bg-blue-600 text-white font-semibold">Save Workflow Settings</button>
          </form>
        )}

        {mode === 'activity' && (
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead><tr className="border-b border-slate-200 text-[11px] text-slate-500 uppercase"><th className="py-2 pr-3">Timestamp</th><th className="py-2 pr-3">Entity</th><th className="py-2 pr-3">Transition</th><th className="py-2 pr-3">Actor</th><th className="py-2">Remarks</th></tr></thead>
              <tbody>
                {(activity.approvalHistory || []).map((a) => (
                  <tr key={a.id} className="border-b border-slate-100">
                    <td className="py-2 pr-3">{new Date(a.created_at).toLocaleString()}</td>
                    <td className="py-2 pr-3 font-semibold">{a.entity_type}</td>
                    <td className="py-2 pr-3">{a.previous_status} → <strong>{a.new_status}</strong></td>
                    <td className="py-2 pr-3">{a.actor_email} ({a.actor_role})</td>
                    <td className="py-2">{a.remarks || '—'}</td>
                  </tr>
                ))}
                {!activity.approvalHistory?.length && <tr><td colSpan={5} className="py-6 text-center text-slate-400">No leave approval activity logged yet.</td></tr>}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </PageTransition>
  );
}
