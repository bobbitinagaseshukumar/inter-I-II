import React, { useState, useEffect, useCallback } from 'react';
import { Save, Send, CheckCircle2, ShieldCheck, XCircle, Plus } from 'lucide-react';
import apiClient from '../../../api/client';
import { PageTransition } from '../../../components/common/PageTransition';
import { useToast } from '../../../hooks';

export default function ExamMarksEntryWorkflowPage({ mode = 'marks-entry' }) {
  const toast = useToast();
  const [exams, setExams] = useState([]);
  const [selectedExamId, setSelectedExamId] = useState('');
  const [schedules, setSchedules] = useState([]);
  const [selectedScheduleId, setSelectedScheduleId] = useState('');
  const [sheet, setSheet] = useState({ subjectSchedule: null, session: null, students: [] });
  const [entries, setEntries] = useState({});
  const [sessions, setSessions] = useState([]);
  const [components, setComponents] = useState([]);
  const [refs, setRefs] = useState({ academicYears: [], branches: [], subjects: [] });
  const [compForm, setCompForm] = useState({ academicYearId: '', branchId: '', subjectId: '', assessmentName: '', assessmentType: 'internal', maximumMarks: 20, minimumPassingMarks: 7, weightage: 20 });

  const componentCategory = mode === 'internal' ? 'internal' : mode === 'external' ? 'external_theory' : mode === 'practical' ? 'practical' : 'combined';

  const loadBase = useCallback(async () => {
    try {
      const [rRes, exRes] = await Promise.all([apiClient.get('/examinations/v2/reference-options'), apiClient.get('/examinations/v2/exams')]);
      const rData = rRes.data?.data || rRes.data || {};
      const exList = exRes.data?.data || exRes.data || [];
      setRefs(rData);
      setExams(exList);
      if (!selectedExamId && exList[0]?.id) setSelectedExamId(String(exList[0].id));
      setCompForm((p) => ({ ...p, academicYearId: p.academicYearId || rData.academicYears?.[0]?.id || '', branchId: p.branchId || rData.branches?.[0]?.id || '' }));
    } catch {
      toast.error('Failed to load examinations');
    }
  }, []);

  useEffect(() => {
    loadBase();
  }, [loadBase]);

  useEffect(() => {
    if (!selectedExamId) return;
    if (mode === 'verification' || mode === 'approval') {
      apiClient.get('/examinations/v2/marks-sessions', { params: { examinationId: selectedExamId } }).then((res) => setSessions(res.data?.data || res.data || []));
    } else if (mode === 'internal') {
      apiClient.get('/examinations/v2/assessment-components').then((res) => setComponents(res.data?.data || res.data || []));
    }
    apiClient.get('/examinations/v2/schedule', { params: { examinationId: selectedExamId } }).then((res) => {
      const sList = res.data?.data || res.data || [];
      setSchedules(sList);
      if (sList[0]?.id) setSelectedScheduleId(String(sList[0].id));
    });
  }, [selectedExamId, mode]);

  const loadSheet = useCallback(async () => {
    if (!selectedScheduleId || ['verification', 'approval'].includes(mode)) return;
    try {
      const res = await apiClient.get('/examinations/v2/marks-sheet', { params: { examinationSubjectId: selectedScheduleId } });
      const d = res.data?.data || res.data || { students: [] };
      setSheet(d);
      const init = {};
      for (const s of d.students || []) {
        init[s.student_id] = { marksObtained: s.marks_obtained ?? '', marksStatus: s.marks_status || 'present', remarks: s.remarks || '' };
      }
      setEntries(init);
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Unable to load authorized marks sheet');
    }
  }, [selectedScheduleId, mode]);

  useEffect(() => {
    loadSheet();
  }, [loadSheet]);

  const saveMarks = async (submitForVerification = false) => {
    if (!selectedScheduleId || !sheet.students?.length) return toast.error('No registered students loaded');
    try {
      await apiClient.post('/examinations/v2/marks', {
        examinationId: Number(selectedExamId),
        examinationSubjectId: Number(selectedScheduleId),
        componentCategory,
        submitForVerification,
        entries: sheet.students.map((s) => ({
          studentId: s.student_id,
          marksStatus: entries[s.student_id]?.marksStatus || 'present',
          marksObtained: Number(entries[s.student_id]?.marksObtained || 0),
          remarks: entries[s.student_id]?.remarks || '',
        })),
      });
      toast.success(submitForVerification ? 'Marks submitted for verification' : 'Draft marks saved cleanly');
      loadSheet();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Marks validation rejected');
    }
  };

  const sessionAction = async (sessionId, action) => {
    try {
      const url = action === 'VERIFY' || action === 'RETURN' ? `/examinations/v2/marks-sessions/${sessionId}/verify` : `/examinations/v2/marks-sessions/${sessionId}/approve`;
      await apiClient.post(url, { decision: action, remarks: `${action} by examination desk` });
      toast.success(`Marks session ${action.toLowerCase()} completed`);
      const res = await apiClient.get('/examinations/v2/marks-sessions', { params: { examinationId: selectedExamId } });
      setSessions(res.data?.data || res.data || []);
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Action blocked');
    }
  };

  const addInternalComponent = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/examinations/v2/assessment-components', compForm);
      toast.success('Internal assessment component saved');
      setCompForm((p) => ({ ...p, assessmentName: '' }));
      const res = await apiClient.get('/examinations/v2/assessment-components');
      setComponents(res.data?.data || res.data || []);
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Component rejected');
    }
  };

  const titles = {
    'marks-entry': 'Subject Marks Entry Workbench',
    internal: 'Internal Assessment Components & Marks',
    external: 'External Examination Marks Entry',
    practical: 'Laboratory & Practical Viva Marks Entry',
    verification: 'Marks Verification Desk (Step 2)',
    approval: 'Principal Marks Approval & Locking (Step 3)',
  };

  return (
    <PageTransition>
      <div className="space-y-6">
        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-blue-600">Secure Marks Lifecycle</span>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 mt-0.5">{titles[mode]}</h1>
          </div>
          <select value={selectedExamId} onChange={(e) => setSelectedExamId(e.target.value)} className="px-3 py-2 text-xs border border-slate-200 rounded-xl bg-white">
            {exams.map((ex) => <option key={ex.id} value={ex.id}>{ex.title}</option>)}
          </select>
        </div>

        {mode === 'internal' && (
          <form onSubmit={addInternalComponent} className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 text-xs items-end">
            <select value={compForm.branchId} onChange={(e) => setCompForm((p) => ({ ...p, branchId: e.target.value }))} className="px-2.5 py-2 border border-slate-200 rounded-xl" required>
              {refs.branches?.map((b) => <option key={b.id} value={b.id}>{b.code}</option>)}
            </select>
            <select value={compForm.subjectId} onChange={(e) => setCompForm((p) => ({ ...p, subjectId: e.target.value }))} className="px-2.5 py-2 border border-slate-200 rounded-xl" required>
              <option value="">Subject</option>
              {refs.subjects?.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
            <input value={compForm.assessmentName} onChange={(e) => setCompForm((p) => ({ ...p, assessmentName: e.target.value }))} placeholder="Component (e.g. Unit Test 1)" className="px-2.5 py-2 border border-slate-200 rounded-xl" required />
            <input type="number" value={compForm.maximumMarks} onChange={(e) => setCompForm((p) => ({ ...p, maximumMarks: Number(e.target.value) }))} placeholder="Max Marks" className="px-2.5 py-2 border border-slate-200 rounded-xl" />
            <input type="number" value={compForm.weightage} onChange={(e) => setCompForm((p) => ({ ...p, weightage: Number(e.target.value) }))} placeholder="Weight %" className="px-2.5 py-2 border border-slate-200 rounded-xl" />
            <button type="submit" className="py-2 rounded-xl bg-slate-900 text-white font-semibold">+ Add Component</button>
          </form>
        )}

        {['verification', 'approval'].includes(mode) ? (
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead><tr className="border-b border-slate-200 text-[11px] text-slate-500 uppercase"><th className="py-2 pr-3">Subject</th><th className="py-2 pr-3">Branch / Type</th><th className="py-2 pr-3">Marks Count</th><th className="py-2 pr-3">Status</th><th className="py-2">Actions</th></tr></thead>
              <tbody>
                {sessions.map((s) => (
                  <tr key={s.id} className="border-b border-slate-100">
                    <td className="py-2.5 pr-3 font-bold">{s.subject_code} — {s.subject_name}</td>
                    <td className="py-2.5 pr-3">{s.branch_code} • {s.component_category}</td>
                    <td className="py-2.5 pr-3">{s.marks_count} entries (Max {s.maximum_marks})</td>
                    <td className="py-2.5 pr-3 font-bold uppercase">{s.status}</td>
                    <td className="py-2.5 flex gap-1.5">
                      {mode === 'verification' && s.status === 'submitted' && (
                        <>
                          <button onClick={() => sessionAction(s.id, 'VERIFY')} className="px-2.5 py-1 rounded-lg bg-blue-600 text-white font-semibold">Verify</button>
                          <button onClick={() => sessionAction(s.id, 'RETURN')} className="px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 font-semibold">Return</button>
                        </>
                      )}
                      {mode === 'approval' && s.status === 'verified' && (
                        <button onClick={() => sessionAction(s.id, 'APPROVE')} className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-semibold">Approve & Lock</button>
                      )}
                    </td>
                  </tr>
                ))}
                {!sessions.length && <tr><td colSpan={5} className="py-6 text-center text-slate-400">No marks sessions submitted yet.</td></tr>}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <select value={selectedScheduleId} onChange={(e) => setSelectedScheduleId(e.target.value)} className="px-3 py-2 text-xs border border-slate-200 rounded-xl bg-white min-w-[260px]">
                {schedules.map((s) => <option key={s.id} value={s.id}>{s.branch_code} • {s.subject_code} — {s.subject_name} (Max {s.maximum_marks})</option>)}
              </select>
              <div className="flex gap-2">
                <button onClick={() => saveMarks(false)} className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold border border-slate-200 rounded-xl"><Save className="w-3.5 h-3.5" /> Save Draft</button>
                <button onClick={() => saveMarks(true)} className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-xl bg-blue-600 text-white"><Send className="w-3.5 h-3.5" /> Submit for Verification</button>
              </div>
            </div>
            <div className="space-y-2">
              {(sheet.students || []).map((st) => (
                <div key={st.student_id} className="p-3 rounded-xl border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                  <div>
                    <div className="font-bold text-slate-900">{st.full_name}</div>
                    <div className="text-slate-500">{st.admission_number} {st.roll_number ? `• Roll ${st.roll_number}` : ''}</div>
                  </div>
                  <div className="flex items-center gap-2">
                    <select value={entries[st.student_id]?.marksStatus || 'present'} onChange={(e) => setEntries((p) => ({ ...p, [st.student_id]: { ...p[st.student_id], marksStatus: e.target.value } }))} className="px-2 py-1.5 border border-slate-200 rounded-lg">
                      <option value="present">Present</option><option value="absent">Absent</option><option value="withheld">Withheld</option>
                    </select>
                    <input type="number" min={0} max={sheet.subjectSchedule?.maximum_marks || 100} value={entries[st.student_id]?.marksObtained ?? ''} onChange={(e) => setEntries((p) => ({ ...p, [st.student_id]: { ...p[st.student_id], marksObtained: e.target.value } }))} placeholder={`Max ${sheet.subjectSchedule?.maximum_marks || 100}`} className="w-24 px-2.5 py-1.5 border border-slate-200 rounded-lg font-bold" />
                  </div>
                </div>
              ))}
              {!(sheet.students || []).length && <p className="text-xs text-slate-400 py-6 text-center">Register eligible students first before entering marks.</p>}
            </div>
          </div>
        )}
      </div>
    </PageTransition>
  );
}
