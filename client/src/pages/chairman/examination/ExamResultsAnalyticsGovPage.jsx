import React, { useState, useEffect, useCallback } from 'react';
import { Award, Calculator, Globe, Trophy, FileText, Settings, ShieldAlert, CheckCircle2, Printer, Download } from 'lucide-react';
import apiClient from '../../../api/client';
import { PageTransition } from '../../../components/common/PageTransition';
import { BarChart, PieChart } from '../../../components/charts';
import { useToast } from '../../../hooks';

const REPORT_TYPES = [
  { id: 'pass_fail', label: '1. Pass / Fail Summary' },
  { id: 'branch_performance', label: '2. Branch-Wise Performance' },
  { id: 'semester_performance', label: '3. Semester / Year-Wise Performance' },
  { id: 'grade_distribution', label: '4. Grade Distribution' },
  { id: 'merit_list', label: '5. Merit List & Toppers' },
  { id: 'backlog_analysis', label: '6. Backlog Analysis Report' },
  { id: 'supplementary_results', label: '7. Supplementary Registrations' },
  { id: 'faculty_submission_status', label: '8. Faculty Marks Submission Status' },
  { id: 'pending_verification', label: '9. Pending Verification Queue' },
  { id: 'pending_approval', label: '10. Pending Approval Queue' },
  { id: 'registrations', label: '11. Exam Registrations' },
  { id: 'hall_tickets', label: '12. Hall Ticket Register' },
  { id: 'exam_attendance', label: '13. Exam Attendance Sheet' },
  { id: 'incomplete_results', label: '14. Incomplete / Held Results' },
  { id: 'revaluations', label: '15. Revaluation Requests Log' },
  { id: 'publication_history', label: '16. Result Publication History' },
  { id: 'audit_history', label: '17. Examination Audit History' },
];

const DEFAULT_GRADE_ROWS = [
  { letterGrade: 'A+', minPct: 90, maxPct: 100, gradePoints: 10, description: 'Outstanding', isPass: true },
  { letterGrade: 'A', minPct: 75, maxPct: 89.99, gradePoints: 9, description: 'Distinction', isPass: true },
  { letterGrade: 'B', minPct: 60, maxPct: 74.99, gradePoints: 8, description: 'First Class', isPass: true },
  { letterGrade: 'C', minPct: 50, maxPct: 59.99, gradePoints: 7, description: 'Second Class', isPass: true },
  { letterGrade: 'D', minPct: 35, maxPct: 49.99, gradePoints: 5, description: 'Pass', isPass: true },
  { letterGrade: 'F', minPct: 0, maxPct: 34.99, gradePoints: 0, description: 'Fail', isPass: false },
];

