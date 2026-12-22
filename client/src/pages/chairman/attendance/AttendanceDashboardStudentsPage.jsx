import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Users, CheckCircle2, XCircle, AlertTriangle, Clock, Eye, X, Send, RefreshCw, CalendarCheck, Download,
} from 'lucide-react';
import apiClient from '../../../api/client';
import { PageTransition } from '../../../components/common/PageTransition';
import { BarChart, LineChart, PieChart } from '../../../components/charts';
import { useToast } from '../../../hooks';

const STATUS_BADGE = {
  Present: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Absent: 'bg-rose-50 text-rose-700 border-rose-200',
  Late: 'bg-amber-50 text-amber-700 border-amber-200',
  'On Leave': 'bg-blue-50 text-blue-700 border-blue-200',
  'Medical Leave': 'bg-sky-50 text-sky-700 border-sky-200',
  'On Duty': 'bg-violet-50 text-violet-700 border-violet-200',
  'Half Day': 'bg-orange-50 text-orange-700 border-orange-200',
};

export default function AttendanceDashboardStudentsPage({ mode = 'overview' }) {
  const navigate = useNavigate();
  const toast = useToast();
  const [refs, setRefs] = useState({ academicYears: [], branches: [], years: [], sections: [], subjects: [], faculty: [], policy: {} });
  const [overview, setOverview] = useState(null);
  const [rows, setRows] = useState([]);
  const [allRecords, setAllRecords] = useState([]);
  const [studentViewTab, setStudentViewTab] = useState('summary'); // summary | records
  const [branchReport, setBranchReport] = useState([]);
  const [semesterReport, setSemesterReport] = useState([]);
  const [notMarkedToday, setNotMarkedToday] = useState([]);
  const [subjectReport, setSubjectReport] = useState({ requiredSubjectPercentage: 75, subjects: [] });
  const [historyDrawer, setHistoryDrawer] = useState(null);
  const [dispatching, setDispatching] = useState(false);
  const [loading, setLoading] = useState(true);

  const [filters, setFilters] = useState({
    academicYearId: '',
    date: new Date().toISOString().slice(0, 10),
    branchId: '',
    sectionId: '',
    yearId: '',
    subjectId: '',
    facultyId: '',
    search: '',
    status: '',
    minPct: '',
    maxPct: '',
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const rRes = await apiClient.get('/attendance/v2/reference-options');
      const rData = rRes.data?.data || rRes.data || {};
      setRefs(rData);
      const ay = filters.academicYearId || rData.academicYears?.find((y) => y.is_current)?.id || '';
      const q = {
        academicYearId: ay || undefined,
        date: filters.date || undefined,
        branchId: filters.branchId || undefined,
        sectionId: filters.sectionId || undefined,
        yearId: filters.yearId || undefined,
        subjectId: filters.subjectId || undefined,
        facultyId: filters.facultyId || undefined,
      };

      if (mode === 'overview' || mode === 'analytics') {
        const ovRes = await apiClient.get('/attendance/v2/overview', { params: q });
        setOverview(ovRes.data?.data || ovRes.data || null);
      } else if (mode === 'today') {
        const [ovRes, nmRes, recRes] = await Promise.all([
          apiClient.get('/attendance/v2/overview', { params: q }),
          apiClient.get('/attendance/v2/reports', { params: { type: 'not_marked', date: filters.date } }),
          apiClient.get('/attendance/v2/records', {
            params: { ...q, startDate: filters.date, endDate: filters.date, status: filters.status || undefined, search: filters.search || undefined },
          }),
        ]);
        setOverview(ovRes.data?.data || null);
        setNotMarkedToday(nmRes.data?.data || []);
        setAllRecords(recRes.data?.data || []);
      } else if (mode === 'subject-wise') {
        const subRes = await apiClient.get('/attendance/v2/subject-wise', { params: q });
        setSubjectReport(subRes.data?.data || { requiredSubjectPercentage: 75, subjects: [] });
      } else if (mode === 'semester-wise') {
        const repRes = await apiClient.get('/attendance/v2/reports', { params: { type: 'semester_wise' } });
        setSemesterReport(repRes.data?.data || []);
      } else if (mode === 'branch-wise' || mode === 'class-wise' || mode === 'section-wise') {
        const repRes = await apiClient.get('/attendance/v2/reports', { params: { type: mode === 'branch-wise' ? 'branch_wise' : 'section_wise' } });
        setBranchReport(repRes.data?.data || repRes.data || []);
      } else {
        const [stRes, recRes, subRes] = await Promise.all([
          apiClient.get('/attendance/v2/students', {
            params: {
              ...q,
              search: filters.search || undefined,
              status: filters.status || undefined,
              minPct: filters.minPct || undefined,
              maxPct: filters.maxPct || undefined,
            },
          }),
          mode === 'students'
            ? apiClient.get('/attendance/v2/records', {
                params: { ...q, status: filters.status || undefined, search: filters.search || undefined },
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

  const dispatchShortageAlerts = async (studentIds = null) => {
    setDispatching(true);
    try {
      const res = await apiClient.post('/attendance/v2/shortage-alerts/dispatch', {
        academicYearId: filters.academicYearId ? Number(filters.academicYearId) : null,
        branchId: filters.branchId ? Number(filters.branchId) : null,
        sectionId: filters.sectionId ? Number(filters.sectionId) : null,
        studentIds: studentIds || undefined,
      });
      const d = res.data?.data || {};
      toast.success(`Dispatched ${d.sentCount || 0} warning alert(s) (${d.skippedCooldown || 0} skipped due to 24h cooldown)`);
      if (studentIds) loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to dispatch shortage alerts');
    } finally {
      setDispatching(false);
    }
  };

  const exportRowsCsv = () => {
    if (!rows.length) return toast.error('No rows to export');
    const cols = ['admission_number', 'roll_number', 'full_name', 'branch_code', 'section_code', 'year_name', 'percentage', 'requiredPercentage', 'shortagePercentage', 'classesNeededForMinimum', 'shortageCategory'];
    const safeCell = (v) => {
      const s = String(v ?? '');
      const clean = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
      return `"${clean.replace(/"/g, '""')}"`;
    };
    const csv = [cols.join(','), ...rows.map((r) => cols.map((c) => safeCell(r[c])).join(','))].join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }));
    a.download = `attendance_${mode}_${filters.date}.csv`;
    a.click();
  };

  const c = overview?.cards || {};
  const ch = overview?.charts || {};

  const kpiCards = [
    { label: 'Enrolled Students', value: c.active_students ?? 0, to: '/dashboard/chairman/attendance/students', tone: 'text-slate-900' },
    { label: 'Active Faculty', value: c.active_faculty ?? 0, to: '/dashboard/chairman/attendance/faculty', tone: 'text-slate-900' },
    { label: 'Students Present', value: c.present_today ?? 0, to: '/dashboard/chairman/attendance/today', tone: 'text-emerald-700' },
    { label: 'Students Absent', value: c.absent_today ?? 0, to: '/dashboard/chairman/attendance/today', tone: 'text-rose-700' },
    { label: 'Approved Leave', value: c.leave_today ?? 0, to: '/dashboard/chairman/attendance/student-leaves', tone: 'text-blue-700' },
    { label: 'Marked Late', value: c.late_today ?? 0, to: '/dashboard/chairman/attendance/late-arrivals', tone: 'text-amber-700' },
    { label: 'Not Yet Submitted', value: c.unmarked_students_today ?? 0, to: '/dashboard/chairman/attendance/mark', tone: 'text-slate-700' },
    { label: 'Student Att %', value: `${c.overall_student_pct ?? 0}%`, to: '/dashboard/chairman/attendance/percentage-analysis', tone: 'text-blue-700' },
    { label: 'Faculty Present', value: c.faculty_present_today ?? 0, to: '/dashboard/chairman/attendance/faculty', tone: 'text-emerald-700' },
    { label: 'Faculty Absent', value: c.faculty_absent_today ?? 0, to: '/dashboard/chairman/attendance/faculty', tone: 'text-rose-700' },
    { label: 'Faculty On Leave', value: c.faculty_leave_today ?? 0, to: '/dashboard/chairman/attendance/faculty-leaves', tone: 'text-blue-700' },
    { label: 'Faculty Att %', value: `${c.faculty_attendance_pct ?? 0}%`, to: '/dashboard/chairman/attendance/faculty-records', tone: 'text-indigo-700' },
    { label: 'Classes Conducted', value: c.classes_conducted_today ?? 0, to: '/dashboard/chairman/attendance/today', tone: 'text-emerald-700' },
    { label: 'Pending Sections', value: c.pending_sections_today ?? 0, to: '/dashboard/chairman/attendance/mark', tone: 'text-amber-700' },
    { label: 'Pending Corrections', value: c.pending_corrections ?? 0, to: '/dashboard/chairman/attendance/corrections', tone: 'text-amber-700' },
    { label: 'Below Threshold', value: c.students_below_required ?? 0, to: '/dashboard/chairman/attendance/shortage', tone: 'text-rose-700' },
  ];

  const titles = {
    overview: 'Attendance Dashboard & Institutional Oversight',
    today: "Today's Live Attendance & Pending Submissions",
    analytics: 'Interactive Attendance Analytics & Trends',
    students: 'Student Attendance Register & Master Roster',
    'subject-wise': 'Subject-Wise Attendance & Class Cancellation Exclusion',
    'class-wise': 'Class-wise & Section-wise Attendance Comparison',
    'section-wise': 'Section-Wise Attendance Analytics',
    'branch-wise': 'Branch-Wise Attendance Comparison',
    'semester-wise': 'Semester / Study Year-Wise Attendance Summary',
    'percentage-analysis': 'Centralized Attendance Percentage Analysis',
    shortage: 'Attendance Shortage Monitoring & Defaulter List',
    'low-attendance': 'Attendance Defaulter List (< Required Policy %)',
    'shortage-alerts': 'Shortage Alerts & Parent Warning Dispatch',
  };

  const isLowMode = mode === 'shortage' || mode === 'low-attendance' || mode === 'shortage-alerts';
  const showStudentTable = mode === 'students' || mode === 'percentage-analysis' || isLowMode;

  const dailyTrendChartData = useMemo(
    () => (ch.dailyTrends || []).map((d) => ({ label: String(d.date).slice(5), present: Number(d.present_count || 0), absent: Number(d.absent_count || 0), leave: Number(d.leave_count || 0) })),
    [ch.dailyTrends]
  );
  const branchChartData = useMemo(
    () => (ch.branchComparison || []).map((b) => ({ label: b.branch_code, pct: Number(b.attendance_pct || 0) })),
    [ch.branchComparison]
  );
  const sectionChartData = useMemo(
    () => (ch.sectionComparison || []).slice(0, 8).map((s) => ({ label: s.section_code, pct: Number(s.attendance_pct || 0) })),
    [ch.sectionComparison]
  );
  const facTrendChartData = useMemo(
    () => (ch.facultyTrends || []).map((d) => ({ label: String(d.date).slice(5), present: Number(d.present_count || 0), absent: Number(d.absent_count || 0) })),
    [ch.facultyTrends]
  );
  const shortageTrendChartData = useMemo(
    () => (ch.shortageTrends || []).map((d) => ({ label: d.month_key, avgPct: Number(d.avg_pct || 0), absent: Number(d.absent_students || 0) })),
    [ch.shortageTrends]
  );
  const stuDistData = useMemo(
    () => (ch.studentDistribution || []).filter((x) => x.value > 0),
    [ch.studentDistribution]
  );
  const facDistData = useMemo(
    () => (ch.facultyDistribution || []).filter((x) => x.value > 0),
    [ch.facultyDistribution]
  );

  const renderChartsGrid = () => (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
      <LineChart
        title="Daily Student Attendance Trend"
        subtitle="Present, Absent & Leave marks (last 14 days)"
        data={dailyTrendChartData}
        series={[
          { key: 'present', name: 'Present', color: '#10b981' },
          { key: 'absent', name: 'Absent', color: '#ef4444' },
          { key: 'leave', name: 'Leave', color: '#3b82f6' },
        ]}
        xAxisKey="label"
        height={240}
      />
      <BarChart
        title="Branch-Wise Attendance %"
        subtitle="Actual recorded session percentages by branch"
        data={branchChartData}
        series={[{ key: 'pct', name: 'Attendance %', color: '#2563eb' }]}
        xAxisKey="label"
        yAxisFormatter={(v) => `${v}%`}
        height={240}
      />
      <BarChart
        title="Section-Wise Attendance %"
        subtitle="Top sections by cumulative attendance"
        data={sectionChartData}
        series={[{ key: 'pct', name: 'Attendance %', color: '#0f766e' }]}
        xAxisKey="label"
        horizontal
        yAxisFormatter={(v) => `${v}%`}
        height={240}
      />
      <PieChart
        title="Student Attendance Distribution"
        subtitle="Distribution against configured policy thresholds"
        data={stuDistData}
        labelKey="label"
        dataKey="value"
        height={240}
        donut
      />
      <LineChart
        title="Faculty Attendance Trend"
        subtitle="Daily faculty present vs absent (last 14 days)"
        data={facTrendChartData}
        series={[
          { key: 'present', name: 'Present', color: '#4f46e5' },
          { key: 'absent', name: 'Absent', color: '#f43f5e' },
        ]}
        xAxisKey="label"
        height={240}
      />
      <LineChart
        title="Monthly Attendance & Shortage Trend"
        subtitle="Average monthly attendance % across sessions"
        data={shortageTrendChartData}
        series={[
          { key: 'avgPct', name: 'Avg %', color: '#0ea5e9' },
        ]}
        xAxisKey="label"
        height={240}
      />
      {facDistData.length > 0 && (
        <PieChart
          title="Faculty Status Distribution (30 Days)"
          subtitle="Breakdown by recorded faculty attendance status"
          data={facDistData}
          labelKey="label"
          dataKey="value"
          height={240}
          donut
        />
      )}
    </div>
  );

  return (
    <PageTransition>
      <div className="space-y-6">
        <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-blue-600">Canonical Attendance Engine • Neon PostgreSQL</span>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 mt-0.5">{titles[mode] || 'Attendance Analytics'}</h1>
          </div>
          <div className="flex flex-wrap gap-2">
            <button onClick={loadData} className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-xl border border-slate-200 bg-white hover:bg-slate-50">
              <RefreshCw className="w-3.5 h-3.5" /> Refresh
            </button>
            {showStudentTable && rows.length > 0 && (
              <button onClick={exportRowsCsv} className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-xl border border-slate-200 bg-white hover:bg-slate-50">
                <Download className="w-3.5 h-3.5" /> Export CSV
              </button>
            )}
            {isLowMode && (
              <button onClick={() => dispatchShortageAlerts()} disabled={dispatching} className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-xl bg-amber-600 hover:bg-amber-700 text-white">
                <Send className="w-3.5 h-3.5" /> {dispatching ? 'Dispatching...' : 'Send Warning Notices'}
              </button>
            )}
            <button onClick={() => navigate('/dashboard/chairman/attendance/mark')} className="px-4 py-2 text-xs font-semibold rounded-xl bg-blue-600 hover:bg-blue-700 text-white">
              Mark Attendance
            </button>
          </div>
        </div>

        {/* Full Institutional Filters */}
        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-2xs grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-8 gap-2.5 text-xs">
          <select value={filters.academicYearId} onChange={(e) => setFilters((p) => ({ ...p, academicYearId: e.target.value }))} className="px-2.5 py-2 border border-slate-200 rounded-xl bg-white">
            <option value="">Academic Year</option>
            {refs.academicYears?.map((y) => <option key={y.id} value={y.id}>{y.name}</option>)}
          </select>
          <select value={filters.branchId} onChange={(e) => setFilters((p) => ({ ...p, branchId: e.target.value, sectionId: '' }))} className="px-2.5 py-2 border border-slate-200 rounded-xl bg-white">
            <option value="">All Branches</option>
            {refs.branches?.map((b) => <option key={b.id} value={b.id}>{b.code} — {b.name}</option>)}
          </select>
          <select value={filters.yearId} onChange={(e) => setFilters((p) => ({ ...p, yearId: e.target.value }))} className="px-2.5 py-2 border border-slate-200 rounded-xl bg-white">
            <option value="">All Years / Sem</option>
            {refs.years?.map((y) => <option key={y.id} value={y.id}>{y.name}</option>)}
          </select>
          <select value={filters.sectionId} onChange={(e) => setFilters((p) => ({ ...p, sectionId: e.target.value }))} className="px-2.5 py-2 border border-slate-200 rounded-xl bg-white">
            <option value="">All Sections</option>
            {refs.sections?.filter((s) => !filters.branchId || String(s.branch_id) === String(filters.branchId)).map((s) => (
              <option key={s.id} value={s.id}>{s.code || s.name}</option>
            ))}
          </select>
          <select value={filters.subjectId} onChange={(e) => setFilters((p) => ({ ...p, subjectId: e.target.value }))} className="px-2.5 py-2 border border-slate-200 rounded-xl bg-white">
            <option value="">All Subjects</option>
            {refs.subjects?.map((sub) => <option key={sub.id} value={sub.id}>{sub.code} — {sub.name}</option>)}
          </select>
          <select value={filters.facultyId} onChange={(e) => setFilters((p) => ({ ...p, facultyId: e.target.value }))} className="px-2.5 py-2 border border-slate-200 rounded-xl bg-white">
            <option value="">All Faculty</option>
            {refs.faculty?.map((f) => <option key={f.id} value={f.id}>{f.full_name}</option>)}
          </select>
          <input type="date" value={filters.date} onChange={(e) => setFilters((p) => ({ ...p, date: e.target.value }))} className="px-2.5 py-2 border border-slate-200 rounded-xl" />
          <input value={filters.search} onChange={(e) => setFilters((p) => ({ ...p, search: e.target.value }))} placeholder="Search roll / name..." className="px-2.5 py-2 border border-slate-200 rounded-xl" />
        </div>

        {loading && <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center text-sm text-slate-500">Loading real-time attendance records...</div>}

        {!loading && mode === 'overview' && (
          <>
            <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-8 gap-3">
              {kpiCards.map((k) => (
                <button key={k.label} onClick={() => navigate(k.to)} className="text-left bg-white border border-slate-200 hover:border-blue-400 rounded-2xl p-3.5 shadow-2xs transition-colors">
                  <div className="text-[11px] font-semibold text-slate-500 leading-tight">{k.label}</div>
                  <div className={`text-xl font-bold mt-1.5 tabular-nums ${k.tone}`}>{k.value}</div>
                </button>
              ))}
            </div>
            {renderChartsGrid()}
          </>
        )}

        {!loading && mode === 'analytics' && renderChartsGrid()}

        {!loading && mode === 'today' && (
          <div className="space-y-5">
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
              <div className="bg-white border border-slate-200 rounded-2xl p-4"><div className="text-[11px] text-slate-500">Present Today</div><div className="text-2xl font-bold text-emerald-700 mt-1">{c.present_today ?? 0}</div></div>
              <div className="bg-white border border-slate-200 rounded-2xl p-4"><div className="text-[11px] text-slate-500">Absent Today</div><div className="text-2xl font-bold text-rose-700 mt-1">{c.absent_today ?? 0}</div></div>
              <div className="bg-white border border-slate-200 rounded-2xl p-4"><div className="text-[11px] text-slate-500">Approved Leave</div><div className="text-2xl font-bold text-blue-700 mt-1">{c.leave_today ?? 0}</div></div>
              <div className="bg-white border border-slate-200 rounded-2xl p-4"><div className="text-[11px] text-slate-500">Late Arrivals</div><div className="text-2xl font-bold text-amber-700 mt-1">{c.late_today ?? 0}</div></div>
              <div className="bg-white border border-slate-200 rounded-2xl p-4"><div className="text-[11px] text-slate-500">Classes Conducted</div><div className="text-2xl font-bold text-slate-900 mt-1">{c.classes_conducted_today ?? 0}</div></div>
              <div className="bg-white border border-slate-200 rounded-2xl p-4"><div className="text-[11px] text-slate-500">Sections Pending</div><div className="text-2xl font-bold text-amber-700 mt-1">{notMarkedToday.length}</div></div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-3">
                <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5"><AlertTriangle className="w-4 h-4 text-amber-600" /> Sections Pending Submission ({filters.date})</h2>
                <div className="space-y-2 max-h-80 overflow-y-auto text-xs">
                  {notMarkedToday.map((s) => (
                    <div key={`${s.branch_code}-${s.section_code}`} className="p-3 rounded-xl border border-amber-200 bg-amber-50/50 flex items-center justify-between">
                      <div>
                        <div className="font-bold text-slate-900">{s.branch_code} • {s.section_code}</div>
                        <div className="text-slate-600">{s.enrolled_students} enrolled student(s)</div>
                      </div>
                      <button onClick={() => navigate('/dashboard/chairman/attendance/mark')} className="px-2.5 py-1 rounded-lg bg-amber-600 text-white font-semibold">Mark</button>
                    </div>
                  ))}
                  {!notMarkedToday.length && <p className="text-xs text-emerald-700 bg-emerald-50 p-3 rounded-xl font-semibold">All enrolled sections submitted for {filters.date}.</p>}
                </div>
              </div>

              <div className="lg:col-span-2 bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs overflow-x-auto space-y-3">
                <div className="flex flex-wrap justify-between items-center gap-2">
                  <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5"><CalendarCheck className="w-4 h-4 text-blue-600" /> Today's Marked Student Logs ({allRecords.length})</h2>
                  <select value={filters.status} onChange={(e) => setFilters((p) => ({ ...p, status: e.target.value }))} className="px-2.5 py-1 text-xs border border-slate-200 rounded-xl bg-white">
                    <option value="">All Statuses</option>
                    {Object.keys(STATUS_BADGE).map((st) => <option key={st} value={st}>{st}</option>)}
                  </select>
                </div>
                <table className="w-full text-xs text-left">
                  <thead>
                    <tr className="border-b border-slate-200 text-[11px] text-slate-500 uppercase">
                      <th className="py-2 pr-3">Student</th>
                      <th className="py-2 pr-3">Branch / Sec</th>
                      <th className="py-2 pr-3">Period / Subject</th>
                      <th className="py-2">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {allRecords.map((r) => (
                      <tr key={r.id} className="border-b border-slate-100">
                        <td className="py-2 pr-3 font-semibold">{r.student_name} <span className="text-slate-400">({r.admission_number})</span></td>
                        <td className="py-2 pr-3">{r.branch_code} • {r.section_code}</td>
                        <td className="py-2 pr-3">{r.session_period ? `P${r.session_period}` : 'Daily'} • {r.subject_name}</td>
                        <td className="py-2"><span className={`px-2 py-0.5 rounded-full border text-[11px] font-bold ${STATUS_BADGE[r.status] || 'bg-slate-50 text-slate-700 border-slate-200'}`}>{r.status}</span></td>
                      </tr>
                    ))}
                    {!allRecords.length && <tr><td colSpan={4} className="py-6 text-center text-slate-400">No attendance marked yet for {filters.date}.</td></tr>}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {!loading && mode === 'semester-wise' && (
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] text-slate-500 uppercase">
                  <th className="py-2 pr-3">Semester / Study Year</th>
                  <th className="py-2 pr-3">Branch</th>
                  <th className="py-2 pr-3">Attended / Eligible Marks</th>
                  <th className="py-2 pr-3">Absent Marks</th>
                  <th className="py-2">Attendance %</th>
                </tr>
              </thead>
              <tbody>
                {semesterReport.map((r, i) => (
                  <tr key={i} className="border-b border-slate-100">
                    <td className="py-2.5 pr-3 font-semibold">{r.semester_or_year}</td>
                    <td className="py-2.5 pr-3">{r.branch_code || 'All'}</td>
                    <td className="py-2.5 pr-3">{r.attended_marks} / {r.total_marks}</td>
                    <td className="py-2.5 pr-3 text-rose-700">{r.absent_marks}</td>
                    <td className="py-2.5 font-bold text-blue-700">{r.percentage}%</td>
                  </tr>
                ))}
                {!semesterReport.length && <tr><td colSpan={5} className="py-6 text-center text-slate-400">No semester/year attendance data found.</td></tr>}
              </tbody>
            </table>
          </div>
        )}

        {!loading && mode === 'subject-wise' && (
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs overflow-x-auto space-y-3">
            <div className="text-xs text-slate-600">
              Minimum Subject Threshold: <strong>{subjectReport.requiredSubjectPercentage}%</strong> (Cancelled classes excluded from denominator)
            </div>
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] text-slate-500 uppercase">
                  <th className="py-2 pr-3">Subject</th>
                  <th className="py-2 pr-3">Scheduled / Held</th>
                  <th className="py-2 pr-3">Cancelled Excluded</th>
                  <th className="py-2 pr-3">Attended / Total Marks</th>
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
                    <td className={`py-2.5 font-bold ${Number(s.percentage) >= subjectReport.requiredSubjectPercentage ? 'text-emerald-700' : 'text-rose-700'}`}>{s.percentage}%</td>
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
              <div className="p-3 rounded-xl bg-blue-50 border border-blue-200 text-xs text-blue-900 flex flex-wrap items-center justify-between gap-2">
                <span>
                  Policy Minimum: <strong>{refs.policy?.minimum_percentage ?? 75}%</strong> • Subject Min: <strong>{refs.policy?.subject_minimum_percentage ?? 75}%</strong> • Warning: <strong>{refs.policy?.warning_percentage ?? 80}%</strong> • Critical: <strong>{refs.policy?.critical_percentage ?? 65}%</strong>
                </span>
                <div className="flex items-center gap-2">
                  <input type="number" min="0" max="100" value={filters.minPct} onChange={(e) => setFilters((p) => ({ ...p, minPct: e.target.value }))} placeholder="Min %" className="w-20 px-2 py-1 bg-white border border-blue-200 rounded-lg" />
                  <input type="number" min="0" max="100" value={filters.maxPct} onChange={(e) => setFilters((p) => ({ ...p, maxPct: e.target.value }))} placeholder="Max %" className="w-20 px-2 py-1 bg-white border border-blue-200 rounded-lg" />
                </div>
              </div>
            )}

            {mode === 'students' && (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex rounded-xl border border-slate-200 p-1 bg-slate-50 text-xs">
                  <button onClick={() => setStudentViewTab('summary')} className={`px-3 py-1 rounded-lg font-semibold ${studentViewTab === 'summary' ? 'bg-white shadow-2xs text-blue-700' : 'text-slate-600'}`}>Student Attendance Register ({rows.length})</button>
                  <button onClick={() => setStudentViewTab('records')} className={`px-3 py-1 rounded-lg font-semibold ${studentViewTab === 'records' ? 'bg-white shadow-2xs text-blue-700' : 'text-slate-600'}`}>All Date/Period Marks ({allRecords.length})</button>
                </div>
                {studentViewTab === 'records' && (
                  <select value={filters.status} onChange={(e) => setFilters((p) => ({ ...p, status: e.target.value }))} className="px-3 py-1.5 text-xs border border-slate-200 rounded-xl bg-white">
                    <option value="">All Statuses</option>
                    {Object.keys(STATUS_BADGE).map((st) => <option key={st} value={st}>{st}</option>)}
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
                      <td className="py-2"><span className={`px-2 py-0.5 rounded-full border font-bold ${STATUS_BADGE[rec.status] || 'bg-slate-50 text-slate-700 border-slate-200'}`}>{rec.status}</span></td>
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
                    <th className="py-2 pr-3">Branch / Sec / Year</th>
                    <th className="py-2 pr-3">Today</th>
                    <th className="py-2 pr-3">P / A / L / Late</th>
                    <th className="py-2 pr-3">Attendance %</th>
                    {isLowMode && <th className="py-2 pr-3">Shortage / Needed</th>}
                    {isLowMode && <th className="py-2 pr-3">Last Notified</th>}
                    <th className="py-2 pr-3">Category</th>
                    <th className="py-2">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.enrollment_id} className="border-b border-slate-100">
                      <td className="py-2.5 pr-3 flex items-center gap-2.5">
                        {r.profile_photo_url ? (
                          <img src={r.profile_photo_url} alt={r.full_name} className="w-8 h-8 rounded-full object-cover border border-slate-200 flex-shrink-0" />
                        ) : (
                          <div className="w-8 h-8 rounded-full bg-slate-100 text-slate-600 font-bold text-[11px] flex items-center justify-center flex-shrink-0">
                            {String(r.full_name || 'S').slice(0, 1).toUpperCase()}
                          </div>
                        )}
                        <div>
                          <div className="font-bold text-slate-900">{r.full_name}</div>
                          <div className="text-[11px] text-slate-500">{r.admission_number} {r.roll_number ? `• Roll ${r.roll_number}` : ''}</div>
                        </div>
                      </td>
                      <td className="py-2.5 pr-3">{r.branch_code} • {r.section_code} <div className="text-[11px] text-slate-400">{r.year_name || ''} {r.academic_year_name ? `• ${r.academic_year_name}` : ''}</div></td>
                      <td className="py-2.5 pr-3">
                        {r.today_status ? (
                          <span className={`px-2 py-0.5 rounded-full border text-[10px] font-bold ${STATUS_BADGE[r.today_status] || 'bg-slate-50 text-slate-700 border-slate-200'}`}>{r.today_status}</span>
                        ) : (
                          <span className="text-[11px] text-slate-400">Not Marked</span>
                        )}
                      </td>
                      <td className="py-2.5 pr-3 tabular-nums">{r.presentDays}P • {r.absentDays}A • {r.approvedLeaveDays}L • {r.lateArrivals}Lt</td>
                      <td className="py-2.5 pr-3 font-bold tabular-nums">{r.percentage}%</td>
                      {isLowMode && (
                        <td className="py-2.5 pr-3 text-rose-700 font-semibold">
                          -{r.shortagePercentage}% ({r.classesNeededForMinimum} cls needed)
                        </td>
                      )}
                      {isLowMode && (
                        <td className="py-2.5 pr-3 text-slate-500">
                          {r.last_notification_date ? new Date(r.last_notification_date).toLocaleDateString() : 'Never'}
                        </td>
                      )}
                      <td className="py-2.5 pr-3">
                        <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${r.shortageCategory === 'Safe' ? 'bg-emerald-50 text-emerald-700' : r.shortageCategory === 'Warning' ? 'bg-amber-50 text-amber-700' : 'bg-rose-50 text-rose-700'}`}>
                          {r.shortageCategory}
                        </span>
                      </td>
                      <td className="py-2.5 flex items-center gap-1.5">
                        <button onClick={() => openStudentProfile(r.student_id)} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 font-semibold">
                          <Eye className="w-3 h-3" /> Details
                        </button>
                        {isLowMode && (
                          <button onClick={() => dispatchShortageAlerts([r.student_id])} disabled={dispatching} className="px-2 py-1 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-900 font-semibold">
                            Warn
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                  {!rows.length && <tr><td colSpan={9} className="py-6 text-center text-slate-400">No students match this criteria.</td></tr>}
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
                    <span className={`px-2 py-0.5 rounded-full border font-bold ${STATUS_BADGE[h.status] || 'bg-slate-50 text-slate-700 border-slate-200'}`}>{h.status}</span>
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
