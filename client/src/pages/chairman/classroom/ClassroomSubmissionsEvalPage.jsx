import React, { useState, useEffect, useCallback } from 'react';
import { CheckCircle2, Clock, Award, FileText } from 'lucide-react';
import apiClient from '../../../api/client';
import { PageTransition } from '../../../components/common/PageTransition';
import { useToast } from '../../../hooks';

export default function ClassroomSubmissionsEvalPage({ mode = 'submissions' }) {
  const toast = useToast();
  const [submissions, setSubmissions] = useState([]);
  const [evalTarget, setEvalTarget] = useState(null);
  const [evalForm, setEvalForm] = useState({
    marksObtained: 0,
    feedback: '',
    strengths: '',
    areasForImprovement: '',
    resubmissionRequired: false,
  });

  const loadData = useCallback(async () => {
    try {
      const params =
        mode === 'late'
          ? { lateOnly: 'true' }
          : mode === 'evaluated' || mode === 'feedback'
          ? { status: 'evaluated' }
          : mode === 'pending'
          ? { status: 'submitted' }
          : {};
      const res = await apiClient.get('/classroom/v2/submissions', { params });
      setSubmissions(res.data?.data || []);
    } catch {
      toast.error('Failed to load assignment submissions');
    }
  }, [mode]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const submitEvaluation = async (e) => {
    e.preventDefault();
    if (!evalTarget) return;
    try {
      await apiClient.post(`/classroom/v2/submissions/${evalTarget.id}/evaluate`, {
        ...evalForm,
        marksObtained: Number(evalForm.marksObtained),
      });
      toast.success('Submission evaluated cleanly & student notified!');
      setEvalTarget(null);
      loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Evaluation failed');
    }
  };

  const titles = {
    submissions: 'All Assignment Submissions & Version History',
    pending: 'Pending Submissions Awaiting Evaluation',
    late: 'Late Submissions & Penalty Review',
    evaluated: 'Evaluated Assignments Archive',
    feedback: 'Faculty Feedback & Improvement History',
  };

  return (
    <PageTransition>
      <div className="space-y-6">
        <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-2xs">
          <span className="text-[11px] font-bold uppercase tracking-wider text-blue-600">Evaluation & Feedback Console</span>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 mt-0.5">{titles[mode]}</h1>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead>
              <tr className="border-b border-slate-200 text-[11px] text-slate-500 uppercase">
                <th className="py-2 pr-3">Student</th>
                <th className="py-2 pr-3">Task / Subject</th>
                <th className="py-2 pr-3">Submitted & Attempt</th>
                <th className="py-2 pr-3">Marks & Feedback</th>
                <th className="py-2">Action</th>
              </tr>
            </thead>
            <tbody>
              {submissions.map((s) => (
                <tr key={s.id} className="border-b border-slate-100">
                  <td className="py-2.5 pr-3 font-semibold">{s.student_name} ({s.student_admission_no})</td>
                  <td className="py-2.5 pr-3">{s.homework_title} • {s.subject_name}</td>
                  <td className="py-2.5 pr-3">
                    {new Date(s.submitted_at).toLocaleString()} • Attempt #{s.attempt_number} {s.is_late ? <span className="text-rose-700 font-bold">LATE</span> : ''}
                    {s.files?.length > 0 && <div className="text-[11px] text-blue-700">{s.files.length} file(s) attached</div>}
                  </td>
                  <td className="py-2.5 pr-3">
                    <div className="font-bold">{s.marks_obtained !== null ? `${s.marks_obtained} / ${s.maximum_marks || '-'}` : s.submission_status}</div>
                    <div className="text-slate-500 max-w-xs truncate">{s.feedback || '—'}</div>
                  </td>
                  <td className="py-2.5">
                    <button
                      onClick={() => {
                        setEvalTarget(s);
                        setEvalForm({
                          marksObtained: s.marks_obtained ?? 0,
                          feedback: s.feedback || '',
                          strengths: s.strengths || '',
                          areasForImprovement: s.areas_for_improvement || '',
                          resubmissionRequired: Boolean(s.resubmission_required),
                        });
                      }}
                      className="px-3 py-1.5 rounded-lg bg-blue-600 text-white font-semibold"
                    >
                      Evaluate
                    </button>
                  </td>
                </tr>
              ))}
              {!submissions.length && <tr><td colSpan={5} className="py-8 text-center text-slate-400">No submissions matched this filter.</td></tr>}
            </tbody>
          </table>
        </div>

        {evalTarget && (
          <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
            <form onSubmit={submitEvaluation} className="bg-white rounded-2xl max-w-lg w-full p-5 space-y-3 shadow-xl text-xs">
              <h3 className="text-sm font-bold text-slate-900">Evaluate {evalTarget.student_name} — {evalTarget.homework_title}</h3>
              {evalTarget.submission_text && <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">{evalTarget.submission_text}</div>}
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="font-semibold">Marks (Max {evalTarget.maximum_marks ?? 'N/A'})</label>
                  <input type="number" step="0.5" value={evalForm.marksObtained} onChange={(e) => setEvalForm((p) => ({ ...p, marksObtained: e.target.value }))} className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl" required />
                </div>
                <label className="flex items-center gap-2 self-end pb-2">
                  <input type="checkbox" checked={evalForm.resubmissionRequired} onChange={(e) => setEvalForm((p) => ({ ...p, resubmissionRequired: e.target.checked }))} /> Require Resubmission
                </label>
              </div>
              <textarea value={evalForm.feedback} onChange={(e) => setEvalForm((p) => ({ ...p, feedback: e.target.value }))} rows={2} placeholder="Written evaluation feedback..." className="w-full px-3 py-2 border border-slate-200 rounded-xl" required />
              <input value={evalForm.strengths} onChange={(e) => setEvalForm((p) => ({ ...p, strengths: e.target.value }))} placeholder="Key strengths..." className="w-full px-3 py-2 border border-slate-200 rounded-xl" />
              <input value={evalForm.areasForImprovement} onChange={(e) => setEvalForm((p) => ({ ...p, areasForImprovement: e.target.value }))} placeholder="Areas for improvement..." className="w-full px-3 py-2 border border-slate-200 rounded-xl" />
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setEvalTarget(null)} className="px-3 py-1.5 rounded-xl border border-slate-200 font-semibold">Cancel</button>
                <button type="submit" className="px-4 py-1.5 rounded-xl bg-emerald-600 text-white font-semibold">Save Evaluation & Marks</button>
              </div>
            </form>
          </div>
        )}
      </div>
    </PageTransition>
  );
}
