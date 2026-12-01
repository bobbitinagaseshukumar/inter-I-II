import React, { useState, useEffect, useCallback } from 'react';
import {
  Calendar,
  Building2,
  Layers,
  Plus,
  CheckCircle2,
  Archive,
  Lock,
  Edit3,
  Globe,
  EyeOff,
  Users,
  ArrowRightLeft,
} from 'lucide-react';
import apiClient from '../../api/client';
import { ChairmanHeader, ToastBanner, StatTile } from './ChairmanShared';

export const ChairmanAcademicSetupPage = ({ mode = 'years' }) => {
  const [notice, setNotice] = useState(null);
  const [loading, setLoading] = useState(true);

  const [years, setYears] = useState([]);
  const [branches, setBranches] = useState([]);
  const [studyYears, setStudyYears] = useState([]);
  const [sections, setSections] = useState([]);
  const [classrooms, setClassrooms] = useState([]);
  const [students, setStudents] = useState([]);

  // Academic Year Form
  const [showYearWizard, setShowYearWizard] = useState(false);
  const [yearForm, setYearForm] = useState({
    id: null,
    name: '',
    code: '',
    start_date: '2027-06-01',
    end_date: '2028-04-30',
    terms: 'Term 1, Term 2',
    admissions_start_date: '',
    admissions_end_date: '',
    exams_schedule_notes: '',
    fee_collection_notes: '',
    calendar_notes: '',
    activateImmediately: false,
  });

  // Branch Form
  const [showBranchForm, setShowBranchForm] = useState(false);
  const [branchForm, setBranchForm] = useState({
    id: null,
    code: '',
    name: '',
    description: '',
    seat_capacity: 120,
    coordinator_name: '',
    academic_year_id: '',
    show_on_website: true,
    status: 'active',
  });

  // Section Form
  const [showSectionForm, setShowSectionForm] = useState(false);
  const [sectionForm, setSectionForm] = useState({
    id: null,
    branch_id: '',
    year_id: '',
    academic_year_id: '',
    name: '',
    code: '',
    max_capacity: 60,
    classroom_id: '',
    class_teacher_name: '',
    status: 'active',
  });

  // Section Student Transfer
  const [transferForm, setTransferForm] = useState({ student_id: '', section_id: '' });

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [yRes, bRes, syRes, sRes, cRes, stRes] = await Promise.allSettled([
        apiClient.get('/academics/years'),
        apiClient.get('/academics/branches'),
        apiClient.get('/academics/study-years'),
        apiClient.get('/academics/sections'),
        apiClient.get('/academics/classrooms'),
        apiClient.get('/students?limit=200'),
      ]);
      if (yRes.status === 'fulfilled') setYears(yRes.value?.data || []);
      if (bRes.status === 'fulfilled') setBranches(bRes.value?.data || []);
      if (syRes.status === 'fulfilled') setStudyYears(syRes.value?.data || []);
      if (sRes.status === 'fulfilled') setSections(sRes.value?.data || []);
      if (cRes.status === 'fulfilled') setClassrooms(cRes.value?.data || []);
      if (stRes.status === 'fulfilled') {
        const list = stRes.value?.data?.students || stRes.value?.data || [];
        setStudents(Array.isArray(list) ? list : []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  // --- ACADEMIC YEARS HANDLERS ---
  const handleSaveYear = async (e) => {
    e.preventDefault();
    try {
      if (yearForm.id) {
        await apiClient.patch(`/academics/years/${yearForm.id}`, yearForm);
        setNotice({ type: 'success', message: `Academic Year "${yearForm.name}" updated.` });
      } else {
        const created = await apiClient.post('/academics/years', yearForm);
        if (yearForm.activateImmediately && created?.data?.id) {
          await apiClient.post(`/academics/years/${created.data.id}/activate`);
        }
        setNotice({ type: 'success', message: `Academic Year "${yearForm.name}" configured cleanly without altering historical records.` });
      }
      setShowYearWizard(false);
      setYearForm({
        id: null, name: '', code: '', start_date: '2027-06-01', end_date: '2028-04-30',
        terms: 'Term 1, Term 2', admissions_start_date: '', admissions_end_date: '',
        exams_schedule_notes: '', fee_collection_notes: '', calendar_notes: '', activateImmediately: false,
      });
      await loadAll();
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Unable to save academic year.' });
    }
  };

  const handleYearLifecycle = async (year, action) => {
    try {
      await apiClient.post(`/academics/years/${year.id}/${action}`);
      setNotice({ type: 'success', message: `Academic Year "${year.name}" marked ${action}.` });
      await loadAll();
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || `Failed to ${action} year.` });
    }
  };

  // --- BRANCH HANDLERS ---
  const handleSaveBranch = async (e) => {
    e.preventDefault();
    try {
      if (branchForm.id) {
        await apiClient.patch(`/academics/branches/${branchForm.id}`, branchForm);
        setNotice({ type: 'success', message: `Branch "${branchForm.name}" updated.` });
      } else {
        await apiClient.post('/academics/branches', branchForm);
        setNotice({ type: 'success', message: `Branch "${branchForm.name}" created.` });
      }
      setShowBranchForm(false);
      setBranchForm({ id: null, code: '', name: '', description: '', seat_capacity: 120, coordinator_name: '', academic_year_id: '', show_on_website: true, status: 'active' });
      await loadAll();
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Unable to save branch.' });
    }
  };

  const handleToggleBranchFlag = async (br, patch) => {
    try {
      await apiClient.patch(`/academics/branches/${br.id}`, patch);
      setNotice({ type: 'success', message: `Updated ${br.name}.` });
      await loadAll();
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Update failed.' });
    }
  };

  // --- SECTION HANDLERS ---
  const handleSaveSection = async (e) => {
    e.preventDefault();
    try {
      if (sectionForm.id) {
        await apiClient.patch(`/academics/sections/${sectionForm.id}`, sectionForm);
        setNotice({ type: 'success', message: `Section "${sectionForm.name}" updated.` });
      } else {
        await apiClient.post('/academics/sections', sectionForm);
        setNotice({ type: 'success', message: `Section "${sectionForm.name}" created.` });
      }
      setShowSectionForm(false);
      setSectionForm({ id: null, branch_id: '', year_id: '', academic_year_id: '', name: '', code: '', max_capacity: 60, classroom_id: '', class_teacher_name: '', status: 'active' });
      await loadAll();
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Unable to save section (verify no duplicate section name exists).' });
    }
  };

  const handleAssignStudentSection = async (e) => {
    e.preventDefault();
    if (!transferForm.student_id || !transferForm.section_id) return;
    try {
      await apiClient.post(`/academics/sections/${transferForm.section_id}/students`, {
        student_id: Number(transferForm.student_id),
      });
      setNotice({ type: 'success', message: 'Student placed/transferred into selected section.' });
      setTransferForm({ student_id: '', section_id: '' });
      await loadAll();
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Unable to transfer student.' });
    }
  };

  // ==================== VIEW 1: ACADEMIC YEARS ====================
  if (mode === 'years') {
    const activeYear = years.find((y) => y.is_current);
    return (
      <div className="space-y-6">
        <ChairmanHeader
          eyebrow="Academic Institution Setup • Part 3"
          title="Academic Years & Guided Term Setup"
          subtitle="Create, activate, switch, close, or archive academic cycles cleanly while preserving every previous year's marks, fees, and student history."
          actions={
            <button
              type="button"
              onClick={() => {
                setYearForm({ id: null, name: '', code: '', start_date: '2027-06-01', end_date: '2028-04-30', terms: 'Term 1, Term 2', admissions_start_date: '', admissions_end_date: '', exams_schedule_notes: '', fee_collection_notes: '', calendar_notes: '', activateImmediately: false });
                setShowYearWizard(true);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
            >
              <Plus className="w-4 h-4" />
              <span>Create & Setup Academic Year</span>
            </button>
          }
        />

        <ToastBanner notice={notice} onClear={() => setNotice(null)} />

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <StatTile label="Active Academic Year" value={activeYear?.name || 'None'} sub={activeYear?.start_date ? `${activeYear.start_date.slice(0, 10)} → ${activeYear.end_date?.slice(0, 10)}` : ''} icon={Calendar} tone="emerald" />
          <StatTile label="Configured Years" value={years.length} sub="Historical records preserved" icon={CheckCircle2} tone="blue" />
          <StatTile label="Archived / Closed" value={years.filter((y) => y.status === 'archived' || y.status === 'closed').length} sub="Read-only historical archives" icon={Archive} tone="slate" />
        </div>

        {showYearWizard && (
          <form onSubmit={handleSaveYear} className="bg-white rounded-2xl border border-blue-200 p-6 shadow-xs space-y-5">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  {yearForm.id ? `Edit Academic Year: ${yearForm.name}` : 'Guided Academic Year Setup Wizard'}
                </h2>
                <p className="text-xs text-slate-500">Define dates, term divisions, admission window, exam/fee plans, and optional activation.</p>
              </div>
              <button type="button" onClick={() => setShowYearWizard(false)} className="text-xs text-slate-500 hover:text-slate-800">Cancel</button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Academic Year Label *</label>
                <input required placeholder="e.g. 2027-2028" value={yearForm.name} onChange={(e) => setYearForm({ ...yearForm, name: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" />
              </div>
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Year Code</label>
                <input placeholder="AY-2027-28" value={yearForm.code} onChange={(e) => setYearForm({ ...yearForm, code: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" />
              </div>
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Start Date *</label>
                <input type="date" required value={yearForm.start_date} onChange={(e) => setYearForm({ ...yearForm, start_date: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" />
              </div>
              <div>
                <label className="font-semibold text-slate-700 block mb-1">End Date *</label>
                <input type="date" required value={yearForm.end_date} onChange={(e) => setYearForm({ ...yearForm, end_date: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Term / Semester Configuration</label>
                <input value={yearForm.terms} onChange={(e) => setYearForm({ ...yearForm, terms: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" />
              </div>
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Admissions Window Start</label>
                <input type="date" value={yearForm.admissions_start_date} onChange={(e) => setYearForm({ ...yearForm, admissions_start_date: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" />
              </div>
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Admissions Window End</label>
                <input type="date" value={yearForm.admissions_end_date} onChange={(e) => setYearForm({ ...yearForm, admissions_end_date: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Examination Plan Notes</label>
                <input placeholder="Midterms Oct, Pre-Finals Feb, Board Mar" value={yearForm.exams_schedule_notes} onChange={(e) => setYearForm({ ...yearForm, exams_schedule_notes: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" />
              </div>
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Fee Installment Plan Notes</label>
                <input placeholder="Term 1 Due Jun 30, Term 2 Due Nov 15" value={yearForm.fee_collection_notes} onChange={(e) => setYearForm({ ...yearForm, fee_collection_notes: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" />
              </div>
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Holiday / Academic Calendar Notes</label>
                <input placeholder="Dussehra & Sankranti breaks configured" value={yearForm.calendar_notes} onChange={(e) => setYearForm({ ...yearForm, calendar_notes: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" />
              </div>
            </div>

            {!yearForm.id && (
              <label className="inline-flex items-center gap-2 text-xs text-slate-700 font-medium">
                <input type="checkbox" checked={yearForm.activateImmediately} onChange={(e) => setYearForm({ ...yearForm, activateImmediately: e.target.checked })} />
                <span>Activate as current system-wide academic year immediately</span>
              </label>
            )}

            <div className="flex justify-end gap-2">
              <button type="submit" className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold">
                {yearForm.id ? 'Save Changes' : 'Create Academic Year'}
              </button>
            </div>
          </form>
        )}

        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[11px]">
              <tr>
                <th className="px-4 py-3">Academic Year</th>
                <th className="px-4 py-3">Period</th>
                <th className="px-4 py-3">Terms & Setup Notes</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Controls</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr><td colSpan={5} className="px-4 py-8 text-center text-slate-500">Loading academic years...</td></tr>
              ) : years.map((yr) => (
                <tr key={yr.id} className="hover:bg-slate-50/60">
                  <td className="px-4 py-3 font-bold text-slate-900">
                    {yr.name}
                    {yr.code && <span className="ml-2 font-mono text-[10px] text-slate-400">{yr.code}</span>}
                  </td>
                  <td className="px-4 py-3 text-slate-600">{yr.start_date?.slice(0, 10)} → {yr.end_date?.slice(0, 10)}</td>
                  <td className="px-4 py-3 text-slate-500 max-w-xs truncate">{yr.terms || 'Standard 2-Term Cycle'}{yr.exams_schedule_notes ? ` • ${yr.exams_schedule_notes}` : ''}</td>
                  <td className="px-4 py-3">
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                      yr.is_current ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : yr.status === 'archived' ? 'bg-slate-100 text-slate-600' : 'bg-amber-50 text-amber-700'
                    }`}>
                      {yr.is_current ? 'Active Current' : yr.status || 'Configured'}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setYearForm({
                            id: yr.id, name: yr.name || '', code: yr.code || '',
                            start_date: yr.start_date?.slice(0, 10) || '', end_date: yr.end_date?.slice(0, 10) || '',
                            terms: yr.terms || '', admissions_start_date: yr.admissions_start_date?.slice(0, 10) || '',
                            admissions_end_date: yr.admissions_end_date?.slice(0, 10) || '',
                            exams_schedule_notes: yr.exams_schedule_notes || '', fee_collection_notes: yr.fee_collection_notes || '',
                            calendar_notes: yr.calendar_notes || '', activateImmediately: false,
                          });
                          setShowYearWizard(true);
                        }}
                        className="px-2.5 py-1 rounded border border-slate-200 hover:bg-slate-50 font-semibold text-slate-700"
                      >
                        <Edit3 className="w-3 h-3 inline mr-1" />Edit
                      </button>
                      {!yr.is_current && yr.status !== 'archived' && (
                        <button type="button" onClick={() => handleYearLifecycle(yr, 'activate')} className="px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-700 text-white font-semibold">
                          Activate
                        </button>
                      )}
                      {yr.status !== 'closed' && yr.status !== 'archived' && (
                        <button type="button" onClick={() => handleYearLifecycle(yr, 'close')} className="px-2.5 py-1 rounded border border-amber-200 text-amber-700 hover:bg-amber-50 font-semibold">
                          <Lock className="w-3 h-3 inline mr-1" />Close
                        </button>
                      )}
                      {yr.status !== 'archived' && !yr.is_current && (
                        <button type="button" onClick={() => handleYearLifecycle(yr, 'archive')} className="px-2.5 py-1 rounded border border-slate-200 text-slate-600 hover:bg-slate-100 font-semibold">
                          Archive
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  // ==================== VIEW 2: BRANCHES / STREAMS / COURSES ====================
  if (mode === 'branches') {
    return (
      <div className="space-y-6">
        <ChairmanHeader
          eyebrow="Academic Institution Setup • Part 4"
          title="Branches, Streams & Courses Control"
          subtitle="Manage academic streams (MPC, BiPC, MA, CEC, etc.), assign coordinators, adjust intake capacity, and control public website visibility."
          actions={
            <button
              type="button"
              onClick={() => {
                setBranchForm({ id: null, code: '', name: '', description: '', seat_capacity: 120, coordinator_name: '', academic_year_id: years.find((y) => y.is_current)?.id || '', show_on_website: true, status: 'active' });
                setShowBranchForm(true);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
            >
              <Plus className="w-4 h-4" />
              <span>Add New Branch / Course</span>
            </button>
          }
        />

        <ToastBanner notice={notice} onClear={() => setNotice(null)} />

        {showBranchForm && (
          <form onSubmit={handleSaveBranch} className="bg-white rounded-2xl border border-blue-200 p-6 shadow-xs space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="text-sm font-bold text-slate-900">{branchForm.id ? 'Edit Branch / Course' : 'Create Branch / Course'}</h2>
              <button type="button" onClick={() => setShowBranchForm(false)} className="text-xs text-slate-500">Cancel</button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Branch Code *</label>
                <input required placeholder="e.g. MPC" value={branchForm.code} onChange={(e) => setBranchForm({ ...branchForm, code: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" />
              </div>
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Branch / Stream Name *</label>
                <input required placeholder="Mathematics, Physics & Chemistry" value={branchForm.name} onChange={(e) => setBranchForm({ ...branchForm, name: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" />
              </div>
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Seat Capacity</label>
                <input type="number" min={1} value={branchForm.seat_capacity} onChange={(e) => setBranchForm({ ...branchForm, seat_capacity: Number(e.target.value) })} className="w-full px-3 py-2 rounded-lg border border-slate-200" />
              </div>
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Branch Coordinator / HOD</label>
                <input placeholder="Prof. V. Narayana" value={branchForm.coordinator_name} onChange={(e) => setBranchForm({ ...branchForm, coordinator_name: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Description (Visible on Website)</label>
                <input value={branchForm.description} onChange={(e) => setBranchForm({ ...branchForm, description: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" />
              </div>
              <div className="flex items-end pb-2">
                <label className="inline-flex items-center gap-2 font-semibold text-slate-700">
                  <input type="checkbox" checked={branchForm.show_on_website} onChange={(e) => setBranchForm({ ...branchForm, show_on_website: e.target.checked })} />
                  <span>Display this branch on public college website (#programs)</span>
                </label>
              </div>
            </div>
            <div className="flex justify-end">
              <button type="submit" className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold">
                {branchForm.id ? 'Update Branch' : 'Create Branch'}
              </button>
            </div>
          </form>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {branches.map((br) => (
            <div key={br.id} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs flex flex-col justify-between gap-4">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="px-2.5 py-0.5 rounded-md font-mono text-[11px] font-bold bg-blue-50 text-blue-700 border border-blue-200">
                    {br.code}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${br.is_active ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>
                      {br.status || (br.is_active ? 'active' : 'inactive')}
                    </span>
                    {br.show_on_website !== false && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-50 text-indigo-700">Website Live</span>
                    )}
                  </div>
                </div>
                <h3 className="text-sm font-bold text-slate-900 mt-3">{br.name}</h3>
                <p className="text-xs text-slate-500 mt-1">{br.description || 'Intermediate board-accredited stream.'}</p>
                <div className="mt-3 pt-3 border-t border-slate-100 text-[11px] text-slate-600 space-y-1">
                  <div>Capacity: <strong>{br.seat_capacity || 120} seats</strong></div>
                  <div>Coordinator: <strong>{br.coordinator_name || 'Unassigned'}</strong></div>
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5 pt-2 border-t border-slate-100 text-[11px] font-semibold">
                <button
                  type="button"
                  onClick={() => {
                    setBranchForm({
                      id: br.id, code: br.code || '', name: br.name || '', description: br.description || '',
                      seat_capacity: br.seat_capacity || 120, coordinator_name: br.coordinator_name || '',
                      academic_year_id: br.academic_year_id || '', show_on_website: br.show_on_website !== false, status: br.status || 'active',
                    });
                    setShowBranchForm(true);
                  }}
                  className="px-2.5 py-1 rounded border border-slate-200 hover:bg-slate-50 text-slate-700"
                >
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => handleToggleBranchFlag(br, { show_on_website: br.show_on_website === false })}
                  className="px-2.5 py-1 rounded border border-slate-200 hover:bg-slate-50 text-indigo-700 flex items-center gap-1"
                >
                  {br.show_on_website === false ? <Globe className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                  <span>{br.show_on_website === false ? 'Show Website' : 'Hide Website'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleToggleBranchFlag(br, { is_active: !br.is_active, status: br.is_active ? 'inactive' : 'active' })}
                  className="px-2.5 py-1 rounded border border-slate-200 hover:bg-slate-50 text-amber-700"
                >
                  {br.is_active ? 'Deactivate' : 'Activate'}
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // ==================== VIEW 3: SECTIONS & CLASS GROUPS ====================
  return (
    <div className="space-y-6">
      <ChairmanHeader
        eyebrow="Academic Institution Setup • Part 5"
        title="Sections, Capacity & Student Placement"
        subtitle="Create sections under active branches/years, assign class teachers & physical rooms, prevent duplicates, and transfer students cleanly."
        actions={
          <button
            type="button"
            onClick={() => {
              setSectionForm({
                id: null, branch_id: branches[0]?.id || '', year_id: studyYears[0]?.id || '',
                academic_year_id: years.find((y) => y.is_current)?.id || '',
                name: '', code: '', max_capacity: 60, classroom_id: '', class_teacher_name: '', status: 'active',
              });
              setShowSectionForm(true);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
          >
            <Plus className="w-4 h-4" />
            <span>Create Section</span>
          </button>
        }
      />

      <ToastBanner notice={notice} onClear={() => setNotice(null)} />

      {showSectionForm && (
        <form onSubmit={handleSaveSection} className="bg-white rounded-2xl border border-blue-200 p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h2 className="text-sm font-bold text-slate-900">{sectionForm.id ? 'Edit Section' : 'Create Section'}</h2>
            <button type="button" onClick={() => setShowSectionForm(false)} className="text-xs text-slate-500">Cancel</button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
            <div>
              <label className="font-semibold text-slate-700 block mb-1">Branch *</label>
              <select required value={sectionForm.branch_id} onChange={(e) => setSectionForm({ ...sectionForm, branch_id: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white">
                <option value="">Select branch...</option>
                {branches.map((b) => <option key={b.id} value={b.id}>{b.code} — {b.name}</option>)}
              </select>
            </div>
            <div>
              <label className="font-semibold text-slate-700 block mb-1">Study Year *</label>
              <select required value={sectionForm.year_id} onChange={(e) => setSectionForm({ ...sectionForm, year_id: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white">
                <option value="">Select study year...</option>
                {studyYears.map((sy) => <option key={sy.id} value={sy.id}>{sy.name}</option>)}
              </select>
            </div>
            <div>
              <label className="font-semibold text-slate-700 block mb-1">Section Name *</label>
              <input required placeholder="e.g. Section A" value={sectionForm.name} onChange={(e) => setSectionForm({ ...sectionForm, name: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" />
            </div>
            <div>
              <label className="font-semibold text-slate-700 block mb-1">Max Capacity</label>
              <input type="number" min={1} value={sectionForm.max_capacity} onChange={(e) => setSectionForm({ ...sectionForm, max_capacity: Number(e.target.value) })} className="w-full px-3 py-2 rounded-lg border border-slate-200" />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
            <div>
              <label className="font-semibold text-slate-700 block mb-1">Classroom / Lab</label>
              <select value={sectionForm.classroom_id} onChange={(e) => setSectionForm({ ...sectionForm, classroom_id: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white">
                <option value="">Optional classroom...</option>
                {classrooms.map((c) => <option key={c.id} value={c.id}>{c.room_number} ({c.building_name || 'Main'})</option>)}
              </select>
            </div>
            <div>
              <label className="font-semibold text-slate-700 block mb-1">Class Teacher / Mentor</label>
              <input placeholder="Prof. S. Lakshmi" value={sectionForm.class_teacher_name} onChange={(e) => setSectionForm({ ...sectionForm, class_teacher_name: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" />
            </div>
            <div>
              <label className="font-semibold text-slate-700 block mb-1">Academic Year</label>
              <select value={sectionForm.academic_year_id} onChange={(e) => setSectionForm({ ...sectionForm, academic_year_id: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white">
                <option value="">Active default...</option>
                {years.map((y) => <option key={y.id} value={y.id}>{y.name}</option>)}
              </select>
            </div>
          </div>

          <div className="flex justify-end">
            <button type="submit" className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold">
              {sectionForm.id ? 'Update Section' : 'Create Section'}
            </button>
          </div>
        </form>
      )}

      {/* Quick Student Placement / Transfer Bar */}
      <form onSubmit={handleAssignStudentSection} className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs flex flex-col md:flex-row md:items-end gap-3 text-xs">
        <div className="flex-1">
          <label className="font-semibold text-slate-700 block mb-1">Student to Assign / Transfer</label>
          <select value={transferForm.student_id} onChange={(e) => setTransferForm({ ...transferForm, student_id: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white">
            <option value="">Select student...</option>
            {students.map((st) => (
              <option key={st.id} value={st.id}>
                {st.full_name || `${st.first_name || ''} ${st.last_name || ''}`} ({st.roll_number || st.admission_number || `#${st.id}`})
              </option>
            ))}
          </select>
        </div>
        <div className="flex-1">
          <label className="font-semibold text-slate-700 block mb-1">Destination Section</label>
          <select value={transferForm.section_id} onChange={(e) => setTransferForm({ ...transferForm, section_id: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white">
            <option value="">Select target section...</option>
            {sections.map((sec) => (
              <option key={sec.id} value={sec.id}>
                {sec.branch_code || sec.branch_name} — {sec.study_year_name || `Yr ${sec.year_id}`} — {sec.name} ({sec.student_count ?? 0}/{sec.max_capacity})
              </option>
            ))}
          </select>
        </div>
        <button type="submit" className="px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-semibold inline-flex items-center gap-1.5 shrink-0">
          <ArrowRightLeft className="w-3.5 h-3.5" />
          <span>Transfer / Assign</span>
        </button>
      </form>

      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[11px]">
            <tr>
              <th className="px-4 py-3">Section</th>
              <th className="px-4 py-3">Branch & Study Year</th>
              <th className="px-4 py-3">Class Teacher / Room</th>
              <th className="px-4 py-3">Strength</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr><td colSpan={5} className="px-4 py-8 text-center text-slate-500">Loading sections...</td></tr>
            ) : sections.map((sec) => (
              <tr key={sec.id} className="hover:bg-slate-50/60">
                <td className="px-4 py-3 font-bold text-slate-900">{sec.name}</td>
                <td className="px-4 py-3 text-slate-600">{sec.branch_code || sec.branch_name} • {sec.study_year_name || `Year ${sec.year_id}`}</td>
                <td className="px-4 py-3 text-slate-600">{sec.class_teacher_name || 'Unassigned'} {sec.room_number ? `• Room ${sec.room_number}` : ''}</td>
                <td className="px-4 py-3">
                  <span className="inline-flex items-center gap-1 font-semibold text-slate-800">
                    <Users className="w-3.5 h-3.5 text-blue-600" />
                    {sec.student_count ?? 0} / {sec.max_capacity || 60}
                  </span>
                </td>
                <td className="px-4 py-3 text-right">
                  <button
                    type="button"
                    onClick={() => {
                      setSectionForm({
                        id: sec.id, branch_id: sec.branch_id || '', year_id: sec.year_id || '',
                        academic_year_id: sec.academic_year_id || '', name: sec.name || '', code: sec.code || '',
                        max_capacity: sec.max_capacity || 60, classroom_id: sec.classroom_id || '',
                        class_teacher_name: sec.class_teacher_name || '', status: sec.status || 'active',
                      });
                      setShowSectionForm(true);
                    }}
                    className="px-2.5 py-1 rounded border border-slate-200 hover:bg-slate-50 font-semibold text-slate-700"
                  >
                    Edit
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default ChairmanAcademicSetupPage;
