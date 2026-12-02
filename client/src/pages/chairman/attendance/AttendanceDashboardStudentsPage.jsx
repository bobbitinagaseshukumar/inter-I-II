import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Users, CheckCircle2, XCircle, AlertTriangle, Clock, Eye, BarChart3, X, Send, Search } from 'lucide-react';
import apiClient from '../../../api/client';
import { PageTransition } from '../../../components/common/PageTransition';
import { useToast } from '../../../hooks';

export default function AttendanceDashboardStudentsPage({ mode = 'overview' }) {
  const navigate = useNavigate();
  const toast = useToast();
  const [refs, setRefs] = useState({ academicYears: [], branches: [], sections: [], subjects: [], faculty: [], policy: {} });
  const [overview, setOverview] = useState(null);
  const [rows, setRows] = useState([]);
  const [allRecords, setAllRecords] = useState([]);
  const [studentViewTab, setStudentViewTab] = useState('summary'); // summary | records
  const [branchReport, setBranchReport] = useState([]);
  const [subjectReport, setSubjectReport] = useState({ requiredSubjectPercentage: 75, subjects: [] });
  const [historyDrawer, setHistoryDrawer] = useState(null);
  const [dispatching, setDispatching] = useState(false);
  const [loading, setLoading] = useState(true);

  const [filters, setFilters] = useState({
    academicYearId: '',
    date: new Date().toISOString().slice(0, 10),
    branchId: '',
    sectionId: '',
    subjectId: '',
    facultyId: '',
    search: '',
    status: '',
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const rRes = await apiClient.get('/attendance/v2/reference-options');
      const rData = rRes.data?.data || rRes.data || {};
      setRefs(rData);
      const ay = filters.academicYearId || rData.academicYears?.find((y) => y.is_current)?.id || '';
      const q = { ...filters, academicYearId: ay };

      if (mode === 'overview') {
        const ovRes = await apiClient.get('/attendance/v2/overview', { params: q });
        setOverview(ovRes.data?.data || ovRes.data || null);
      } else if (mode === 'subject-wise') {
        const subRes = await apiClient.get('/attendance/v2/subject-wise', {
          params: {
            academicYearId: ay || undefined,
            branchId: filters.branchId || undefined,
            sectionId: filters.sectionId || undefined,
            subjectId: filters.subjectId || undefined,
          },
        });
        setSubjectReport(subRes.data?.data || { requiredSubjectPercentage: 75, subjects: [] });
      } else if (mode === 'branch-wise' || mode === 'class-wise' || mode === 'section-wise') {
        const repRes = await apiClient.get('/attendance/v2/reports', { params: { type: mode === 'branch-wise' ? 'branch_wise' : 'section_wise' } });
        setBranchReport(repRes.data?.data || repRes.data || []);
      } else {
        const [stRes, recRes, subRes] = await Promise.all([
          apiClient.get('/attendance/v2/students', {
            params: {
              academicYearId: ay || undefined,
              branchId: filters.branchId || undefined,
              sectionId: filters.sectionId || undefined,
              search: filters.search || undefined,
            },
          }),
          mode === 'students'
            ? apiClient.get('/attendance/v2/records', {
                params: {
                  academicYearId: ay || undefined,
                  branchId: filters.branchId || undefined,
                  sectionId: filters.sectionId || undefined,
                  subjectId: filters.subjectId || undefined,
                  status: filters.status || undefined,
                  search: filters.search || undefined,
                },
              })
            : Promise.resolve({ data: { data: [] } }),
          mode === 'percentage-analysis'
            ? apiClient.get('/attendance/v2/subject-wise', { params: { academicYearId: ay || undefined, branchId: filters.branchId || undefined } })
            : Promise.resolve({ data: { data: { subjects: [] } } }),
        ]);

        const list = stRes.data?.data || stRes.data || [];
        setAllRecords(recRes.data?.data || []);
        if (mode === 'percentage-analysis') {
          setSubjectReport(subRes.data?.data || { requiredSubjectPercentage: 75, subjects: [] });
        }
        const isLowView = mode === 'shortage' || mode === 'low-attendance' || mode === 'shortage-alerts';
        setRows(isLowView ? list.filter((x) => x.percentage < (x.requiredPercentage || 75) || x.shortageCategory !== 'Safe') : list);
      }
    } catch {
      toast.error('Failed to load attendance data');
    } finally {
      setLoading(false);
    }
  }, [mode, filters]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openStudentProfile = async (studentId) => {
    try {
      const res = await apiClient.get(`/attendance/v2/students/${studentId}`);
      setHistoryDrawer(res.data?.data || res.data || null);
    } catch {
      toast.error('Failed to open student attendance history');
    }
  };

  const c = overview?.cards || {};
  const ch = overview?.charts || {};
  const kpiCards = [
    { label: 'Active Students', value: c.active_students ?? 0, to: '/dashboard/chairman/attendance/students' },
    { label: 'Present Today', value: c.present_today ?? 0, to: '/dashboard/chairman/attendance/daily' },
    { label: 'Absent Today', value: c.absent_today ?? 0, to: '/dashboard/chairman/attendance/daily' },
    { label: 'On Approved Leave', value: c.leave_today ?? 0, to: '/dashboard/chairman/attendance/student-leaves' },
    { label: 'Late Today', value: c.late_today ?? 0, to: '/dashboard/chairman/attendance/late-arrivals' },
    { label: 'Overall Attendance %', value: `${c.overall_student_pct ?? 0}%`, to: '/dashboard/chairman/attendance/students' },
    { label: 'Below Requirement', value: c.students_below_required ?? 0, to: '/dashboard/chairman/attendance/shortage' },
    { label: 'Pending Sections Today', value: c.pending_sections_today ?? 0, to: '/dashboard/chairman/attendance/mark' },
    { label: 'Active Faculty', value: c.active_faculty ?? 0, to: '/dashboard/chairman/attendance/faculty' },
    { label: 'Faculty Present', value: c.faculty_present_today ?? 0, to: '/dashboard/chairman/attendance/faculty' },
    { label: 'Faculty Absent', value: c.faculty_absent_today ?? 0, to: '/dashboard/chairman/attendance/faculty' },
    { label: 'Faculty On Leave', value: c.faculty_leave_today ?? 0, to: '/dashboard/chairman/attendance/faculty-leaves' },
  ];

  const dispatchShortageAlerts = async () => {
    setDispatching(true);
    try {
      const res = await apiClient.post('/attendance/v2/shortage-alerts/dispatch', {
        academicYearId: filters.academicYearId ? Number(filters.academicYearId) : null,
        branchId: filters.branchId ? Number(filters.branchId) : null,
        sectionId: filters.sectionId ? Number(filters.sectionId) : null,
      });
      const d = res.data?.data || {};
      toast.success(`Dispatched ${d.sentCount || 0} shortage alerts (${d.skippedCooldown || 0} skipped due to 24h cooldown)`);
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to dispatch shortage alerts');
    } finally {
      setDispatching(false);
    }
  };

  const titles = {
    overview: 'Attendance Overview & Live Pulse Dashboard',
    students: 'All Student Attendance Records & Master Roster',
    'subject-wise': 'Subject-Wise Attendance & Class Cancellation Exclusion',
    'class-wise': 'Class-wise & Section-wise Attendance Comparison',
    'section-wise': 'Section-Wise Attendance Analytics',
    'branch-wise': 'Branch-Wise Attendance Comparison',
    'percentage-analysis': 'Centralized Attendance Percentage Analysis',
    shortage: 'Low Attendance Students & Shortage Compliance',
    'low-attendance': 'Low Attendance Students (< Minimum Policy %)',
    'shortage-alerts': 'Shortage Alerts & Parent Notification Dispatch',
  };

  const isLowMode = mode === 'shortage' || mode === 'low-attendance' || mode === 'shortage-alerts';
  const showStudentTable = mode === 'students' || mode === 'percentage-analysis' || isLowMode;

  return (
    <PageTransition>
      <div className="space-y-6">
        <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-blue-600">Canonical Attendance Engine</span>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 mt-0.5">{titles[mode] || 'Attendance Analytics'}</h1>
          </div>
          <div className="flex flex-wrap gap-2">
            {mode === 'shortage-alerts' && (
              <button onClick={dispatchShortageAlerts} disabled={dispatching} className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-xl bg-amber-600 hover:bg-amber-700 text-white">
                <Send className="w-3.5 h-3.5" /> {dispatching ? 'Dispatching...' : 'Send Shortage Alerts Now'}
              </button>
            )}
            <button onClick={() => navigate('/dashboard/chairman/attendance/mark')} className="px-4 py-2 text-xs font-semibold rounded-xl bg-blue-600 hover:bg-blue-700 text-white">
              Mark Class Attendance
            </button>
          </div>
        </div>

        {/* Filters */}
        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-2xs grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <select value={filters.academicYearId} onChange={(e) => setFilters((p) => ({ ...p, academicYearId: e.target.value }))} className="px-3 py-2 text-xs border border-slate-200 rounded-xl bg-white">
            <option value="">Current / All Academic Years</option>
            {refs.academicYears?.map((y) => <option key={y.id} value={y.id}>{y.name}</option>)}
          </select>
          <input type="date" value={filters.date} onChange={(e) => setFilters((p) => ({ ...p, date: e.target.value }))} className="px-3 py-2 text-xs border border-slate-200 rounded-xl" />
          <select value={filters.branchId} onChange={(e) => setFilters((p) => ({ ...p, branchId: e.target.value, sectionId: '' }))} className="px-3 py-2 text-xs border border-slate-200 rounded-xl bg-white">
            <option value="">All Branches</option>
            {refs.branches?.map((b) => <option key={b.id} value={b.id}>{b.code} — {b.name}</option>)}
          </select>
          <select value={filters.sectionId} onChange={(e) => setFilters((p) => ({ ...p, sectionId: e.target.value }))} className="px-3 py-2 text-xs border border-slate-200 rounded-xl bg-white">
            <option value="">All Sections</option>
            {refs.sections?.filter((s) => !filters.branchId || String(s.branch_id) === String(filters.branchId)).map((s) => (
              <option key={s.id} value={s.id}>{s.code || s.name}</option>
            ))}
          </select>
          <input value={filters.search} onChange={(e) => setFilters((p) => ({ ...p, search: e.target.value }))} placeholder="Search admission no / name..." className="px-3 py-2 text-xs border border-slate-200 rounded-xl" />
        </div>

        {loading && <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center text-sm text-slate-500">Loading attendance analytics...</div>}

        {!loading && mode === 'overview' && (
          <>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-3.5">
              {kpiCards.map((k) => (
                <button key={k.label} onClick={() => navigate(k.to)} className="text-left bg-white border border-slate-200 hover:border-blue-400 rounded-2xl p-4 shadow-2xs">
                  <div className="text-[11px] font-semibold text-slate-500">{k.label}</div>
                  <div className="text-2xl font-bold text-slate-900 mt-1.5">{k.value}</div>
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs">
                <h2 className="text-sm font-bold text-slate-900 mb-3">Branch-wise Student Attendance %</h2>
                <div className="space-y-3">
                  {(ch.branchComparison || []).map((b) => (
                    <div key={b.branch_code}>
                      <div className="flex justify-between text-xs font-medium text-slate-700 mb-1">
                        <span>{b.branch_code} — {b.branch_name}</span>
                        <span>{b.attendance_pct}% ({b.total_records} marks)</span>
                      </div>
                      <div className="h-2.5 bg-slate-100 rounded-full overflow-hidden">
                        <div className="h-full bg-blue-600 rounded-full" style={{ width: `${b.attendance_pct}%` }} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs">
                <h2 className="text-sm font-bold text-slate-900 mb-3">Section-wise Attendance %</h2>
                <div className="space-y-2.5 max-h-48 overflow-y-auto pr-1">
                  {(ch.sectionComparison || []).map((s) => (
                    <div key={s.section_code} className="flex items-center justify-between text-xs py-1.5 border-b border-slate-100">
                      <span className="font-semibold text-slate-800">{s.section_code}</span>
                      <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-bold">{s.attendance_pct}%</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </>
        )}

        {!loading && mode === 'subject-wise' && (
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs overflow-x-auto space-y-3">
            <div className="text-xs text-slate-600">
              Minimum Subject Threshold: <strong>{subjectReport.requiredSubjectPercentage}%</strong> (Cancelled classes are automatically excluded from denominator)
            </div>
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] text-slate-500 uppercase">
                  <th className="py-2 pr-3">Subject</th>
                  <th className="py-2 pr-3">Sessions Held</th>
                  <th className="py-2 pr-3">Cancelled Excluded</th>
                  <th className="py-2 pr-3">Present / Total Marks</th>
                  <th className="py-2 pr-3">Absent / Leave</th>
                  <th className="py-2">Attendance %</th>
                </tr>
              </thead>
              <tbody>
                {(subjectReport.subjects || []).map((s) => (
                  <tr key={s.subject_id} className="border-b border-slate-100">
                    <td className="py-2.5 pr-3 font-semibold">{s.subject_code} — {s.subject_name}</td>
                    <td className="py-2.5 pr-3">{s.sessions_held}</td>
                    <td className="py-2.5 pr-3 text-amber-700">{s.cancelled_sessions}</td>
                    <td className="py-2.5 pr-3">{s.present_marks} / {s.total_marks}</td>
                    <td className="py-2.5 pr-3">{s.absent_marks} Abs • {s.leave_marks} Lv</td>
                    <td className="py-2.5 font-bold text-blue-700">{s.percentage}%</td>
                  </tr>
                ))}
                {!subjectReport.subjects?.length && <tr><td colSpan={6} className="py-6 text-center text-slate-400">No active subjects found.</td></tr>}
              </tbody>
            </table>
          </div>
        )}

        {!loading && (mode === 'branch-wise' || mode === 'class-wise' || mode === 'section-wise') && (
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] text-slate-500 uppercase">
                  <th className="py-2 pr-3">Branch</th>
                  {(mode === 'class-wise' || mode === 'section-wise') && <th className="py-2 pr-3">Section</th>}
                  <th className="py-2 pr-3">Total Marks</th>
                  <th className="py-2 pr-3">Present Marks</th>
                  <th className="py-2">Attendance %</th>
                </tr>
              </thead>
              <tbody>
                {branchReport.map((r, i) => (
                  <tr key={i} className="border-b border-slate-100">
                    <td className="py-2.5 pr-3 font-semibold">{r.branch_code}</td>
                    {(mode === 'class-wise' || mode === 'section-wise') && <td className="py-2.5 pr-3">{r.section_code}</td>}
                    <td className="py-2.5 pr-3">{r.total_marks}</td>
                    <td className="py-2.5 pr-3">{r.present_marks}</td>
                    <td className="py-2.5 font-bold text-blue-700">{r.percentage}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {!loading && showStudentTable && (
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs overflow-x-auto space-y-4">
            {(isLowMode || mode === 'percentage-analysis') && (
              <div className="p-3 rounded-xl bg-blue-50 border border-blue-200 text-xs text-blue-900">
                Institutional Policy Minimum: <strong>{refs.policy?.minimum_percentage ?? 75}%</strong> • Subject Min: <strong>{refs.policy?.subject_minimum_percentage ?? 75}%</strong> • Warning: <strong>{refs.policy?.warning_percentage ?? 80}%</strong> • Critical: <strong>{refs.policy?.critical_percentage ?? 65}%</strong>
              </div>
            )}

            {mode === 'students' && (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex rounded-xl border border-slate-200 p-1 bg-slate-50 text-xs">
                  <button onClick={() => setStudentViewTab('summary')} className={`px-3 py-1 rounded-lg font-semibold ${studentViewTab === 'summary' ? 'bg-white shadow-2xs text-blue-700' : 'text-slate-600'}`}>Student Percentages</button>
                  <button onClick={() => setStudentViewTab('records')} className={`px-3 py-1 rounded-lg font-semibold ${studentViewTab === 'records' ? 'bg-white shadow-2xs text-blue-700' : 'text-slate-600'}`}>All Date/Period Marks ({allRecords.length})</button>
                </div>
                {studentViewTab === 'records' && (
                  <select value={filters.status} onChange={(e) => setFilters((p) => ({ ...p, status: e.target.value }))} className="px-3 py-1.5 text-xs border border-slate-200 rounded-xl bg-white">
                    <option value="">All Statuses</option>
                    <option value="Present">Present</option>
                    <option value="Absent">Absent</option>
                    <option value="Late">Late</option>
                    <option value="On Leave">On Leave</option>
                    <option value="Half Day">Half Day</option>
                  </select>
                )}
              </div>
            )}

            {mode === 'students' && studentViewTab === 'records' ? (
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] text-slate-500 uppercase">
                    <th className="py-2 pr-3">Date / Period</th>
                    <th className="py-2 pr-3">Student</th>
                    <th className="py-2 pr-3">Branch / Sec / Subject</th>
                    <th className="py-2 pr-3">Mode & Flags</th>
                    <th className="py-2">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {allRecords.map((rec) => (
                    <tr key={rec.id} className="border-b border-slate-100">
                      <td className="py-2 pr-3 font-medium">{String(rec.session_date || '').slice(0, 10)} {rec.session_period ? `• P${rec.session_period}` : '• Daily'}</td>
                      <td className="py-2 pr-3 font-semibold">{rec.student_name} ({rec.admission_number})</td>
                      <td className="py-2 pr-3">{rec.branch_code} {rec.section_code} • {rec.subject_name}</td>
                      <td className="py-2 pr-3 text-slate-500">{rec.attendance_mode} {rec.is_locked ? '• Locked' : ''} {rec.is_cancelled_class ? '• Cancelled' : ''}</td>
                      <td className="py-2 font-bold">{rec.status}</td>
                    </tr>
                  ))}
                  {!allRecords.length && <tr><td colSpan={5} className="py-6 text-center text-slate-400">No marks recorded for these filters.</td></tr>}
                </tbody>
              </table>
            ) : (
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] text-slate-500 uppercase">
                    <th className="py-2 pr-3">Student</th>
                    <th className="py-2 pr-3">Branch / Sec</th>
                    <th className="py-2 pr-3">Eligible / Attended</th>
                    <th className="py-2 pr-3">Absent / Leave</th>
                    <th className="py-2 pr-3">Attendance %</th>
                    <th className="py-2 pr-3">Category</th>
                    <th className="py-2">History</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.enrollment_id} className="border-b border-slate-100">
                      <td className="py-2.5 pr-3">
                        <div className="font-bold text-slate-900">{r.full_name}</div>
                        <div className="text-[11px] text-slate-500">{r.admission_number} {r.roll_number ? `• Roll ${r.roll_number}` : ''}</div>
                      </td>
                      <td className="py-2.5 pr-3">{r.branch_code} • {r.section_code}</td>
                      <td className="py-2.5 pr-3">{r.attendedClasses} / {r.totalEligibleClasses}</td>
                      <td className="py-2.5 pr-3">{r.absentDays} Abs • {r.approvedLeaveDays} Leave</td>
                      <td className="py-2.5 pr-3 font-bold">{r.percentage}%</td>
                      <td className="py-2.5 pr-3">
                        <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${r.shortageCategory === 'Safe' ? 'bg-emerald-50 text-emerald-700' : r.shortageCategory === 'Warning' ? 'bg-amber-50 text-amber-700' : 'bg-rose-50 text-rose-700'}`}>
                          {r.shortageCategory}
                        </span>
                      </td>
                      <td className="py-2.5">
                        <button onClick={() => openStudentProfile(r.student_id)} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 font-semibold">
                          <Eye className="w-3 h-3" /> Details
                        </button>
                      </td>
                    </tr>
                  ))}
                  {!rows.length && <tr><td colSpan={7} className="py-6 text-center text-slate-400">No students match this criteria.</td></tr>}
                </tbody>
              </table>
            )}
          </div>
        )}

        {/* Student Attendance History + Formula Drawer */}
        {historyDrawer && (
          <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-end">
            <div className="bg-white w-full max-w-lg h-full overflow-y-auto p-6 space-y-4 shadow-2xl">
              <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                <div>
                  <h3 className="text-base font-bold text-slate-900">{historyDrawer.student?.first_name} {historyDrawer.student?.last_name}</h3>
                  <div className="text-xs text-slate-500">{historyDrawer.student?.admission_number} • {historyDrawer.student?.branch_code} {historyDrawer.student?.section_code}</div>
                </div>
                <button onClick={() => setHistoryDrawer(null)} className="p-1.5 rounded-lg hover:bg-slate-100"><X className="w-4 h-4" /></button>
              </div>
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1">
                <div className="font-bold text-slate-900">Calculated Percentage: {historyDrawer.metrics?.percentage}% ({historyDrawer.metrics?.shortageCategory})</div>
                <div className="text-slate-600">{historyDrawer.metrics?.formulaExplanation}</div>
                {historyDrawer.metrics?.classesNeededForMinimum > 0 && (
                  <div className="text-rose-700 font-semibold">Needs {historyDrawer.metrics.classesNeededForMinimum} consecutive present classes to reach {historyDrawer.metrics.requiredPercentage}%.</div>
                )}
              </div>
              {Boolean(historyDrawer.subjectBreakdown?.length) && (
                <div className="space-y-2">
                  <h4 className="text-xs font-bold uppercase text-slate-500">Subject-Wise Attendance Breakdown</h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {historyDrawer.subjectBreakdown.map((sb) => (
                      <div key={sb.subject_id || sb.subject_code} className="p-2.5 rounded-xl border border-slate-200 text-xs flex justify-between items-center">
                        <div>
                          <div className="font-semibold text-slate-800">{sb.subject_name}</div>
                          <div className="text-[11px] text-slate-500">{sb.attendedClasses} / {sb.totalEligibleClasses} classes</div>
                        </div>
                        <span className={`px-2 py-0.5 rounded-full font-bold ${sb.percentage >= sb.requiredPercentage ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'}`}>{sb.percentage}%</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="space-y-2">
                <h4 className="text-xs font-bold uppercase text-slate-500">Attendance Logs</h4>
                {(historyDrawer.history || []).map((h) => (
                  <div key={h.id} className="flex items-center justify-between text-xs p-2.5 rounded-xl border border-slate-200">
                    <div>
                      <div className="font-semibold text-slate-800">{String(h.session_date || '').slice(0, 10)} {h.session_period ? `• Period ${h.session_period}` : '• Daily'}</div>
                      <div className="text-[11px] text-slate-500">{h.subject_name || 'General'} • {h.attendance_mode || 'manual'}</div>
                    </div>
                    <span className={`px-2 py-0.5 rounded-full font-bold ${h.status === 'Present' ? 'bg-emerald-50 text-emerald-700' : h.status === 'Absent' ? 'bg-rose-50 text-rose-700' : 'bg-amber-50 text-amber-700'}`}>{h.status}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </PageTransition>
  );
}
