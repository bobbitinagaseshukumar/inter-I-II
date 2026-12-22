import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Award, Calendar, Printer, Plus, CheckCircle2, FileText } from 'lucide-react';
import apiClient from '../../../api/client';
import { PageTransition } from '../../../components/common/PageTransition';
import { BarChart, PieChart } from '../../../components/charts';
import { useToast } from '../../../hooks';

export default function ExamDashboardPlanningPage({ mode = 'overview' }) {
  const navigate = useNavigate();
  const toast = useToast();
  const [refs, setRefs] = useState({ academicYears: [], branches: [], years: [], sections: [], subjects: [], faculty: [], classrooms: [], categories: [], gradingSchemes: [] });
  const [overview, setOverview] = useState(null);
  const [categories, setCategories] = useState([]);
  const [exams, setExams] = useState([]);
  const [schedules, setSchedules] = useState([]);
  const [filters, setFilters] = useState({ academicYearId: '', examinationId: '', branchId: '', sectionId: '', subjectId: '' });

  const [catForm, setCatForm] = useState({ name: '', code: '', defaultMaxMarks: 100, defaultPassingMarks: 35, defaultDurationMinutes: 180, categoryType: 'theory' });
  const [exForm, setExForm] = useState({
    title: '', examCode: '', academicYearId: '', branchId: '', categoryId: '', examType: 'final', startDate: '2026-12-10', endDate: '2026-12-22',
    durationMinutes: 180, maxMarks: 100, passingMarks: 35, theoryMarks: 80, practicalMarks: 0, internalMarks: 20, externalMarks: 80, instructions: '',
    requireAttendanceEligibility: true, minAttendancePercentage: 75,
  });
  const [schForm, setSchForm] = useState({
    examinationId: '', branchId: '', sectionId: '', subjectId: '', facultyId: '', classroomId: '',
    examDate: '2026-12-12', startTime: '09:30', endTime: '12:30', maximumMarks: 100, passingMarks: 35, credits: 1, examinationMode: 'theory',
  });
  const [calMonth, setCalMonth] = useState(new Date().getMonth() + 1);
  const [calYear, setCalYear] = useState(new Date().getFullYear());

  const loadData = useCallback(async () => {
    try {
      const [rRes, exRes] = await Promise.all([
        apiClient.get('/examinations/v2/reference-options'),
        apiClient.get('/examinations/v2/exams', { params: { academicYearId: filters.academicYearId || undefined, branchId: filters.branchId || undefined } }),
      ]);
      const rData = rRes.data?.data || rRes.data || {};
      const exList = exRes.data?.data || exRes.data || [];
      setRefs(rData);
      setExams(exList);

      const ay = filters.academicYearId || rData.academicYears?.find((y) => y.is_current)?.id || '';
      setExForm((p) => ({ ...p, academicYearId: p.academicYearId || ay }));
      if (!schForm.examinationId && exList[0]?.id) setSchForm((p) => ({ ...p, examinationId: exList[0].id }));

      if (mode === 'overview') {
        const ovRes = await apiClient.get('/examinations/v2/overview', { params: filters });
        setOverview(ovRes.data?.data || ovRes.data || null);
      } else if (mode === 'categories') {
        const cRes = await apiClient.get('/examinations/v2/categories');
        setCategories(cRes.data?.data || cRes.data || []);
      } else if (['schedule', 'calendar', 'exam-timetable', 'subject-wise', 'class-wise', 'branch-wise'].includes(mode)) {
        const sRes = await apiClient.get('/examinations/v2/schedule', { params: filters });
        setSchedules(sRes.data?.data || sRes.data || []);
      }
    } catch {
      toast.error('Failed to load examination data');
    }
  }, [mode, filters]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const createCategory = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/examinations/v2/categories', catForm, { headers: { 'Idempotency-Key': `ecat-${Date.now()}` } });
      toast.success('Examination category created cleanly');
      setCatForm({ name: '', code: '', defaultMaxMarks: 100, defaultPassingMarks: 35, defaultDurationMinutes: 180, categoryType: 'theory' });
      loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Category creation failed');
    }
  };

  const createExam = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/examinations/v2/exams', exForm, { headers: { 'Idempotency-Key': `exam-${Date.now()}` } });
      toast.success('Examination created cleanly');
      setExForm((p) => ({ ...p, title: '' }));
      loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not create examination');
    }
  };

  const addSchedule = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/examinations/v2/schedule', schForm, { headers: { 'Idempotency-Key': `esch-${Date.now()}` } });
      toast.success('Subject exam scheduled cleanly without conflicts');
      loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Schedule overlap detected');
    }
  };

  const publishSchedule = async (examId) => {
    try {
      await apiClient.post(`/examinations/v2/exams/${examId}/publish-schedule`);
      toast.success('Exam timetable published to Student, Parent & Faculty portals');
      loadData();
    } catch {
      toast.error('Failed to publish exam timetable');
    }
  };

  const c = overview?.cards || {};
  const kpiCards = [
    { label: 'Total Examinations', value: c.total_exams ?? 0, to: '/dashboard/chairman/exams/create' },
    { label: 'Upcoming Exams', value: c.upcoming_exams ?? 0, to: '/dashboard/chairman/exams/timetable' },
    { label: 'Ongoing Exams', value: c.ongoing_exams ?? 0, to: '/dashboard/chairman/exams/attendance' },
    { label: 'Completed Exams', value: c.completed_exams ?? 0, to: '/dashboard/chairman/exams/results' },
    { label: 'Registered Students', value: c.registered_students ?? 0, to: '/dashboard/chairman/exams/registrations' },
    { label: 'Pending Registration', value: c.pending_registrations ?? 0, to: '/dashboard/chairman/exams/registrations' },
    { label: 'Eligible Students', value: c.eligible_students ?? 0, to: '/dashboard/chairman/exams/registrations' },
    { label: 'Ineligible Students', value: c.ineligible_students ?? 0, to: '/dashboard/chairman/exams/registrations' },
    { label: 'Subjects Marks Pending', value: c.subjects_marks_pending ?? 0, to: '/dashboard/chairman/exams/marks-entry' },
    { label: 'Pending Verification', value: c.marks_pending_verification ?? 0, to: '/dashboard/chairman/exams/verification' },
    { label: 'Pending Approval', value: c.marks_pending_approval ?? 0, to: '/dashboard/chairman/exams/approval' },
    { label: 'Ready to Publish', value: c.ready_to_publish ?? 0, to: '/dashboard/chairman/exams/publication' },
    { label: 'Published Results', value: c.published_results ?? 0, to: '/dashboard/chairman/exams/student-results' },
    { label: 'Revaluation Requests', value: c.revaluation_requests ?? 0, to: '/dashboard/chairman/exams/revaluation' },
    { label: 'Supplementary Regs', value: c.supplementary_registrations ?? 0, to: '/dashboard/chairman/exams/supplementary' },
    { label: 'Students Passed', value: c.passed_students ?? 0, to: '/dashboard/chairman/exams/rankings' },
    { label: 'Students Failed', value: c.failed_students ?? 0, to: '/dashboard/chairman/exams/backlogs' },
    { label: 'Incomplete Results', value: c.incomplete_results ?? 0, to: '/dashboard/chairman/exams/calculation' },
  ];

  const titles = {
    overview: 'Examination & Results Dashboard',
    calendar: 'Examination Calendar & Scheduled Papers',
    categories: 'Examination Types & Categories Configuration',
    create: 'Create & Configure Examination',
    schedule: 'Examination Schedule & Hall Conflict Guard',
    'exam-timetable': 'Master College & Section Exam Timetable',
    'subject-wise': 'Subject-wise Examination Schedule',
    'class-wise': 'Class-wise Examination Schedule',
    'branch-wise': 'Branch-wise Examination Comparison',
  };

  return (
    <PageTransition>
      <div className="space-y-6">
        <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-blue-600">Canonical Examination & Marks System</span>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 mt-0.5">{titles[mode]}</h1>
          </div>
          <div className="flex gap-2">
            {mode !== 'overview' && (
              <button onClick={() => window.print()} className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold border border-slate-200 rounded-xl"><Printer className="w-3.5 h-3.5" /> Print</button>
            )}
            <button onClick={() => navigate('/dashboard/chairman/exams/marks-entry')} className="px-4 py-2 text-xs font-semibold rounded-xl bg-blue-600 text-white">Marks Entry Workbench</button>
          </div>
        </div>

        {/* Filters */}
        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-2xs grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <select value={filters.academicYearId} onChange={(e) => setFilters((p) => ({ ...p, academicYearId: e.target.value }))} className="px-3 py-2 text-xs border border-slate-200 rounded-xl bg-white">
            <option value="">All Academic Years</option>
            {refs.academicYears?.map((y) => <option key={y.id} value={y.id}>{y.name}</option>)}
          </select>
          <select value={filters.examinationId} onChange={(e) => setFilters((p) => ({ ...p, examinationId: e.target.value }))} className="px-3 py-2 text-xs border border-slate-200 rounded-xl bg-white">
            <option value="">All Examinations</option>
            {exams.map((ex) => <option key={ex.id} value={ex.id}>{ex.title}</option>)}
          </select>
          <select value={filters.branchId} onChange={(e) => setFilters((p) => ({ ...p, branchId: e.target.value }))} className="px-3 py-2 text-xs border border-slate-200 rounded-xl bg-white">
            <option value="">All Branches</option>
            {refs.branches?.map((b) => <option key={b.id} value={b.id}>{b.code} — {b.name}</option>)}
          </select>
          <select value={filters.sectionId} onChange={(e) => setFilters((p) => ({ ...p, sectionId: e.target.value }))} className="px-3 py-2 text-xs border border-slate-200 rounded-xl bg-white">
            <option value="">All Sections</option>
            {refs.sections?.filter((s) => !filters.branchId || String(s.branch_id) === String(filters.branchId)).map((s) => <option key={s.id} value={s.id}>{s.code}</option>)}
          </select>
          <select value={filters.subjectId} onChange={(e) => setFilters((p) => ({ ...p, subjectId: e.target.value }))} className="px-3 py-2 text-xs border border-slate-200 rounded-xl bg-white">
            <option value="">All Subjects</option>
            {refs.subjects?.map((s) => <option key={s.id} value={s.id}>{s.code} — {s.name}</option>)}
          </select>
        </div>

        {mode === 'overview' && (
          <>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 xl:grid-cols-7 gap-3">
              {kpiCards.map((k) => (
                <button key={k.label} onClick={() => navigate(k.to)} className="text-left bg-white border border-slate-200 hover:border-blue-400 rounded-2xl p-3.5 shadow-2xs">
                  <div className="text-[11px] font-semibold text-slate-500">{k.label}</div>
                  <div className="text-xl font-bold text-slate-900 mt-1">{k.value}</div>
                </button>
              ))}
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <BarChart
                title="Branch Average Performance %"
                subtitle="Mean examination percentage across branches"
                data={(overview?.charts?.branchComparison || []).map((b) => ({ label: b.branch_code, avgPct: Number(b.avg_percentage || 0) }))}
                series={[{ key: 'avgPct', name: 'Avg %', color: '#2563eb' }]}
                xAxisKey="label"
                yAxisFormatter={(v) => `${v}%`}
                height={240}
              />
              <PieChart
                title="Grade Distribution"
                subtitle="Student counts across grading tiers"
                data={(overview?.charts?.gradeDistribution || []).filter((g) => Number(g.count || 0) > 0).map((g) => ({ label: g.grade, value: Number(g.count || 0) }))}
                labelKey="label"
                dataKey="value"
                height={240}
                donut
              />
            </div>
          </>
        )}

        {mode === 'categories' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <form onSubmit={createCategory} className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-3 text-xs">
              <h2 className="text-sm font-bold text-slate-900">New Examination Category</h2>
              <input value={catForm.name} onChange={(e) => setCatForm((p) => ({ ...p, name: e.target.value }))} placeholder="Category Name (e.g. Pre-Final)" className="w-full px-3 py-2 border border-slate-200 rounded-xl" required />
              <div className="grid grid-cols-2 gap-2">
                <input value={catForm.code} onChange={(e) => setCatForm((p) => ({ ...p, code: e.target.value }))} placeholder="Code (e.g. PRE)" className="px-3 py-2 border border-slate-200 rounded-xl" required />
                <select value={catForm.categoryType} onChange={(e) => setCatForm((p) => ({ ...p, categoryType: e.target.value }))} className="px-3 py-2 border border-slate-200 rounded-xl">
                  <option value="theory">Theory</option><option value="internal">Internal</option><option value="practical">Practical</option><option value="combined">Combined</option>
                </select>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <input type="number" value={catForm.defaultMaxMarks} onChange={(e) => setCatForm((p) => ({ ...p, defaultMaxMarks: Number(e.target.value) }))} placeholder="Max" className="px-2.5 py-2 border border-slate-200 rounded-xl" />
                <input type="number" value={catForm.defaultPassingMarks} onChange={(e) => setCatForm((p) => ({ ...p, defaultPassingMarks: Number(e.target.value) }))} placeholder="Pass" className="px-2.5 py-2 border border-slate-200 rounded-xl" />
                <input type="number" value={catForm.defaultDurationMinutes} onChange={(e) => setCatForm((p) => ({ ...p, defaultDurationMinutes: Number(e.target.value) }))} placeholder="Mins" className="px-2.5 py-2 border border-slate-200 rounded-xl" />
              </div>
              <button type="submit" className="w-full py-2.5 rounded-xl bg-blue-600 text-white font-semibold">Add Category</button>
            </form>
            <div className="lg:col-span-2 bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead><tr className="border-b border-slate-200 text-[11px] text-slate-500 uppercase"><th className="py-2 pr-3">Code</th><th className="py-2 pr-3">Name</th><th className="py-2 pr-3">Type</th><th className="py-2 pr-3">Max / Pass</th><th className="py-2">Status</th></tr></thead>
                <tbody>
                  {categories.map((cat) => (
                    <tr key={cat.id} className="border-b border-slate-100">
                      <td className="py-2 pr-3 font-bold">{cat.code}</td><td className="py-2 pr-3">{cat.name}</td><td className="py-2 pr-3">{cat.category_type}</td><td className="py-2 pr-3">{cat.default_max_marks} / {cat.default_passing_marks}</td><td className="py-2">{cat.is_active ? 'Active' : 'Inactive'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {mode === 'create' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <form onSubmit={createExam} className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-3 text-xs">
              <h2 className="text-sm font-bold text-slate-900">Configure New Examination</h2>
              <input value={exForm.title} onChange={(e) => setExForm((p) => ({ ...p, title: e.target.value }))} placeholder="Examination Title (e.g. Half-Yearly Dec 2026)" className="w-full px-3 py-2 border border-slate-200 rounded-xl" required />
              <div className="grid grid-cols-2 gap-2">
                <input value={exForm.examCode} onChange={(e) => setExForm((p) => ({ ...p, examCode: e.target.value }))} placeholder="Exam Code (e.g. HY-2026)" className="px-2.5 py-2 border border-slate-200 rounded-xl uppercase" />
                <input type="number" value={exForm.durationMinutes} onChange={(e) => setExForm((p) => ({ ...p, durationMinutes: Number(e.target.value) }))} placeholder="Duration (mins)" className="px-2.5 py-2 border border-slate-200 rounded-xl" />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <select value={exForm.academicYearId} onChange={(e) => setExForm((p) => ({ ...p, academicYearId: e.target.value }))} className="px-2.5 py-2 border border-slate-200 rounded-xl" required>
                  {refs.academicYears?.map((y) => <option key={y.id} value={y.id}>{y.name}</option>)}
                </select>
                <select value={exForm.categoryId} onChange={(e) => setExForm((p) => ({ ...p, categoryId: e.target.value }))} className="px-2.5 py-2 border border-slate-200 rounded-xl">
                  <option value="">Category</option>
                  {refs.categories?.map((cat) => <option key={cat.id} value={cat.id}>{cat.name}</option>)}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input type="date" value={exForm.startDate} onChange={(e) => setExForm((p) => ({ ...p, startDate: e.target.value }))} className="px-2.5 py-2 border border-slate-200 rounded-xl" required />
                <input type="date" value={exForm.endDate} onChange={(e) => setExForm((p) => ({ ...p, endDate: e.target.value }))} className="px-2.5 py-2 border border-slate-200 rounded-xl" required />
              </div>
              <div className="grid grid-cols-3 gap-2">
                <input type="number" value={exForm.maxMarks} onChange={(e) => setExForm((p) => ({ ...p, maxMarks: Number(e.target.value) }))} placeholder="Max" className="px-2.5 py-2 border border-slate-200 rounded-xl" />
                <input type="number" value={exForm.passingMarks} onChange={(e) => setExForm((p) => ({ ...p, passingMarks: Number(e.target.value) }))} placeholder="Pass" className="px-2.5 py-2 border border-slate-200 rounded-xl" />
                <input type="number" value={exForm.minAttendancePercentage} onChange={(e) => setExForm((p) => ({ ...p, minAttendancePercentage: Number(e.target.value) }))} placeholder="Min Att%" className="px-2.5 py-2 border border-slate-200 rounded-xl" />
              </div>
              <button type="submit" className="w-full py-2.5 rounded-xl bg-blue-600 text-white font-semibold">Create Examination</button>
            </form>
            <div className="lg:col-span-2 bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead><tr className="border-b border-slate-200 text-[11px] text-slate-500 uppercase"><th className="py-2 pr-3">Examination</th><th className="py-2 pr-3">Dates</th><th className="py-2 pr-3">Subjects / Reg</th><th className="py-2">Status</th></tr></thead>
                <tbody>
                  {exams.map((ex) => (
                    <tr key={ex.id} className="border-b border-slate-100">
                      <td className="py-2.5 pr-3 font-bold text-slate-900">{ex.title}</td>
                      <td className="py-2.5 pr-3">{String(ex.start_date).slice(0, 10)} → {String(ex.end_date).slice(0, 10)}</td>
                      <td className="py-2.5 pr-3">{ex.scheduled_subjects_count} subj • {ex.registered_count} reg</td>
                      <td className="py-2.5 font-semibold text-blue-700">{ex.status} {ex.results_published ? '• Results Published' : ''}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {mode === 'calendar' && (() => {
          const firstDay = new Date(calYear, calMonth - 1, 1).getDay();
          const daysInMonth = new Date(calYear, calMonth, 0).getDate();
          const cells = [];
          for (let i = 0; i < firstDay; i++) cells.push(null);
          for (let d = 1; d <= daysInMonth; d++) cells.push(`${calYear}-${String(calMonth).padStart(2, '0')}-${String(d).padStart(2, '0')}`);
          const byDate = new Map();
          schedules.forEach((sc) => {
            const dt = String(sc.exam_date).slice(0, 10);
            if (!byDate.has(dt)) byDate.set(dt, []);
            byDate.get(dt).push(sc);
          });
          return (
            <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-4 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-slate-900">Examination Monthly Calendar</h2>
                <div className="flex gap-2">
                  <select value={calMonth} onChange={(e) => setCalMonth(Number(e.target.value))} className="px-2.5 py-1.5 border border-slate-200 rounded-xl bg-white">
                    {['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'].map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
                  </select>
                  <input type="number" value={calYear} onChange={(e) => setCalYear(Number(e.target.value))} className="w-20 px-2.5 py-1.5 border border-slate-200 rounded-xl" />
                </div>
              </div>
              <div className="grid grid-cols-7 gap-2 text-center font-bold text-[11px] text-slate-500">
                {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => <div key={d}>{d}</div>)}
              </div>
              <div className="grid grid-cols-7 gap-2">
                {cells.map((dt, idx) => {
                  if (!dt) return <div key={`e-${idx}`} className="h-20 bg-slate-50/40 rounded-xl" />;
                  const items = byDate.get(dt) || [];
                  return (
                    <div key={dt} className={`min-h-[82px] p-2 rounded-xl border ${items.length ? 'bg-blue-50 border-blue-200' : 'bg-white border-slate-200'} space-y-1`}>
                      <div className="font-bold text-slate-800">{Number(dt.slice(8, 10))}</div>
                      {items.slice(0, 2).map((it) => (
                        <div key={it.id} className="text-[10px] px-1.5 py-0.5 rounded bg-blue-600 text-white font-semibold truncate" title={`${it.subject_name} (${String(it.start_time).slice(0, 5)})`}>
                          {it.subject_code} • {it.branch_code}
                        </div>
                      ))}
                      {items.length > 2 && <div className="text-[10px] text-blue-700 font-bold">+{items.length - 2} more</div>}
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })()}

        {['schedule', 'exam-timetable', 'subject-wise', 'class-wise', 'branch-wise'].includes(mode) && (
          <div className="space-y-5">
            {mode === 'schedule' && (
              <form onSubmit={addSchedule} className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs items-end">
                <select value={schForm.examinationId} onChange={(e) => setSchForm((p) => ({ ...p, examinationId: e.target.value }))} className="px-3 py-2 border border-slate-200 rounded-xl" required>
                  <option value="">Examination</option>
                  {exams.map((ex) => <option key={ex.id} value={ex.id}>{ex.title}</option>)}
                </select>
                <select value={schForm.branchId} onChange={(e) => setSchForm((p) => ({ ...p, branchId: e.target.value }))} className="px-3 py-2 border border-slate-200 rounded-xl" required>
                  <option value="">Branch</option>
                  {refs.branches?.map((b) => <option key={b.id} value={b.id}>{b.code}</option>)}
                </select>
                <select value={schForm.subjectId} onChange={(e) => setSchForm((p) => ({ ...p, subjectId: e.target.value }))} className="px-3 py-2 border border-slate-200 rounded-xl" required>
                  <option value="">Subject</option>
                  {refs.subjects?.filter((s) => !schForm.branchId || String(s.branch_id) === String(schForm.branchId)).map((s) => <option key={s.id} value={s.id}>{s.code} — {s.name}</option>)}
                </select>
                <select value={schForm.facultyId} onChange={(e) => setSchForm((p) => ({ ...p, facultyId: e.target.value }))} className="px-3 py-2 border border-slate-200 rounded-xl">
                  <option value="">Marks Faculty</option>
                  {refs.faculty?.map((f) => <option key={f.id} value={f.id}>{f.full_name}</option>)}
                </select>
                <select value={schForm.classroomId} onChange={(e) => setSchForm((p) => ({ ...p, classroomId: e.target.value }))} className="px-3 py-2 border border-slate-200 rounded-xl">
                  <option value="">Exam Hall / Room</option>
                  {refs.classrooms?.map((r) => <option key={r.id} value={r.id}>{r.room_number}</option>)}
                </select>
                <input type="date" value={schForm.examDate} onChange={(e) => setSchForm((p) => ({ ...p, examDate: e.target.value }))} className="px-3 py-2 border border-slate-200 rounded-xl" required />
                <input type="time" value={schForm.startTime} onChange={(e) => setSchForm((p) => ({ ...p, startTime: e.target.value }))} className="px-3 py-2 border border-slate-200 rounded-xl" required />
                <input type="time" value={schForm.endTime} onChange={(e) => setSchForm((p) => ({ ...p, endTime: e.target.value }))} className="px-3 py-2 border border-slate-200 rounded-xl" required />
                <button type="submit" className="py-2 rounded-xl bg-blue-600 text-white font-semibold">Add Schedule Slot</button>
                {schForm.examinationId && <button type="button" onClick={() => publishSchedule(schForm.examinationId)} className="py-2 rounded-xl bg-emerald-600 text-white font-semibold">Publish Exam Timetable</button>}
              </form>
            )}
            <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead><tr className="border-b border-slate-200 text-[11px] text-slate-500 uppercase"><th className="py-2 pr-3">Date & Time</th><th className="py-2 pr-3">Examination</th><th className="py-2 pr-3">Branch / Sec</th><th className="py-2 pr-3">Subject</th><th className="py-2 pr-3">Faculty / Room</th><th className="py-2">Max / Pass</th></tr></thead>
                <tbody>
                  {schedules.map((sc) => (
                    <tr key={sc.id} className="border-b border-slate-100">
                      <td className="py-2.5 pr-3 font-semibold">{String(sc.exam_date).slice(0, 10)} • {String(sc.start_time).slice(0, 5)}–{String(sc.end_time).slice(0, 5)}</td>
                      <td className="py-2.5 pr-3">{sc.exam_title} {sc.schedule_published ? '✓' : '(Draft)'}</td>
                      <td className="py-2.5 pr-3">{sc.branch_code} {sc.section_code || 'All'}</td>
                      <td className="py-2.5 pr-3 font-bold">{sc.subject_code} — {sc.subject_name}</td>
                      <td className="py-2.5 pr-3">{sc.faculty_name || 'TBA'} • {sc.room_display || 'TBA'}</td>
                      <td className="py-2.5">{sc.maximum_marks} / {sc.passing_marks}</td>
                    </tr>
                  ))}
                  {!schedules.length && <tr><td colSpan={6} className="py-6 text-center text-slate-400">No examination subject schedules created yet.</td></tr>}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </PageTransition>
  );
}
