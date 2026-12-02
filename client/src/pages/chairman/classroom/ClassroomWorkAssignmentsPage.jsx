import React, { useState, useEffect, useCallback } from 'react';
import { Plus, Calendar, Clock } from 'lucide-react';
import apiClient from '../../../api/client';
import { PageTransition } from '../../../components/common/PageTransition';
import { useToast } from '../../../hooks';

export default function ClassroomWorkAssignmentsPage({ mode = 'homework' }) {
  const toast = useToast();
  const [refs, setRefs] = useState({ academicYears: [], branches: [], sections: [], subjects: [], units: [] });
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);

  const isAssignMode = mode === 'assignments' || mode === 'create-assignment';
  const isCreateMode = mode === 'create-homework' || mode === 'create-assignment';

  const [form, setForm] = useState({
    itemKind: isAssignMode ? 'assignment' : 'homework',
    title: '',
    description: '',
    instructions: '',
    learningObjectives: '',
    evaluationCriteria: '',
    branchId: '',
    sectionId: '',
    subjectId: '',
    homeworkType: isAssignMode ? 'project' : 'written',
    dueAt: new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10),
    maximumMarks: 25,
    allowLateSubmission: true,
    allowResubmission: true,
    maxResubmissions: 3,
    submissionType: 'both',
    status: 'published',
  });

  useEffect(() => {
    setForm((p) => ({ ...p, itemKind: isAssignMode ? 'assignment' : 'homework' }));
  }, [isAssignMode]);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [rRes, wRes] = await Promise.all([
        apiClient.get('/classroom/v2/reference-options'),
        apiClient.get('/classroom/v2/work', { params: { itemKind: mode === 'assignments' ? 'assignment' : mode === 'homework' ? 'homework' : undefined } }),
      ]);
      const rData = rRes.data?.data || {};
      setRefs(rData);
      setItems(wRes.data?.data || []);
      setForm((p) => ({
        ...p,
        branchId: p.branchId || rData.branches?.[0]?.id || '',
        sectionId: p.sectionId || rData.sections?.[0]?.id || '',
        subjectId: p.subjectId || rData.subjects?.[0]?.id || '',
      }));
    } catch {
      toast.error('Failed to load homework & assignment work');
    } finally {
      setLoading(false);
    }
  }, [mode]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const submitWork = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post(
        '/classroom/v2/work',
        {
          ...form,
          branchId: Number(form.branchId),
          sectionId: Number(form.sectionId),
          subjectId: Number(form.subjectId),
          maximumMarks: form.maximumMarks ? Number(form.maximumMarks) : null,
        },
        { headers: { 'Idempotency-Key': `cw-${Date.now()}` } }
      );
      toast.success(`${form.itemKind === 'assignment' ? 'Assignment' : 'Homework'} published cleanly!`);
      setForm((p) => ({ ...p, title: '', description: '', instructions: '' }));
      loadAll();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to save work item');
    }
  };

  const extendDeadline = async (item) => {
    const newDueAt = window.prompt('Enter new deadline YYYY-MM-DD:', String(item.due_at).slice(0, 10));
    if (!newDueAt) return;
    const reason = window.prompt('Audit reason for extending deadline:') || 'Faculty deadline extension';
    try {
      await apiClient.post(`/classroom/v2/work/${item.id}/extend-deadline`, { newDueAt, extensionReason: reason });
      toast.success('Deadline extended cleanly with version snapshot preserved');
      loadAll();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Deadline extension failed');
    }
  };

  const titles = {
    homework: 'Homework Management & Published Queue',
    'create-homework': 'Create New Section Homework',
    'all-homework': 'All Homework & Assignments Directory',
    assignments: 'Assignment Management & Submission Tracking',
    'create-assignment': 'Create New Evaluated Assignment',
  };

  return (
    <PageTransition>
      <div className="space-y-6">
        <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-2xs">
          <span className="text-[11px] font-bold uppercase tracking-wider text-blue-600">Digital Classroom Tasks</span>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 mt-0.5">{titles[mode]}</h1>
        </div>

        <div className={`grid grid-cols-1 ${isCreateMode ? 'lg:grid-cols-2' : 'lg:grid-cols-3'} gap-6`}>
          {(isCreateMode || mode === 'homework' || mode === 'assignments') && (
            <form onSubmit={submitWork} className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-3 text-xs">
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                <Plus className="w-4 h-4 text-blue-600" /> {isAssignMode ? 'Create Assignment' : 'Create Homework'}
              </h2>
              <input value={form.title} onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))} placeholder="Title" className="w-full px-3 py-2 border border-slate-200 rounded-xl" required />
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <select value={form.branchId} onChange={(e) => setForm((p) => ({ ...p, branchId: e.target.value }))} className="px-3 py-2 border border-slate-200 rounded-xl bg-white" required>
                  {refs.branches?.map((b) => <option key={b.id} value={b.id}>{b.code}</option>)}
                </select>
                <select value={form.sectionId} onChange={(e) => setForm((p) => ({ ...p, sectionId: e.target.value }))} className="px-3 py-2 border border-slate-200 rounded-xl bg-white" required>
                  {refs.sections?.filter((s) => !form.branchId || String(s.branch_id) === String(form.branchId)).map((s) => <option key={s.id} value={s.id}>{s.code}</option>)}
                </select>
                <select value={form.subjectId} onChange={(e) => setForm((p) => ({ ...p, subjectId: e.target.value }))} className="px-3 py-2 border border-slate-200 rounded-xl bg-white" required>
                  {refs.subjects?.map((sub) => <option key={sub.id} value={sub.id}>{sub.name}</option>)}
                </select>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                <input type="date" value={form.dueAt} onChange={(e) => setForm((p) => ({ ...p, dueAt: e.target.value }))} className="px-3 py-2 border border-slate-200 rounded-xl" required />
                <input type="number" value={form.maximumMarks} onChange={(e) => setForm((p) => ({ ...p, maximumMarks: e.target.value }))} placeholder="Max Marks" className="px-3 py-2 border border-slate-200 rounded-xl" />
                <select value={form.status} onChange={(e) => setForm((p) => ({ ...p, status: e.target.value }))} className="px-3 py-2 border border-slate-200 rounded-xl bg-white">
                  <option value="published">Publish Now</option>
                  <option value="draft">Save Draft</option>
                </select>
              </div>
              <textarea value={form.description} onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))} rows={2} placeholder="Task description..." className="w-full px-3 py-2 border border-slate-200 rounded-xl" required />
              <textarea value={form.instructions} onChange={(e) => setForm((p) => ({ ...p, instructions: e.target.value }))} rows={2} placeholder="Submission format & instructions..." className="w-full px-3 py-2 border border-slate-200 rounded-xl" />
              <div className="flex flex-wrap gap-4">
                <label className="flex items-center gap-1.5"><input type="checkbox" checked={form.allowLateSubmission} onChange={(e) => setForm((p) => ({ ...p, allowLateSubmission: e.target.checked }))} /> Allow Late Submission</label>
                <label className="flex items-center gap-1.5"><input type="checkbox" checked={form.allowResubmission} onChange={(e) => setForm((p) => ({ ...p, allowResubmission: e.target.checked }))} /> Allow Resubmission</label>
              </div>
              <button type="submit" className="w-full py-2.5 rounded-xl bg-blue-600 text-white font-semibold">
                {form.status === 'draft' ? 'Save Draft' : `Publish ${form.itemKind}`}
              </button>
            </form>
          )}

          <div className={`${isCreateMode ? 'lg:col-span-1' : mode === 'all-homework' ? 'lg:col-span-3' : 'lg:col-span-2'} bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs overflow-x-auto`}>
            <h2 className="text-sm font-bold text-slate-900 mb-3">Published & Draft Records ({items.length})</h2>
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] text-slate-500 uppercase">
                  <th className="py-2 pr-3">Task / Subject</th>
                  <th className="py-2 pr-3">Section</th>
                  <th className="py-2 pr-3">Due Date & Subm</th>
                  <th className="py-2">Actions</th>
                </tr>
              </thead>
              <tbody>
                {items.map((w) => (
                  <tr key={w.id} className="border-b border-slate-100">
                    <td className="py-2.5 pr-3">
                      <div className="font-bold text-slate-900">{w.title} <span className="text-[10px] uppercase px-1.5 py-0.5 rounded bg-slate-100">{w.item_kind}</span></div>
                      <div className="text-[11px] text-slate-500">{w.subject_name} • Max {w.maximum_marks ?? 'Ungraded'} marks • v{w.version_number || 1}</div>
                    </td>
                    <td className="py-2.5 pr-3">{w.branch_code} {w.section_code}</td>
                    <td className="py-2.5 pr-3">{String(w.due_at).slice(0, 10)} ({w.submission_count || 0} subm, {w.evaluated_count || 0} eval)</td>
                    <td className="py-2.5">
                      <button onClick={() => extendDeadline(w)} className="px-2.5 py-1 rounded-lg bg-amber-50 text-amber-800 font-semibold">Extend Deadline</button>
                    </td>
                  </tr>
                ))}
                {!items.length && !loading && <tr><td colSpan={4} className="py-8 text-center text-slate-400">No homework or assignment tasks yet.</td></tr>}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </PageTransition>
  );
}
