import React, { useState, useEffect, useCallback } from 'react';
import { Megaphone, MessageSquare, Download, Printer } from 'lucide-react';
import apiClient from '../../../api/client';
import { PageTransition } from '../../../components/common/PageTransition';
import { useToast } from '../../../hooks';

export default function ClassroomCommDoubtsGovPage({ mode = 'announcements' }) {
  const toast = useToast();
  const [refs, setRefs] = useState({ branches: [], sections: [], subjects: [], categories: [], settings: {} });
  const [announcements, setAnnouncements] = useState([]);
  const [doubts, setDoubts] = useState([]);
  const [reportType, setReportType] = useState('homework_publication');
  const [reports, setReports] = useState([]);
  const [activity, setActivity] = useState([]);
  const [settingsForm, setSettingsForm] = useState({});

  const [annForm, setAnnForm] = useState({ title: '', content: '', branchId: '', sectionId: '', subjectId: '', priority: 'normal' });
  const [catForm, setCatForm] = useState({ code: '', name: '', description: '' });

  const loadAll = useCallback(async () => {
    try {
      const rRes = await apiClient.get('/classroom/v2/reference-options');
      const rData = rRes.data?.data || {};
      setRefs(rData);
      setSettingsForm(rData.settings || {});

      if (mode === 'announcements') {
        setAnnouncements((await apiClient.get('/classroom/v2/announcements')).data?.data || []);
      } else if (mode === 'doubts') {
        setDoubts((await apiClient.get('/classroom/v2/doubts')).data?.data || []);
      } else if (mode === 'reports') {
        setReports((await apiClient.get('/classroom/v2/reports', { params: { type: reportType } })).data?.data || []);
      } else if (mode === 'activity') {
        setActivity((await apiClient.get('/classroom/v2/activity')).data?.data || []);
      }
    } catch {
      toast.error('Failed to load classroom communications & logs');
    }
  }, [mode, reportType]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const publishAnn = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/classroom/v2/announcements', {
        ...annForm,
        branchId: annForm.branchId ? Number(annForm.branchId) : null,
        sectionId: annForm.sectionId ? Number(annForm.sectionId) : null,
        subjectId: annForm.subjectId ? Number(annForm.subjectId) : null,
      });
      toast.success('Class announcement published cleanly');
      setAnnForm({ title: '', content: '', branchId: '', sectionId: '', subjectId: '', priority: 'normal' });
      loadAll();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Announcement failed');
    }
  };

  const replyDoubt = async (doubtId) => {
    const msg = window.prompt('Enter your answer / explanation for the student:');
    if (!msg || msg.trim().length < 2) return;
    try {
      await apiClient.post(`/classroom/v2/doubts/${doubtId}/reply`, { message: msg.trim(), nextStatus: 'ANSWERED' });
      toast.success('Response posted privately to student thread');
      loadAll();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Reply failed');
    }
  };

  const saveCategory = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/classroom/v2/categories', catForm);
      toast.success('Resource category saved');
      setCatForm({ code: '', name: '', description: '' });
      loadAll();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Category save failed');
    }
  };

  const saveSettings = async (e) => {
    e.preventDefault();
    try {
      await apiClient.put('/classroom/v2/settings', {
        maxUploadMb: Number(settingsForm.max_upload_mb ?? 25),
        allowZipUploads: Boolean(settingsForm.allow_zip_uploads),
        allowExternalVideoUrls: Boolean(settingsForm.allow_external_video_urls),
        parentCanViewFeedback: Boolean(settingsForm.parent_can_view_feedback),
        parentCanViewMarks: Boolean(settingsForm.parent_can_view_marks),
        defaultLatePenaltyPercent: Number(settingsForm.default_late_penalty_percent ?? 0),
      });
      toast.success('Digital classroom settings updated');
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Settings update failed');
    }
  };

  const exportCsv = () => {
    if (!reports.length) return toast.error('No records to export');
    const cols = Object.keys(reports[0]);
    const lines = [cols.join(','), ...reports.map((r) => cols.map((c) => `"${String(r[c] ?? '').replace(/"/g, '""')}"`).join(','))];
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `classroom_report_${reportType}.csv`;
    a.click();
  };

  const titles = {
    announcements: 'Class & Subject Announcements Publisher',
    doubts: 'Private Student Doubts & Academic Q&A',
    categories: 'Learning Resource Categories Configuration',
    reports: '16-Type Official Digital Classroom Reports',
    settings: 'Digital Classroom Policies & Upload Restrictions',
    activity: 'Immutable Digital Classroom Audit Log',
  };

  return (
    <PageTransition>
      <div className="space-y-6">
        <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-2xs">
          <span className="text-[11px] font-bold uppercase tracking-wider text-blue-600">Digital Classroom Governance</span>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 mt-0.5">{titles[mode]}</h1>
        </div>

        {mode === 'announcements' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <form onSubmit={publishAnn} className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-3 text-xs">
              <h2 className="text-sm font-bold text-slate-900">Publish Class Announcement</h2>
              <input value={annForm.title} onChange={(e) => setAnnForm((p) => ({ ...p, title: e.target.value }))} placeholder="Announcement Title" className="w-full px-3 py-2 border border-slate-200 rounded-xl" required />
              <div className="grid grid-cols-2 gap-2">
                <select value={annForm.sectionId} onChange={(e) => setAnnForm((p) => ({ ...p, sectionId: e.target.value }))} className="px-3 py-2 border border-slate-200 rounded-xl bg-white">
                  <option value="">All Authorized Sections</option>
                  {refs.sections?.map((s) => <option key={s.id} value={s.id}>{s.code}</option>)}
                </select>
                <select value={annForm.priority} onChange={(e) => setAnnForm((p) => ({ ...p, priority: e.target.value }))} className="px-3 py-2 border border-slate-200 rounded-xl bg-white">
                  <option value="normal">Normal</option>
                  <option value="important">Important</option>
                  <option value="urgent">Urgent</option>
                </select>
              </div>
              <textarea value={annForm.content} onChange={(e) => setAnnForm((p) => ({ ...p, content: e.target.value }))} rows={3} placeholder="Announcement details..." className="w-full px-3 py-2 border border-slate-200 rounded-xl" required />
              <button type="submit" className="w-full py-2.5 rounded-xl bg-blue-600 text-white font-semibold">Publish Announcement</button>
            </form>
            <div className="lg:col-span-2 bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-3 text-xs">
              {announcements.map((a) => (
                <div key={a.id} className="p-3.5 rounded-xl border border-slate-200">
                  <div className="flex justify-between font-bold text-slate-900"><span>{a.title}</span><span className="uppercase text-[10px] px-2 py-0.5 rounded bg-slate-100">{a.priority}</span></div>
                  <p className="text-slate-600 mt-1">{a.content}</p>
                </div>
              ))}
              {!announcements.length && <p className="text-slate-400 py-8 text-center">No class announcements yet.</p>}
            </div>
          </div>
        )}

        {mode === 'doubts' && (
          <div className="space-y-3 text-xs">
            {doubts.map((d) => (
              <div key={d.id} className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-2">
                <div className="flex flex-wrap justify-between items-center gap-2">
                  <div>
                    <div className="font-bold text-sm text-slate-900">{d.title}</div>
                    <div className="text-slate-500">{d.student_name} • {d.subject_name} • Status: <strong>{d.status}</strong></div>
                  </div>
                  <button onClick={() => replyDoubt(d.id)} className="px-3 py-1.5 rounded-xl bg-blue-600 text-white font-semibold">Reply to Student</button>
                </div>
                <p className="text-slate-700">{d.description}</p>
                {(d.responses || []).map((r) => (
                  <div key={r.id} className="p-2.5 rounded-xl bg-slate-50 border border-slate-200"><strong>{r.responder_role}:</strong> {r.message}</div>
                ))}
              </div>
            ))}
            {!doubts.length && <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-slate-400">No private student doubts queued.</div>}
          </div>
        )}

        {mode === 'categories' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 text-xs">
            <form onSubmit={saveCategory} className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-3">
              <h2 className="text-sm font-bold text-slate-900">Create Resource Category</h2>
              <input value={catForm.code} onChange={(e) => setCatForm((p) => ({ ...p, code: e.target.value }))} placeholder="Code (e.g. FORMULAS)" className="w-full px-3 py-2 border border-slate-200 rounded-xl" required />
              <input value={catForm.name} onChange={(e) => setCatForm((p) => ({ ...p, name: e.target.value }))} placeholder="Category Name" className="w-full px-3 py-2 border border-slate-200 rounded-xl" required />
              <button type="submit" className="w-full py-2.5 rounded-xl bg-blue-600 text-white font-semibold">Save Category</button>
            </form>
            <div className="lg:col-span-2 bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-2">
              {(refs.categories || []).map((c) => (
                <div key={c.id} className="p-3 rounded-xl border border-slate-200 flex justify-between">
                  <span className="font-semibold">{c.code} — {c.name}</span>
                  <span className="text-emerald-700 font-bold">Active</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {mode === 'reports' && (
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-4">
            <div className="flex flex-wrap justify-between gap-2">
              <select value={reportType} onChange={(e) => setReportType(e.target.value)} className="px-3 py-2 text-xs border border-slate-200 rounded-xl bg-white">
                <option value="homework_publication">1. Homework & Assignment Publication Report</option>
                <option value="student_submission">3. Student Submission Report</option>
                <option value="late_submission">5. Late Submission Report</option>
                <option value="assignment_marks">7. Assignment Marks & Performance</option>
                <option value="branch_wise">10. Branch-wise Activity Report</option>
                <option value="subject_wise">11. Subject-wise Digital Classroom Report</option>
                <option value="study_material_upload">12. Study Material Upload Report</option>
                <option value="video_resource">13. Video Resource Report</option>
                <option value="project_completion">15. Project Work Report</option>
                <option value="doubt_response">16. Doubt Response Report</option>
              </select>
              <div className="flex gap-2">
                <button onClick={() => window.print()} className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold border border-slate-200 rounded-xl"><Printer className="w-3.5 h-3.5" /> Print</button>
                <button onClick={exportCsv} className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold bg-blue-600 text-white rounded-xl"><Download className="w-3.5 h-3.5" /> Export CSV/Excel</button>
              </div>
            </div>
            {reports.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead><tr className="border-b border-slate-200 text-[11px] text-slate-500 uppercase">{Object.keys(reports[0]).slice(0, 6).map((k) => <th key={k} className="py-2 pr-3">{k.replace(/_/g, ' ')}</th>)}</tr></thead>
                  <tbody>
                    {reports.slice(0, 50).map((r, i) => <tr key={i} className="border-b border-slate-100">{Object.keys(reports[0]).slice(0, 6).map((k) => <td key={k} className="py-2 pr-3">{String(r[k] ?? '—').slice(0, 50)}</td>)}</tr>)}
                  </tbody>
                </table>
              </div>
            ) : <p className="text-xs text-slate-400 py-8 text-center">No records matched for this report.</p>}
          </div>
        )}

        {mode === 'settings' && (
          <form onSubmit={saveSettings} className="bg-white border border-slate-200 rounded-2xl p-6 shadow-2xs max-w-xl space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-3">
              <div><label className="font-semibold">Max File Upload (MB)</label><input type="number" value={settingsForm.max_upload_mb ?? 25} onChange={(e) => setSettingsForm((p) => ({ ...p, max_upload_mb: e.target.value }))} className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl" /></div>
              <div><label className="font-semibold">Default Late Penalty %</label><input type="number" value={settingsForm.default_late_penalty_percent ?? 0} onChange={(e) => setSettingsForm((p) => ({ ...p, default_late_penalty_percent: e.target.value }))} className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl" /></div>
            </div>
            <label className="flex items-center gap-2"><input type="checkbox" checked={Boolean(settingsForm.allow_zip_uploads)} onChange={(e) => setSettingsForm((p) => ({ ...p, allow_zip_uploads: e.target.checked }))} /> Allow ZIP source archive uploads</label>
            <label className="flex items-center gap-2"><input type="checkbox" checked={Boolean(settingsForm.allow_external_video_urls)} onChange={(e) => setSettingsForm((p) => ({ ...p, allow_external_video_urls: e.target.checked }))} /> Allow validated external educational video URLs</label>
            <label className="flex items-center gap-2"><input type="checkbox" checked={Boolean(settingsForm.parent_can_view_feedback)} onChange={(e) => setSettingsForm((p) => ({ ...p, parent_can_view_feedback: e.target.checked }))} /> Allow linked parents to view faculty feedback</label>
            <label className="flex items-center gap-2"><input type="checkbox" checked={Boolean(settingsForm.parent_can_view_marks)} onChange={(e) => setSettingsForm((p) => ({ ...p, parent_can_view_marks: e.target.checked }))} /> Allow linked parents to view assignment marks</label>
            <button type="submit" className="px-5 py-2.5 rounded-xl bg-blue-600 text-white font-semibold">Save Settings</button>
          </form>
        )}

        {mode === 'activity' && (
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead><tr className="border-b border-slate-200 text-[11px] text-slate-500 uppercase"><th className="py-2 pr-3">Timestamp</th><th className="py-2 pr-3">Action / Type</th><th className="py-2 pr-3">Actor</th><th className="py-2">Reason</th></tr></thead>
              <tbody>
                {activity.map((a) => (
                  <tr key={a.id} className="border-b border-slate-100">
                    <td className="py-2 pr-3">{new Date(a.created_at).toLocaleString()}</td>
                    <td className="py-2 pr-3 font-semibold">{a.action} ({a.document_type})</td>
                    <td className="py-2 pr-3">{a.actor_email}</td>
                    <td className="py-2">{a.reason || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </PageTransition>
  );
}
