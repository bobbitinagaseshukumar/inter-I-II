import React, { useState, useEffect, useCallback } from 'react';
import { Layers, Users, Plus } from 'lucide-react';
import apiClient from '../../../api/client';
import { PageTransition } from '../../../components/common/PageTransition';
import { useToast } from '../../../hooks';

export default function ClassroomPracticalProjectsPage({ mode = 'practicals' }) {
  const toast = useToast();
  const [refs, setRefs] = useState({ branches: [], sections: [], subjects: [] });
  const [practicals, setPracticals] = useState([]);
  const [projects, setProjects] = useState([]);

  const [pracForm, setPracForm] = useState({
    itemKind: 'practical',
    title: '',
    experimentNumber: 'EXP-01',
    description: '',
    materialsRequired: '',
    procedureSteps: '',
    branchId: '',
    sectionId: '',
    subjectId: '',
    dueAt: new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10),
    maximumMarks: 25,
  });

  const [projForm, setProjForm] = useState({
    title: '',
    description: '',
    subjectId: '',
    branchId: '',
    sectionId: '',
    projectType: 'group',
    dueDate: new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10),
    maximumMarks: 50,
  });

  const loadAll = useCallback(async () => {
    try {
      const rRes = await apiClient.get('/classroom/v2/reference-options');
      const rData = rRes.data?.data || {};
      setRefs(rData);
      const b1 = rData.branches?.[0]?.id || '';
      const s1 = rData.sections?.[0]?.id || '';
      const sub1 = rData.subjects?.[0]?.id || '';
      setPracForm((p) => ({ ...p, branchId: p.branchId || b1, sectionId: p.sectionId || s1, subjectId: p.subjectId || sub1 }));
      setProjForm((p) => ({ ...p, branchId: p.branchId || b1, sectionId: p.sectionId || s1, subjectId: p.subjectId || sub1 }));

      if (mode === 'practicals') {
        const res = await apiClient.get('/classroom/v2/work?itemKind=practical');
        setPracticals(res.data?.data || []);
      } else {
        const res = await apiClient.get('/classroom/v2/projects');
        setProjects(res.data?.data || []);
      }
    } catch {
      toast.error('Failed to load practical / project records');
    }
  }, [mode]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const submitPractical = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/classroom/v2/work', {
        ...pracForm,
        homeworkType: 'practical',
        branchId: Number(pracForm.branchId),
        sectionId: Number(pracForm.sectionId),
        subjectId: Number(pracForm.subjectId),
        maximumMarks: Number(pracForm.maximumMarks),
      }, { headers: { 'Idempotency-Key': `prac-${Date.now()}` } });
      toast.success('Practical experiment published cleanly');
      setPracForm((p) => ({ ...p, title: '', description: '' }));
      loadAll();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to publish practical');
    }
  };

  const submitProject = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/classroom/v2/projects', {
        ...projForm,
        branchId: Number(projForm.branchId),
        sectionId: Number(projForm.sectionId),
        subjectId: Number(projForm.subjectId),
        maximumMarks: Number(projForm.maximumMarks),
      });
      toast.success('Project work created cleanly');
      setProjForm((p) => ({ ...p, title: '', description: '' }));
      loadAll();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to create project');
    }
  };

  return (
    <PageTransition>
      <div className="space-y-6">
        <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-2xs">
          <span className="text-[11px] font-bold uppercase tracking-wider text-blue-600">Hands-On Learning & Capstone Projects</span>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 mt-0.5">
            {mode === 'practicals' ? 'Practical & Lab Work Observations' : 'Group & Individual Project Work Management'}
          </h1>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {mode === 'practicals' ? (
            <form onSubmit={submitPractical} className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-3 text-xs">
              <h2 className="text-sm font-bold text-slate-900">Create Lab / Practical Assignment</h2>
              <div className="grid grid-cols-3 gap-2">
                <input value={pracForm.experimentNumber} onChange={(e) => setPracForm((p) => ({ ...p, experimentNumber: e.target.value }))} placeholder="Exp No." className="px-3 py-2 border border-slate-200 rounded-xl" required />
                <input value={pracForm.title} onChange={(e) => setPracForm((p) => ({ ...p, title: e.target.value }))} placeholder="Experiment Title" className="col-span-2 px-3 py-2 border border-slate-200 rounded-xl" required />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <select value={pracForm.sectionId} onChange={(e) => setPracForm((p) => ({ ...p, sectionId: e.target.value }))} className="px-3 py-2 border border-slate-200 rounded-xl bg-white">
                  {refs.sections?.map((s) => <option key={s.id} value={s.id}>{s.code}</option>)}
                </select>
                <select value={pracForm.subjectId} onChange={(e) => setPracForm((p) => ({ ...p, subjectId: e.target.value }))} className="px-3 py-2 border border-slate-200 rounded-xl bg-white">
                  {refs.subjects?.map((sub) => <option key={sub.id} value={sub.id}>{sub.name}</option>)}
                </select>
              </div>
              <input value={pracForm.materialsRequired} onChange={(e) => setPracForm((p) => ({ ...p, materialsRequired: e.target.value }))} placeholder="Apparatus / Materials required" className="w-full px-3 py-2 border border-slate-200 rounded-xl" />
              <textarea value={pracForm.description} onChange={(e) => setPracForm((p) => ({ ...p, description: e.target.value }))} rows={2} placeholder="Objective & procedure..." className="w-full px-3 py-2 border border-slate-200 rounded-xl" required />
              <button type="submit" className="w-full py-2.5 rounded-xl bg-blue-600 text-white font-semibold">Publish Lab Work</button>
            </form>
          ) : (
            <form onSubmit={submitProject} className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-3 text-xs">
              <h2 className="text-sm font-bold text-slate-900">Create Project Assignment</h2>
              <input value={projForm.title} onChange={(e) => setProjForm((p) => ({ ...p, title: e.target.value }))} placeholder="Project Title" className="w-full px-3 py-2 border border-slate-200 rounded-xl" required />
              <div className="grid grid-cols-2 gap-2">
                <select value={projForm.sectionId} onChange={(e) => setProjForm((p) => ({ ...p, sectionId: e.target.value }))} className="px-3 py-2 border border-slate-200 rounded-xl bg-white">
                  {refs.sections?.map((s) => <option key={s.id} value={s.id}>{s.code}</option>)}
                </select>
                <select value={projForm.subjectId} onChange={(e) => setProjForm((p) => ({ ...p, subjectId: e.target.value }))} className="px-3 py-2 border border-slate-200 rounded-xl bg-white">
                  {refs.subjects?.map((sub) => <option key={sub.id} value={sub.id}>{sub.name}</option>)}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <select value={projForm.projectType} onChange={(e) => setProjForm((p) => ({ ...p, projectType: e.target.value }))} className="px-3 py-2 border border-slate-200 rounded-xl bg-white">
                  <option value="group">Group Project</option>
                  <option value="individual">Individual Project</option>
                </select>
                <input type="date" value={projForm.dueDate} onChange={(e) => setProjForm((p) => ({ ...p, dueDate: e.target.value }))} className="px-3 py-2 border border-slate-200 rounded-xl" required />
              </div>
              <textarea value={projForm.description} onChange={(e) => setProjForm((p) => ({ ...p, description: e.target.value }))} rows={2} placeholder="Scope & milestones..." className="w-full px-3 py-2 border border-slate-200 rounded-xl" required />
              <button type="submit" className="w-full py-2.5 rounded-xl bg-blue-600 text-white font-semibold">Publish Project</button>
            </form>
          )}

          <div className="lg:col-span-2 bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-3 text-xs">
            <h2 className="text-sm font-bold text-slate-900">
              {mode === 'practicals' ? `Lab Experiments (${practicals.length})` : `Active Projects & Groups (${projects.length})`}
            </h2>
            {(mode === 'practicals' ? practicals : projects).map((item) => (
              <div key={item.id} className="p-3.5 rounded-xl border border-slate-200 flex justify-between items-center">
                <div>
                  <div className="font-bold text-slate-900">{item.experiment_number ? `${item.experiment_number}: ` : ''}{item.title}</div>
                  <div className="text-slate-500">{item.subject_name} • {item.section_code} • Due {String(item.due_at || item.due_date).slice(0, 10)}</div>
                </div>
                <span className="px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 font-bold">
                  {mode === 'projects' ? `${item.groups?.length || 0} group(s)` : `${item.submission_count || 0} submissions`}
                </span>
              </div>
            ))}
            {!(mode === 'practicals' ? practicals : projects).length && <p className="text-slate-400 py-8 text-center">No items created yet.</p>}
          </div>
        </div>
      </div>
    </PageTransition>
  );
}
