import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Sparkles, Save, ShieldCheck, CheckCircle2, Trash2, Plus, Send } from 'lucide-react';
import apiClient from '../../../api/client';
import { PageTransition } from '../../../components/common/PageTransition';
import { useToast } from '../../../hooks';

const DAYS = [
  { id: 1, label: 'Mon' }, { id: 2, label: 'Tue' }, { id: 3, label: 'Wed' },
  { id: 4, label: 'Thu' }, { id: 5, label: 'Fri' }, { id: 6, label: 'Sat' },
];

export default function TimetableBuilderSchedulerPage({ mode = 'create' }) {
  const toast = useToast();
  const [refs, setRefs] = useState({ academicYears: [], branches: [], years: [], sections: [], subjects: [], faculty: [], classrooms: [], configs: [] });
  const [configs, setConfigs] = useState([]);
  const [selectedConfigId, setSelectedConfigId] = useState('');
  const [selectedSectionId, setSelectedSectionId] = useState('');
  const [periods, setPeriods] = useState([]);
  const [entries, setEntries] = useState([]);
  const [requirements, setRequirements] = useState([]);
  const [validation, setValidation] = useState(null);
  const [schedulerResult, setSchedulerResult] = useState(null);
  const [busy, setBusy] = useState(false);

  const [cfgForm, setCfgForm] = useState({
    academicYearId: '',
    branchId: '',
    yearId: '',
    sectionId: '',
    name: 'Master Weekly Timetable',
    effectiveFrom: '2026-06-01',
    effectiveTo: '2027-04-30',
    workingDays: [1, 2, 3, 4, 5, 6],
    periodsPerDay: 7,
  });

  const [reqForm, setReqForm] = useState({
    subjectId: '',
    facultyId: '',
    weeklyPeriodCount: 5,
    maxPeriodsPerDay: 2,
    practicalRequired: false,
    classroomId: '',
  });

  const [slotModal, setSlotModal] = useState(null); // { dayOfWeek, period }
  const [slotForm, setSlotForm] = useState({ subjectId: '', facultyId: '', classroomId: '', labId: '', classType: 'THEORY', doublePeriod: false, practicalGroup: '' });
  const [copyDayForm, setCopyDayForm] = useState({ sourceDayOfWeek: 1, targetDayOfWeek: 2, overwriteTarget: false });

  const loadRefs = useCallback(async () => {
    try {
      const [rRes, cRes] = await Promise.all([
        apiClient.get('/timetables/v2/reference-options'),
        apiClient.get('/timetables/v2/configs'),
      ]);
      const rData = rRes.data?.data || rRes.data || {};
      const cList = cRes.data?.data || cRes.data || [];
      setRefs(rData);
      setConfigs(cList);
      if (!selectedConfigId && cList[0]?.id) setSelectedConfigId(cList[0].id);
      if (!selectedSectionId && rData.sections?.[0]?.id) setSelectedSectionId(String(rData.sections[0].id));
      setCfgForm((p) => ({
        ...p,
        academicYearId: p.academicYearId || rData.academicYears?.find((y) => y.is_current)?.id || rData.academicYears?.[0]?.id || '',
      }));
    } catch {
      toast.error('Failed to load timetable references');
    }
  }, []);

  useEffect(() => {
    loadRefs();
  }, [loadRefs]);

  const activeConfig = useMemo(() => configs.find((c) => c.id === selectedConfigId) || null, [configs, selectedConfigId]);
  const activeSection = useMemo(() => refs.sections?.find((s) => String(s.id) === String(selectedSectionId)) || null, [refs.sections, selectedSectionId]);

  const loadWorkspace = useCallback(async () => {
    if (!selectedConfigId || !selectedSectionId) return;
    try {
      const [pRes, eRes, rRes] = await Promise.all([
        apiClient.get('/timetables/v2/periods', { params: { configId: selectedConfigId } }),
        apiClient.get('/timetables/v2/entries', { params: { timetableConfigId: selectedConfigId, sectionId: selectedSectionId } }),
        apiClient.get('/timetables/v2/subject-requirements', { params: { sectionId: selectedSectionId, academicYearId: activeConfig?.academic_year_id } }),
      ]);
      setPeriods(pRes.data?.data || pRes.data || []);
      setEntries(eRes.data?.data || eRes.data || []);
      setRequirements(rRes.data?.data || rRes.data || []);
    } catch {
      /* handled */
    }
  }, [selectedConfigId, selectedSectionId, activeConfig?.academic_year_id]);

  useEffect(() => {
    loadWorkspace();
  }, [loadWorkspace]);

  const createConfig = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await apiClient.post('/timetables/v2/configs', cfgForm, { headers: { 'Idempotency-Key': `cfg-${Date.now()}` } });
      const created = res.data?.data;
      toast.success('Academic timetable configuration created cleanly');
      await loadRefs();
      if (created?.id) setSelectedConfigId(created.id);
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not create configuration');
    } finally {
      setBusy(false);
    }
  };

  const addSubjectRequirement = async (e) => {
    e.preventDefault();
    if (!activeSection) return toast.error('Select a target section');
    try {
      await apiClient.post('/timetables/v2/subject-requirements', {
        academicYearId: Number(activeConfig?.academic_year_id || cfgForm.academicYearId),
        branchId: Number(activeSection.branch_id),
        yearId: activeSection.year_id ? Number(activeSection.year_id) : null,
        sectionId: Number(activeSection.id),
        ...reqForm,
      });
      toast.success('Subject requirement mapped');
      loadWorkspace();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to save requirement');
    }
  };

  const saveSlot = async (e) => {
    e.preventDefault();
    if (!slotModal || !activeSection) return;
    try {
      await apiClient.post('/timetables/v2/entries', {
        timetableConfigId: selectedConfigId,
        branchId: Number(activeSection.branch_id),
        yearId: activeSection.year_id ? Number(activeSection.year_id) : null,
        sectionId: Number(activeSection.id),
        dayOfWeek: slotModal.dayOfWeek,
        periodId: slotModal.period.id,
        ...slotForm,
        classroomId: slotForm.classroomId || null,
        labId: slotForm.labId || null,
      });
      toast.success(slotForm.doublePeriod ? 'Double-period practical booked without conflict' : 'Period assigned without conflict');
      setSlotModal(null);
      loadWorkspace();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Conflict detected');
    }
  };

  const handleCopyDay = async (e) => {
    e.preventDefault();
    if (!selectedConfigId || !selectedSectionId) return;
    try {
      const res = await apiClient.post('/timetables/v2/entries/copy-day', {
        timetableConfigId: selectedConfigId,
        sectionId: Number(selectedSectionId),
        ...copyDayForm,
      });
      const d = res.data?.data;
      toast.success(`Copied ${d?.copiedCount || 0} slot(s) (${d?.skippedCount || 0} skipped)`);
      loadWorkspace();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not copy day schedule');
    }
  };

  const clearSlot = async (entryId) => {
    try {
      await apiClient.delete(`/timetables/v2/entries/${entryId}`);
      toast.success('Period removed');
      loadWorkspace();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not remove slot');
    }
  };

  const runIntelligentGenerator = async () => {
    setBusy(true);
    try {
      const res = await apiClient.post('/timetables/v2/generate', {
        timetableConfigId: selectedConfigId,
        academicYearId: Number(activeConfig?.academic_year_id),
        branchId: Number(activeSection?.branch_id),
        sectionId: Number(selectedSectionId),
      });
      const data = res.data?.data;
      setSchedulerResult(data);
      if (data?.status === 'COMPLETED') toast.success(`Generated ${data.scheduledCount}/${data.requiredCount} periods cleanly!`);
      else toast.error(`Scheduler finished (${data?.status}): review unsatisfied constraints below.`);
      loadWorkspace();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Generator failed');
    } finally {
      setBusy(false);
    }
  };

  const runValidation = async () => {
    try {
      const res = await apiClient.get('/timetables/v2/conflicts', { params: { timetableConfigId: selectedConfigId, sectionId: selectedSectionId } });
      const data = res.data?.data;
      setValidation(data);
      toast.success(`Validation complete: ${data?.criticalCount || 0} critical, ${data?.warningCount || 0} warnings`);
    } catch {
      toast.error('Conflict scan failed');
    }
  };

  const runWorkflowAction = async (action) => {
    try {
      await apiClient.post(`/timetables/v2/configs/${selectedConfigId}/workflow`, { action, remarks: `${action} from Schedule Builder` });
      toast.success(`Timetable action "${action}" completed`);
      loadRefs();
      loadWorkspace();
    } catch (err) {
      toast.error(err?.response?.data?.message || `Action ${action} blocked`);
    }
  };

  const reqTotal = requirements.reduce((s, r) => s + Number(r.weekly_period_count || 0), 0);
  const completionPct = reqTotal > 0 ? Math.min(100, Math.round((entries.length / reqTotal) * 100)) : 0;

  return (
    <PageTransition>
      <div className="space-y-6">
        <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-2xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-blue-600">
              {mode === 'academic' ? 'Academic Year Timetable Configurations' : mode === 'lab-scheduler' ? 'Laboratory & Double-Period Practical Scheduler' : mode === 'copy-clone' ? 'Copy Day Schedule & Clone Wizard' : mode === 'auto-generator' ? 'CSP Constraint Solver & Auto Generator' : '7-Step Timetable Editor & Constraint Scheduler'}
            </span>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 mt-0.5">
              {mode === 'academic' ? 'Academic Timetable Configuration' : mode === 'lab-scheduler' ? 'Lab & Practical Scheduler' : mode === 'copy-clone' ? 'Copy / Clone Timetable Workspace' : mode === 'auto-generator' ? 'Automated Timetable Generator' : mode === 'manual-builder' ? 'Manual Weekly Grid Builder' : 'Create & Generate Section Timetable'}
            </h1>
          </div>
          {mode !== 'academic' && activeConfig && (
            <div className="flex flex-wrap gap-2">
              <button onClick={runIntelligentGenerator} disabled={busy} className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white">
                <Sparkles className="w-3.5 h-3.5" /> Intelligent Generator
              </button>
              <button onClick={runValidation} className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-800">
                <ShieldCheck className="w-3.5 h-3.5" /> Validate Conflicts
              </button>
              {String(activeConfig.approval_status || activeConfig.status).toUpperCase() !== 'PUBLISHED' && (
                <>
                  <button onClick={() => runWorkflowAction('SUBMIT')} className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl border border-blue-200 bg-blue-50 text-blue-700">
                    <Send className="w-3.5 h-3.5" /> Submit Review
                  </button>
                  <button onClick={() => runWorkflowAction('PUBLISH')} className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Publish Now
                  </button>
                </>
              )}
            </div>
          )}
        </div>

        {/* Create New Academic Timetable Configuration */}
        {mode === 'academic' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <form onSubmit={createConfig} className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-3">
              <h2 className="text-sm font-bold text-slate-900">New Academic Timetable Config</h2>
              <input value={cfgForm.name} onChange={(e) => setCfgForm((p) => ({ ...p, name: e.target.value }))} placeholder="Timetable Name" className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl" required />
              <select value={cfgForm.academicYearId} onChange={(e) => setCfgForm((p) => ({ ...p, academicYearId: e.target.value }))} className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl" required>
                <option value="">Select Academic Year</option>
                {refs.academicYears?.map((y) => <option key={y.id} value={y.id}>{y.name}</option>)}
              </select>
              <select value={cfgForm.branchId} onChange={(e) => setCfgForm((p) => ({ ...p, branchId: e.target.value }))} className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl">
                <option value="">All Branches / Institution-Wide</option>
                {refs.branches?.map((b) => <option key={b.id} value={b.id}>{b.code} — {b.name}</option>)}
              </select>
              <div className="grid grid-cols-2 gap-2">
                <input type="date" value={cfgForm.effectiveFrom} onChange={(e) => setCfgForm((p) => ({ ...p, effectiveFrom: e.target.value }))} className="px-3 py-2 text-xs border border-slate-200 rounded-xl" required />
                <input type="date" value={cfgForm.effectiveTo} onChange={(e) => setCfgForm((p) => ({ ...p, effectiveTo: e.target.value }))} className="px-3 py-2 text-xs border border-slate-200 rounded-xl" required />
              </div>
              <button type="submit" disabled={busy} className="w-full py-2.5 text-xs font-semibold rounded-xl bg-blue-600 hover:bg-blue-700 text-white">Create Configuration</button>
            </form>

            <div className="lg:col-span-2 bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs overflow-x-auto">
              <h2 className="text-sm font-bold text-slate-900 mb-3">Existing Academic Timetable Configurations</h2>
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500 uppercase text-[11px]">
                    <th className="py-2 pr-3">Name</th>
                    <th className="py-2 pr-3">Academic Year</th>
                    <th className="py-2 pr-3">Branch</th>
                    <th className="py-2 pr-3">Version</th>
                    <th className="py-2">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {configs.map((c) => (
                    <tr key={c.id} className="border-b border-slate-100">
                      <td className="py-2.5 pr-3 font-semibold text-slate-900">{c.name}</td>
                      <td className="py-2.5 pr-3">{c.academic_year_name}</td>
                      <td className="py-2.5 pr-3">{c.branch_code || 'All'}</td>
                      <td className="py-2.5 pr-3">v{c.current_version_number || 1}</td>
                      <td className="py-2.5">
                        <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-blue-50 text-blue-700">{c.approval_status || c.status}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* 7-Step Editor */}
        {mode !== 'academic' && (
          <>
            <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-2xs grid grid-cols-1 md:grid-cols-3 gap-3 items-center">
              <select value={selectedConfigId} onChange={(e) => setSelectedConfigId(e.target.value)} className="px-3 py-2 text-xs border border-slate-200 rounded-xl bg-white">
                {configs.map((c) => <option key={c.id} value={c.id}>{c.name} ({c.approval_status || c.status})</option>)}
              </select>
              <select value={selectedSectionId} onChange={(e) => setSelectedSectionId(e.target.value)} className="px-3 py-2 text-xs border border-slate-200 rounded-xl bg-white">
                {refs.sections?.map((s) => <option key={s.id} value={s.id}>{s.code} — {s.name}</option>)}
              </select>
              <div className="text-xs font-semibold text-slate-700 flex items-center justify-between px-3 py-2 rounded-xl bg-slate-50 border border-slate-200">
                <span>Draft Completion</span>
                <span className="text-blue-700 font-bold">{completionPct}% ({entries.length}/{reqTotal || entries.length})</span>
              </div>
            </div>

            {schedulerResult && (
              <div className={`border rounded-2xl p-4 text-xs ${schedulerResult.status === 'COMPLETED' ? 'bg-emerald-50 border-emerald-200 text-emerald-900' : 'bg-amber-50 border-amber-200 text-amber-900'}`}>
                <div className="font-bold">Scheduler Status: {schedulerResult.status} — Scheduled {schedulerResult.scheduledCount}/{schedulerResult.requiredCount} slots</div>
                {schedulerResult.unscheduled?.length > 0 && (
                  <ul className="list-disc ml-5 mt-1 space-y-0.5">
                    {schedulerResult.unscheduled.map((u, idx) => <li key={idx}>{u.subjectName}: {u.remaining} remaining ({u.reason})</li>)}
                  </ul>
                )}
              </div>
            )}

            {validation && (
              <div className={`border rounded-2xl p-4 text-xs ${validation.criticalCount === 0 ? 'bg-emerald-50 border-emerald-200 text-emerald-900' : 'bg-rose-50 border-rose-200 text-rose-900'}`}>
                <div className="font-bold">Conflict Scan: {validation.criticalCount} Critical • {validation.warningCount} Warnings</div>
                {validation.conflicts?.slice(0, 5).map((c, idx) => <div key={idx} className="mt-1">• [{c.conflictType}] {c.description}</div>)}
              </div>
            )}

            {/* Step 2: Subject Weekly Requirements */}
            <form onSubmit={addSubjectRequirement} className="bg-white border border-slate-200 rounded-2xl p-4 shadow-2xs grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 items-end">
              <div>
                <label className="text-[11px] font-semibold text-slate-600">Subject</label>
                <select value={reqForm.subjectId} onChange={(e) => setReqForm((p) => ({ ...p, subjectId: e.target.value }))} className="w-full px-2.5 py-2 text-xs border border-slate-200 rounded-xl" required>
                  <option value="">Select Subject</option>
                  {refs.subjects?.filter((sub) => !activeSection || Number(sub.branch_id) === Number(activeSection.branch_id)).map((sub) => (
                    <option key={sub.id} value={sub.id}>{sub.code} — {sub.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-[11px] font-semibold text-slate-600">Faculty</label>
                <select value={reqForm.facultyId} onChange={(e) => setReqForm((p) => ({ ...p, facultyId: e.target.value }))} className="w-full px-2.5 py-2 text-xs border border-slate-200 rounded-xl" required>
                  <option value="">Select Faculty</option>
                  {refs.faculty?.map((f) => <option key={f.id} value={f.id}>{f.full_name}</option>)}
                </select>
              </div>
              <div>
                <label className="text-[11px] font-semibold text-slate-600">Weekly Periods</label>
                <input type="number" min={1} max={15} value={reqForm.weeklyPeriodCount} onChange={(e) => setReqForm((p) => ({ ...p, weeklyPeriodCount: Number(e.target.value) }))} className="w-full px-2.5 py-2 text-xs border border-slate-200 rounded-xl" />
              </div>
              <div>
                <label className="text-[11px] font-semibold text-slate-600">Default Room</label>
                <select value={reqForm.classroomId} onChange={(e) => setReqForm((p) => ({ ...p, classroomId: e.target.value }))} className="w-full px-2.5 py-2 text-xs border border-slate-200 rounded-xl">
                  <option value="">Auto Select Room</option>
                  {refs.classrooms?.map((c) => <option key={c.id} value={c.id}>{c.room_number} ({c.room_type})</option>)}
                </select>
              </div>
              <label className="flex items-center gap-2 text-xs font-medium text-slate-700 py-2">
                <input type="checkbox" checked={reqForm.practicalRequired} onChange={(e) => setReqForm((p) => ({ ...p, practicalRequired: e.target.checked }))} />
                Practical / Lab
              </label>
              <button type="submit" className="inline-flex items-center justify-center gap-1 px-3 py-2 text-xs font-semibold rounded-xl bg-slate-900 hover:bg-slate-800 text-white">
                <Plus className="w-3.5 h-3.5" /> Add Subject Rule
              </button>
            </form>

            {mode === 'copy-clone' && (
              <form onSubmit={handleCopyDay} className="bg-white border border-slate-200 rounded-2xl p-4 shadow-2xs flex flex-wrap gap-3 items-end">
                <div>
                  <label className="text-[11px] font-semibold text-slate-600">Copy From Day</label>
                  <select value={copyDayForm.sourceDayOfWeek} onChange={(e) => setCopyDayForm((p) => ({ ...p, sourceDayOfWeek: Number(e.target.value) }))} className="block px-3 py-2 text-xs border border-slate-200 rounded-xl">
                    {DAYS.map((d) => <option key={d.id} value={d.id}>{d.label}</option>)}
                  </select>
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-slate-600">Copy To Day</label>
                  <select value={copyDayForm.targetDayOfWeek} onChange={(e) => setCopyDayForm((p) => ({ ...p, targetDayOfWeek: Number(e.target.value) }))} className="block px-3 py-2 text-xs border border-slate-200 rounded-xl">
                    {DAYS.map((d) => <option key={d.id} value={d.id}>{d.label}</option>)}
                  </select>
                </div>
                <label className="flex items-center gap-2 text-xs py-2">
                  <input type="checkbox" checked={copyDayForm.overwriteTarget} onChange={(e) => setCopyDayForm((p) => ({ ...p, overwriteTarget: e.target.checked }))} />
                  Overwrite target day draft slots
                </label>
                <button type="submit" className="px-4 py-2 text-xs font-semibold rounded-xl bg-blue-600 text-white">Copy Day Schedule</button>
              </form>
            )}

            {/* Step 3: Interactive Grid */}
            <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs overflow-x-auto">
              <table className="w-full border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200">
                    <th className="p-2 text-left font-bold text-slate-700">Period</th>
                    {DAYS.map((d) => <th key={d.id} className="p-2 text-left font-bold text-slate-700 border-l border-slate-200">{d.label}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {periods.map((p) => (
                    <tr key={p.id} className={`border-b border-slate-200 ${p.is_break ? 'bg-amber-50/50' : ''}`}>
                      <td className="p-2 font-semibold text-slate-800 whitespace-nowrap">
                        <div>{p.period_name}</div>
                        <div className="text-[10px] text-slate-500">{String(p.start_time || '').slice(0, 5)}–{String(p.end_time || '').slice(0, 5)}</div>
                      </td>
                      {p.is_break ? (
                        <td colSpan={6} className="p-2 text-center font-semibold text-amber-700">{p.period_name}</td>
                      ) : (
                        DAYS.map((d) => {
                          const slot = entries.find((e) => Number(e.day_of_week) === d.id && (e.period_id === p.id || Number(e.period_number) === Number(p.period_number)));
                          return (
                            <td key={d.id} className="p-1.5 border-l border-slate-200 align-top min-w-[130px]">
                              {slot ? (
                                <div className="p-2 rounded-xl bg-blue-50 border border-blue-200 relative group">
                                  <button onClick={() => clearSlot(slot.id)} className="absolute top-1.5 right-1.5 text-rose-600 opacity-75 hover:opacity-100"><Trash2 className="w-3 h-3" /></button>
                                  <div className="font-bold text-slate-900 pr-4">{slot.subject_code || slot.subject_name}</div>
                                  <div className="text-[11px] text-slate-700">{slot.faculty_name}</div>
                                  <div className="text-[10px] text-slate-500">{slot.room_number || 'No Room'} • {slot.class_type}</div>
                                </div>
                              ) : (
                                <button
                                  onClick={() => { setSlotModal({ dayOfWeek: d.id, period: p }); setSlotForm({ subjectId: '', facultyId: '', classroomId: '', classType: 'THEORY' }); }}
                                  className="w-full h-14 rounded-xl border border-dashed border-slate-300 hover:border-blue-500 hover:bg-blue-50/30 text-[11px] text-slate-400 hover:text-blue-600"
                                >
                                  + Assign
                                </button>
                              )}
                            </td>
                          );
                        })
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}

        {/* Slot Assignment Modal */}
        {slotModal && (
          <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
            <form onSubmit={saveSlot} className="bg-white rounded-2xl max-w-md w-full p-5 space-y-3 shadow-xl">
              <h3 className="text-sm font-bold text-slate-900">Assign Day {slotModal.dayOfWeek} • {slotModal.period.period_name}</h3>
              <select value={slotForm.subjectId} onChange={(e) => setSlotForm((p) => ({ ...p, subjectId: e.target.value }))} className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl" required>
                <option value="">Select Subject</option>
                {refs.subjects?.map((s) => <option key={s.id} value={s.id}>{s.code} — {s.name}</option>)}
              </select>
              <select value={slotForm.facultyId} onChange={(e) => setSlotForm((p) => ({ ...p, facultyId: e.target.value }))} className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl" required>
                <option value="">Select Faculty</option>
                {refs.faculty?.map((f) => <option key={f.id} value={f.id}>{f.full_name} ({f.employee_code})</option>)}
              </select>
              <select value={slotForm.classroomId} onChange={(e) => setSlotForm((p) => ({ ...p, classroomId: e.target.value }))} className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl">
                <option value="">Select Classroom (Optional)</option>
                {refs.classrooms?.map((c) => <option key={c.id} value={c.id}>{c.room_number} ({c.room_type}, Cap {c.capacity})</option>)}
              </select>
              <select value={slotForm.labId} onChange={(e) => setSlotForm((p) => ({ ...p, labId: e.target.value }))} className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl">
                <option value="">Select Laboratory (For Practicals / Lab)</option>
                {refs.labs?.map((l) => <option key={l.id} value={l.id}>{l.code} — {l.name} (Cap {l.capacity})</option>)}
              </select>
              <div className="grid grid-cols-2 gap-2">
                <select value={slotForm.classType} onChange={(e) => setSlotForm((p) => ({ ...p, classType: e.target.value }))} className="px-3 py-2 text-xs border border-slate-200 rounded-xl">
                  <option value="THEORY">THEORY</option>
                  <option value="PRACTICAL">PRACTICAL</option>
                  <option value="LAB">LAB</option>
                  <option value="SPECIAL">SPECIAL</option>
                  <option value="REVISION">REVISION</option>
                  <option value="SPORTS">SPORTS</option>
                </select>
                <input value={slotForm.practicalGroup} onChange={(e) => setSlotForm((p) => ({ ...p, practicalGroup: e.target.value }))} placeholder="Batch (e.g. Batch A)" className="px-3 py-2 text-xs border border-slate-200 rounded-xl" />
              </div>
              <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
                <input type="checkbox" checked={Boolean(slotForm.doublePeriod)} onChange={(e) => setSlotForm((p) => ({ ...p, doublePeriod: e.target.checked, classType: e.target.checked ? 'PRACTICAL' : p.classType }))} />
                Book Double Period (2 consecutive slots atomically)
              </label>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setSlotModal(null)} className="px-3 py-2 text-xs font-semibold rounded-xl border border-slate-200">Cancel</button>
                <button type="submit" className="px-4 py-2 text-xs font-semibold rounded-xl bg-blue-600 text-white">Assign Slot</button>
              </div>
            </form>
          </div>
        )}
      </div>
    </PageTransition>
  );
}
