import React, { useState, useEffect, useCallback } from 'react';
import { BookOpen, FileText, Upload, MessageSquare, CheckCircle2 } from 'lucide-react';
import apiClient from '../../api/client';
import { PageTransition } from '../../components/common/PageTransition';
import { useToast } from '../../hooks';

export default function PortalDigitalClassroom({ roleMode = 'student' }) {
  const toast = useToast();
  const [children, setChildren] = useState([]);
  const [selectedChildId, setSelectedChildId] = useState('');
  const [overview, setOverview] = useState(null);
  const [work, setWork] = useState([]);
  const [materials, setMaterials] = useState([]);
  const [papers, setPapers] = useState([]);
  const [doubts, setDoubts] = useState([]);
  const [tab, setTab] = useState('tasks');
  const [submitTarget, setSubmitTarget] = useState(null);
  const [submitForm, setSubmitForm] = useState({ submissionText: '', externalLinkUrl: '', submissionRemarks: '', fileUrl: '' });
  const [doubtForm, setDoubtForm] = useState({ subjectId: '', topic: '', title: '', description: '' });
  const [subjects, setSubjects] = useState([]);

  const loadData = useCallback(async (childOverride = '') => {
    try {
      const rRes = await apiClient.get('/classroom/v2/reference-options');
      const subs = rRes.data?.data?.subjects || [];
      setSubjects(subs);
      setDoubtForm((p) => ({ ...p, subjectId: p.subjectId || subs?.[0]?.id || '' }));

      if (roleMode === 'parent') {
        const ch = await apiClient.get('/attendance/v2/parent/children').catch(() => ({ data: { data: [] } }));
        const wards = ch.data?.data || [];
        setChildren(wards);
        const targetId = childOverride || selectedChildId || wards[0]?.student_id || '';
        if (targetId && !selectedChildId) setSelectedChildId(targetId);

        const ov = await apiClient.get('/classroom/v2/parent/overview', { params: { studentId: targetId || undefined } });
        const d = ov.data?.data || {};
        setWork(d.work || []);
        setMaterials(d.materials || []);
      } else {
        const [ov, wk, mt, qp, db] = await Promise.all([
          apiClient.get('/classroom/v2/overview'),
          apiClient.get('/classroom/v2/work'),
          apiClient.get('/classroom/v2/materials'),
          apiClient.get('/classroom/v2/question-papers'),
          apiClient.get('/classroom/v2/doubts'),
        ]);
        setOverview(ov.data?.data || null);
        setWork(wk.data?.data || []);
        setMaterials(mt.data?.data || []);
        setPapers(qp.data?.data || []);
        setDoubts(db.data?.data || []);
      }
    } catch {
      toast.error('Failed to load digital classroom');
    }
  }, [roleMode, selectedChildId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const submitWork = async (e) => {
    e.preventDefault();
    if (!submitTarget) return;
    try {
      const files = submitForm.fileUrl
        ? [{ fileName: submitForm.fileUrl.split('/').pop() || 'submission.pdf', storagePath: submitForm.fileUrl, fileUrl: submitForm.fileUrl }]
        : [];
      await apiClient.post(`/classroom/v2/work/${submitTarget.id}/submit`, {
        submissionText: submitForm.submissionText,
        externalLinkUrl: submitForm.externalLinkUrl || null,
        submissionRemarks: submitForm.submissionRemarks || null,
        files,
      });
      toast.success('Work submitted & confirmation saved!');
      setSubmitTarget(null);
      setSubmitForm({ submissionText: '', externalLinkUrl: '', submissionRemarks: '', fileUrl: '' });
      loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Submission rejected');
    }
  };

  const askDoubt = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/classroom/v2/doubts', { ...doubtForm, subjectId: Number(doubtForm.subjectId) });
      toast.success('Question sent privately to subject faculty');
      setDoubtForm((p) => ({ ...p, topic: '', title: '', description: '' }));
      loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not post question');
    }
  };

  const c = overview?.cards || {};
  return (
    <PageTransition>
      <div className="space-y-6">
        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-blue-600">{roleMode.toUpperCase()} LEARNING HUB</span>
            <h1 className="text-xl font-bold text-slate-900 mt-0.5">
              {roleMode === 'parent' ? 'Parent Digital Classroom Overview' : 'My Homework, Assignments & Study Library'}
            </h1>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {roleMode === 'parent' && children.length > 1 && (
              <select
                value={selectedChildId}
                onChange={(e) => {
                  setSelectedChildId(e.target.value);
                  loadData(e.target.value);
                }}
                className="px-3 py-1.5 text-xs border border-slate-200 rounded-xl bg-white font-semibold"
              >
                {children.map((ch) => <option key={ch.student_id} value={ch.student_id}>{ch.full_name} ({ch.branch_code})</option>)}
              </select>
            )}
            <div className="inline-flex rounded-xl border border-slate-200 p-1 bg-slate-50 text-xs">
              {['tasks', 'materials', ...(roleMode === 'student' ? ['papers', 'doubts'] : [])].map((k) => (
                <button key={k} onClick={() => setTab(k)} className={`px-3 py-1 rounded-lg font-semibold capitalize ${tab === k ? 'bg-white shadow-2xs text-blue-700' : 'text-slate-600'}`}>
                  {k === 'tasks' ? 'Homework & Tasks' : k}
                </button>
              ))}
            </div>
          </div>
        </div>

        {roleMode === 'student' && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div className="bg-white border border-slate-200 rounded-2xl p-4"><div className="text-slate-500">Pending Work</div><div className="text-2xl font-bold text-amber-700 mt-1">{c.pending_work ?? 0}</div></div>
            <div className="bg-white border border-slate-200 rounded-2xl p-4"><div className="text-slate-500">Submitted</div><div className="text-2xl font-bold text-blue-700 mt-1">{c.submitted_work ?? 0}</div></div>
            <div className="bg-white border border-slate-200 rounded-2xl p-4"><div className="text-slate-500">Evaluated</div><div className="text-2xl font-bold text-emerald-700 mt-1">{c.evaluated_work ?? 0}</div></div>
            <div className="bg-white border border-slate-200 rounded-2xl p-4"><div className="text-slate-500">Study Materials</div><div className="text-2xl font-bold text-slate-900 mt-1">{c.study_materials ?? 0}</div></div>
          </div>
        )}

        {tab === 'tasks' && (
          <div className="space-y-3 text-xs">
            {work.map((w) => (
              <div key={w.id} className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs flex flex-wrap justify-between items-center gap-3">
                <div>
                  <div className="font-bold text-sm text-slate-900">{w.title} <span className="text-[10px] uppercase px-2 py-0.5 rounded bg-slate-100">{w.item_kind}</span></div>
                  <div className="text-slate-500">{w.subject_name} • Due: {String(w.due_at).slice(0, 10)} • Max Marks: {w.maximum_marks ?? '—'}</div>
                  {w.my_feedback && <div className="text-emerald-700 mt-1">Feedback: {w.my_feedback} ({w.marks_obtained} marks)</div>}
                </div>
                <div className="flex items-center gap-2">
                  <span className={`px-2.5 py-0.5 rounded-full font-bold ${w.submission_status === 'evaluated' ? 'bg-emerald-50 text-emerald-700' : w.submission_status ? 'bg-blue-50 text-blue-700' : 'bg-amber-50 text-amber-800'}`}>
                    {w.submission_status || 'Pending'}
                  </span>
                  {roleMode === 'student' && (
                    <button onClick={() => setSubmitTarget(w)} className="px-3 py-1.5 rounded-xl bg-blue-600 text-white font-semibold">
                      {w.my_submission_id ? 'Resubmit Work' : 'Submit Work'}
                    </button>
                  )}
                </div>
              </div>
            ))}
            {!work.length && <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-xs text-slate-400">No homework or assignments assigned yet.</div>}
          </div>
        )}

        {tab === 'materials' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
            {materials.map((m) => (
              <div key={m.id} className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-1.5">
                <div className="font-bold text-slate-900">{m.title}</div>
                <div className="text-slate-500">{m.subject_name} • {m.unit_title || m.material_type}</div>
                <a href={m.file_url} target="_blank" rel="noreferrer" className="inline-block pt-1 text-blue-600 font-semibold hover:underline">Open Resource →</a>
              </div>
            ))}
          </div>
        )}

        {tab === 'papers' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            {papers.map((p) => (
              <div key={p.id} className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-1.5">
                <div className="font-bold text-slate-900">{p.title}</div>
                <div className="text-slate-500">{p.subject_name} • {p.document_type}</div>
                <a href={p.file_url} target="_blank" rel="noreferrer" className="text-blue-600 font-semibold hover:underline">Download Paper →</a>
              </div>
            ))}
          </div>
        )}

        {tab === 'doubts' && roleMode === 'student' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 text-xs">
            <form onSubmit={askDoubt} className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-3">
              <h2 className="text-sm font-bold text-slate-900">Ask Subject Faculty a Private Question</h2>
              <select value={doubtForm.subjectId} onChange={(e) => setDoubtForm((p) => ({ ...p, subjectId: e.target.value }))} className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white" required>
                {subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
              <input value={doubtForm.title} onChange={(e) => setDoubtForm((p) => ({ ...p, title: e.target.value }))} placeholder="Question Title" className="w-full px-3 py-2 border border-slate-200 rounded-xl" required />
              <textarea value={doubtForm.description} onChange={(e) => setDoubtForm((p) => ({ ...p, description: e.target.value }))} rows={3} placeholder="Explain your question..." className="w-full px-3 py-2 border border-slate-200 rounded-xl" required />
              <button type="submit" className="w-full py-2.5 rounded-xl bg-blue-600 text-white font-semibold">Submit Question</button>
            </form>
            <div className="lg:col-span-2 bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-2.5">
              {doubts.map((d) => (
                <div key={d.id} className="p-3.5 rounded-xl border border-slate-200 space-y-1">
                  <div className="flex justify-between font-bold"><span>{d.title} ({d.subject_name})</span><span>{d.status}</span></div>
                  <div className="text-slate-600">{d.description}</div>
                  {(d.responses || []).map((r) => <div key={r.id} className="p-2 rounded bg-slate-50 border border-slate-200"><strong>{r.responder_role}:</strong> {r.message}</div>)}
                </div>
              ))}
            </div>
          </div>
        )}

        {submitTarget && (
          <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
            <form onSubmit={submitWork} className="bg-white rounded-2xl max-w-md w-full p-5 space-y-3 shadow-xl text-xs">
              <h3 className="text-sm font-bold text-slate-900">Submit: {submitTarget.title}</h3>
              <textarea value={submitForm.submissionText} onChange={(e) => setSubmitForm((p) => ({ ...p, submissionText: e.target.value }))} rows={3} placeholder="Written answer / notes..." className="w-full px-3 py-2 border border-slate-200 rounded-xl" />
              <input value={submitForm.fileUrl} onChange={(e) => setSubmitForm((p) => ({ ...p, fileUrl: e.target.value }))} placeholder="Uploaded PDF/Doc URL or Storage Path" className="w-full px-3 py-2 border border-slate-200 rounded-xl" />
              <input value={submitForm.externalLinkUrl} onChange={(e) => setSubmitForm((p) => ({ ...p, externalLinkUrl: e.target.value }))} placeholder="External project/drive link (if enabled)" className="w-full px-3 py-2 border border-slate-200 rounded-xl" />
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setSubmitTarget(null)} className="px-3 py-1.5 rounded-xl border border-slate-200 font-semibold">Cancel</button>
                <button type="submit" className="px-4 py-1.5 rounded-xl bg-blue-600 text-white font-semibold">Confirm Submit</button>
              </div>
            </form>
          </div>
        )}
      </div>
    </PageTransition>
  );
}
