import React, { useState, useEffect, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Save, CheckCircle2 } from 'lucide-react';
import apiClient from '../../../api/client';
import { ChairmanHeader, ToastBanner } from '../ChairmanShared';

const CONFIG_TABS = [
  { key: 'general', label: '1. General Settings' },
  { key: 'periods', label: '2. Academic Periods' },
  { key: 'branches', label: '3. Branch Availability' },
  { key: 'sections', label: '4. Section Availability' },
  { key: 'working', label: '5. Working Days' },
  { key: 'timings', label: '6. Class Timings' },
  { key: 'admissions', label: '7. Admission Dates' },
  { key: 'exams', label: '8. Examination Dates' },
  { key: 'fees', label: '9. Fee Collection Dates' },
  { key: 'notifications', label: '10. Notification Settings' },
];

export const AcademicYearConfigPage = () => {
  const [searchParams] = useSearchParams();
  const [notice, setNotice] = useState(null);
  const [years, setYears] = useState([]);
  const [yearId, setYearId] = useState(searchParams.get('yearId') || '');
  const [activeTab, setActiveTab] = useState('general');
  const [yearData, setYearData] = useState(null);

  const [genForm, setGenForm] = useState({ name: '', code: '', start_date: '', end_date: '', status: 'UPCOMING', description: '' });
  const [stgForm, setStgForm] = useState({});
  const [branches, setBranches] = useState([]);
  const [sections, setSections] = useState([]);

  useEffect(() => {
    apiClient.get('/academic-years').then((res) => {
      const list = res?.data?.items || [];
      setYears(list);
      if (!yearId) {
        const cur = list.find((y) => y.is_current) || list[0];
        if (cur) setYearId(String(cur.id));
      }
    });
  }, [yearId]);

  const loadYearDetails = useCallback(async () => {
    if (!yearId) return;
    const [detRes, brRes, secRes] = await Promise.allSettled([
      apiClient.get(`/academic-years/${yearId}`),
      apiClient.get(`/academic-years/${yearId}/branches`),
      apiClient.get(`/academic-years/${yearId}/sections`),
    ]);
    if (detRes.status === 'fulfilled' && detRes.value?.data) {
      const d = detRes.value.data;
      setYearData(d);
      setGenForm({
        name: d.name || '',
        code: d.code || '',
        start_date: d.start_date?.slice(0, 10) || '',
        end_date: d.end_date?.slice(0, 10) || '',
        status: d.status || 'UPCOMING',
        description: d.description || '',
      });
      setStgForm(d.settings || {});
    }
    if (brRes.status === 'fulfilled') setBranches(brRes.value?.data || []);
    if (secRes.status === 'fulfilled') setSections(secRes.value?.data || []);
  }, [yearId]);

  useEffect(() => {
    loadYearDetails();
  }, [loadYearDetails]);

  const saveGeneral = async (e) => {
    e.preventDefault();
    try {
      await apiClient.patch(`/academic-years/${yearId}`, genForm);
      setNotice({ type: 'success', message: 'General academic year settings updated & audited.' });
      await loadYearDetails();
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Unable to update academic year.' });
    }
  };

  const saveSettingsSection = async (e, label) => {
    e?.preventDefault?.();
    try {
      await apiClient.patch(`/academic-years/${yearId}/settings`, stgForm);
      setNotice({ type: 'success', message: `${label} saved cleanly & cache invalidated.` });
      await loadYearDetails();
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Failed to save configuration.' });
    }
  };

  const toggleBranchForYear = async (br) => {
    await apiClient.post(`/academic-years/${yearId}/branches`, {
      branch_id: br.master_branch_id,
      is_active: !br.is_enabled_for_year,
      coordinator_name: br.coordinator_name,
      section_capacity: br.section_capacity,
    });
    setNotice({ type: 'success', message: `Branch ${br.code} updated for ${yearData?.name}.` });
    await loadYearDetails();
  };

  const toggleSectionForYear = async (sec) => {
    try {
      await apiClient.post(`/academic-years/${yearId}/sections`, {
        branch_id: sec.branch_id,
        section_id: sec.master_section_id,
        is_active: !sec.is_enabled_for_year,
        student_capacity: sec.student_capacity,
        class_teacher_name: sec.class_teacher_name,
      });
      setNotice({ type: 'success', message: `Section ${sec.section_name} availability saved.` });
      await loadYearDetails();
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Cannot update section.' });
    }
  };

  return (
    <div className="space-y-6">
      <ChairmanHeader
        eyebrow="Academic Institution Setup • Part 8"
        title={`Academic Year Configuration${yearData ? `: ${yearData.name}` : ''}`}
        subtitle="Configure every operational policy, timing, term, branch availability, admission & fee dates independently per academic year."
        actions={
          <select value={yearId} onChange={(e) => setYearId(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-800">
            {years.map((y) => <option key={y.id} value={y.id}>{y.name} ({y.status})</option>)}
          </select>
        }
      />
      <ToastBanner notice={notice} onClear={() => setNotice(null)} />

      {/* 10 Independent Configuration Tabs */}
      <div className="bg-white rounded-2xl border border-slate-200 p-2.5 shadow-xs flex flex-wrap gap-1.5 text-xs font-semibold">
        {CONFIG_TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setActiveTab(t.key)}
            className={`px-3 py-2 rounded-lg transition-colors ${activeTab === t.key ? 'bg-blue-600 text-white' : 'bg-slate-50 text-slate-600 hover:bg-slate-100'}`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs text-xs">
        {activeTab === 'general' && (
          <form onSubmit={saveGeneral} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div><label className="font-semibold block mb-1">Academic Year Name</label><input required value={genForm.name} onChange={(e) => setGenForm({ ...genForm, name: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" /></div>
              <div><label className="font-semibold block mb-1">Code</label><input required value={genForm.code} onChange={(e) => setGenForm({ ...genForm, code: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 font-mono" /></div>
              <div><label className="font-semibold block mb-1">Status</label><select value={genForm.status} onChange={(e) => setGenForm({ ...genForm, status: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white"><option>DRAFT</option><option>UPCOMING</option><option>ACTIVE</option><option>COMPLETED</option></select></div>
              <div><label className="font-semibold block mb-1">Start Date</label><input type="date" required value={genForm.start_date} onChange={(e) => setGenForm({ ...genForm, start_date: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" /></div>
              <div><label className="font-semibold block mb-1">End Date</label><input type="date" required value={genForm.end_date} onChange={(e) => setGenForm({ ...genForm, end_date: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" /></div>
              <div><label className="font-semibold block mb-1">Description</label><input value={genForm.description} onChange={(e) => setGenForm({ ...genForm, description: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" /></div>
            </div>
            <button type="submit" className="px-4 py-2 rounded-lg bg-blue-600 text-white font-semibold inline-flex items-center gap-1.5"><Save className="w-3.5 h-3.5" /> Save General Settings</button>
          </form>
        )}

        {activeTab === 'periods' && (
          <div className="space-y-3">
            <div className="font-bold text-slate-900">Configured Terms / Periods ({yearData?.periods?.length || 0})</div>
            {(yearData?.periods || []).map((p) => (
              <div key={p.id} className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between">
                <div><strong>{p.period_name}</strong> ({p.period_type}) — {p.start_date?.slice(0, 10)} → {p.end_date?.slice(0, 10)}</div>
                <span className="uppercase font-bold text-blue-700">{p.status}</span>
              </div>
            ))}
          </div>
        )}

        {activeTab === 'branches' && (
          <div className="space-y-3">
            {branches.map((br) => (
              <div key={br.master_branch_id} className="p-3.5 rounded-xl border border-slate-200 flex items-center justify-between">
                <div><strong>{br.code} — {br.name}</strong> <span className="text-slate-500 ml-2">Coordinator: {br.coordinator_name || 'Unassigned'}</span></div>
                <button type="button" onClick={() => toggleBranchForYear(br)} className={`px-3 py-1.5 rounded-lg font-semibold ${br.is_enabled_for_year ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-slate-100 text-slate-600'}`}>
                  {br.is_enabled_for_year ? 'Enabled for Year' : 'Disabled (Click to Enable)'}
                </button>
              </div>
            ))}
          </div>
        )}

        {activeTab === 'sections' && (
          <div className="space-y-3">
            {sections.map((sec) => (
              <div key={sec.master_section_id} className="p-3.5 rounded-xl border border-slate-200 flex items-center justify-between">
                <div><strong>{sec.branch_code} • {sec.section_name}</strong> ({sec.study_year_name}) <span className="text-slate-500 ml-2">Cap: {sec.student_capacity}</span></div>
                <button type="button" onClick={() => toggleSectionForYear(sec)} className={`px-3 py-1.5 rounded-lg font-semibold ${sec.is_enabled_for_year ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-slate-100 text-slate-600'}`}>
                  {sec.is_enabled_for_year ? 'Active Section' : 'Inactive (Enable)'}
                </button>
              </div>
            ))}
          </div>
        )}

        {activeTab === 'working' && (
          <form onSubmit={(e) => saveSettingsSection(e, 'Working Days')} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div><label className="font-semibold block mb-1">Academic Structure Type</label><select value={stgForm.academic_structure_type || 'annual_terms'} onChange={(e) => setStgForm({ ...stgForm, academic_structure_type: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white"><option value="annual_terms">Annual Two-Term Pattern</option><option value="semesters">Semesters</option><option value="trimesters">Trimesters</option></select></div>
              <div><label className="font-semibold block mb-1">Working Days Per Week</label><input type="number" min={1} max={7} value={stgForm.working_days_per_week || 6} onChange={(e) => setStgForm({ ...stgForm, working_days_per_week: Number(e.target.value) })} className="w-full px-3 py-2 rounded-lg border border-slate-200" /></div>
            </div>
            <button type="submit" className="px-4 py-2 rounded-lg bg-blue-600 text-white font-semibold"><CheckCircle2 className="w-3.5 h-3.5 inline mr-1" /> Save Working Days</button>
          </form>
        )}

        {activeTab === 'timings' && (
          <form onSubmit={(e) => saveSettingsSection(e, 'Class Timings')} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
              <div><label className="font-semibold block mb-1">College Start Time</label><input type="time" value={String(stgForm.college_start_time || '08:30').slice(0, 5)} onChange={(e) => setStgForm({ ...stgForm, college_start_time: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" /></div>
              <div><label className="font-semibold block mb-1">College End Time</label><input type="time" value={String(stgForm.college_end_time || '16:30').slice(0, 5)} onChange={(e) => setStgForm({ ...stgForm, college_end_time: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" /></div>
              <div><label className="font-semibold block mb-1">Break Start</label><input type="time" value={String(stgForm.break_start_time || '12:45').slice(0, 5)} onChange={(e) => setStgForm({ ...stgForm, break_start_time: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" /></div>
              <div><label className="font-semibold block mb-1">Break End</label><input type="time" value={String(stgForm.break_end_time || '13:30').slice(0, 5)} onChange={(e) => setStgForm({ ...stgForm, break_end_time: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" /></div>
            </div>
            <button type="submit" className="px-4 py-2 rounded-lg bg-blue-600 text-white font-semibold">Save Class Timings</button>
          </form>
        )}

        {activeTab === 'admissions' && (
          <form onSubmit={(e) => saveSettingsSection(e, 'Admission Dates')} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div><label className="font-semibold block mb-1">Admission Opening Date</label><input type="date" value={String(stgForm.admission_open_date || '').slice(0, 10)} onChange={(e) => setStgForm({ ...stgForm, admission_open_date: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" /></div>
              <div><label className="font-semibold block mb-1">Admission Closing Date</label><input type="date" value={String(stgForm.admission_close_date || '').slice(0, 10)} onChange={(e) => setStgForm({ ...stgForm, admission_close_date: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" /></div>
              <div className="sm:col-span-2"><label className="font-semibold block mb-1">Admission Instructions</label><textarea rows={2} value={stgForm.admission_instructions || ''} onChange={(e) => setStgForm({ ...stgForm, admission_instructions: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" /></div>
            </div>
            <button type="submit" className="px-4 py-2 rounded-lg bg-blue-600 text-white font-semibold">Save Admission Window</button>
          </form>
        )}

        {activeTab === 'exams' && (
          <form onSubmit={(e) => saveSettingsSection(e, 'Examination Dates')} className="space-y-3">
            <div className="font-bold text-slate-900">Year Examination Plan ({Array.isArray(stgForm.exam_schedules) ? stgForm.exam_schedules.length : 0} cycles)</div>
            {(Array.isArray(stgForm.exam_schedules) ? stgForm.exam_schedules : []).map((ex, i) => (
              <div key={i} className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between">
                <span><strong>{ex.name}</strong> ({ex.type})</span>
                <span>{ex.start_date} → {ex.end_date}</span>
              </div>
            ))}
            <button type="submit" className="px-4 py-2 rounded-lg bg-blue-600 text-white font-semibold">Confirm Exam Calendar</button>
          </form>
        )}

        {activeTab === 'fees' && (
          <form onSubmit={(e) => saveSettingsSection(e, 'Fee Collection Dates')} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div><label className="font-semibold block mb-1">Fee Collection Start</label><input type="date" value={String(stgForm.fee_open_date || '').slice(0, 10)} onChange={(e) => setStgForm({ ...stgForm, fee_open_date: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" /></div>
              <div><label className="font-semibold block mb-1">Fee Collection End</label><input type="date" value={String(stgForm.fee_close_date || '').slice(0, 10)} onChange={(e) => setStgForm({ ...stgForm, fee_close_date: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" /></div>
            </div>
            <button type="submit" className="px-4 py-2 rounded-lg bg-blue-600 text-white font-semibold">Save Fee Collection Calendar</button>
          </form>
        )}

        {activeTab === 'notifications' && (
          <form onSubmit={(e) => saveSettingsSection(e, 'Notification Settings')} className="space-y-3">
            <label className="flex items-center gap-2 font-semibold"><input type="checkbox" checked={stgForm.notification_settings?.notify_students !== false} onChange={(e) => setStgForm({ ...stgForm, notification_settings: { ...(stgForm.notification_settings || {}), notify_students: e.target.checked } })} /> Notify Student Portal on Academic Year Updates</label>
            <label className="flex items-center gap-2 font-semibold"><input type="checkbox" checked={stgForm.notification_settings?.notify_parents !== false} onChange={(e) => setStgForm({ ...stgForm, notification_settings: { ...(stgForm.notification_settings || {}), notify_parents: e.target.checked } })} /> Notify Parent Portal on Fee & Calendar Announcements</label>
            <label className="flex items-center gap-2 font-semibold"><input type="checkbox" checked={stgForm.notification_settings?.notify_faculty !== false} onChange={(e) => setStgForm({ ...stgForm, notification_settings: { ...(stgForm.notification_settings || {}), notify_faculty: e.target.checked } })} /> Notify Faculty Portal on Period & Exam Schedules</label>
            <button type="submit" className="px-4 py-2 rounded-lg bg-blue-600 text-white font-semibold">Save Notification Preferences</button>
          </form>
        )}
      </div>
    </div>
  );
};

export default AcademicYearConfigPage;