export default function ExamResultsAnalyticsGovPage({ mode = 'calculation' }) {
  const toast = useToast();
  const [exams, setExams] = useState([]);
  const [refs, setRefs] = useState({ branches: [], sections: [] });
  const [selectedExamId, setSelectedExamId] = useState('');
  const [selectedBranchId, setSelectedBranchId] = useState('');
  const [schemes, setSchemes] = useState([]);
  const [results, setResults] = useState([]);
  const [rankings, setRankings] = useState([]);
  const [revaluations, setRevaluations] = useState([]);
  const [backlogs, setBacklogs] = useState([]);
  const [supplementary, setSupplementary] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [analyticsData, setAnalyticsData] = useState(null);
  const [createHomepageAnn, setCreateHomepageAnn] = useState(true);
  const [reportType, setReportType] = useState('pass_fail');
  const [reportRows, setReportRows] = useState([]);
  const [selectedReportCard, setSelectedReportCard] = useState(null);
  const [schemeForm, setSchemeForm] = useState({
    schemeName: 'Intermediate Standard Grading 2026',
    passRule: 'ALL_SUBJECTS_PASS',
    overallMinimumPercentage: 35,
    distinctionPercentage: 75,
    isDefault: true,
    ranges: DEFAULT_GRADE_ROWS,
  });
  const [settingsForm, setSettingsForm] = useState({
    requireAttendanceForHallTicket: true,
    defaultMinAttendancePercentage: 75,
    requireAllSubjectsPass: true,
    enableRevaluation: true,
    revaluationFeeAmount: 250,
    tieHandlingRule: 'DENSE_RANK',
    hidePublicRanks: false,
  });

  const loadBase = useCallback(async () => {
    try {
      const [rRes, exRes] = await Promise.all([
        apiClient.get('/examinations/v2/reference-options'),
        apiClient.get('/examinations/v2/exams'),
      ]);
      const rData = rRes.data?.data || rRes.data || {};
      const exList = exRes.data?.data || exRes.data || [];
      setRefs(rData);
      setExams(exList);
      if (!selectedExamId && exList[0]?.id) setSelectedExamId(String(exList[0].id));
      if (rData.settings) {
        setSettingsForm({
          requireAttendanceForHallTicket: Boolean(rData.settings.require_attendance_for_hall_ticket),
          defaultMinAttendancePercentage: Number(rData.settings.default_min_attendance_percentage || 75),
          requireAllSubjectsPass: Boolean(rData.settings.require_all_subjects_pass),
          enableRevaluation: Boolean(rData.settings.enable_revaluation),
          revaluationFeeAmount: Number(rData.settings.revaluation_fee_amount || 0),
          revaluationWindowDays: Number(rData.settings.revaluation_window_days || 15),
          requireFeeClearanceForHallTicket: Boolean(rData.settings.require_fee_clearance_for_hall_ticket),
          autoCreateHomepageAnnouncement: Boolean(rData.settings.auto_create_homepage_announcement),
          notifyOnTimetablePublish: Boolean(rData.settings.notify_on_timetable_publish ?? true),
          notifyOnResultPublish: Boolean(rData.settings.notify_on_result_publish ?? true),
          tieHandlingRule: rData.settings.tie_handling_rule || 'DENSE_RANK',
          hidePublicRanks: Boolean(rData.settings.hide_public_ranks),
        });
      }
    } catch {
      toast.error('Failed to load examination governance metadata');
    }
  }, []);

  useEffect(() => {
    loadBase();
  }, [loadBase]);

  const loadModeData = useCallback(async () => {
    try {
      const params = {
        ...(selectedExamId ? { examinationId: selectedExamId } : {}),
        ...(selectedBranchId ? { branchId: selectedBranchId } : {}),
      };
      if (mode === 'grading') {
        const res = await apiClient.get('/examinations/v2/grading-schemes');
        setSchemes(res.data?.data || res.data || []);
      } else if (['calculation', 'publication', 'student-results', 'report-cards'].includes(mode)) {
        const res = await apiClient.get('/examinations/v2/results', { params });
        const list = res.data?.data || res.data || [];
        setResults(list);
        if (mode === 'report-cards' && list[0] && !selectedReportCard) setSelectedReportCard(list[0]);
      } else if (mode === 'rankings') {
        const res = await apiClient.get('/examinations/v2/rankings', { params });
        setRankings(res.data?.data || res.data || []);
      } else if (mode === 'revaluation') {
        const res = await apiClient.get('/examinations/v2/revaluations');
        setRevaluations(res.data?.data || res.data || []);
      } else if (mode === 'backlogs') {
        const res = await apiClient.get('/examinations/v2/backlogs', { params });
        setBacklogs(res.data?.data || []);
      } else if (mode === 'supplementary') {
        const res = await apiClient.get('/examinations/v2/supplementary', { params });
        setSupplementary(res.data?.data || []);
      } else if (mode === 'notifications') {
        const res = await apiClient.get('/examinations/v2/notifications', { params });
        setNotifications(res.data?.data || []);
      } else if (mode === 'analytics') {
        const res = await apiClient.get('/examinations/v2/overview', { params });
        setAnalyticsData(res.data?.data || null);
      } else if (mode === 'reports' || mode === 'history') {
        const t = mode === 'history' ? 'audit_history' : reportType;
        const res = await apiClient.get('/examinations/v2/reports', { params: { type: t, ...params } });
        setReportRows(res.data?.data || res.data || []);
      }
    } catch {
      toast.error('Failed to refresh module records');
    }
  }, [mode, selectedExamId, selectedBranchId, reportType]);

  useEffect(() => {
    loadModeData();
  }, [loadModeData]);

  const handleSaveScheme = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/examinations/v2/grading-schemes', {
        ...schemeForm,
        overallMinimumPercentage: Number(schemeForm.overallMinimumPercentage),
        distinctionPercentage: Number(schemeForm.distinctionPercentage),
        ranges: schemeForm.ranges.map((r) => ({
          ...r,
          minPct: Number(r.minPct),
          maxPct: Number(r.maxPct),
          gradePoints: Number(r.gradePoints),
        })),
      });
      toast.success('Grading scheme saved & validated');
      loadModeData();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Grading boundary validation failed');
    }
  };

  const handleCalculate = async () => {
    if (!selectedExamId) return toast.error('Select an examination');
    try {
      const res = await apiClient.post(`/examinations/v2/exams/${selectedExamId}/calculate-results`);
      const d = res.data?.data || res.data || {};
      toast.success(`Results calculated (${d.processed || 0} students processed from approved marks)`);
      loadModeData();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Result calculation failed');
    }
  };

  const handlePublish = async () => {
    if (!selectedExamId) return toast.error('Select an examination');
    try {
      const res = await apiClient.post(`/examinations/v2/exams/${selectedExamId}/publish-results`, {
        publicationTitle: 'Official Examination Result Publication',
        allowPartialPublication: false,
        createHomepageAnnouncement: createHomepageAnn,
      });
      const d = res.data?.data || res.data || {};
      toast.success(`Results published cleanly (${d.publishedCount || 0} student records released)`);
      loadBase();
      loadModeData();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Publication blocked until all results are complete');
    }
  };

  const handleRevalDecision = async (id, decision, currentPrev) => {
    try {
      const revised = decision === 'APPROVED' ? Number(currentPrev || 0) : null;
      await apiClient.post(`/examinations/v2/revaluations/${id}/decision`, {
        decision,
        revisedMarks: revised,
        remarks: `Reviewed via Chairman Examination Portal (${decision})`,
      });
      toast.success(`Revaluation request ${decision.toLowerCase()}`);
      loadModeData();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Revaluation update failed');
    }
  };

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    try {
      await apiClient.put('/examinations/v2/settings', settingsForm);
      toast.success('Examination settings updated');
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to save settings');
    }
  };

  const registerBacklogSupplementary = async (b) => {
    try {
      await apiClient.post('/examinations/v2/supplementary', {
        originalExaminationId: b.examination_id,
        studentId: b.student_id,
        previousMarks: b.obtained_marks ?? null,
        feeAmount: 0,
        remarks: `Supplementary registration for ${b.subject_code} — ${b.subject_name}`,
      });
      toast.success(`Registered ${b.student_name} for ${b.subject_code} supplementary`);
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not register supplementary');
    }
  };

  const exportCsv = () => {
    if (!reportRows.length) return toast.error('No rows to export');
    const cols = Object.keys(reportRows[0]).filter((k) => typeof reportRows[0][k] !== 'object' || reportRows[0][k] === null);
    const safeCell = (v) => {
      const s = String(v ?? '');
      const clean = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
      return `"${clean.replace(/"/g, '""')}"`;
    };
    const csv = [cols.join(','), ...reportRows.map((r) => cols.map((c) => safeCell(r[c])).join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `exam_report_${mode === 'history' ? 'audit' : reportType}.csv`;
    a.click();
  };

  const headings = {
    grading: 'Grading Schemes & Policy Versions',
    calculation: 'Canonical Result Calculation Engine',
    publication: 'Result Publication Gate & Homepage Announcement',
    'student-results': 'Student-Wise Examination Results Register',
    'report-cards': 'Official Printable Student Report Cards',
    rankings: 'College, Branch & Section Merit Lists',
    revaluation: 'Revaluation, Recounting & Script Review Queue',
    backlogs: 'Backlog Subjects & Student Retry Management',
    supplementary: 'Supplementary Examination Registrations',
    analytics: 'Academic Performance Analytics',
    notifications: 'Examination Notifications Delivery Log',
    reports: 'Official Examination Reports & Export Center',
    settings: 'Examination Governance Settings & Locks',
    history: 'Examination & Marks Audit History',
  };

  return (
    <PageTransition>
      <div className="space-y-6">
        <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm flex flex-wrap items-center justify-between gap-4 print:hidden">
          <div>
            <h1 className="text-xl font-bold text-slate-900">{headings[mode] || 'Examination Results & Governance'}</h1>
            <p className="text-xs text-slate-500 mt-1">Approved marks processing, pass-all-subjects enforcement, merit ranking & audit-logged governance</p>
          </div>
          {!['grading', 'settings'].includes(mode) && (
            <div className="flex flex-wrap gap-2">
              <select className="rounded-lg border border-slate-300 px-3 py-2 text-xs bg-white" value={selectedExamId} onChange={(e) => setSelectedExamId(e.target.value)}>
                {exams.map((ex) => (
                  <option key={ex.id} value={ex.id}>{ex.title}</option>
                ))}
              </select>
              <select className="rounded-lg border border-slate-300 px-3 py-2 text-xs bg-white" value={selectedBranchId} onChange={(e) => setSelectedBranchId(e.target.value)}>
                <option value="">All Branches</option>
                {(refs.branches || []).map((b) => (
                  <option key={b.id} value={b.id}>{b.code} — {b.name}</option>
                ))}
              </select>
            </div>
          )}
        </div>

        {mode === 'grading' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <form onSubmit={handleSaveScheme} className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm space-y-4">
              <h2 className="text-sm font-bold text-slate-800 flex items-center gap-2"><Award className="w-4 h-4 text-indigo-600" /> Configure Non-Overlapping Grading Scheme</h2>
              <div className="grid grid-cols-2 gap-3">
                <input required placeholder="Scheme Name" className="col-span-2 rounded-lg border border-slate-300 px-3 py-2 text-xs" value={schemeForm.schemeName} onChange={(e) => setSchemeForm({ ...schemeForm, schemeName: e.target.value })} />
                <div>
                  <label className="text-[11px] font-semibold text-slate-600">Overall Pass %</label>
                  <input type="number" className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs" value={schemeForm.overallMinimumPercentage} onChange={(e) => setSchemeForm({ ...schemeForm, overallMinimumPercentage: e.target.value })} />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-slate-600">Distinction %</label>
                  <input type="number" className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs" value={schemeForm.distinctionPercentage} onChange={(e) => setSchemeForm({ ...schemeForm, distinctionPercentage: e.target.value })} />
                </div>
              </div>
              <div className="space-y-2">
                {schemeForm.ranges.map((r, i) => (
                  <div key={i} className="grid grid-cols-5 gap-2 items-center text-xs">
                    <input className="rounded border border-slate-300 px-2 py-1 font-bold" value={r.letterGrade} onChange={(e) => { const n = [...schemeForm.ranges]; n[i].letterGrade = e.target.value; setSchemeForm({ ...schemeForm, ranges: n }); }} />
                    <input type="number" step="0.01" className="rounded border border-slate-300 px-2 py-1" value={r.minPct} onChange={(e) => { const n = [...schemeForm.ranges]; n[i].minPct = e.target.value; setSchemeForm({ ...schemeForm, ranges: n }); }} />
                    <input type="number" step="0.01" className="rounded border border-slate-300 px-2 py-1" value={r.maxPct} onChange={(e) => { const n = [...schemeForm.ranges]; n[i].maxPct = e.target.value; setSchemeForm({ ...schemeForm, ranges: n }); }} />
                    <input type="number" step="0.5" className="rounded border border-slate-300 px-2 py-1" value={r.gradePoints} onChange={(e) => { const n = [...schemeForm.ranges]; n[i].gradePoints = e.target.value; setSchemeForm({ ...schemeForm, ranges: n }); }} />
                    <span className={`text-[10px] font-bold ${r.isPass ? 'text-emerald-700' : 'text-rose-700'}`}>{r.isPass ? 'PASS' : 'FAIL'}</span>
                  </div>
                ))}
              </div>
              <button type="submit" className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700">Save Grading Scheme</button>
            </form>

            <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm space-y-4">
              <h2 className="text-sm font-bold text-slate-800">Active Grading Schemes</h2>
              {schemes.map((sc) => (
                <div key={sc.id} className="border border-slate-200 rounded-lg p-3">
                  <div className="flex justify-between items-center mb-2">
                    <span className="font-bold text-xs text-slate-800">{sc.scheme_name}</span>
                    {sc.is_default && <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-100 text-indigo-700">Default</span>}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {(sc.ranges || []).map((gr, idx) => (
                      <span key={idx} className="px-2 py-1 rounded bg-slate-50 border border-slate-200 text-[11px] font-medium">
                        {gr.letter_grade}: {gr.minimum_percentage}–{gr.maximum_percentage}% ({gr.grade_points} pts)
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {['calculation', 'publication', 'student-results'].includes(mode) && (
          <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs text-slate-600">
                <ShieldAlert className="w-4 h-4 text-amber-600" />
                Only marks from <strong>approved</strong> sessions are included in calculation. Missing subjects produce <strong>INCOMPLETE</strong>.
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <label className="inline-flex items-center gap-1.5 text-xs text-slate-700 font-medium">
                  <input type="checkbox" checked={createHomepageAnn} onChange={(e) => setCreateHomepageAnn(e.target.checked)} />
                  Publish homepage announcement
                </label>
                <button onClick={handleCalculate} className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-xs font-semibold flex items-center gap-1.5 hover:bg-indigo-700">
                  <Calculator className="w-3.5 h-3.5" /> Calculate Results
                </button>
                <button onClick={handlePublish} className="px-4 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold flex items-center gap-1.5 hover:bg-emerald-700">
                  <Globe className="w-3.5 h-3.5" /> Approve & Publish Results
                </button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                    <th className="p-2.5">Admission #</th>
                    <th className="p-2.5">Student</th>
                    <th className="p-2.5">Branch / Sec</th>
                    <th className="p-2.5">Score</th>
                    <th className="p-2.5">%</th>
                    <th className="p-2.5">Grade</th>
                    <th className="p-2.5">Rank (Col / Br)</th>
                    <th className="p-2.5">Status</th>
                    <th className="p-2.5">Published</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {results.map((r) => (
                    <tr key={r.id} className="hover:bg-slate-50">
                      <td className="p-2.5 font-mono font-bold text-slate-700">{r.admission_number}</td>
                      <td className="p-2.5 font-semibold text-slate-800">{r.student_name}</td>
                      <td className="p-2.5">{r.branch_code} {r.section_code ? `/ ${r.section_code}` : ''}</td>
                      <td className="p-2.5 font-bold">{r.total_marks} / {r.maximum_marks}</td>
                      <td className="p-2.5 font-bold text-indigo-700">{r.percentage}%</td>
                      <td className="p-2.5 font-bold">{r.grade} {r.gpa ? `(${r.gpa} GPA)` : ''}</td>
                      <td className="p-2.5">{r.rank_college || '—'} / {r.rank_branch || '—'}</td>
                      <td className="p-2.5">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${r.result_status === 'PASS' ? 'bg-emerald-100 text-emerald-700' : r.result_status === 'INCOMPLETE' ? 'bg-amber-100 text-amber-800' : 'bg-rose-100 text-rose-700'}`}>
                          {r.result_status}
                        </span>
                      </td>
                      <td className="p-2.5">{r.is_published ? <CheckCircle2 className="w-4 h-4 text-emerald-600" /> : 'Held'}</td>
                    </tr>
                  ))}
                  {!results.length && <tr><td colSpan={9} className="p-8 text-center text-slate-400">No calculated results yet. Click "Calculate Results" after approving marks sessions.</td></tr>}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {mode === 'report-cards' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm space-y-2 max-h-[540px] overflow-y-auto print:hidden">
              <h3 className="text-xs font-bold uppercase text-slate-500">Select Student</h3>
              {results.map((r) => (
                <button key={r.id} onClick={() => setSelectedReportCard(r)} className={`w-full text-left p-2.5 rounded-lg border text-xs ${selectedReportCard?.id === r.id ? 'border-indigo-500 bg-indigo-50' : 'border-slate-200 hover:bg-slate-50'}`}>
                  <div className="font-bold text-slate-800">{r.student_name}</div>
                  <div className="text-[11px] text-slate-500">{r.admission_number} • {r.percentage}% • {r.result_status}</div>
                </button>
              ))}
            </div>
            <div className="lg:col-span-2 bg-white rounded-xl border-2 border-slate-800 p-8 shadow-sm space-y-5">
              {selectedReportCard ? (
                <>
                  <div className="flex justify-between items-start border-b-2 border-slate-200 pb-4">
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-widest text-indigo-700">Official Progress Memorandum</p>
                      <h2 className="text-lg font-extrabold text-slate-900">{selectedReportCard.exam_title}</h2>
                      <p className="text-xs text-slate-600 mt-1">
                        Student: <strong>{selectedReportCard.student_name}</strong> ({selectedReportCard.admission_number}) • {selectedReportCard.branch_code} {selectedReportCard.section_code}
                      </p>
                    </div>
                    <button onClick={() => window.print()} className="print:hidden px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold flex items-center gap-1.5">
                      <Printer className="w-3.5 h-3.5" /> Print Report Card
                    </button>
                  </div>
                  <table className="w-full text-xs border-collapse border border-slate-300">
                    <thead>
                      <tr className="bg-slate-100">
                        <th className="border border-slate-300 p-2 text-left">Subject</th>
                        <th className="border border-slate-300 p-2">Max</th>
                        <th className="border border-slate-300 p-2">Obtained</th>
                        <th className="border border-slate-300 p-2">%</th>
                        <th className="border border-slate-300 p-2">Result</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(selectedReportCard.subject_breakdown_json || []).map((sb, i) => {
                        const obt = sb.obtainedMarks ?? sb.obtained;
                        const pct = sb.percentage ?? sb.pct ?? 0;
                        const statusTxt = sb.status || (sb.passed ? 'PASS' : 'FAIL');
                        return (
                          <tr key={i}>
                            <td className="border border-slate-300 p-2 font-semibold">{sb.subjectCode} — {sb.subjectName}</td>
                            <td className="border border-slate-300 p-2 text-center">{sb.maxMarks}</td>
                            <td className="border border-slate-300 p-2 text-center font-bold">{obt ?? '—'}</td>
                            <td className="border border-slate-300 p-2 text-center">{pct}%</td>
                            <td className={`border border-slate-300 p-2 text-center font-bold ${statusTxt === 'PASS' ? 'text-emerald-700' : 'text-rose-700'}`}>{statusTxt}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                  <div className="grid grid-cols-4 gap-3 bg-slate-50 p-3 rounded-lg border border-slate-200 text-xs">
                    <div><span className="text-slate-500">Total:</span> <strong>{selectedReportCard.total_marks} / {selectedReportCard.maximum_marks}</strong></div>
                    <div><span className="text-slate-500">Percentage:</span> <strong>{selectedReportCard.percentage}%</strong></div>
                    <div><span className="text-slate-500">Grade:</span> <strong>{selectedReportCard.grade} ({selectedReportCard.division})</strong></div>
                    <div><span className="text-slate-500">Final Status:</span> <strong className={selectedReportCard.result_status === 'PASS' ? 'text-emerald-700' : 'text-rose-700'}>{selectedReportCard.result_status}</strong></div>
                  </div>
                </>
              ) : (
                <div className="p-10 text-center text-xs text-slate-400">Select a student on the left to inspect or print their report card.</div>
              )}
            </div>
          </div>
        )}

        {mode === 'rankings' && (
          <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm">
            <h2 className="text-sm font-bold text-slate-800 mb-4 flex items-center gap-2"><Trophy className="w-4 h-4 text-amber-500" /> College & Branch Merit Rankings (PASS Students Only)</h2>
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <th className="p-2.5">College Rank</th>
                  <th className="p-2.5">Branch Rank</th>
                  <th className="p-2.5">Admission #</th>
                  <th className="p-2.5">Student</th>
                  <th className="p-2.5">Branch</th>
                  <th className="p-2.5">Score</th>
                  <th className="p-2.5">%</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rankings.map((r) => (
                  <tr key={r.id}>
                    <td className="p-2.5 font-extrabold text-amber-600">#{r.rank_college}</td>
                    <td className="p-2.5 font-bold text-indigo-600">#{r.rank_branch}</td>
                    <td className="p-2.5 font-mono">{r.admission_number}</td>
                    <td className="p-2.5 font-semibold">{r.student_name}</td>
                    <td className="p-2.5">{r.branch_code} {r.section_code}</td>
                    <td className="p-2.5 font-bold">{r.total_marks} / {r.maximum_marks}</td>
                    <td className="p-2.5 font-bold">{r.percentage}%</td>
                  </tr>
                ))}
                {!rankings.length && <tr><td colSpan={7} className="p-8 text-center text-slate-400">No ranked PASS results available for the selected filter.</td></tr>}
              </tbody>
            </table>
          </div>
        )}

        {mode === 'revaluation' && (
          <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <th className="p-2.5">Student</th>
                  <th className="p-2.5">Examination / Subject</th>
                  <th className="p-2.5">Type</th>
                  <th className="p-2.5">Prev → Revised</th>
                  <th className="p-2.5">Status</th>
                  <th className="p-2.5">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {revaluations.map((rv) => (
                  <tr key={rv.id}>
                    <td className="p-2.5 font-semibold">{rv.student_name} ({rv.admission_number})</td>
                    <td className="p-2.5">{rv.exam_title} • {rv.subject_name || 'General'}</td>
                    <td className="p-2.5 font-mono">{rv.request_type}</td>
                    <td className="p-2.5">{rv.previous_marks ?? '—'} → {rv.revised_marks ?? '—'}</td>
                    <td className="p-2.5 font-bold">{rv.status}</td>
                    <td className="p-2.5 flex gap-2">
                      {rv.status === 'PENDING' && (
                        <>
                          <button onClick={() => handleRevalDecision(rv.id, 'APPROVED', rv.previous_marks)} className="px-2.5 py-1 rounded bg-emerald-600 text-white font-semibold">Approve</button>
                          <button onClick={() => handleRevalDecision(rv.id, 'REJECTED', rv.previous_marks)} className="px-2.5 py-1 rounded bg-rose-600 text-white font-semibold">Reject</button>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
                {!revaluations.length && <tr><td colSpan={6} className="p-8 text-center text-slate-400">No revaluation requests submitted yet.</td></tr>}
              </tbody>
            </table>
          </div>
        )}

        {mode === 'backlogs' && (
          <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <th className="p-2.5">Student</th>
                  <th className="p-2.5">Examination</th>
                  <th className="p-2.5">Failed Subject</th>
                  <th className="p-2.5">Marks</th>
                  <th className="p-2.5">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {backlogs.map((b, i) => (
                  <tr key={i}>
                    <td className="p-2.5 font-bold">{b.student_name} ({b.admission_number})</td>
                    <td className="p-2.5">{b.exam_title}</td>
                    <td className="p-2.5 font-semibold">{b.subject_code} — {b.subject_name}</td>
                    <td className="p-2.5 text-rose-700 font-bold">{b.obtained_marks ?? 'ABS'} / {b.max_marks}</td>
                    <td className="p-2.5">
                      <button onClick={() => registerBacklogSupplementary(b)} className="px-2.5 py-1 rounded bg-blue-600 text-white font-semibold">Register Supplementary</button>
                    </td>
                  </tr>
                ))}
                {!backlogs.length && <tr><td colSpan={5} className="p-8 text-center text-slate-400">No active failed-subject backlogs found.</td></tr>}
              </tbody>
            </table>
          </div>
        )}

        {mode === 'supplementary' && (
          <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <th className="p-2.5">Student</th>
                  <th className="p-2.5">Original Exam</th>
                  <th className="p-2.5">Subject</th>
                  <th className="p-2.5">Attempt #</th>
                  <th className="p-2.5">Prev → New</th>
                  <th className="p-2.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {supplementary.map((s) => (
                  <tr key={s.id}>
                    <td className="p-2.5 font-bold">{s.student_name} ({s.admission_number})</td>
                    <td className="p-2.5">{s.original_exam_title}</td>
                    <td className="p-2.5">{s.subject_name || s.remarks}</td>
                    <td className="p-2.5 font-mono">{s.attempt_number}</td>
                    <td className="p-2.5">{s.previous_marks ?? '—'} → {s.new_marks ?? '—'}</td>
                    <td className="p-2.5 font-bold">{s.registration_status}</td>
                  </tr>
                ))}
                {!supplementary.length && <tr><td colSpan={6} className="p-8 text-center text-slate-400">No supplementary examination registrations yet.</td></tr>}
              </tbody>
            </table>
          </div>
        )}

        {mode === 'analytics' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <BarChart
              title="Branch-Wise Average Score %"
              subtitle="Mean calculated percentage across branches"
              data={(analyticsData?.charts?.branchComparison || []).map((b) => ({ label: b.branch_code, avgPct: Number(b.avg_percentage || 0) }))}
              series={[{ key: 'avgPct', name: 'Avg %', color: '#2563eb' }]}
              xAxisKey="label"
              yAxisFormatter={(v) => `${v}%`}
              height={260}
            />
            <PieChart
              title="Grade Distribution"
              subtitle="Distribution of students by final grade"
              data={(analyticsData?.charts?.gradeDistribution || []).filter((g) => Number(g.count || 0) > 0).map((g) => ({ label: g.grade, value: Number(g.count || 0) }))}
              labelKey="label"
              dataKey="value"
              height={260}
              donut
            />
          </div>
        )}

        {mode === 'notifications' && (
          <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <th className="p-2.5">Type</th>
                  <th className="p-2.5">Examination</th>
                  <th className="p-2.5">Recipient</th>
                  <th className="p-2.5">Subject</th>
                  <th className="p-2.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {notifications.map((n) => (
                  <tr key={n.id}>
                    <td className="p-2.5 font-mono font-bold">{n.notification_type}</td>
                    <td className="p-2.5">{n.exam_title || '—'}</td>
                    <td className="p-2.5">{n.recipient_email || n.recipient_role}</td>
                    <td className="p-2.5">{n.subject}</td>
                    <td className="p-2.5 font-bold text-emerald-700">{n.delivery_status}</td>
                  </tr>
                ))}
                {!notifications.length && <tr><td colSpan={5} className="p-8 text-center text-slate-400">No examination notifications recorded yet.</td></tr>}
              </tbody>
            </table>
          </div>
        )}

        {(mode === 'reports' || mode === 'history') && (
          <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm space-y-4">
            <div className="flex flex-wrap justify-between items-center gap-3">
              {mode === 'reports' ? (
                <select className="rounded-lg border border-slate-300 px-3 py-2 text-xs bg-white" value={reportType} onChange={(e) => setReportType(e.target.value)}>
                  {REPORT_TYPES.map((rt) => (
                    <option key={rt.id} value={rt.id}>{rt.label}</option>
                  ))}
                </select>
              ) : (
                <span className="text-xs font-bold text-slate-700 flex items-center gap-1.5"><FileText className="w-4 h-4 text-indigo-600" /> Examination Governance & Marks Audit Trail</span>
              )}
              <button onClick={exportCsv} className="px-3.5 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold flex items-center gap-1.5">
                <Download className="w-3.5 h-3.5" /> Export CSV
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                    {reportRows[0] && Object.keys(reportRows[0]).slice(0, 7).map((k) => <th key={k} className="p-2 capitalize">{k.replace(/_/g, ' ')}</th>)}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {reportRows.slice(0, 100).map((row, idx) => (
                    <tr key={idx}>
                      {Object.keys(reportRows[0]).slice(0, 7).map((k) => (
                        <td key={k} className="p-2">{typeof row[k] === 'object' ? JSON.stringify(row[k]) : String(row[k] ?? '—')}</td>
                      ))}
                    </tr>
                  ))}
                  {!reportRows.length && <tr><td className="p-8 text-center text-slate-400">No records matched for this report query.</td></tr>}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {mode === 'settings' && (
          <form onSubmit={handleSaveSettings} className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm max-w-2xl space-y-4">
            <h2 className="text-sm font-bold text-slate-800 flex items-center gap-2"><Settings className="w-4 h-4 text-indigo-600" /> Institutional Examination Rules</h2>
            <div className="grid grid-cols-2 gap-4 text-xs">
              <label className="flex items-center gap-2 font-medium"><input type="checkbox" checked={settingsForm.requireAttendanceForHallTicket} onChange={(e) => setSettingsForm({ ...settingsForm, requireAttendanceForHallTicket: e.target.checked })} /> Enforce Attendance Threshold for Hall Ticket</label>
              <label className="flex items-center gap-2 font-medium"><input type="checkbox" checked={settingsForm.requireAllSubjectsPass} onChange={(e) => setSettingsForm({ ...settingsForm, requireAllSubjectsPass: e.target.checked })} /> Require Pass in Every Subject</label>
              <div>
                <label className="font-semibold text-slate-600 block mb-1">Minimum Attendance %</label>
                <input type="number" className="w-full rounded-lg border border-slate-300 px-3 py-2" value={settingsForm.defaultMinAttendancePercentage} onChange={(e) => setSettingsForm({ ...settingsForm, defaultMinAttendancePercentage: Number(e.target.value) })} />
              </div>
              <div>
                <label className="font-semibold text-slate-600 block mb-1">Revaluation Fee (INR)</label>
                <input type="number" className="w-full rounded-lg border border-slate-300 px-3 py-2" value={settingsForm.revaluationFeeAmount} onChange={(e) => setSettingsForm({ ...settingsForm, revaluationFeeAmount: Number(e.target.value) })} />
              </div>
              <div>
                <label className="font-semibold text-slate-600 block mb-1">Revaluation Window (Days)</label>
                <input type="number" className="w-full rounded-lg border border-slate-300 px-3 py-2" value={settingsForm.revaluationWindowDays ?? 15} onChange={(e) => setSettingsForm({ ...settingsForm, revaluationWindowDays: Number(e.target.value) })} />
              </div>
              <div>
                <label className="font-semibold text-slate-600 block mb-1">Rank Tie-Breaking Rule</label>
                <select className="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white" value={settingsForm.tieHandlingRule} onChange={(e) => setSettingsForm({ ...settingsForm, tieHandlingRule: e.target.value })}>
                  <option value="DENSE_RANK">Dense Rank (1, 1, 2)</option>
                  <option value="STANDARD_RANK">Standard Rank (1, 1, 3)</option>
                </select>
              </div>
              <label className="flex items-center gap-2 font-medium"><input type="checkbox" checked={Boolean(settingsForm.requireFeeClearanceForHallTicket)} onChange={(e) => setSettingsForm({ ...settingsForm, requireFeeClearanceForHallTicket: e.target.checked })} /> Require Fee Clearance for Hall Ticket</label>
              <label className="flex items-center gap-2 font-medium"><input type="checkbox" checked={Boolean(settingsForm.hidePublicRanks)} onChange={(e) => setSettingsForm({ ...settingsForm, hidePublicRanks: e.target.checked })} /> Hide Public Merit Rankings from Student/Parent Portals</label>
              <label className="flex items-center gap-2 font-medium"><input type="checkbox" checked={Boolean(settingsForm.autoCreateHomepageAnnouncement)} onChange={(e) => setSettingsForm({ ...settingsForm, autoCreateHomepageAnnouncement: e.target.checked })} /> Auto-create Homepage Announcement on Publish</label>
              <label className="flex items-center gap-2 font-medium"><input type="checkbox" checked={Boolean(settingsForm.notifyOnResultPublish ?? true)} onChange={(e) => setSettingsForm({ ...settingsForm, notifyOnResultPublish: e.target.checked })} /> Notify Students/Parents on Result Publish</label>
            </div>
            <button type="submit" className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-xs font-semibold">Save Governance Settings</button>
          </form>
        )}
      </div>
    </PageTransition>
  );
}
