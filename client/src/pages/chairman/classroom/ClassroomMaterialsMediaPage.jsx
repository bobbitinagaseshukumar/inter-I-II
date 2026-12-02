import React, { useState, useEffect, useCallback } from 'react';
import { BookOpen, Video, FileText, Plus, FolderOpen, Bookmark } from 'lucide-react';
import apiClient from '../../../api/client';
import { PageTransition } from '../../../components/common/PageTransition';
import { useToast } from '../../../hooks';

export default function ClassroomMaterialsMediaPage({ mode = 'materials' }) {
  const toast = useToast();
  const [refs, setRefs] = useState({ academicYears: [], branches: [], sections: [], subjects: [], units: [], categories: [] });
  const [materials, setMaterials] = useState([]);
  const [qPapers, setQPapers] = useState([]);
  const [unitForm, setUnitForm] = useState({ subjectId: '', unitNumber: 1, unitTitle: '' });

  const [matForm, setMatForm] = useState({
    title: '',
    description: '',
    materialType: mode === 'videos' ? 'video_lecture' : 'subject_notes',
    subjectId: '',
    branchId: '',
    sectionId: '',
    unitId: '',
    categoryId: '',
    fileUrl: '',
    externalVideoUrl: '',
    visibility: 'assigned_sections',
    status: 'published',
  });

  const [qpForm, setQpForm] = useState({
    title: '',
    documentType: mode === 'important-questions' ? 'important_questions' : 'model_exam',
    subjectId: '',
    branchId: '',
    unitId: '',
    questionFormat: 'mixed',
    description: '',
    fileUrl: '',
    visibility: 'students_immediate',
    isRevisionOnly: true,
  });

  const loadData = useCallback(async () => {
    try {
      const rRes = await apiClient.get('/classroom/v2/reference-options');
      const rData = rRes.data?.data || {};
      setRefs(rData);
      setMatForm((p) => ({
        ...p,
        materialType: mode === 'videos' ? 'video_lecture' : p.materialType,
        subjectId: p.subjectId || rData.subjects?.[0]?.id || '',
        branchId: p.branchId || rData.branches?.[0]?.id || '',
      }));
      setQpForm((p) => ({
        ...p,
        documentType: mode === 'important-questions' ? 'important_questions' : p.documentType,
        subjectId: p.subjectId || rData.subjects?.[0]?.id || '',
        branchId: p.branchId || rData.branches?.[0]?.id || '',
      }));
      setUnitForm((p) => ({ ...p, subjectId: p.subjectId || rData.subjects?.[0]?.id || '' }));

      if (mode === 'question-papers' || mode === 'important-questions') {
        const res = await apiClient.get('/classroom/v2/question-papers', { params: { importantOnly: mode === 'important-questions' ? 'true' : undefined } });
        setQPapers(res.data?.data || []);
      } else {
        const res = await apiClient.get('/classroom/v2/materials', { params: { videoOnly: mode === 'videos' ? 'true' : undefined } });
        setMaterials(res.data?.data || []);
      }
    } catch {
      toast.error('Failed to load classroom learning resources');
    }
  }, [mode]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const submitMaterial = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post(
        '/classroom/v2/materials',
        {
          ...matForm,
          subjectId: Number(matForm.subjectId),
          branchId: matForm.branchId ? Number(matForm.branchId) : null,
          sectionId: matForm.sectionId ? Number(matForm.sectionId) : null,
          unitId: matForm.unitId || null,
          categoryId: matForm.categoryId || null,
        },
        { headers: { 'Idempotency-Key': `mat-${Date.now()}` } }
      );
      toast.success('Resource published cleanly');
      setMatForm((p) => ({ ...p, title: '', description: '', fileUrl: '', externalVideoUrl: '' }));
      loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Upload failed');
    }
  };

  const saveUnit = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/classroom/v2/units', { ...unitForm, subjectId: Number(unitForm.subjectId), unitNumber: Number(unitForm.unitNumber) });
      toast.success('Subject unit created cleanly');
      setUnitForm((p) => ({ ...p, unitTitle: '' }));
      loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not create subject unit');
    }
  };

  const submitQuestionPaper = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/classroom/v2/question-papers', {
        ...qpForm,
        subjectId: Number(qpForm.subjectId),
        branchId: qpForm.branchId ? Number(qpForm.branchId) : null,
        unitId: qpForm.unitId || null,
      });
      toast.success(mode === 'important-questions' ? 'Revision resource published!' : 'Question paper saved cleanly');
      setQpForm((p) => ({ ...p, title: '', description: '', fileUrl: '' }));
      loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to save document');
    }
  };

  const titles = {
    materials: 'Study Materials & Reference Library',
    'upload-materials': 'Upload Study Materials, Slides & Manuals',
    'subject-notes': 'Subject & Unit-Wise Organized Notes',
    videos: 'Video Learning Resources & Recorded Lectures',
    'question-papers': 'Question Paper Library & Confidential Access Control',
    'important-questions': 'Unit-Wise Important Questions (Revision Resources Only)',
  };

  const isQpMode = mode === 'question-papers' || mode === 'important-questions';

  return (
    <PageTransition>
      <div className="space-y-6">
        <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-2xs">
          <span className="text-[11px] font-bold uppercase tracking-wider text-blue-600">Learning Resource Repository</span>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 mt-0.5">{titles[mode]}</h1>
          {mode === 'important-questions' && (
            <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2 mt-2">
              Academic Integrity Notice: Important questions are curated revision & practice resources only; they do not guarantee appearance in official board or internal examinations.
            </p>
          )}
        </div>

        {mode === 'subject-notes' && (
          <form onSubmit={saveUnit} className="bg-white border border-slate-200 rounded-2xl p-4 shadow-2xs flex flex-wrap gap-3 items-center text-xs">
            <span className="font-bold text-slate-800">Add Subject Chapter / Unit:</span>
            <select value={unitForm.subjectId} onChange={(e) => setUnitForm((p) => ({ ...p, subjectId: e.target.value }))} className="px-3 py-2 border border-slate-200 rounded-xl bg-white">
              {refs.subjects?.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
            <input type="number" value={unitForm.unitNumber} onChange={(e) => setUnitForm((p) => ({ ...p, unitNumber: e.target.value }))} className="w-20 px-3 py-2 border border-slate-200 rounded-xl" min={1} />
            <input value={unitForm.unitTitle} onChange={(e) => setUnitForm((p) => ({ ...p, unitTitle: e.target.value }))} placeholder="Unit Title (e.g. Unit 1 — Limits)" className="flex-1 min-w-[200px] px-3 py-2 border border-slate-200 rounded-xl" required />
            <button type="submit" className="px-4 py-2 rounded-xl bg-blue-600 text-white font-semibold">Add Unit</button>
          </form>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {!isQpMode ? (
            <form onSubmit={submitMaterial} className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-3 text-xs">
              <h2 className="text-sm font-bold text-slate-900">{mode === 'videos' ? 'Add Video Learning Resource' : 'Publish Study Material'}</h2>
              <input value={matForm.title} onChange={(e) => setMatForm((p) => ({ ...p, title: e.target.value }))} placeholder="Title" className="w-full px-3 py-2 border border-slate-200 rounded-xl" required />
              <div className="grid grid-cols-2 gap-2">
                <select value={matForm.subjectId} onChange={(e) => setMatForm((p) => ({ ...p, subjectId: e.target.value }))} className="px-3 py-2 border border-slate-200 rounded-xl bg-white" required>
                  {refs.subjects?.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
                <select value={matForm.sectionId} onChange={(e) => setMatForm((p) => ({ ...p, sectionId: e.target.value }))} className="px-3 py-2 border border-slate-200 rounded-xl bg-white">
                  <option value="">All Subject Sections</option>
                  {refs.sections?.map((sec) => <option key={sec.id} value={sec.id}>{sec.code}</option>)}
                </select>
              </div>
              {refs.units?.length > 0 && (
                <select value={matForm.unitId} onChange={(e) => setMatForm((p) => ({ ...p, unitId: e.target.value }))} className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white">
                  <option value="">Select Unit / Chapter (Optional)</option>
                  {refs.units.filter((u) => !matForm.subjectId || String(u.subject_id) === String(matForm.subjectId)).map((u) => (
                    <option key={u.id} value={u.id}>Unit {u.unit_number}: {u.unit_title}</option>
                  ))}
                </select>
              )}
              <input value={mode === 'videos' ? matForm.externalVideoUrl : matForm.fileUrl} onChange={(e) => setMatForm((p) => ({ ...p, [mode === 'videos' ? 'externalVideoUrl' : 'fileUrl']: e.target.value }))} placeholder={mode === 'videos' ? 'Authorized Video URL (https://...)' : 'Stored File URL / Path (https://... or /storage/...)'} className="w-full px-3 py-2 border border-slate-200 rounded-xl" required />
              <select value={matForm.visibility} onChange={(e) => setMatForm((p) => ({ ...p, visibility: e.target.value }))} className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white">
                <option value="assigned_sections">Assigned Sections Only</option>
                <option value="all_sections">All Enrolled Sections</option>
                <option value="faculty_only">Faculty Only</option>
              </select>
              <button type="submit" className="w-full py-2.5 rounded-xl bg-blue-600 text-white font-semibold">Publish Resource</button>
            </form>
          ) : (
            <form onSubmit={submitQuestionPaper} className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-3 text-xs">
              <h2 className="text-sm font-bold text-slate-900">{mode === 'important-questions' ? 'Publish Revision Questions' : 'Upload Question Paper'}</h2>
              <input value={qpForm.title} onChange={(e) => setQpForm((p) => ({ ...p, title: e.target.value }))} placeholder="Paper / Question Set Title" className="w-full px-3 py-2 border border-slate-200 rounded-xl" required />
              <div className="grid grid-cols-2 gap-2">
                <select value={qpForm.subjectId} onChange={(e) => setQpForm((p) => ({ ...p, subjectId: e.target.value }))} className="px-3 py-2 border border-slate-200 rounded-xl bg-white" required>
                  {refs.subjects?.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
                <select value={qpForm.visibility} onChange={(e) => setQpForm((p) => ({ ...p, visibility: e.target.value }))} className="px-3 py-2 border border-slate-200 rounded-xl bg-white">
                  <option value="students_immediate">Published to Students</option>
                  <option value="faculty_only">Confidential — Faculty Only</option>
                  <option value="admin_only">Strictly Confidential — Admin Only</option>
                </select>
              </div>
              <input value={qpForm.fileUrl} onChange={(e) => setQpForm((p) => ({ ...p, fileUrl: e.target.value }))} placeholder="Document Storage URL / Path" className="w-full px-3 py-2 border border-slate-200 rounded-xl" required />
              <textarea value={qpForm.description} onChange={(e) => setQpForm((p) => ({ ...p, description: e.target.value }))} rows={2} placeholder="Unit topics / summary..." className="w-full px-3 py-2 border border-slate-200 rounded-xl" />
              <button type="submit" className="w-full py-2.5 rounded-xl bg-blue-600 text-white font-semibold">Save Document</button>
            </form>
          )}

          <div className="lg:col-span-2 bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs overflow-x-auto">
            <h2 className="text-sm font-bold text-slate-900 mb-3">{isQpMode ? `Documents (${qPapers.length})` : `Published Resources (${materials.length})`}</h2>
            <table className="w-full text-xs text-left">
              <thead><tr className="border-b border-slate-200 text-[11px] text-slate-500 uppercase"><th className="py-2 pr-3">Title & Subject</th><th className="py-2 pr-3">Unit / Type</th><th className="py-2">Visibility</th></tr></thead>
              <tbody>
                {(isQpMode ? qPapers : materials).map((m) => (
                  <tr key={m.id} className="border-b border-slate-100">
                    <td className="py-2.5 pr-3 font-semibold">{m.title} <div className="text-[11px] font-normal text-slate-500">{m.subject_name}</div></td>
                    <td className="py-2.5 pr-3">{m.unit_title || m.chapter || m.document_type || m.material_type}</td>
                    <td className="py-2.5 font-bold">{m.visibility}</td>
                  </tr>
                ))}
                {!(isQpMode ? qPapers : materials).length && <tr><td colSpan={3} className="py-8 text-center text-slate-400">No items stored yet.</td></tr>}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </PageTransition>
  );
}
