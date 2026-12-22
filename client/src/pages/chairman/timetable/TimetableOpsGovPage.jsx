import React, { useState, useEffect, useCallback } from 'react';
import { UserCheck, AlertTriangle, Copy, CheckCircle2, History, FileSpreadsheet, Settings, Download, Printer } from 'lucide-react';
import apiClient from '../../../api/client';
import { PageTransition } from '../../../components/common/PageTransition';
import { useToast } from '../../../hooks';

export default function TimetableOpsGovPage({ mode = 'substitutions' }) {
  const toast = useToast();
  const [refs, setRefs] = useState({ faculty: [], branches: [], sections: [], configs: [], settings: {} });
  const [subs, setSubs] = useState([]);
  const [subCandidates, setSubCandidates] = useState({ affectedSlots: [], availableSubstitutes: [] });
  const [conflicts, setConflicts] = useState({ criticalCount: 0, warningCount: 0, conflicts: [] });
  const [templates, setTemplates] = useState([]);
  const [historyData, setHistoryData] = useState({ versions: [], approvals: [], changeLogs: [] });
  const [reportType, setReportType] = useState('faculty_workload');
  const [reportRows, setReportRows] = useState([]);
  const [settingsForm, setSettingsForm] = useState({});
  const [compareIds, setCompareIds] = useState({ baseVersionId: '', targetVersionId: '' });
  const [compareDiff, setCompareDiff] = useState(null);
  const [unpublishTarget, setUnpublishTarget] = useState(null);
  const [unpublishReason, setUnpublishReason] = useState('');

  const [subForm, setSubForm] = useState({ originalFacultyId: '', effectiveDate: new Date().toISOString().slice(0, 10), scheduleEntryId: '', substituteFacultyId: '', reason: '' });
  const [tplForm, setTplForm] = useState({ templateName: '', description: '', branchId: '', sourceConfigId: '' });
  const [applyTarget, setApplyTarget] = useState({ templateId: '', targetConfigId: '', targetSectionId: '' });

  const loadData = useCallback(async () => {
    try {
      const rRes = await apiClient.get('/timetables/v2/reference-options');
      const rData = rRes.data?.data || rRes.data || {};
      setRefs(rData);
      setSettingsForm(rData.settings || {});

      if (mode === 'substitutions') {
        const sRes = await apiClient.get('/timetables/v2/substitutions');
        setSubs(sRes.data?.data || sRes.data || []);
      } else if (mode === 'conflicts' || mode === 'leave-impact') {
        const cRes = await apiClient.get('/timetables/v2/conflicts');
        setConflicts(cRes.data?.data || cRes.data || { conflicts: [] });
      } else if (mode === 'templates') {
        const tRes = await apiClient.get('/timetables/v2/templates');
        setTemplates(tRes.data?.data || tRes.data || []);
      } else if (mode === 'history' || mode === 'audit-logs') {
        const hRes = await apiClient.get('/timetables/v2/history');
        setHistoryData(hRes.data?.data || hRes.data || { versions: [], approvals: [], changeLogs: [] });
      } else if (mode === 'reports') {
        const repRes = await apiClient.get('/timetables/v2/reports', { params: { type: reportType } });
        setReportRows(repRes.data?.data || repRes.data || []);
      }
    } catch {
      toast.error('Failed to load timetable workspace');
    }
  }, [mode, reportType]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const loadSubCandidates = async (origFacId, slotId = '') => {
    try {
      const res = await apiClient.get('/timetables/v2/substitutions/candidates', {
        params: { originalFacultyId: origFacId || subForm.originalFacultyId, scheduleEntryId: slotId || subForm.scheduleEntryId, effectiveDate: subForm.effectiveDate },
      });
      setSubCandidates(res.data?.data || res.data || { affectedSlots: [], availableSubstitutes: [] });
    } catch {
      /* ignore */
    }
  };

  const createSubstitution = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/timetables/v2/substitutions', subForm, { headers: { 'Idempotency-Key': `sub-${Date.now()}` } });
      toast.success('Substitution assigned & notified without altering original schedule');
      setSubForm((p) => ({ ...p, reason: '', substituteFacultyId: '' }));
      loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Substitution failed');
    }
  };

  const triggerWorkflow = async (configId, action, extraBody = {}) => {
    try {
      await apiClient.post(`/timetables/v2/configs/${configId}/workflow`, {
        action,
        remarks: extraBody.remarks || `${action} triggered via Governance`,
        versionId: extraBody.versionId || undefined,
      });
      toast.success(`Timetable ${action} completed`);
      loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || `Action ${action} blocked`);
    }
  };

  const confirmUnpublish = async (e) => {
    e.preventDefault();
    if (!unpublishTarget) return;
    await triggerWorkflow(unpublishTarget.id, 'UNPUBLISH', { remarks: unpublishReason });
    setUnpublishTarget(null);
    setUnpublishReason('');
  };

  const handleCompareVersions = async () => {
    if (!compareIds.baseVersionId || !compareIds.targetVersionId) return toast.error('Select two versions to compare');
    try {
      const res = await apiClient.get('/timetables/v2/versions/compare', { params: compareIds });
      setCompareDiff(res.data?.data || null);
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Comparison failed');
    }
  };

  const createTemplate = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/timetables/v2/templates', { ...tplForm, branchId: tplForm.branchId ? Number(tplForm.branchId) : null }, { headers: { 'Idempotency-Key': `tpl-${Date.now()}` } });
      toast.success('Timetable template saved');
      setTplForm({ templateName: '', description: '', branchId: '', sourceConfigId: '' });
      loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to save template');
    }
  };

  const applyTemplate = async (e) => {
    e.preventDefault();
    try {
      const res = await apiClient.post(`/timetables/v2/templates/${applyTarget.templateId}/apply`, {
        targetConfigId: applyTarget.targetConfigId,
        targetSectionId: Number(applyTarget.targetSectionId),
      });
      const d = res.data?.data;
      toast.success(`Applied ${d?.appliedCount || 0} compatible slots (${d?.skippedCount || 0} skipped)`);
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not apply template');
    }
  };

  const saveSettings = async (e) => {
    e.preventDefault();
    try {
      await apiClient.put('/timetables/v2/settings', {
        defaultMaxConsecutivePeriods: Number(settingsForm.default_max_consecutive_periods || 2),
        defaultMaxDailyFacultyPeriods: Number(settingsForm.default_max_daily_faculty_periods || 6),
        requireApprovalBeforePublish: Boolean(settingsForm.require_approval_before_publish),
        allowCrossBranchFaculty: Boolean(settingsForm.allow_cross_branch_faculty),
        enforceLabRoomForPractical: Boolean(settingsForm.enforce_lab_room_for_practical),
        blockSlotOnApprovedLeave: settingsForm.block_slot_on_approved_leave !== false,
        enforceDoublePeriodForLab: settingsForm.enforce_double_period_for_lab !== false,
        enforceRoomCapacity: settingsForm.enforce_room_capacity !== false,
        blockExamDates: settingsForm.block_exam_dates !== false,
        autoHomepageAnnouncementOnPublish: Boolean(settingsForm.auto_homepage_announcement_on_publish),
      });
      toast.success('Timetable governance settings saved');
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to save settings');
    }
  };

  const exportReportCsv = () => {
    if (!reportRows.length) return toast.error('No rows to export');
    const cols = Object.keys(reportRows[0]);
    const safeCell = (val) => {
      const s = String(val ?? '');
      return `"${(/^[=+\-@\t\r]/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`;
    };
    const lines = [cols.join(','), ...reportRows.map((r) => cols.map((c) => safeCell(r[c])).join(','))];
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `timetable_report_${reportType}.csv`;
    a.click();
  };

  const headings = {
    substitutions: 'Faculty Temporary Substitution Manager',
    'leave-impact': 'Approved Faculty Leaves & Holiday Timetable Impact',
    conflicts: 'Backend Timetable Conflict Resolution Center',
    templates: 'Reusable Timetable Templates',
    drafts: 'Active Draft & Unscheduled Timetables',
    publishing: 'Timetable Review, Approval, Publish & Unpublish Controls',
    history: 'Version Snapshots, Diff Comparison & Snapshot Restore',
    'audit-logs': 'Immutable Timetable Change & Approval Audit Logs',
    reports: '12 Timetable Utilization, Conflict & Workload Reports',
    rules: 'Scheduler Constraints, Limits & Enforcement Rules',
    settings: 'Institutional Timetable Policy Settings',
  };

  return (
    <PageTransition>
      <div className="space-y-6">
        <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-blue-600">Timetable Operations & Governance</span>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 mt-0.5">{headings[mode]}</h1>
          </div>
          {mode === 'conflicts' && (
            <button onClick={loadData} className="px-4 py-2 text-xs font-semibold rounded-xl bg-blue-600 text-white">Re-run Backend Validation</button>
          )}
        </div>

        {mode === 'substitutions' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <form onSubmit={createSubstitution} className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-3">
              <h2 className="text-sm font-bold text-slate-900">Assign Substitute Faculty</h2>
              <select value={subForm.originalFacultyId} onChange={(e) => { setSubForm((p) => ({ ...p, originalFacultyId: e.target.value, scheduleEntryId: '' })); loadSubCandidates(e.target.value); }} className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl" required>
                <option value="">1. Absent Faculty</option>
                {refs.faculty?.map((f) => <option key={f.id} value={f.id}>{f.full_name}</option>)}
              </select>
              <input type="date" value={subForm.effectiveDate} onChange={(e) => setSubForm((p) => ({ ...p, effectiveDate: e.target.value }))} className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl" required />
              <select value={subForm.scheduleEntryId} onChange={(e) => { setSubForm((p) => ({ ...p, scheduleEntryId: e.target.value })); loadSubCandidates(subForm.originalFacultyId, e.target.value); }} className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl" required>
                <option value="">2. Select Affected Period ({subCandidates.affectedSlots?.length || 0})</option>
                {subCandidates.affectedSlots?.map((s) => <option key={s.id} value={s.id}>{s.period_name} • Sec {s.section_code} • {s.subject_name}</option>)}
              </select>
              <select value={subForm.substituteFacultyId} onChange={(e) => setSubForm((p) => ({ ...p, substituteFacultyId: e.target.value }))} className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl" required>
                <option value="">3. Select Available Free Faculty ({subCandidates.availableSubstitutes?.length || 0})</option>
                {subCandidates.availableSubstitutes?.map((f) => <option key={f.id} value={f.id}>{f.full_name} ({f.day_periods} classes on day)</option>)}
              </select>
              <textarea value={subForm.reason} onChange={(e) => setSubForm((p) => ({ ...p, reason: e.target.value }))} placeholder="Substitution reason..." rows={2} className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl" required />
              <button type="submit" className="w-full py-2.5 text-xs font-semibold rounded-xl bg-blue-600 text-white">Assign Substitute</button>
            </form>

            <div className="lg:col-span-2 bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] text-slate-500 uppercase">
                    <th className="py-2 pr-3">Date / Period</th>
                    <th className="py-2 pr-3">Class & Subject</th>
                    <th className="py-2 pr-3">Original Faculty</th>
                    <th className="py-2 pr-3">Substitute</th>
                    <th className="py-2">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {subs.map((s) => (
                    <tr key={s.id} className="border-b border-slate-100">
                      <td className="py-2 pr-3">{String(s.effective_date || '').slice(0, 10)} • {s.period_name}</td>
                      <td className="py-2 pr-3">{s.section_code} • {s.subject_name}</td>
                      <td className="py-2 pr-3">{s.original_faculty_name}</td>
                      <td className="py-2 pr-3 font-semibold text-blue-700">{s.substitute_faculty_name}</td>
                      <td className="py-2"><span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-semibold">{s.status}</span></td>
                    </tr>
                  ))}
                  {!subs.length && <tr><td colSpan={5} className="py-6 text-center text-slate-400">No substitutions recorded.</td></tr>}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {(mode === 'conflicts' || mode === 'leave-impact') && (
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-4">
            <div className="flex gap-3 text-xs font-bold">
              <span className="px-3 py-1 rounded-full bg-rose-50 text-rose-700">Critical: {conflicts.criticalCount || 0}</span>
              <span className="px-3 py-1 rounded-full bg-amber-50 text-amber-700">Warnings: {conflicts.warningCount || 0}</span>
            </div>
            {(conflicts.conflicts || []).filter((c) => mode !== 'leave-impact' || ['FACULTY_ON_LEAVE', 'HOLIDAY_CONFLICT', 'EXAM_SCHEDULE_CONFLICT'].includes(c.conflictType)).map((c, idx) => (
              <div key={idx} className={`p-3.5 rounded-xl border text-xs ${c.severity === 'CRITICAL' ? 'bg-rose-50/70 border-rose-200' : 'bg-amber-50/70 border-amber-200'}`}>
                <div className="font-bold text-slate-900">[{c.severity}] {c.conflictType}</div>
                <div className="text-slate-700 mt-0.5">{c.description}</div>
                <div className="text-slate-500 mt-1">Suggested fix: {c.suggestedResolution}</div>
              </div>
            ))}
            {!(conflicts.conflicts || []).filter((c) => mode !== 'leave-impact' || ['FACULTY_ON_LEAVE', 'HOLIDAY_CONFLICT', 'EXAM_SCHEDULE_CONFLICT'].includes(c.conflictType)).length && (
              <div className="text-sm text-emerald-700 font-semibold py-6 text-center">Zero active scheduling conflicts or leave alerts!</div>
            )}
          </div>
        )}

        {mode === 'templates' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <form onSubmit={createTemplate} className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-3">
              <h2 className="text-sm font-bold text-slate-900">Save Schedule as Reusable Template</h2>
              <input value={tplForm.templateName} onChange={(e) => setTplForm((p) => ({ ...p, templateName: e.target.value }))} placeholder="Template Name" className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl" required />
              <select value={tplForm.sourceConfigId} onChange={(e) => setTplForm((p) => ({ ...p, sourceConfigId: e.target.value }))} className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl" required>
                <option value="">Source Timetable Configuration</option>
                {refs.configs?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
              <button type="submit" className="w-full py-2.5 text-xs font-semibold rounded-xl bg-blue-600 text-white">Save Template</button>
            </form>

            <form onSubmit={applyTemplate} className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-3">
              <h2 className="text-sm font-bold text-slate-900">Apply Compatible Template to Section</h2>
              <select value={applyTarget.templateId} onChange={(e) => setApplyTarget((p) => ({ ...p, templateId: e.target.value }))} className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl" required>
                <option value="">Select Template</option>
                {templates.map((t) => <option key={t.id} value={t.id}>{t.template_name}</option>)}
              </select>
              <select value={applyTarget.targetConfigId} onChange={(e) => setApplyTarget((p) => ({ ...p, targetConfigId: e.target.value }))} className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl" required>
                <option value="">Destination Timetable Config</option>
                {refs.configs?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
              <select value={applyTarget.targetSectionId} onChange={(e) => setApplyTarget((p) => ({ ...p, targetSectionId: e.target.value }))} className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl" required>
                <option value="">Destination Section</option>
                {refs.sections?.map((s) => <option key={s.id} value={s.id}>{s.code} — {s.name}</option>)}
              </select>
              <button type="submit" className="w-full py-2.5 text-xs font-semibold rounded-xl bg-slate-900 text-white">Validate & Apply Template</button>
            </form>
          </div>
        )}

        {(mode === 'publishing' || mode === 'drafts') && (
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs overflow-x-auto space-y-4">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] text-slate-500 uppercase">
                  <th className="py-2 pr-3">Configuration</th>
                  <th className="py-2 pr-3">Academic Year</th>
                  <th className="py-2 pr-3">Version</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2">Workflow Actions</th>
                </tr>
              </thead>
              <tbody>
                {(refs.configs || []).filter((c) => mode !== 'drafts' || String(c.approval_status || c.status).toUpperCase() === 'DRAFT').map((c) => {
                  const isPub = String(c.approval_status || c.status).toUpperCase() === 'PUBLISHED';
                  return (
                    <tr key={c.id} className="border-b border-slate-100">
                      <td className="py-2.5 pr-3 font-semibold text-slate-900">{c.name}</td>
                      <td className="py-2.5 pr-3">{c.academic_year_name}</td>
                      <td className="py-2.5 pr-3">v{c.current_version_number || 1}</td>
                      <td className="py-2.5 pr-3 font-bold">{c.approval_status || c.status}</td>
                      <td className="py-2.5 flex flex-wrap gap-1.5">
                        {!isPub && (
                          <>
                            <button onClick={() => triggerWorkflow(c.id, 'SUBMIT')} className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 font-semibold">Submit</button>
                            <button onClick={() => triggerWorkflow(c.id, 'APPROVE')} className="px-2.5 py-1 rounded-lg bg-blue-50 text-blue-700 font-semibold">Approve</button>
                            <button onClick={() => triggerWorkflow(c.id, 'PUBLISH')} className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-semibold">Publish</button>
                          </>
                        )}
                        {isPub && (
                          <>
                            <button onClick={() => triggerWorkflow(c.id, 'RESTORE')} className="px-2.5 py-1 rounded-lg bg-amber-50 text-amber-800 font-semibold">Clone Draft</button>
                            <button onClick={() => { setUnpublishTarget(c); setUnpublishReason(''); }} className="px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 font-semibold">Unpublish</button>
                          </>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>

            {unpublishTarget && (
              <form onSubmit={confirmUnpublish} className="p-4 rounded-xl bg-rose-50 border border-rose-200 space-y-2">
                <div className="text-xs font-bold text-rose-900">Unpublish "{unpublishTarget.name}" (Reason Required for Audit)</div>
                <input value={unpublishReason} onChange={(e) => setUnpublishReason(e.target.value)} minLength={5} placeholder="Explain why this published timetable is being reverted to Draft..." className="w-full px-3 py-2 text-xs bg-white border border-rose-200 rounded-xl" required />
                <div className="flex gap-2">
                  <button type="submit" className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-rose-600 text-white">Confirm Unpublish</button>
                  <button type="button" onClick={() => setUnpublishTarget(null)} className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-white border border-slate-200">Cancel</button>
                </div>
              </form>
            )}
          </div>
        )}

        {mode === 'history' && (
          <div className="space-y-4">
            <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-3">
              <h2 className="text-sm font-bold text-slate-900">Compare Two Published Versions</h2>
              <div className="flex flex-wrap gap-2 items-center">
                <select value={compareIds.baseVersionId} onChange={(e) => setCompareIds((p) => ({ ...p, baseVersionId: e.target.value }))} className="px-3 py-2 text-xs border border-slate-200 rounded-xl">
                  <option value="">Base Version</option>
                  {historyData.versions?.map((v) => <option key={v.id} value={v.id}>{v.config_name} (v{v.version_number})</option>)}
                </select>
                <select value={compareIds.targetVersionId} onChange={(e) => setCompareIds((p) => ({ ...p, targetVersionId: e.target.value }))} className="px-3 py-2 text-xs border border-slate-200 rounded-xl">
                  <option value="">Target Version</option>
                  {historyData.versions?.map((v) => <option key={v.id} value={v.id}>{v.config_name} (v{v.version_number})</option>)}
                </select>
                <button onClick={handleCompareVersions} className="px-4 py-2 text-xs font-semibold rounded-xl bg-blue-600 text-white">Compare Versions</button>
              </div>
              {compareDiff && (
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs flex flex-wrap gap-4 font-semibold">
                  <span className="text-emerald-700">Added: {compareDiff.added?.length || 0}</span>
                  <span className="text-rose-700">Removed: {compareDiff.removed?.length || 0}</span>
                  <span className="text-amber-700">Modified: {compareDiff.modified?.length || 0}</span>
                  <span className="text-slate-600">Unchanged: {compareDiff.unchangedCount || 0}</span>
                </div>
              )}
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs overflow-x-auto">
              <h2 className="text-sm font-bold text-slate-900 mb-3">Published Version Snapshots</h2>
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] text-slate-500 uppercase">
                    <th className="py-2 pr-3">Timetable</th>
                    <th className="py-2 pr-3">Version</th>
                    <th className="py-2 pr-3">Approved By</th>
                    <th className="py-2 pr-3">Published At</th>
                    <th className="py-2 pr-3">Summary</th>
                    <th className="py-2">Restore</th>
                  </tr>
                </thead>
                <tbody>
                  {historyData.versions?.map((v) => (
                    <tr key={v.id} className="border-b border-slate-100">
                      <td className="py-2 pr-3 font-semibold">{v.config_name}</td>
                      <td className="py-2 pr-3">v{v.version_number}</td>
                      <td className="py-2 pr-3">{v.approved_by_email}</td>
                      <td className="py-2 pr-3">{v.published_at ? new Date(v.published_at).toLocaleString() : '—'}</td>
                      <td className="py-2 pr-3">{v.change_summary || v.change_reason || 'Published snapshot'}</td>
                      <td className="py-2">
                        <button onClick={() => triggerWorkflow(v.timetable_config_id, 'RESTORE', { versionId: v.id, remarks: `Restore snapshot v${v.version_number}` })} className="px-2.5 py-1 rounded-lg bg-amber-50 text-amber-800 font-semibold text-[11px]">
                          Restore to Draft
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {mode === 'audit-logs' && (
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs overflow-x-auto">
            <h2 className="text-sm font-bold text-slate-900 mb-3">Immutable Timetable Change & Approval Audit Trail</h2>
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] text-slate-500 uppercase">
                  <th className="py-2 pr-3">Timestamp</th>
                  <th className="py-2 pr-3">Action</th>
                  <th className="py-2 pr-3">Actor</th>
                  <th className="py-2 pr-3">Role</th>
                  <th className="py-2">Reason / Remarks</th>
                </tr>
              </thead>
              <tbody>
                {(historyData.changeLogs || []).map((l) => (
                  <tr key={l.id} className="border-b border-slate-100">
                    <td className="py-2 pr-3 text-slate-500">{l.changed_at ? new Date(l.changed_at).toLocaleString() : '—'}</td>
                    <td className="py-2 pr-3 font-bold text-slate-900">{l.action}</td>
                    <td className="py-2 pr-3">{l.changed_by_email}</td>
                    <td className="py-2 pr-3 uppercase text-[10px] font-bold">{l.actor_role}</td>
                    <td className="py-2">{l.reason || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {mode === 'reports' && (
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <select value={reportType} onChange={(e) => setReportType(e.target.value)} className="px-3 py-2 text-xs border border-slate-200 rounded-xl bg-white">
                <option value="college">1. Complete College Timetable</option>
                <option value="branch_wise">2. Branch-wise Timetable Summary</option>
                <option value="section_wise">3. Section-wise Timetable Coverage</option>
                <option value="faculty_workload">4. Faculty Workload Distribution</option>
                <option value="faculty_free_periods">5. Faculty Free Periods Report</option>
                <option value="subject_weekly">6. Subject Weekly-Period Verification</option>
                <option value="classroom_utilization">7. Classroom Utilization Report</option>
                <option value="lab_utilization">8. Laboratory Utilization Report</option>
                <option value="unassigned">9. Unassigned Period Variance</option>
                <option value="conflicts">10. Timetable Conflict Report</option>
                <option value="substitutions">11. Substitution History Report</option>
                <option value="published_timetables">12. Published Timetable Registry</option>
                <option value="change_history">13. Audit Change Log Report</option>
              </select>
              <div className="flex gap-2">
                <button onClick={() => window.print()} className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold border border-slate-200 rounded-xl"><Printer className="w-3.5 h-3.5" /> Print</button>
                <button onClick={exportReportCsv} className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold bg-blue-600 text-white rounded-xl"><Download className="w-3.5 h-3.5" /> Export Excel/CSV</button>
              </div>
            </div>
            <div className="overflow-x-auto">
              {reportRows.length > 0 ? (
                <table className="w-full text-xs text-left">
                  <thead>
                    <tr className="border-b border-slate-200 text-[11px] text-slate-500 uppercase">
                      {Object.keys(reportRows[0]).slice(0, 7).map((k) => <th key={k} className="py-2 pr-3">{k.replace(/_/g, ' ')}</th>)}
                    </tr>
                  </thead>
                  <tbody>
                    {reportRows.slice(0, 50).map((row, idx) => (
                      <tr key={idx} className="border-b border-slate-100">
                        {Object.keys(reportRows[0]).slice(0, 7).map((k) => <td key={k} className="py-2 pr-3">{String(row[k] ?? '—').slice(0, 60)}</td>)}
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : <p className="text-xs text-slate-400 py-6 text-center">No records matched for this report.</p>}
            </div>
          </div>
        )}

        {(mode === 'settings' || mode === 'rules') && (
          <form onSubmit={saveSettings} className="bg-white border border-slate-200 rounded-2xl p-6 shadow-2xs max-w-2xl space-y-4 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="font-semibold text-slate-700">Default Max Consecutive Periods</label>
                <input type="number" min={1} max={6} value={settingsForm.default_max_consecutive_periods ?? 2} onChange={(e) => setSettingsForm((p) => ({ ...p, default_max_consecutive_periods: Number(e.target.value) }))} className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl" />
              </div>
              <div>
                <label className="font-semibold text-slate-700">Default Max Daily Faculty Periods</label>
                <input type="number" min={1} max={12} value={settingsForm.default_max_daily_faculty_periods ?? 6} onChange={(e) => setSettingsForm((p) => ({ ...p, default_max_daily_faculty_periods: Number(e.target.value) }))} className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl" />
              </div>
            </div>
            <label className="flex items-center gap-2"><input type="checkbox" checked={Boolean(settingsForm.require_approval_before_publish)} onChange={(e) => setSettingsForm((p) => ({ ...p, require_approval_before_publish: e.target.checked }))} /> Require Principal approval review before publishing</label>
            <label className="flex items-center gap-2"><input type="checkbox" checked={Boolean(settingsForm.enforce_lab_room_for_practical)} onChange={(e) => setSettingsForm((p) => ({ ...p, enforce_lab_room_for_practical: e.target.checked }))} /> Strictly require Laboratory/Computer Lab venues for practical periods</label>
            <label className="flex items-center gap-2"><input type="checkbox" checked={Boolean(settingsForm.allow_cross_branch_faculty)} onChange={(e) => setSettingsForm((p) => ({ ...p, allow_cross_branch_faculty: e.target.checked }))} /> Allow faculty members to teach across branches (subject to overlap checks)</label>
            <label className="flex items-center gap-2"><input type="checkbox" checked={settingsForm.block_slot_on_approved_leave !== false} onChange={(e) => setSettingsForm((p) => ({ ...p, block_slot_on_approved_leave: e.target.checked }))} /> Block substitute / flag alerts when faculty is on approved leave</label>
            <label className="flex items-center gap-2"><input type="checkbox" checked={settingsForm.enforce_double_period_for_lab !== false} onChange={(e) => setSettingsForm((p) => ({ ...p, enforce_double_period_for_lab: e.target.checked }))} /> Default double-period reservation for practical lab blocks</label>
            <label className="flex items-center gap-2"><input type="checkbox" checked={settingsForm.enforce_room_capacity !== false} onChange={(e) => setSettingsForm((p) => ({ ...p, enforce_room_capacity: e.target.checked }))} /> Enforce classroom capacity ≥ enrolled student strength during scheduling</label>
            <label className="flex items-center gap-2"><input type="checkbox" checked={settingsForm.block_exam_dates !== false} onChange={(e) => setSettingsForm((p) => ({ ...p, block_exam_dates: e.target.checked }))} /> Block timetable slots that overlap scheduled examination rooms or sections</label>
            <label className="flex items-center gap-2"><input type="checkbox" checked={Boolean(settingsForm.auto_homepage_announcement_on_publish)} onChange={(e) => setSettingsForm((p) => ({ ...p, auto_homepage_announcement_on_publish: e.target.checked }))} /> Automatically publish a public homepage announcement when a timetable is published</label>
            <button type="submit" className="px-5 py-2.5 font-semibold rounded-xl bg-blue-600 text-white">Save Institutional Timetable Settings</button>
          </form>
        )}
      </div>
    </PageTransition>
  );
}
