import React, { useState, useEffect, useCallback } from 'react';
import { GitPullRequest, CheckCircle2, XCircle, PlayCircle, Users, Printer, Download } from 'lucide-react';
import apiClient from '../../../api/client';
import { PageTransition } from '../../../components/common/PageTransition';
import { useToast } from '../../../hooks';

export default function TimetableChangeApprovalPage({ mode = 'change-requests' }) {
  const toast = useToast();
  const [refs, setRefs] = useState({ configs: [], branches: [], sections: [], faculty: [], classrooms: [] });
  const [crData, setCrData] = useState({ requests: [], approvals: [] });
  const [entries, setEntries] = useState([]);
  const [selectedSectionId, setSelectedSectionId] = useState('');
  const [workloadRows, setWorkloadRows] = useState([]);
  const [form, setForm] = useState({
    timetableConfigId: '', scheduleEntryId: '', requestType: 'FACULTY_CHANGE',
    branchId: '', sectionId: '', facultyId: '', classroomId: '', reason: '', priority: 'NORMAL',
  });

  const loadData = useCallback(async () => {
    try {
      const rRes = await apiClient.get('/timetables/v2/reference-options');
      const rData = rRes.data?.data || rRes.data || {};
      setRefs(rData);
      if (!form.timetableConfigId && rData.configs?.[0]?.id) {
        setForm((p) => ({ ...p, timetableConfigId: rData.configs[0].id }));
      }
      if (!selectedSectionId && rData.sections?.[0]?.id) {
        setSelectedSectionId(String(rData.sections[0].id));
      }

      if (mode === 'change-requests' || mode === 'approvals') {
        const crRes = await apiClient.get('/timetables/v2/change-requests');
        setCrData(crRes.data?.data || { requests: [], approvals: [] });
      } else if (mode === 'student-parent-views' || mode === 'export-center') {
        const eRes = await apiClient.get('/timetables/v2/entries', {
          params: selectedSectionId ? { sectionId: selectedSectionId } : {},
        });
        setEntries(eRes.data?.data || []);
      } else if (mode === 'faculty-summary') {
        const [repRes, eRes] = await Promise.all([
          apiClient.get('/timetables/v2/reports', { params: { type: 'faculty_workload' } }),
          apiClient.get('/timetables/v2/entries'),
        ]);
        setWorkloadRows(repRes.data?.data || []);
        setEntries(eRes.data?.data || []);
      }
    } catch {
      toast.error('Failed to load governance data');
    }
  }, [mode, selectedSectionId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const submitChangeRequest = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/timetables/v2/change-requests', {
        timetableConfigId: form.timetableConfigId,
        scheduleEntryId: form.scheduleEntryId || null,
        requestType: form.requestType,
        branchId: form.branchId ? Number(form.branchId) : null,
        sectionId: form.sectionId ? Number(form.sectionId) : null,
        proposedChanges: {
          facultyId: form.facultyId || undefined,
          classroomId: form.classroomId ? Number(form.classroomId) : undefined,
        },
        reason: form.reason,
        priority: form.priority,
      });
      toast.success('Timetable change request submitted');
      setForm((p) => ({ ...p, reason: '' }));
      loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Submission failed');
    }
  };

  const decideRequest = async (id, action) => {
    try {
      await apiClient.post(`/timetables/v2/change-requests/${id}/decision`, { action, comments: `${action} by administrator` });
      toast.success(`Request ${action.toLowerCase()} cleanly`);
      loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Decision failed');
    }
  };

  const exportCsv = () => {
    if (!entries.length) return toast.error('No schedule entries to export');
    const cols = ['day_of_week', 'period_name', 'start_time', 'end_time', 'section_code', 'subject_name', 'faculty_name', 'room_number', 'class_type'];
    const lines = [cols.join(','), ...entries.map((r) => cols.map((c) => `"${String(r[c] ?? '').replace(/"/g, '""')}"`).join(','))];
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `timetable_export_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
  };

  const titles = {
    'change-requests': 'Timetable Change Requests & Swap Proposals',
    approvals: 'Principal / Chairman Timetable Approval Queue',
    'student-parent-views': 'Student & Parent Published Timetable Preview',
    'faculty-summary': 'Faculty Teaching Schedule Summary & Load Audit',
    'export-center': 'Printable & Export Timetable Center',
  };

  return (
    <PageTransition>
      <div className="space-y-6">
        <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-blue-600">Governance & Portal Preview</span>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 mt-0.5">{titles[mode]}</h1>
          </div>
          {(mode === 'export-center' || mode === 'student-parent-views') && (
            <div className="flex gap-2">
              <button onClick={() => window.print()} className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold border border-slate-200 rounded-xl"><Printer className="w-3.5 h-3.5" /> Print Sheet</button>
              <button onClick={exportCsv} className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-blue-600 text-white rounded-xl"><Download className="w-3.5 h-3.5" /> Export CSV</button>
            </div>
          )}
        </div>

        {(mode === 'change-requests' || mode === 'approvals') && (
          <div className={`grid grid-cols-1 ${mode === 'change-requests' ? 'lg:grid-cols-3' : ''} gap-6`}>
            {mode === 'change-requests' && (
              <form onSubmit={submitChangeRequest} className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-3">
                <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2"><GitPullRequest className="w-4 h-4 text-blue-600" /> Propose Schedule Change</h2>
                <select value={form.timetableConfigId} onChange={(e) => setForm((p) => ({ ...p, timetableConfigId: e.target.value }))} className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl" required>
                  {refs.configs?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
                <div className="grid grid-cols-2 gap-2">
                  <select value={form.requestType} onChange={(e) => setForm((p) => ({ ...p, requestType: e.target.value }))} className="px-3 py-2 text-xs border border-slate-200 rounded-xl">
                    <option value="FACULTY_CHANGE">Faculty Reassign</option>
                    <option value="ROOM_CHANGE">Room Change</option>
                    <option value="SLOT_SWAP">Slot Swap</option>
                    <option value="CANCEL_SLOT">Cancel Slot</option>
                  </select>
                  <select value={form.priority} onChange={(e) => setForm((p) => ({ ...p, priority: e.target.value }))} className="px-3 py-2 text-xs border border-slate-200 rounded-xl">
                    <option value="NORMAL">Normal</option>
                    <option value="HIGH">High</option>
                    <option value="URGENT">Urgent</option>
                  </select>
                </div>
                <select value={form.sectionId} onChange={(e) => setForm((p) => ({ ...p, sectionId: e.target.value }))} className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl">
                  <option value="">Target Section (Optional)</option>
                  {refs.sections?.map((s) => <option key={s.id} value={s.id}>{s.code} — {s.name}</option>)}
                </select>
                <textarea value={form.reason} onChange={(e) => setForm((p) => ({ ...p, reason: e.target.value }))} rows={3} placeholder="Explain academic reason for change..." className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl" required />
                <button type="submit" className="w-full py-2.5 text-xs font-semibold rounded-xl bg-blue-600 text-white">Submit Change Request</button>
              </form>
            )}

            <div className={`${mode === 'change-requests' ? 'lg:col-span-2' : ''} bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs overflow-x-auto`}>
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] text-slate-500 uppercase">
                    <th className="py-2 pr-3">Type / Config</th>
                    <th className="py-2 pr-3">Section</th>
                    <th className="py-2 pr-3">Reason & Requester</th>
                    <th className="py-2 pr-3">Status</th>
                    <th className="py-2">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {(crData.requests || []).map((r) => (
                    <tr key={r.id} className="border-b border-slate-100">
                      <td className="py-2.5 pr-3">
                        <div className="font-bold text-slate-900">{r.request_type}</div>
                        <div className="text-[11px] text-slate-500">{r.config_name}</div>
                      </td>
                      <td className="py-2.5 pr-3">{r.section_code || 'All'}</td>
                      <td className="py-2.5 pr-3">
                        <div>{r.reason}</div>
                        <div className="text-[11px] text-slate-400">By {r.requested_by_email}</div>
                      </td>
                      <td className="py-2.5 pr-3">
                        <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${r.status === 'APPROVED' || r.status === 'APPLIED' ? 'bg-emerald-50 text-emerald-700' : r.status === 'REJECTED' ? 'bg-rose-50 text-rose-700' : 'bg-amber-50 text-amber-800'}`}>
                          {r.status}
                        </span>
                      </td>
                      <td className="py-2.5 flex flex-wrap gap-1">
                        {['SUBMITTED', 'UNDER_REVIEW'].includes(r.status) && (
                          <>
                            <button onClick={() => decideRequest(r.id, 'APPROVE')} className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-semibold"><CheckCircle2 className="w-3 h-3" /> Approve</button>
                            <button onClick={() => decideRequest(r.id, 'REJECT')} className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-rose-50 text-rose-700 text-[11px] font-semibold"><XCircle className="w-3 h-3" /> Reject</button>
                          </>
                        )}
                        {r.status === 'APPROVED' && (
                          <button onClick={() => decideRequest(r.id, 'APPLY')} className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-blue-600 text-white text-[11px] font-semibold"><PlayCircle className="w-3 h-3" /> Apply</button>
                        )}
                      </td>
                    </tr>
                  ))}
                  {!(crData.requests || []).length && <tr><td colSpan={5} className="py-6 text-center text-slate-400">No timetable change requests in queue.</td></tr>}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {(mode === 'student-parent-views' || mode === 'export-center') && (
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-4">
            <select value={selectedSectionId} onChange={(e) => setSelectedSectionId(e.target.value)} className="px-3 py-2 text-xs border border-slate-200 rounded-xl">
              <option value="">All Sections</option>
              {refs.sections?.map((s) => <option key={s.id} value={s.id}>{s.code} — {s.name}</option>)}
            </select>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {entries.slice(0, 60).map((e) => (
                <div key={e.id} className="p-3 rounded-xl border border-slate-200 bg-slate-50/70 text-xs">
                  <div className="font-bold text-slate-900">Day {e.day_of_week} • {e.period_name} ({String(e.start_time || '').slice(0, 5)}–{String(e.end_time || '').slice(0, 5)})</div>
                  <div className="text-blue-700 font-semibold mt-1">{e.subject_name} ({e.class_type})</div>
                  <div className="text-slate-600 mt-0.5">{e.faculty_name} • Sec {e.section_code} • Room {e.room_number || e.lab_name || 'TBA'}</div>
                </div>
              ))}
              {!entries.length && <div className="text-xs text-slate-400 py-4">No scheduled entries match this filter.</div>}
            </div>
          </div>
        )}

        {mode === 'faculty-summary' && (
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs overflow-x-auto">
            <h2 className="text-sm font-bold text-slate-900 mb-3 flex items-center gap-2"><Users className="w-4 h-4 text-blue-600" /> Faculty Teaching Distribution ({workloadRows.length})</h2>
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] text-slate-500 uppercase">
                  <th className="py-2 pr-3">Faculty</th>
                  <th className="py-2 pr-3">Scheduled Periods</th>
                  <th className="py-2 pr-3">Max Weekly</th>
                  <th className="py-2">Free Capacity</th>
                </tr>
              </thead>
              <tbody>
                {workloadRows.map((w) => (
                  <tr key={w.employee_code} className="border-b border-slate-100">
                    <td className="py-2 pr-3 font-semibold">{w.faculty_name} ({w.employee_code})</td>
                    <td className="py-2 pr-3">{w.scheduled_periods}</td>
                    <td className="py-2 pr-3">{w.max_weekly_periods || 24}</td>
                    <td className="py-2 text-emerald-700 font-semibold">{w.free_periods}</td>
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
