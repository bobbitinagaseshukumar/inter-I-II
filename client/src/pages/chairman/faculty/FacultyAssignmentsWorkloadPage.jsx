import React, { useState, useEffect, useCallback } from 'react';
import { RefreshCw, AlertTriangle, Plus } from 'lucide-react';
import apiClient from '../../../api/client';
import { ChairmanHeader, ToastBanner, ExportCsvButton } from '../ChairmanShared';

export const FacultyAssignmentsWorkloadPage = ({ mode = 'departments' }) => {
  const [notice, setNotice] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refs, setRefs] = useState({ academicYears: [], departments: [], branches: [], sections: [], subjects: [] });
  const [facultyList, setFacultyList] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [branchAssignments, setBranchAssignments] = useState([]);
  const [subjectAssignments, setSubjectAssignments] = useState([]);
  const [classTeachers, setClassTeachers] = useState([]);
  const [workload, setWorkload] = useState([]);
  const [timetable, setTimetable] = useState([]);
  const [selectedFacultyId, setSelectedFacultyId] = useState('');

  const [deptForm, setDeptForm] = useState({ name: '', code: '', description: '', headFacultyId: '' });
  const [brForm, setBrForm] = useState({ facultyId: '', academicYearId: '', branchId: '', roleTitle: 'Lecturer', remarks: '' });
  const [subForm, setSubForm] = useState({ facultyId: '', academicYearId: '', branchId: '', sectionId: '', subjectId: '' });
  const [ctForm, setCtForm] = useState({ facultyId: '', sectionId: '', assignmentType: 'CLASS_TEACHER', remarks: '' });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [refsRes, facRes] = await Promise.all([
        apiClient.get('/faculty/reference-options'),
        apiClient.get('/faculty?limit=100'),
      ]);
      const rData = refsRes?.data || {};
      const fRows = facRes?.data?.faculty || [];
      setRefs(rData);
      setFacultyList(fRows);
      const curAy = (rData.academicYears || []).find((y) => y.is_current) || rData.academicYears?.[0];
      setBrForm((f) => ({ ...f, academicYearId: f.academicYearId || curAy?.id || '', facultyId: f.facultyId || fRows[0]?.id || '', branchId: f.branchId || rData.branches?.[0]?.id || '' }));
      setSubForm((f) => ({ ...f, academicYearId: f.academicYearId || curAy?.id || '', facultyId: f.facultyId || fRows[0]?.id || '', branchId: f.branchId || rData.branches?.[0]?.id || '' }));
      setCtForm((f) => ({ ...f, facultyId: f.facultyId || fRows[0]?.id || '', sectionId: f.sectionId || rData.sections?.[0]?.id || '' }));

      if (mode === 'departments') {
        setDepartments((await apiClient.get('/faculty/departments'))?.data || []);
      } else if (mode === 'branches') {
        setBranchAssignments((await apiClient.get('/faculty/branch-assignments?status=ALL'))?.data || []);
      } else if (mode === 'subjects' || mode === 'sections') {
        setSubjectAssignments((await apiClient.get('/faculty/subject-assignments'))?.data || []);
      } else if (mode === 'class-teachers') {
        setClassTeachers((await apiClient.get('/faculty/class-teachers'))?.data || []);
      } else if (mode === 'workload') {
        setWorkload((await apiClient.get('/faculty/workload'))?.data || []);
      } else if (mode === 'timetable') {
        const fid = selectedFacultyId || fRows[0]?.id;
        if (fid) {
          setSelectedFacultyId(fid);
          setTimetable((await apiClient.get(`/faculty/${fid}/timetable`))?.data || []);
        }
      }
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Unable to load faculty assignment workspace' });
    } finally {
      setLoading(false);
    }
  }, [mode, selectedFacultyId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCreateDept = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/faculty/departments', deptForm, { headers: { 'Idempotency-Key': `dept-${Date.now()}` } });
      setNotice({ type: 'success', message: `Department "${deptForm.code}" saved.` });
      setDeptForm({ name: '', code: '', description: '', headFacultyId: '' });
      loadData();
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Failed to save department' });
    }
  };

  const handleAssignBranch = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/faculty/branch-assignments', {
        ...brForm,
        academicYearId: Number(brForm.academicYearId),
        branchId: Number(brForm.branchId),
      }, { headers: { 'Idempotency-Key': `fba-${Date.now()}` } });
      setNotice({ type: 'success', message: 'Faculty branch assignment saved cleanly.' });
      loadData();
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Branch assignment failed' });
    }
  };

  const handleAssignSubject = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/faculty/subject-assignments', {
        ...subForm,
        academicYearId: Number(subForm.academicYearId),
        branchId: Number(subForm.branchId),
        sectionId: Number(subForm.sectionId),
        subjectId: Number(subForm.subjectId),
      }, { headers: { 'Idempotency-Key': `fsa-${Date.now()}` } });
      setNotice({ type: 'success', message: 'Subject and section mapped to faculty member.' });
      loadData();
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Subject mapping failed' });
    }
  };

  const handleAssignClassTeacher = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post(`/sections/${ctForm.sectionId}/teachers`, {
        facultyId: ctForm.facultyId,
        assignmentType: ctForm.assignmentType,
        remarks: ctForm.remarks,
      });
      setNotice({ type: 'success', message: 'Class teacher assigned with previous history preserved.' });
      loadData();
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Class teacher update failed' });
    }
  };

  const titles = {
    departments: { title: 'Department Management', sub: 'Create departments, assign Heads of Department (HODs), and track department staffing.' },
    branches: { title: 'Faculty Branch Assignments', sub: 'Assign faculty members across MPC, BiPC, MA or multiple branches with year-scoped history.' },
    subjects: { title: 'Subject Assignments', sub: 'Map canonical Subjects & Sections to lecturers without duplicating subject records.' },
    sections: { title: 'Class & Section Assignments', sub: 'Manage teaching allocations across sections and academic years.' },
    'class-teachers': { title: 'Class Teacher Assignments', sub: 'Assign and replace Class Teachers, Assistant Teachers, and Coordinators with full history.' },
    workload: { title: 'Faculty Workload & Conflict Monitor', sub: 'Real weekly teaching period counts computed from Timetable entries with overload & conflict alerts.' },
    timetable: { title: 'Faculty Timetable Schedule', sub: 'Inspect and print live weekly teaching schedules synchronized directly with Timetable Management.' },
  };
  const hdr = titles[mode] || titles.departments;

  const filteredSections = (refs.sections || []).filter((s) => !subForm.branchId || Number(s.branch_id) === Number(subForm.branchId));

  return (
    <div className="space-y-6">
      <ChairmanHeader
        eyebrow="Faculty Management • Academics, Workload & Timetables"
        title={hdr.title}
        subtitle={hdr.sub}
        actions={
          <button type="button" onClick={loadData} className="px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-semibold inline-flex items-center gap-1">
            <RefreshCw className="w-3.5 h-3.5" /> Refresh
          </button>
        }
      />
      <ToastBanner notice={notice} onClear={() => setNotice(null)} />

      {mode === 'departments' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 text-xs">
          <form onSubmit={handleCreateDept} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3 h-fit">
            <h3 className="text-sm font-bold text-slate-900">Create Academic Department</h3>
            <div><label className="font-semibold block mb-1">Department Name *</label><input required value={deptForm.name} onChange={(e) => setDeptForm({ ...deptForm, name: e.target.value })} placeholder="Department of Physics" className="w-full px-3 py-2 rounded-lg border border-slate-200" /></div>
            <div><label className="font-semibold block mb-1">Department Code *</label><input required value={deptForm.code} onChange={(e) => setDeptForm({ ...deptForm, code: e.target.value })} placeholder="PHY" className="w-full px-3 py-2 rounded-lg border border-slate-200 font-mono" /></div>
            <div><label className="font-semibold block mb-1">Head of Department</label><select value={deptForm.headFacultyId} onChange={(e) => setDeptForm({ ...deptForm, headFacultyId: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white"><option value="">Unassigned</option>{facultyList.map((f) => <option key={f.id} value={f.id}>{f.full_name} ({f.employee_code})</option>)}</select></div>
            <div><label className="font-semibold block mb-1">Description</label><textarea rows={2} value={deptForm.description} onChange={(e) => setDeptForm({ ...deptForm, description: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" /></div>
            <button type="submit" className="w-full py-2 rounded-lg bg-blue-600 text-white font-semibold">Save Department</button>
          </form>
          <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
            <table className="w-full text-left">
              <thead className="bg-slate-50 text-slate-500 uppercase text-[10px]"><tr><th className="px-4 py-3">Code</th><th className="px-4 py-3">Department</th><th className="px-4 py-3">HOD</th><th className="px-4 py-3">Faculty Count</th><th className="px-4 py-3">Status</th></tr></thead>
              <tbody className="divide-y divide-slate-100">
                {departments.map((d) => (
                  <tr key={d.id}><td className="px-4 py-3 font-mono font-bold text-blue-700">{d.code}</td><td className="px-4 py-3 font-bold">{d.name}</td><td className="px-4 py-3">{d.head_name || '—'}</td><td className="px-4 py-3 font-bold">{d.faculty_count || 0}</td><td className="px-4 py-3">{d.is_active ? 'Active' : 'Inactive'}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {mode === 'branches' && (
        <div className="space-y-5 text-xs">
          <form onSubmit={handleAssignBranch} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs grid grid-cols-1 sm:grid-cols-5 gap-3 items-end">
            <div><label className="font-semibold block mb-1">Faculty *</label><select value={brForm.facultyId} onChange={(e) => setBrForm({ ...brForm, facultyId: e.target.value })} className="w-full px-2.5 py-2 rounded-lg border border-slate-200 bg-white">{facultyList.map((f) => <option key={f.id} value={f.id}>{f.full_name} ({f.employee_code})</option>)}</select></div>
            <div><label className="font-semibold block mb-1">Academic Year *</label><select value={brForm.academicYearId} onChange={(e) => setBrForm({ ...brForm, academicYearId: e.target.value })} className="w-full px-2.5 py-2 rounded-lg border border-slate-200 bg-white">{(refs.academicYears || []).map((y) => <option key={y.id} value={y.id}>{y.name}</option>)}</select></div>
            <div><label className="font-semibold block mb-1">Branch *</label><select value={brForm.branchId} onChange={(e) => setBrForm({ ...brForm, branchId: e.target.value })} className="w-full px-2.5 py-2 rounded-lg border border-slate-200 bg-white">{(refs.branches || []).map((b) => <option key={b.id} value={b.id}>{b.code} — {b.name}</option>)}</select></div>
            <div><label className="font-semibold block mb-1">Role Title</label><input value={brForm.roleTitle} onChange={(e) => setBrForm({ ...brForm, roleTitle: e.target.value })} className="w-full px-2.5 py-2 rounded-lg border border-slate-200" /></div>
            <button type="submit" className="py-2 rounded-lg bg-blue-600 text-white font-semibold">Assign Branch</button>
          </form>
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
            <table className="w-full text-left">
              <thead className="bg-slate-50 text-slate-500 uppercase text-[10px]"><tr><th className="px-4 py-3">Faculty</th><th className="px-4 py-3">Branch</th><th className="px-4 py-3">Year</th><th className="px-4 py-3">Start Date</th><th className="px-4 py-3">Status</th><th className="px-4 py-3 text-right">Action</th></tr></thead>
              <tbody className="divide-y divide-slate-100">
                {branchAssignments.map((a) => (
                  <tr key={a.id}>
                    <td className="px-4 py-3 font-bold">{a.faculty_name} ({a.employee_code})</td>
                    <td className="px-4 py-3">{a.branch_code} — {a.branch_name}</td>
                    <td className="px-4 py-3">{a.academic_year_name}</td>
                    <td className="px-4 py-3">{String(a.start_date).slice(0, 10)}</td>
                    <td className="px-4 py-3"><span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${a.status === 'ACTIVE' ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>{a.status}</span></td>
                    <td className="px-4 py-3 text-right">
                      {a.status === 'ACTIVE' && (
                        <button type="button" onClick={async () => { await apiClient.post(`/faculty/branch-assignments/${a.id}/end`, {}); loadData(); }} className="px-2.5 py-1 rounded border border-slate-200 text-rose-600 font-semibold">End</button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {(mode === 'subjects' || mode === 'sections') && (
        <div className="space-y-5 text-xs">
          <form onSubmit={handleAssignSubject} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs grid grid-cols-1 sm:grid-cols-6 gap-3 items-end">
            <div><label className="font-semibold block mb-1">Faculty *</label><select value={subForm.facultyId} onChange={(e) => setSubForm({ ...subForm, facultyId: e.target.value })} className="w-full px-2 py-2 rounded-lg border border-slate-200 bg-white">{facultyList.map((f) => <option key={f.id} value={f.id}>{f.full_name}</option>)}</select></div>
            <div><label className="font-semibold block mb-1">Year *</label><select value={subForm.academicYearId} onChange={(e) => setSubForm({ ...subForm, academicYearId: e.target.value })} className="w-full px-2 py-2 rounded-lg border border-slate-200 bg-white">{(refs.academicYears || []).map((y) => <option key={y.id} value={y.id}>{y.name}</option>)}</select></div>
            <div><label className="font-semibold block mb-1">Branch *</label><select value={subForm.branchId} onChange={(e) => setSubForm({ ...subForm, branchId: e.target.value, sectionId: '' })} className="w-full px-2 py-2 rounded-lg border border-slate-200 bg-white">{(refs.branches || []).map((b) => <option key={b.id} value={b.id}>{b.code}</option>)}</select></div>
            <div><label className="font-semibold block mb-1">Section *</label><select required value={subForm.sectionId} onChange={(e) => setSubForm({ ...subForm, sectionId: e.target.value })} className="w-full px-2 py-2 rounded-lg border border-slate-200 bg-white"><option value="">Select Section</option>{filteredSections.map((s) => <option key={s.id} value={s.id}>{s.code} ({s.name})</option>)}</select></div>
            <div><label className="font-semibold block mb-1">Subject *</label><select required value={subForm.subjectId} onChange={(e) => setSubForm({ ...subForm, subjectId: e.target.value })} className="w-full px-2 py-2 rounded-lg border border-slate-200 bg-white"><option value="">Select Subject</option>{(refs.subjects || []).map((sub) => <option key={sub.id} value={sub.id}>{sub.code} — {sub.name}</option>)}</select></div>
            <button type="submit" className="py-2 rounded-lg bg-blue-600 text-white font-semibold">Assign Subject</button>
          </form>
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
            <table className="w-full text-left">
              <thead className="bg-slate-50 text-slate-500 uppercase text-[10px]"><tr><th className="px-4 py-3">Faculty</th><th className="px-4 py-3">Subject</th><th className="px-4 py-3">Section</th><th className="px-4 py-3">Branch / Year</th></tr></thead>
              <tbody className="divide-y divide-slate-100">
                {subjectAssignments.map((s) => (
                  <tr key={s.id}><td className="px-4 py-3 font-bold">{s.faculty_name || 'Unassigned'}</td><td className="px-4 py-3 font-semibold">{s.subject_name} ({s.subject_code})</td><td className="px-4 py-3">{s.section_code}</td><td className="px-4 py-3">{s.branch_code} · {s.academic_year_name}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {mode === 'class-teachers' && (
        <div className="space-y-5 text-xs">
          <form onSubmit={handleAssignClassTeacher} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
            <div><label className="font-semibold block mb-1">Section *</label><select value={ctForm.sectionId} onChange={(e) => setCtForm({ ...ctForm, sectionId: e.target.value })} className="w-full px-2.5 py-2 rounded-lg border border-slate-200 bg-white">{(refs.sections || []).map((s) => <option key={s.id} value={s.id}>{s.code} — {s.name}</option>)}</select></div>
            <div><label className="font-semibold block mb-1">Faculty *</label><select value={ctForm.facultyId} onChange={(e) => setCtForm({ ...ctForm, facultyId: e.target.value })} className="w-full px-2.5 py-2 rounded-lg border border-slate-200 bg-white">{facultyList.map((f) => <option key={f.id} value={f.id}>{f.full_name} ({f.employee_code})</option>)}</select></div>
            <div><label className="font-semibold block mb-1">Role Type</label><select value={ctForm.assignmentType} onChange={(e) => setCtForm({ ...ctForm, assignmentType: e.target.value })} className="w-full px-2.5 py-2 rounded-lg border border-slate-200 bg-white"><option value="CLASS_TEACHER">Class Teacher</option><option value="ASSISTANT_TEACHER">Assistant Class Teacher</option><option value="SECTION_COORDINATOR">Section Coordinator</option></select></div>
            <button type="submit" className="py-2 rounded-lg bg-blue-600 text-white font-semibold">Assign Class Teacher</button>
          </form>
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
            <table className="w-full text-left">
              <thead className="bg-slate-50 text-slate-500 uppercase text-[10px]"><tr><th className="px-4 py-3">Section</th><th className="px-4 py-3">Faculty</th><th className="px-4 py-3">Role</th><th className="px-4 py-3">From</th><th className="px-4 py-3">Status</th></tr></thead>
              <tbody className="divide-y divide-slate-100">
                {classTeachers.map((c) => (
                  <tr key={c.id}><td className="px-4 py-3 font-bold">{c.section_code} ({c.branch_code})</td><td className="px-4 py-3">{c.faculty_name} ({c.employee_code})</td><td className="px-4 py-3">{c.assignment_type}</td><td className="px-4 py-3">{String(c.effective_from).slice(0, 10)}</td><td className="px-4 py-3"><span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${c.status === 'ACTIVE' ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>{c.status}</span></td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {mode === 'workload' && (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs text-xs">
          <table className="w-full text-left">
            <thead className="bg-slate-50 text-slate-500 uppercase text-[10px]"><tr><th className="px-4 py-3">Faculty</th><th className="px-4 py-3">Department</th><th className="px-4 py-3">Subjects / Sections</th><th className="px-4 py-3">Weekly Periods</th><th className="px-4 py-3">Remaining Cap</th><th className="px-4 py-3">Alerts & Conflicts</th></tr></thead>
            <tbody className="divide-y divide-slate-100">
              {workload.map((w) => (
                <tr key={w.id}>
                  <td className="px-4 py-3 font-bold">{w.full_name} ({w.employee_code})</td>
                  <td className="px-4 py-3">{w.department_name || '—'}</td>
                  <td className="px-4 py-3">{w.assigned_subjects_count} sub · {w.assigned_sections_count} sec</td>
                  <td className="px-4 py-3 font-bold">{w.unique_slot_count} / {w.max_weekly_periods}</td>
                  <td className="px-4 py-3 font-semibold text-emerald-700">{w.remaining_weekly_capacity}</td>
                  <td className="px-4 py-3">
                    {w.warnings?.length ? (
                      <div className="flex flex-wrap gap-1">{w.warnings.map((warn) => <span key={warn} className="px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200 text-[10px] font-bold inline-flex items-center gap-1"><AlertTriangle className="w-3 h-3" /> {warn}</span>)}</div>
                    ) : <span className="text-emerald-700 font-semibold">Balanced</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {mode === 'timetable' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <select value={selectedFacultyId} onChange={(e) => setSelectedFacultyId(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-200 bg-white font-semibold">
              {facultyList.map((f) => <option key={f.id} value={f.id}>{f.employee_code} — {f.full_name}</option>)}
            </select>
            <button type="button" onClick={() => window.print()} className="px-3.5 py-2 rounded-lg border border-slate-200 font-semibold">Print View</button>
          </div>
          <div className="space-y-2">
            {timetable.map((t) => (
              <div key={t.id} className="p-3 rounded-xl bg-slate-50 border border-slate-100 flex justify-between">
                <span>Day {t.day_of_week} · Period {t.period_number} ({String(t.start_time).slice(0, 5)}–{String(t.end_time).slice(0, 5)})</span>
                <strong>{t.subject_name} · {t.section_code} ({t.branch_code})</strong>
              </div>
            ))}
            {!timetable.length && <p className="text-slate-400">No timetable periods assigned to this faculty member yet.</p>}
          </div>
        </div>
      )}
    </div>
  );
};

export default FacultyAssignmentsWorkloadPage;
