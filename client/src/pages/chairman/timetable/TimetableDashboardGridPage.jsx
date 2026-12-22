import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Clock, Layers, Users, BookOpen, AlertTriangle, CheckCircle2,
  Printer, Download, Filter, Calendar, Building, ArrowRight, RefreshCw
} from 'lucide-react';
import apiClient from '../../../api/client';
import { PageTransition } from '../../../components/common/PageTransition';
import { BarChart, PieChart } from '../../../components/charts';
import { useToast } from '../../../hooks';

const sanitizeCsvCell = (val) => {
  const s = String(val ?? '');
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return `"${safe.replace(/"/g, '""')}"`;
};

const DAYS = [
  { id: 1, label: 'Monday', short: 'Mon' },
  { id: 2, label: 'Tuesday', short: 'Tue' },
  { id: 3, label: 'Wednesday', short: 'Wed' },
  { id: 4, label: 'Thursday', short: 'Thu' },
  { id: 5, label: 'Friday', short: 'Fri' },
  { id: 6, label: 'Saturday', short: 'Sat' },
];

export default function TimetableDashboardGridPage({ mode = 'overview' }) {
  const navigate = useNavigate();
  const toast = useToast();
  const [refs, setRefs] = useState({ academicYears: [], branches: [], years: [], sections: [], subjects: [], faculty: [] });
  const [overview, setOverview] = useState(null);
  const [entries, setEntries] = useState([]);
  const [periods, setPeriods] = useState([]);
  const [reqRows, setReqRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [viewLayout, setViewLayout] = useState('weekly'); // weekly | daily
  const [activeDay, setActiveDay] = useState(1);

  const [filters, setFilters] = useState({
    academicYearId: '',
    branchId: '',
    yearId: '',
    sectionId: '',
    facultyId: '',
    subjectId: '',
    classroomId: '',
    labId: '',
    status: '',
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const rRes = await apiClient.get('/timetables/v2/reference-options');
      const rData = rRes.data?.data || rRes.data || {};
      setRefs(rData);

      const ay = filters.academicYearId || rData.academicYears?.find((y) => y.is_current)?.id || '';
      const q = { ...filters, academicYearId: ay };

      if (mode === 'overview') {
        const ovRes = await apiClient.get('/timetables/v2/overview', { params: q });
        setOverview(ovRes.data?.data || ovRes.data || null);
      } else {
        const [entRes, prRes, rqRes] = await Promise.all([
          apiClient.get('/timetables/v2/entries', { params: q }),
          apiClient.get('/timetables/v2/periods'),
          apiClient.get('/timetables/v2/subject-requirements', { params: { academicYearId: ay || undefined, sectionId: filters.sectionId || undefined } }),
        ]);
        setEntries(entRes.data?.data || entRes.data || []);
        setPeriods((prRes.data?.data || prRes.data || []).slice(0, 14));
        setReqRows(rqRes.data?.data || rqRes.data || []);
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to load timetable view');
    } finally {
      setLoading(false);
    }
  }, [mode, filters]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const exportCsv = () => {
    if (!entries.length) return toast.error('No schedule entries to export');
    const headers = ['Day', 'Period', 'Time', 'Branch', 'Section', 'Subject', 'Faculty', 'Room', 'Type', 'Status'];
    const lines = [
      headers.join(','),
      ...entries.map((e) => [
        DAYS.find((d) => d.id === Number(e.day_of_week))?.label || e.day_of_week,
        e.period_name || e.period_number || '',
        `${String(e.start_time || '').slice(0, 5)}-${String(e.end_time || '').slice(0, 5)}`,
        e.branch_code || '',
        e.section_code || e.section_name || '',
        e.subject_name || '',
        e.faculty_name || '',
        e.room_number || 'Unassigned',
        e.class_type || 'THEORY',
        e.config_status || e.status || 'ACTIVE',
      ].map(sanitizeCsvCell).join(',')),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `timetable_${mode}_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
  };

  const uniquePeriods = useMemo(() => {
    const map = new Map();
    for (const p of periods) {
      const k = Number(p.period_number);
      if (!map.has(k)) map.set(k, p);
    }
    if (!map.size) {
      for (const e of entries) {
        const k = Number(e.period_number || 1);
        if (!map.has(k)) map.set(k, { id: e.period_id || k, period_number: k, period_name: e.period_name || `Period ${k}`, start_time: e.start_time, end_time: e.end_time, is_break: false });
      }
    }
    return [...map.values()].sort((a, b) => a.period_number - b.period_number);
  }, [periods, entries]);

  const entryBySlot = useMemo(() => {
    const m = new Map();
    for (const e of entries) {
      const k = `${e.day_of_week}:${e.period_number || e.period_id}`;
      if (!m.has(k)) m.set(k, []);
      m.get(k).push(e);
    }
    return m;
  }, [entries]);

  const cards = overview?.cards || {};
  const charts = overview?.charts || {};

  const dailyChartData = useMemo(
    () =>
      DAYS.map((d) => {
        const row = (charts.dailyDistribution || []).find((x) => Number(x.day_of_week) === d.id);
        return { label: d.short, periods: Number(row?.period_count || 0) };
      }),
    [charts.dailyDistribution]
  );

  const conflictPieData = useMemo(() => {
    const grouped = new Map();
    for (const cs of charts.conflictStats || []) {
      const k = String(cs.severity || 'INFO').toUpperCase();
      grouped.set(k, (grouped.get(k) || 0) + Number(cs.count || 0));
    }
    const palette = { CRITICAL: '#DC2626', WARNING: '#D97706', INFO: '#2563EB' };
    return [...grouped.entries()]
      .filter(([, v]) => v > 0)
      .map(([label, value]) => ({ label, value, color: palette[label] || '#64748B' }));
  }, [charts.conflictStats]);

  const kpiCards = [
    { label: 'Total Branches', value: cards.total_branches ?? 0, icon: Building, tone: 'indigo', to: '/dashboard/chairman/timetables/branch-wise' },
    { label: 'Total Sections', value: cards.total_sections ?? 0, icon: Layers, tone: 'blue', to: '/dashboard/chairman/timetables/section-wise' },
    { label: 'Active Faculty', value: cards.total_active_faculty ?? 0, icon: Users, tone: 'cyan', to: '/dashboard/chairman/timetables/faculty-wise' },
    { label: 'Total Subjects', value: cards.total_subjects ?? 0, icon: BookOpen, tone: 'violet', to: '/dashboard/chairman/timetables/subject-wise' },
    { label: 'Classrooms', value: cards.total_classrooms ?? 0, icon: Building, tone: 'slate', to: '/dashboard/chairman/timetables/classroom-wise' },
    { label: 'Laboratories', value: cards.total_laboratories ?? 0, icon: Building, tone: 'indigo', to: '/dashboard/chairman/timetables/lab-wise' },
    { label: 'Active Timetables', value: cards.active_timetables ?? 0, icon: Layers, tone: 'blue', to: '/dashboard/chairman/timetables/academic' },
    { label: 'Published Timetables', value: cards.published_timetables ?? 0, icon: CheckCircle2, tone: 'emerald', to: '/dashboard/chairman/timetables/publishing' },
    { label: 'Pending Approvals', value: cards.pending_approvals ?? 0, icon: Calendar, tone: 'amber', to: '/dashboard/chairman/timetables/publishing' },
    { label: 'Sections Scheduled', value: cards.sections_with_timetables ?? 0, icon: BookOpen, tone: 'emerald', to: '/dashboard/chairman/timetables/section-wise' },
    { label: 'Faculty Allocation', value: `${cards.faculty_allocation_pct ?? 0}%`, icon: Users, tone: 'cyan', to: '/dashboard/chairman/timetables/faculty-wise' },
    { label: 'Room Allocation', value: `${cards.room_allocation_pct ?? 0}%`, icon: Building, tone: 'blue', to: '/dashboard/chairman/timetables/room-allocation' },
    { label: 'Total Weekly Periods', value: cards.total_weekly_periods ?? 0, icon: Clock, tone: 'slate', to: '/dashboard/chairman/timetables/class-wise' },
    { label: 'Unassigned Periods', value: cards.unassigned_periods ?? 0, icon: AlertTriangle, tone: cards.unassigned_periods > 0 ? 'amber' : 'emerald', to: '/dashboard/chairman/timetables/subject-wise' },
    { label: 'Faculty Conflicts', value: cards.faculty_conflicts ?? 0, icon: AlertTriangle, tone: cards.faculty_conflicts > 0 ? 'rose' : 'emerald', to: '/dashboard/chairman/timetables/conflicts' },
    { label: 'Classroom Conflicts', value: cards.classroom_conflicts ?? 0, icon: AlertTriangle, tone: cards.classroom_conflicts > 0 ? 'rose' : 'emerald', to: '/dashboard/chairman/timetables/conflicts' },
    { label: 'Workload Alerts', value: cards.workload_alerts ?? 0, icon: AlertTriangle, tone: cards.workload_alerts > 0 ? 'amber' : 'emerald', to: '/dashboard/chairman/timetables/faculty-summary' },
    { label: 'Upcoming Changes', value: cards.upcoming_changes ?? 0, icon: Calendar, tone: 'amber', to: '/dashboard/chairman/timetables/change-requests' },
  ];

  const modeTitles = {
    overview: 'Timetable Overview Dashboard',
    master: 'Master College Timetable Matrix',
    'year-wise': 'Academic Year Timetable Explorer',
    'class-wise': 'Class-wise Weekly & Daily Timetable',
    'faculty-wise': 'Faculty-wise Personal & Roster Timetable',
    'branch-wise': 'Branch-wise Section Schedule Comparison',
    'section-wise': 'Section-wise Complete Timetable',
    'subject-wise': 'Subject-wise Weekly Period Allocation & Audit',
    'classroom-wise': 'Classroom-wise Occupancy Schedule',
    'lab-wise': 'Laboratory-wise Practical Session Schedule',
  };

  return (
    <PageTransition>
      <div className="space-y-6">
        <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-2xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-blue-600">Enterprise Timetable Engine</span>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 mt-0.5">{modeTitles[mode] || 'Timetable Explorer'}</h1>
            <p className="text-xs text-slate-500 mt-1">
              Single source of truth synchronized across Academic Year, Branch, Section, Faculty, Subject & Classrooms.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {mode !== 'overview' && (
              <>
                <button onClick={() => window.print()} className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold border border-slate-200 rounded-xl hover:bg-slate-50 text-slate-700">
                  <Printer className="w-3.5 h-3.5" /> Print
                </button>
                <button onClick={exportCsv} className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold border border-slate-200 rounded-xl hover:bg-slate-50 text-slate-700">
                  <Download className="w-3.5 h-3.5" /> Export CSV
                </button>
              </>
            )}
            <button onClick={() => navigate('/dashboard/chairman/timetables/create')} className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-xl bg-blue-600 hover:bg-blue-700 text-white">
              Open Schedule Builder <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Dynamic Filter Bar */}
        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-2xs grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <select value={filters.academicYearId} onChange={(e) => setFilters((p) => ({ ...p, academicYearId: e.target.value }))} className="px-3 py-2 text-xs border border-slate-200 rounded-xl bg-white">
            <option value="">Current / All Academic Years</option>
            {refs.academicYears?.map((y) => <option key={y.id} value={y.id}>{y.name}</option>)}
          </select>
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
          <select value={filters.facultyId} onChange={(e) => setFilters((p) => ({ ...p, facultyId: e.target.value }))} className="px-3 py-2 text-xs border border-slate-200 rounded-xl bg-white">
            <option value="">All Faculty</option>
            {refs.faculty?.map((f) => <option key={f.id} value={f.id}>{f.full_name} ({f.employee_code})</option>)}
          </select>
          {mode === 'overview' ? (
            <select value={filters.status} onChange={(e) => setFilters((p) => ({ ...p, status: e.target.value }))} className="px-3 py-2 text-xs border border-slate-200 rounded-xl bg-white">
              <option value="">All Publication Statuses</option>
              <option value="DRAFT">Draft</option>
              <option value="UNDER_REVIEW">Under Review</option>
              <option value="APPROVED">Approved</option>
              <option value="PUBLISHED">Published</option>
            </select>
          ) : mode === 'classroom-wise' ? (
            <select value={filters.classroomId} onChange={(e) => setFilters((p) => ({ ...p, classroomId: e.target.value }))} className="px-3 py-2 text-xs border border-slate-200 rounded-xl bg-white">
              <option value="">All Classrooms</option>
              {refs.classrooms?.map((c) => <option key={c.id} value={c.id}>{c.room_number} ({c.room_type})</option>)}
            </select>
          ) : mode === 'lab-wise' ? (
            <select value={filters.labId} onChange={(e) => setFilters((p) => ({ ...p, labId: e.target.value }))} className="px-3 py-2 text-xs border border-slate-200 rounded-xl bg-white">
              <option value="">All Laboratories</option>
              {refs.labs?.map((l) => <option key={l.id} value={l.id}>{l.code} — {l.name}</option>)}
            </select>
          ) : mode === 'year-wise' ? (
            <select value={filters.yearId} onChange={(e) => setFilters((p) => ({ ...p, yearId: e.target.value }))} className="px-3 py-2 text-xs border border-slate-200 rounded-xl bg-white">
              <option value="">All Academic Years (1st/2nd Year)</option>
              {refs.years?.map((y) => <option key={y.id} value={y.id}>{y.name}</option>)}
            </select>
          ) : (
            <select value={filters.subjectId} onChange={(e) => setFilters((p) => ({ ...p, subjectId: e.target.value }))} className="px-3 py-2 text-xs border border-slate-200 rounded-xl bg-white">
              <option value="">All Subjects</option>
              {refs.subjects?.map((sub) => <option key={sub.id} value={sub.id}>{sub.code} — {sub.name}</option>)}
            </select>
          )}
        </div>

        {loading && <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center text-sm text-slate-500">Loading real timetable metrics...</div>}

        {!loading && mode === 'overview' && (
          <>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-3.5">
              {kpiCards.map((c) => (
                <button key={c.label} onClick={() => navigate(c.to)} className="text-left bg-white border border-slate-200 hover:border-blue-400 rounded-2xl p-4 shadow-2xs transition-all group">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold text-slate-500">{c.label}</span>
                    <c.icon className="w-4 h-4 text-blue-600 group-hover:scale-110 transition-transform" />
                  </div>
                  <div className="text-2xl font-bold text-slate-900 mt-2">{c.value}</div>
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs">
                <h2 className="text-sm font-bold text-slate-900 mb-3">Branch Timetable Completion</h2>
                <div className="space-y-3">
                  {(charts.byBranch || []).map((b) => {
                    const pct = b.total_sections ? Math.round((b.scheduled_sections / b.total_sections) * 100) : 0;
                    return (
                      <div key={b.branch_code}>
                        <div className="flex justify-between text-xs font-medium text-slate-700 mb-1">
                          <span>{b.branch_code} ({b.branch_name})</span>
                          <span>{b.scheduled_sections}/{b.total_sections} sections ({b.total_periods} periods)</span>
                        </div>
                        <div className="h-2.5 bg-slate-100 rounded-full overflow-hidden">
                          <div className="h-full bg-blue-600 rounded-full" style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs">
                <h2 className="text-sm font-bold text-slate-900 mb-3">Faculty Weekly Period Distribution</h2>
                <div className="space-y-2.5">
                  {(charts.facultyWorkload || []).slice(0, 6).map((f) => {
                    const pct = f.max_weekly_periods ? Math.min(100, Math.round((f.weekly_periods / f.max_weekly_periods) * 100)) : 0;
                    return (
                      <div key={f.id}>
                        <div className="flex justify-between text-xs font-medium text-slate-700 mb-1">
                          <span>{f.faculty_name}</span>
                          <span>{f.weekly_periods} / {f.max_weekly_periods || 24} periods</span>
                        </div>
                        <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                          <div className={`h-full rounded-full ${pct > 90 ? 'bg-amber-500' : 'bg-emerald-600'}`} style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <BarChart
                title="Daily Scheduled Periods (Mon–Sat)"
                subtitle="Active teaching periods distributed across the week"
                data={dailyChartData}
                xAxisKey="label"
                series={[{ key: 'periods', name: 'Periods', color: '#2563EB' }]}
                height={240}
                empty={dailyChartData.every((d) => d.periods === 0)}
              />

              <PieChart
                title="Open Conflict Severity Breakdown"
                subtitle="Live backend-validated conflicts across active schedules"
                data={conflictPieData}
                labelKey="label"
                dataKey="value"
                donut
                donutLabel="Open Issues"
                donutValue={conflictPieData.reduce((s, x) => s + x.value, 0)}
                height={240}
                empty={!conflictPieData.length}
              />

              <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs lg:col-span-2">
                <h2 className="text-sm font-bold text-slate-900 mb-3">Subject Period Allocations</h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-1 max-h-48 overflow-y-auto pr-1">
                  {(charts.subjectDistribution || []).map((s) => (
                    <div key={s.subject_code} className="flex items-center justify-between text-xs py-1.5 border-b border-slate-100">
                      <span className="font-medium text-slate-800">{s.subject_code} — {s.subject_name}</span>
                      <span className="px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 font-semibold">{s.scheduled_periods} periods</span>
                    </div>
                  ))}
                  {!charts.subjectDistribution?.length && <p className="text-xs text-slate-400">No scheduled subject entries yet.</p>}
                </div>
              </div>
            </div>
          </>
        )}

        {/* Branch Comparison View OR Subject Verification View */}
        {!loading && mode === 'subject-wise' && (
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs overflow-x-auto">
            <h2 className="text-sm font-bold text-slate-900 mb-3">Subject Period Verification (Required vs Scheduled)</h2>
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 uppercase text-[11px]">
                  <th className="py-2 pr-3">Branch / Section</th>
                  <th className="py-2 pr-3">Subject</th>
                  <th className="py-2 pr-3">Assigned Faculty</th>
                  <th className="py-2 pr-3">Required / Wk</th>
                  <th className="py-2 pr-3">Scheduled</th>
                  <th className="py-2">Status</th>
                </tr>
              </thead>
              <tbody>
                {reqRows.map((r) => {
                  const sched = entries.filter((e) => Number(e.section_id) === Number(r.section_id) && Number(e.subject_id) === Number(r.subject_id)).length;
                  const diff = sched - Number(r.weekly_period_count || 0);
                  return (
                    <tr key={r.id} className="border-b border-slate-100">
                      <td className="py-2.5 pr-3 font-medium">{r.branch_code} • {r.section_code}</td>
                      <td className="py-2.5 pr-3">{r.subject_code} — {r.subject_name}</td>
                      <td className="py-2.5 pr-3">{r.faculty_name || 'Unassigned'}</td>
                      <td className="py-2.5 pr-3 font-semibold">{r.weekly_period_count}</td>
                      <td className="py-2.5 pr-3 font-semibold">{sched}</td>
                      <td className="py-2.5">
                        <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${diff === 0 ? 'bg-emerald-50 text-emerald-700' : diff < 0 ? 'bg-amber-50 text-amber-700' : 'bg-rose-50 text-rose-700'}`}>
                          {diff === 0 ? 'Balanced' : diff < 0 ? `Short by ${Math.abs(diff)}` : `Excess +${diff}`}
                        </span>
                      </td>
                    </tr>
                  );
                })}
                {!reqRows.length && <tr><td colSpan={6} className="py-6 text-center text-slate-400">Configure subject requirements in Create Timetable to track weekly period variance.</td></tr>}
              </tbody>
            </table>
          </div>
        )}

        {/* Canonical Responsive Weekly / Daily Grid for class-wise, faculty-wise, branch-wise, section-wise */}
        {!loading && mode !== 'overview' && (
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex gap-2">
                <button onClick={() => setViewLayout('weekly')} className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${viewLayout === 'weekly' ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700'}`}>Weekly Grid</button>
                <button onClick={() => setViewLayout('daily')} className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${viewLayout === 'daily' ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700'}`}>Daily Cards</button>
              </div>
              <span className="text-xs text-slate-500">{entries.length} canonical scheduled period(s)</span>
            </div>

            {/* Desktop Weekly Matrix */}
            {viewLayout === 'weekly' && (
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200">
                      <th className="p-2.5 text-left font-bold text-slate-700 w-32">Period / Time</th>
                      {DAYS.map((d) => <th key={d.id} className="p-2.5 text-left font-bold text-slate-700 border-l border-slate-200">{d.label}</th>)}
                    </tr>
                  </thead>
                  <tbody>
                    {uniquePeriods.map((p) => (
                      <tr key={p.period_number} className={`border-b border-slate-200 ${p.is_break ? 'bg-amber-50/50' : ''}`}>
                        <td className="p-2.5 align-top font-semibold text-slate-800">
                          <div>{p.period_name}</div>
                          <div className="text-[11px] font-normal text-slate-500">{String(p.start_time || '').slice(0, 5)} – {String(p.end_time || '').slice(0, 5)}</div>
                        </td>
                        {p.is_break ? (
                          <td colSpan={6} className="p-2.5 text-center font-semibold text-amber-700 tracking-wide">
                            {p.period_name} ({String(p.start_time || '').slice(0, 5)} – {String(p.end_time || '').slice(0, 5)})
                          </td>
                        ) : (
                          DAYS.map((d) => {
                            const cellEntries = entryBySlot.get(`${d.id}:${p.period_number}`) || [];
                            return (
                              <td key={d.id} className="p-2 align-top border-l border-slate-200 min-w-[145px]">
                                {cellEntries.map((ce) => (
                                  <div key={ce.id} className="mb-1.5 last:mb-0 p-2 rounded-xl bg-blue-50/70 border border-blue-200">
                                    <div className="flex items-center justify-between gap-1">
                                      <span className="font-bold text-slate-900">{ce.subject_code || ce.subject_name}</span>
                                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-white text-blue-700 font-semibold">{ce.class_type || 'THEORY'}</span>
                                    </div>
                                    <div className="text-[11px] text-slate-700 mt-0.5">{ce.faculty_name}</div>
                                    <div className="text-[10px] text-slate-500 mt-0.5">{ce.section_code} • Room {ce.room_number || 'TBA'}</div>
                                    {ce.active_substitution_id && (
                                      <div className="mt-1 text-[10px] font-semibold text-amber-800 bg-amber-100 px-1.5 py-0.5 rounded">Sub: {ce.substitute_faculty_name}</div>
                                    )}
                                  </div>
                                ))}
                              </td>
                            );
                          })
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* Mobile + Daily Card View (Readable on all screens with zero unreadable shrinking) */}
            <div className={`${viewLayout === 'daily' ? 'block' : 'md:hidden'} space-y-3`}>
              <div className="flex gap-1.5 overflow-x-auto pb-1">
                {DAYS.map((d) => (
                  <button key={d.id} onClick={() => setActiveDay(d.id)} className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap ${activeDay === d.id ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-700'}`}>
                    {d.label}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {uniquePeriods.map((p) => {
                  const list = entryBySlot.get(`${activeDay}:${p.period_number}`) || [];
                  return (
                    <div key={p.period_number} className={`p-3.5 rounded-xl border ${p.is_break ? 'bg-amber-50 border-amber-200' : 'bg-slate-50 border-slate-200'}`}>
                      <div className="flex items-center justify-between text-xs font-bold text-slate-800">
                        <span>{p.period_name}</span>
                        <span className="text-slate-500 font-medium">{String(p.start_time || '').slice(0, 5)} – {String(p.end_time || '').slice(0, 5)}</span>
                      </div>
                      {!p.is_break && (
                        <div className="mt-2 space-y-1.5">
                          {list.length ? list.map((ce) => (
                            <div key={ce.id} className="bg-white border border-slate-200 rounded-lg p-2.5 text-xs">
                              <div className="font-bold text-slate-900">{ce.subject_name} ({ce.class_type})</div>
                              <div className="text-slate-600">{ce.faculty_name} • Sec {ce.section_code} • Room {ce.room_number || 'TBA'}</div>
                            </div>
                          )) : <div className="text-[11px] text-slate-400">Free / Unassigned</div>}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>
    </PageTransition>
  );
}
