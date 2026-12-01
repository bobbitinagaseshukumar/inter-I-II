import React, { useEffect, useState, useCallback } from 'react';
import {
  Settings,
  UserCheck,
  Users,
  BookOpen,
  Building,
  BarChart3,
  CheckSquare,
  Calendar,
  Plus,
  Trash2,
  ArrowRightLeft,
  Save,
} from 'lucide-react';
import { apiClient } from '../../../api/client';
import { ChairmanHeader, ToastBanner, ExportCsvButton } from '../ChairmanShared';
import { AcademicYearSelect, UtilizationBar, ReasonActionModal } from './BranchShared';

export default function BranchConfigWorkspacePage({ mode = 'configuration' }) {
  const [notice, setNotice] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refs, setRefs] = useState({ academicYears: [], faculty: [], subjects: [], studyYears: [], classrooms: [] });
  const [branches, setBranches] = useState([]);
  const [academicYearId, setAcademicYearId] = useState('');
  const [selectedBranchId, setSelectedBranchId] = useState('');
  const [rows, setRows] = useState([]);

  // Configuration form
  const [cfgForm, setCfgForm] = useState({
    isAvailable: true,
    isAdmissionOpen: true,
    totalCapacity: 120,
    admissionCapacity: 120,
    reservedCapacity: 0,
    minTargetEnrollment: 0,
    courseDuration: '2 Years',
    minAttendancePercentage: 75,
    examPattern: 'Board Annual + Internal Assessments',
    academicInstructions: '',
    reason: '',
  });

  // Coordinator form
  const [coordForm, setCoordForm] = useState({
    branchId: '',
    facultyId: '',
    roleTitle: 'Head of Department / Coordinator',
    reason: '',
  });

  // Faculty form
  const [facForm, setFacForm] = useState({
    branchId: '',
    facultyId: '',
    sectionId: '',
    subjectId: '',
    isClassTeacher: false,
    assignmentRole: 'subject_faculty',
    remarks: '',
  });

  // Subject form
  const [subForm, setSubForm] = useState({
    branchId: '',
    subjectId: '',
    newCode: '',
    newName: '',
    subjectType: 'core',
    credits: 4,
    weeklyHours: 5,
    isNewMode: false,
  });

  // Section form & Transfer form
  const [secForm, setSecForm] = useState({
    branchId: '',
    sectionName: '',
    capacity: 60,
    yearId: 1,
    classTeacherId: '',
  });
  const [transferForm, setTransferForm] = useState({
    branchId: '',
    sourceSectionId: '',
    targetSectionId: '',
    reason: 'Section capacity rebalancing',
  });

  // Capacity Edit modal
  const [capTarget, setCapTarget] = useState(null);
  const [capOverrideErr, setCapOverrideErr] = useState(null);
  const [capValue, setCapValue] = useState(120);
  const [capAdmValue, setCapAdmValue] = useState(120);

  const loadRefsAndBranches = useCallback(async () => {
    try {
      const [rRes, bRes] = await Promise.all([
        apiClient.get('/branches/reference-options'),
        apiClient.get('/branches/manage', { params: { limit: 100 } }),
      ]);
      const rData = rRes.data?.data || {};
      const brList = bRes.data?.data?.branches || [];
      setRefs({
        academicYears: rData.academicYears || [],
        faculty: rData.faculty || [],
        subjects: rData.subjects || [],
        studyYears: rData.studyYears || [],
        classrooms: rData.classrooms || [],
      });
      setBranches(brList);
      if (!academicYearId && rData.academicYears?.length) {
        const cur = rData.academicYears.find((y) => y.is_current) || rData.academicYears[0];
        setAcademicYearId(String(cur.id));
      }
      if (!selectedBranchId && brList.length) {
        const bid = String(brList[0].id);
        setSelectedBranchId(bid);
        setCoordForm((p) => ({ ...p, branchId: bid }));
        setFacForm((p) => ({ ...p, branchId: bid }));
        setSubForm((p) => ({ ...p, branchId: bid }));
        setSecForm((p) => ({ ...p, branchId: bid }));
        setTransferForm((p) => ({ ...p, branchId: bid }));
      }
    } catch {
      setNotice({ type: 'error', message: 'Failed to load reference catalogs' });
    }
  }, [academicYearId, selectedBranchId]);

  const loadWorkspaceData = useCallback(async () => {
    setLoading(true);
    const params = {
      ...(academicYearId ? { academicYearId } : {}),
      ...(selectedBranchId && ['configuration'].includes(mode) ? { branchId: selectedBranchId } : {}),
    };
    try {
      let res;
      if (mode === 'configuration' || mode === 'year-mapping') {
        res = await apiClient.get('/branches/year-configurations', { params });
        const list = res.data?.data || [];
        setRows(list);
        if (mode === 'configuration' && list.length > 0) {
          const first = list[0];
          setCfgForm({
            isAvailable: first.is_available !== false,
            isAdmissionOpen: first.is_admission_open !== false,
            totalCapacity: first.total_capacity,
            admissionCapacity: first.admission_capacity,
            reservedCapacity: first.reserved_capacity || 0,
            minTargetEnrollment: first.min_target_enrollment || 0,
            courseDuration: first.course_duration || '2 Years',
            minAttendancePercentage: first.min_attendance_percentage ?? 75,
            examPattern: first.exam_pattern || 'Board Annual + Internal Assessments',
            academicInstructions: first.academic_instructions || '',
            reason: '',
          });
        }
      } else if (mode === 'coordinators') {
        res = await apiClient.get('/branches/coordinators', { params });
        setRows(res.data?.data || []);
      } else if (mode === 'faculty') {
        res = await apiClient.get('/branches/faculty', { params });
        setRows(res.data?.data || []);
      } else if (mode === 'subjects') {
        res = await apiClient.get('/branches/subjects', { params });
        setRows(res.data?.data || []);
      } else if (mode === 'sections') {
        res = await apiClient.get('/branches/sections', { params });
        setRows(res.data?.data || []);
      } else if (mode === 'capacity') {
        res = await apiClient.get('/branches/manage', { params: { ...(academicYearId ? { academicYearId } : {}), limit: 100 } });
        setRows(res.data?.data?.branches || []);
      } else if (mode === 'admissions') {
        res = await apiClient.get('/branches/admissions', { params });
        setRows(res.data?.data?.branches || []);
      }
    } catch (err) {
      setNotice({ type: 'error', message: err.response?.data?.message || 'Failed to load workspace data' });
    } finally {
      setLoading(false);
    }
  }, [mode, academicYearId, selectedBranchId]);

  useEffect(() => {
    loadRefsAndBranches();
  }, [loadRefsAndBranches]);

  useEffect(() => {
    loadWorkspaceData();
  }, [loadWorkspaceData]);

  const handleSaveConfig = async (e) => {
    e.preventDefault();
    const targetBranch = selectedBranchId || branches[0]?.id;
    const targetYear = academicYearId || refs.academicYears[0]?.id;
    if (!targetBranch || !targetYear) return;
    try {
      await apiClient.put(`/branches/${targetBranch}/year-configurations`, {
        ...cfgForm,
        academicYearId: Number(targetYear),
      });
      setNotice({ type: 'success', message: 'Branch year configuration saved & synced cleanly' });
      loadWorkspaceData();
    } catch (err) {
      setNotice({ type: 'error', message: err.response?.data?.message || 'Save failed' });
    }
  };

  const handleAssignCoordinator = async (e) => {
    e.preventDefault();
    const bid = coordForm.branchId || selectedBranchId;
    if (!bid || !coordForm.facultyId) return;
    try {
      await apiClient.post(`/branches/${bid}/coordinators`, {
        academicYearId: academicYearId || null,
        facultyId: coordForm.facultyId,
        roleTitle: coordForm.roleTitle,
        reason: coordForm.reason || 'Coordinator updated via Chairman portal',
      });
      setNotice({ type: 'success', message: 'Branch coordinator assigned & previous history preserved' });
      setCoordForm((p) => ({ ...p, facultyId: '', reason: '' }));
      loadWorkspaceData();
    } catch (err) {
      setNotice({ type: 'error', message: err.response?.data?.message || 'Assignment failed' });
    }
  };

  const handleEndCoordinator = async (assignmentId) => {
    try {
      await apiClient.patch(`/branches/coordinators/${assignmentId}/end`, { reason: 'Ended by Chairman' });
      setNotice({ type: 'success', message: 'Coordinator assignment ended' });
      loadWorkspaceData();
    } catch (err) {
      setNotice({ type: 'error', message: err.response?.data?.message || 'Failed to end coordinator' });
    }
  };

  const handleAssignFaculty = async (e) => {
    e.preventDefault();
    const bid = facForm.branchId || selectedBranchId;
    const yid = academicYearId || refs.academicYears[0]?.id;
    if (!bid || !yid || !facForm.facultyId) return;
    try {
      await apiClient.post(`/branches/${bid}/faculty`, {
        academicYearId: Number(yid),
        facultyId: facForm.facultyId,
        sectionId: facForm.sectionId || null,
        subjectId: facForm.subjectId || null,
        isClassTeacher: facForm.isClassTeacher,
        assignmentRole: facForm.assignmentRole,
        remarks: facForm.remarks,
      });
      setNotice({ type: 'success', message: 'Faculty assigned to branch cleanly' });
      setFacForm((p) => ({ ...p, facultyId: '', remarks: '' }));
      loadWorkspaceData();
    } catch (err) {
      setNotice({ type: 'error', message: err.response?.data?.message || 'Faculty assignment failed' });
    }
  };

  const handleEndFaculty = async (assignmentId) => {
    try {
      await apiClient.patch(`/branches/faculty/${assignmentId}/end`, { reason: 'Ended from faculty workspace' });
      setNotice({ type: 'success', message: 'Faculty assignment ended' });
      loadWorkspaceData();
    } catch (err) {
      setNotice({ type: 'error', message: err.response?.data?.message || 'Failed to end assignment' });
    }
  };

  const handleAssignSubject = async (e) => {
    e.preventDefault();
    const bid = subForm.branchId || selectedBranchId;
    const yid = academicYearId || refs.academicYears[0]?.id;
    if (!bid || !yid) return;
    try {
      await apiClient.post(`/branches/${bid}/subjects`, {
        academicYearId: Number(yid),
        subjectId: subForm.isNewMode ? null : Number(subForm.subjectId),
        newSubject: subForm.isNewMode
          ? { code: subForm.newCode, name: subForm.newName, credits: Number(subForm.credits), weeklyHours: Number(subForm.weeklyHours) }
          : undefined,
        subjectType: subForm.subjectType,
        credits: Number(subForm.credits),
        weeklyHours: Number(subForm.weeklyHours),
      });
      setNotice({ type: 'success', message: 'Subject mapped to branch' });
      setSubForm((p) => ({ ...p, subjectId: '', newCode: '', newName: '' }));
      loadWorkspaceData();
    } catch (err) {
      setNotice({ type: 'error', message: err.response?.data?.message || 'Subject mapping failed' });
    }
  };

  const handleRemoveSubject = async (mappingId) => {
    try {
      await apiClient.delete(`/branches/subjects/${mappingId}`);
      setNotice({ type: 'success', message: 'Subject removed from branch curriculum' });
      loadWorkspaceData();
    } catch (err) {
      setNotice({ type: 'error', message: err.response?.data?.message || 'Remove failed' });
    }
  };

  const handleCreateSection = async (e) => {
    e.preventDefault();
    const bid = secForm.branchId || selectedBranchId;
    const yid = academicYearId || refs.academicYears[0]?.id;
    if (!bid || !yid || !secForm.sectionName.trim()) return;
    try {
      await apiClient.post(`/branches/${bid}/sections`, {
        academicYearId: Number(yid),
        sectionName: secForm.sectionName.trim(),
        capacity: Number(secForm.capacity),
        yearId: Number(secForm.yearId),
        classTeacherId: secForm.classTeacherId || null,
      });
      setNotice({ type: 'success', message: 'Branch section created & synchronized' });
      setSecForm((p) => ({ ...p, sectionName: '' }));
      loadWorkspaceData();
    } catch (err) {
      setNotice({ type: 'error', message: err.response?.data?.message || 'Section creation failed' });
    }
  };

  const handleTransferStudents = async (e) => {
    e.preventDefault();
    const bid = transferForm.branchId || selectedBranchId;
    const yid = academicYearId || refs.academicYears[0]?.id;
    if (!bid || !yid || !transferForm.sourceSectionId || !transferForm.targetSectionId) return;
    try {
      const res = await apiClient.post(`/branches/${bid}/sections/transfer-students`, {
        academicYearId: Number(yid),
        sourceSectionId: Number(transferForm.sourceSectionId),
        targetSectionId: Number(transferForm.targetSectionId),
        reason: transferForm.reason,
      });
      setNotice({
        type: 'success',
        message: `Transferred ${res.data?.data?.movedCount || 0} student enrollments cleanly`,
      });
      loadWorkspaceData();
    } catch (err) {
      setNotice({ type: 'error', message: err.response?.data?.message || 'Transfer failed' });
    }
  };

  const handleCapacityConfirm = async ({ reason, overrideChecked }) => {
    if (!capTarget) return;
    try {
      await apiClient.post(`/branches/${capTarget.id}/capacity`, {
        academicYearId: academicYearId || null,
        newCapacity: Number(capValue),
        admissionCapacity: Number(capAdmValue),
        overrideBelowEnrollment: Boolean(overrideChecked || capOverrideErr),
        reason,
      });
      setNotice({ type: 'success', message: `Capacity for ${capTarget.code} updated & logged` });
      setCapTarget(null);
      setCapOverrideErr(null);
      loadWorkspaceData();
    } catch (err) {
      if (err.response?.data?.code === 'CAPACITY_BELOW_ENROLLMENT') {
        setCapOverrideErr(err.response?.data?.message);
      } else {
        setNotice({ type: 'error', message: err.response?.data?.message || 'Capacity update failed' });
      }
    }
  };

  const handleToggleAdmission = async (row, nextOpen) => {
    const yid = academicYearId || refs.academicYears[0]?.id;
    if (!yid) return;
    try {
      await apiClient.post(`/branches/${row.branch_id}/admissions/toggle`, {
        academicYearId: Number(yid),
        isAdmissionOpen: nextOpen,
        admissionCapacity: row.admission_capacity,
      });
      setNotice({ type: 'success', message: `${row.code} admissions ${nextOpen ? 'opened' : 'closed'}` });
      loadWorkspaceData();
    } catch (err) {
      setNotice({ type: 'error', message: err.response?.data?.message || 'Admission toggle failed' });
    }
  };

  const titles = {
    configuration: { title: 'Branch Configuration', sub: 'Configure year-wise rules, attendance thresholds, exam patterns, and seat quotas per branch.', icon: Settings },
    coordinators: { title: 'Branch Coordinators', sub: 'Assign Head of Department / Coordinators with full historical assignment tracking.', icon: UserCheck },
    faculty: { title: 'Branch Faculty Assignments', sub: 'Allocate lecturers and class teachers across branches, sections, and subjects.', icon: Users },
    subjects: { title: 'Branch Subjects & Curriculum', sub: 'Map master subjects across branches or define new subjects without duplication.', icon: BookOpen },
    sections: { title: 'Branch Sections & Classroom Transfers', sub: 'Create classroom sections and transfer enrolled students safely between sections.', icon: Building },
    capacity: { title: 'Branch Capacity Management', sub: 'Monitor utilization and update seat limits with mandatory reasons & below-enrollment safeguards.', icon: BarChart3 },
    admissions: { title: 'Branch Admission Availability', sub: 'Open or close admissions per branch and monitor live applicant & waitlist demand.', icon: CheckSquare },
    'year-mapping': { title: 'Academic Year Branch Mapping', sub: 'Inspect and control branch availability and quotas across all academic years.', icon: Calendar },
  };
  const meta = titles[mode] || titles.configuration;

  return (
    <div className="space-y-6">
      <ChairmanHeader
        eyebrow="Branch Operations Workspace"
        title={meta.title}
        subtitle={meta.sub}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {mode === 'configuration' && (
              <select
                value={selectedBranchId}
                onChange={(e) => setSelectedBranchId(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold"
              >
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>{b.code} — {b.name}</option>
                ))}
              </select>
            )}
            <AcademicYearSelect years={refs.academicYears} value={academicYearId} onChange={setAcademicYearId} />
            <ExportCsvButton rows={rows} filename={`branch-${mode}`} />
          </div>
        }
      />

      <ToastBanner notice={notice} onClear={() => setNotice(null)} />

      {/* CONFIGURATION */}
      {mode === 'configuration' && (
        <form onSubmit={handleSaveConfig} className="bg-white rounded-2xl border border-slate-200 p-6 grid grid-cols-1 md:grid-cols-2 gap-4 shadow-2xs">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Total Seat Capacity</label>
            <input
              type="number"
              value={cfgForm.totalCapacity}
              onChange={(e) => setCfgForm({ ...cfgForm, totalCapacity: Number(e.target.value) })}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Admission Seat Capacity</label>
            <input
              type="number"
              value={cfgForm.admissionCapacity}
              onChange={(e) => setCfgForm({ ...cfgForm, admissionCapacity: Number(e.target.value) })}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Reserved / Management Quota</label>
            <input
              type="number"
              value={cfgForm.reservedCapacity}
              onChange={(e) => setCfgForm({ ...cfgForm, reservedCapacity: Number(e.target.value) })}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Course Duration</label>
            <input
              value={cfgForm.courseDuration}
              onChange={(e) => setCfgForm({ ...cfgForm, courseDuration: e.target.value })}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Minimum Attendance (%)</label>
            <input
              type="number"
              value={cfgForm.minAttendancePercentage}
              onChange={(e) => setCfgForm({ ...cfgForm, minAttendancePercentage: Number(e.target.value) })}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Examination Pattern</label>
            <input
              value={cfgForm.examPattern}
              onChange={(e) => setCfgForm({ ...cfgForm, examPattern: e.target.value })}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
            />
          </div>
          <div className="md:col-span-2">
            <label className="block text-xs font-semibold text-slate-700 mb-1">Academic Instructions</label>
            <textarea
              rows={3}
              value={cfgForm.academicInstructions}
              onChange={(e) => setCfgForm({ ...cfgForm, academicInstructions: e.target.value })}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
            />
          </div>
          <div className="flex items-center gap-6">
            <label className="flex items-center gap-2 text-xs font-semibold">
              <input type="checkbox" checked={cfgForm.isAvailable} onChange={(e) => setCfgForm({ ...cfgForm, isAvailable: e.target.checked })} />
              Available in Selected Academic Year
            </label>
            <label className="flex items-center gap-2 text-xs font-semibold">
              <input type="checkbox" checked={cfgForm.isAdmissionOpen} onChange={(e) => setCfgForm({ ...cfgForm, isAdmissionOpen: e.target.checked })} />
              Admissions Open
            </label>
          </div>
          <div className="flex justify-end">
            <button type="submit" className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-blue-600 text-white text-xs font-semibold">
              <Save className="w-3.5 h-3.5" /> Save Configuration
            </button>
          </div>
        </form>
      )}

      {/* COORDINATORS */}
      {mode === 'coordinators' && (
        <div className="space-y-6">
          <form onSubmit={handleAssignCoordinator} className="bg-white rounded-2xl border border-slate-200 p-5 grid grid-cols-1 md:grid-cols-4 gap-3">
            <select value={coordForm.branchId} onChange={(e) => setCoordForm({ ...coordForm, branchId: e.target.value })} className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold">
              {branches.map((b) => <option key={b.id} value={b.id}>{b.code} — {b.name}</option>)}
            </select>
            <select value={coordForm.facultyId} onChange={(e) => setCoordForm({ ...coordForm, facultyId: e.target.value })} className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold">
              <option value="">-- Select Faculty --</option>
              {refs.faculty.filter((f) => f.is_active !== false).map((f) => <option key={f.id} value={f.id}>{f.full_name} ({f.employee_code || 'Fac'})</option>)}
            </select>
            <input value={coordForm.reason} onChange={(e) => setCoordForm({ ...coordForm, reason: e.target.value })} placeholder="Assignment / Change reason..." className="rounded-xl border border-slate-200 px-3 py-2 text-xs" />
            <button type="submit" className="rounded-xl bg-blue-600 text-white text-xs font-semibold py-2">Assign / Replace Coordinator</button>
          </form>

          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase text-slate-500">
                  <th className="py-3 px-4">Branch</th>
                  <th className="py-3 px-4">Coordinator</th>
                  <th className="py-3 px-4">Role / Tenure</th>
                  <th className="py-3 px-4">Reason</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((r) => (
                  <tr key={r.id}>
                    <td className="py-3 px-4 font-bold text-blue-700">{r.branch_code}</td>
                    <td className="py-3 px-4 font-semibold text-slate-900">{r.faculty_name}</td>
                    <td className="py-3 px-4">{r.role_title} • {String(r.assigned_from).slice(0, 10)}</td>
                    <td className="py-3 px-4 text-slate-500">{r.assignment_reason || '—'}</td>
                    <td className="py-3 px-4">{r.is_active ? <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-bold text-[10px]">ACTIVE</span> : <span className="text-slate-400">Ended</span>}</td>
                    <td className="py-3 px-4 text-right">
                      {r.is_active && (
                        <button type="button" onClick={() => handleEndCoordinator(r.id)} className="text-rose-600 hover:underline font-semibold">End Role</button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* FACULTY */}
      {mode === 'faculty' && (
        <div className="space-y-6">
          <form onSubmit={handleAssignFaculty} className="bg-white rounded-2xl border border-slate-200 p-5 grid grid-cols-1 md:grid-cols-5 gap-3">
            <select value={facForm.branchId} onChange={(e) => setFacForm({ ...facForm, branchId: e.target.value })} className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold">
              {branches.map((b) => <option key={b.id} value={b.id}>{b.code} — {b.name}</option>)}
            </select>
            <select value={facForm.facultyId} onChange={(e) => setFacForm({ ...facForm, facultyId: e.target.value })} className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold">
              <option value="">-- Select Faculty --</option>
              {refs.faculty.filter((f) => f.is_active !== false).map((f) => <option key={f.id} value={f.id}>{f.full_name}</option>)}
            </select>
            <select value={facForm.subjectId} onChange={(e) => setFacForm({ ...facForm, subjectId: e.target.value })} className="rounded-xl border border-slate-200 px-3 py-2 text-xs">
              <option value="">-- Optional Subject --</option>
              {refs.subjects.map((s) => <option key={s.id} value={s.id}>{s.code} — {s.name}</option>)}
            </select>
            <label className="flex items-center gap-2 text-xs font-semibold px-2">
              <input type="checkbox" checked={facForm.isClassTeacher} onChange={(e) => setFacForm({ ...facForm, isClassTeacher: e.target.checked })} />
              Class Teacher
            </label>
            <button type="submit" className="rounded-xl bg-blue-600 text-white text-xs font-semibold py-2">Assign Faculty</button>
          </form>

          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase text-slate-500">
                  <th className="py-3 px-4">Branch</th>
                  <th className="py-3 px-4">Faculty</th>
                  <th className="py-3 px-4">Subject / Section</th>
                  <th className="py-3 px-4">Role</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((r) => (
                  <tr key={r.id}>
                    <td className="py-3 px-4 font-bold text-blue-700">{r.branch_code}</td>
                    <td className="py-3 px-4 font-semibold text-slate-900">{r.faculty_name}</td>
                    <td className="py-3 px-4">{r.subject_name || 'General'} • {r.section_name || 'All Sections'}</td>
                    <td className="py-3 px-4">{r.assignment_role} {r.is_class_teacher ? '(CT)' : ''}</td>
                    <td className="py-3 px-4 uppercase font-bold text-[10px]">{r.status}</td>
                    <td className="py-3 px-4 text-right">
                      {r.status === 'active' && (
                        <button type="button" onClick={() => handleEndFaculty(r.id)} className="text-rose-600 hover:underline font-semibold">End</button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* SUBJECTS */}
      {mode === 'subjects' && (
        <div className="space-y-6">
          <form onSubmit={handleAssignSubject} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-700">Map Subject to Branch Curriculum</span>
              <button type="button" onClick={() => setSubForm((p) => ({ ...p, isNewMode: !p.isNewMode }))} className="text-xs font-semibold text-blue-600 underline">
                {subForm.isNewMode ? 'Select Existing Subject Instead' : '+ Create New Master Subject'}
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
              <select value={subForm.branchId} onChange={(e) => setSubForm({ ...subForm, branchId: e.target.value })} className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold">
                {branches.map((b) => <option key={b.id} value={b.id}>{b.code} — {b.name}</option>)}
              </select>
              {!subForm.isNewMode ? (
                <select value={subForm.subjectId} onChange={(e) => setSubForm({ ...subForm, subjectId: e.target.value })} className="md:col-span-2 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold">
                  <option value="">-- Choose Subject --</option>
                  {refs.subjects.map((s) => <option key={s.id} value={s.id}>{s.code} — {s.name}</option>)}
                </select>
              ) : (
                <>
                  <input value={subForm.newCode} onChange={(e) => setSubForm({ ...subForm, newCode: e.target.value.toUpperCase() })} placeholder="Code (e.g. STAT1)" className="rounded-xl border border-slate-200 px-3 py-2 text-xs" />
                  <input value={subForm.newName} onChange={(e) => setSubForm({ ...subForm, newName: e.target.value })} placeholder="New Subject Name" className="rounded-xl border border-slate-200 px-3 py-2 text-xs" />
                </>
              )}
              <select value={subForm.subjectType} onChange={(e) => setSubForm({ ...subForm, subjectType: e.target.value })} className="rounded-xl border border-slate-200 px-3 py-2 text-xs">
                <option value="core">Core</option>
                <option value="elective">Elective</option>
                <option value="lab">Lab / Practical</option>
                <option value="competitive">Competitive Prep</option>
              </select>
              <button type="submit" className="rounded-xl bg-blue-600 text-white text-xs font-semibold py-2">Map Subject</button>
            </div>
          </form>

          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase text-slate-500">
                  <th className="py-3 px-4">Branch</th>
                  <th className="py-3 px-4">Code</th>
                  <th className="py-3 px-4">Subject Name</th>
                  <th className="py-3 px-4">Type</th>
                  <th className="py-3 px-4">Credits / Hours</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((r) => (
                  <tr key={r.id}>
                    <td className="py-3 px-4 font-bold text-blue-700">{r.branch_code}</td>
                    <td className="py-3 px-4 font-mono">{r.subject_code}</td>
                    <td className="py-3 px-4 font-semibold text-slate-900">{r.subject_name}</td>
                    <td className="py-3 px-4 uppercase text-[10px] font-bold">{r.subject_type}</td>
                    <td className="py-3 px-4 tabular-nums">{r.credits} cr • {r.weekly_hours} hrs</td>
                    <td className="py-3 px-4 text-right">
                      <button type="button" onClick={() => handleRemoveSubject(r.id)} className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* SECTIONS + TRANSFER */}
      {mode === 'sections' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <form onSubmit={handleCreateSection} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
              <h4 className="text-xs font-bold uppercase text-slate-500">Create Branch Section</h4>
              <div className="grid grid-cols-2 gap-3">
                <select value={secForm.branchId} onChange={(e) => setSecForm({ ...secForm, branchId: e.target.value })} className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold">
                  {branches.map((b) => <option key={b.id} value={b.id}>{b.code} — {b.name}</option>)}
                </select>
                <input value={secForm.sectionName} onChange={(e) => setSecForm({ ...secForm, sectionName: e.target.value })} placeholder="Section Name (e.g. Section C)" className="rounded-xl border border-slate-200 px-3 py-2 text-xs" />
                <input type="number" value={secForm.capacity} onChange={(e) => setSecForm({ ...secForm, capacity: Number(e.target.value) })} placeholder="Capacity" className="rounded-xl border border-slate-200 px-3 py-2 text-xs" />
                <button type="submit" className="rounded-xl bg-blue-600 text-white text-xs font-semibold py-2"><Plus className="w-3.5 h-3.5 inline mr-1" /> Create Section</button>
              </div>
            </form>

            <form onSubmit={handleTransferStudents} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
              <h4 className="text-xs font-bold uppercase text-slate-500">Safely Transfer Section Students</h4>
              <div className="grid grid-cols-2 gap-3">
                <select value={transferForm.sourceSectionId} onChange={(e) => setTransferForm({ ...transferForm, sourceSectionId: e.target.value })} className="rounded-xl border border-slate-200 px-3 py-2 text-xs">
                  <option value="">-- From Section --</option>
                  {rows.map((s) => <option key={s.id} value={s.section_id}>{s.branch_code} - {s.section_name} ({s.enrolled_count})</option>)}
                </select>
                <select value={transferForm.targetSectionId} onChange={(e) => setTransferForm({ ...transferForm, targetSectionId: e.target.value })} className="rounded-xl border border-slate-200 px-3 py-2 text-xs">
                  <option value="">-- To Section --</option>
                  {rows.map((s) => <option key={s.id} value={s.section_id}>{s.branch_code} - {s.section_name}</option>)}
                </select>
                <input value={transferForm.reason} onChange={(e) => setTransferForm({ ...transferForm, reason: e.target.value })} placeholder="Transfer reason" className="rounded-xl border border-slate-200 px-3 py-2 text-xs" />
                <button type="submit" className="rounded-xl bg-slate-900 text-white text-xs font-semibold py-2"><ArrowRightLeft className="w-3.5 h-3.5 inline mr-1" /> Move Enrollments</button>
              </div>
            </form>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase text-slate-500">
                  <th className="py-3 px-4">Branch</th>
                  <th className="py-3 px-4">Section</th>
                  <th className="py-3 px-4">Class Teacher</th>
                  <th className="py-3 px-4">Occupancy</th>
                  <th className="py-3 px-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((r) => (
                  <tr key={r.id}>
                    <td className="py-3 px-4 font-bold text-blue-700">{r.branch_code}</td>
                    <td className="py-3 px-4 font-semibold text-slate-900">{r.section_name} ({r.section_code})</td>
                    <td className="py-3 px-4">{r.teacher_full_name || r.class_teacher_name || 'Unassigned'}</td>
                    <td className="py-3 px-4 w-56"><UtilizationBar enrolled={r.enrolled_count} capacity={r.capacity} /></td>
                    <td className="py-3 px-4 uppercase font-bold text-[10px]">{r.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* CAPACITY */}
      {mode === 'capacity' && (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase text-slate-500">
                <th className="py-3 px-4">Branch</th>
                <th className="py-3 px-4">Total Capacity</th>
                <th className="py-3 px-4">Admission Quota</th>
                <th className="py-3 px-4">Enrolled & Fill Rate</th>
                <th className="py-3 px-4 text-right">Adjust Capacity</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((b) => (
                <tr key={b.id}>
                  <td className="py-3 px-4 font-bold text-slate-900">{b.code} — {b.name}</td>
                  <td className="py-3 px-4 font-bold tabular-nums">{b.total_capacity} seats</td>
                  <td className="py-3 px-4 tabular-nums">{b.admission_capacity} seats</td>
                  <td className="py-3 px-4 w-64"><UtilizationBar enrolled={b.enrolled_count} capacity={b.total_capacity} /></td>
                  <td className="py-3 px-4 text-right">
                    <button
                      type="button"
                      onClick={() => {
                        setCapTarget(b);
                        setCapValue(b.total_capacity);
                        setCapAdmValue(b.admission_capacity);
                        setCapOverrideErr(null);
                      }}
                      className="px-3 py-1.5 rounded-xl bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700"
                    >
                      Modify Seats
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* ADMISSIONS AVAILABILITY */}
      {mode === 'admissions' && (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase text-slate-500">
                <th className="py-3 px-4">Branch</th>
                <th className="py-3 px-4">Admission Quota</th>
                <th className="py-3 px-4">Enrolled / Remaining</th>
                <th className="py-3 px-4">Applicants (Waitlist)</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Control</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((r) => (
                <tr key={r.branch_id}>
                  <td className="py-3 px-4 font-bold text-slate-900">{r.code} — {r.name}</td>
                  <td className="py-3 px-4 tabular-nums font-semibold">{r.admission_capacity}</td>
                  <td className="py-3 px-4 tabular-nums">{r.enrolled_count} enrolled • {r.remaining_seats} left</td>
                  <td className="py-3 px-4 tabular-nums">{r.applicants_count} ({r.waitlist_count} waitlisted)</td>
                  <td className="py-3 px-4">
                    <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${r.is_admission_open ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'}`}>
                      {r.is_admission_open ? 'OPEN' : 'CLOSED'}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-right">
                    <button
                      type="button"
                      onClick={() => handleToggleAdmission(r, !r.is_admission_open)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-semibold text-white ${r.is_admission_open ? 'bg-rose-600 hover:bg-rose-700' : 'bg-emerald-600 hover:bg-emerald-700'}`}
                    >
                      {r.is_admission_open ? 'Close Admissions' : 'Open Admissions'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* YEAR MAPPING */}
      {mode === 'year-mapping' && (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase text-slate-500">
                <th className="py-3 px-4">Academic Year</th>
                <th className="py-3 px-4">Branch</th>
                <th className="py-3 px-4">Available</th>
                <th className="py-3 px-4">Admissions Open</th>
                <th className="py-3 px-4">Total Capacity</th>
                <th className="py-3 px-4">Enrolled</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading && rows.length === 0 ? (
                <tr><td colSpan={6} className="py-8 text-center text-slate-400">Loading academic year branch matrix...</td></tr>
              ) : (
                rows.map((r) => (
                  <tr key={r.id}>
                    <td className="py-3 px-4 font-semibold">{r.academic_year_name}</td>
                    <td className="py-3 px-4 font-bold text-blue-700">{r.branch_code} — {r.branch_name}</td>
                    <td className="py-3 px-4">{r.is_available ? 'Yes' : 'Disabled'}</td>
                    <td className="py-3 px-4">{r.is_admission_open ? 'Open' : 'Closed'}</td>
                    <td className="py-3 px-4 tabular-nums font-bold">{r.total_capacity}</td>
                    <td className="py-3 px-4 tabular-nums">{r.enrolled_count}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Capacity Adjust Modal */}
      {capTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-5 w-full max-w-md space-y-4">
            <h3 className="text-sm font-bold text-slate-900">Adjust Capacity — {capTarget.code}</h3>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Total Capacity</label>
                <input type="number" value={capValue} onChange={(e) => setCapValue(Number(e.target.value))} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Admission Quota</label>
                <input type="number" value={capAdmValue} onChange={(e) => setCapAdmValue(Number(e.target.value))} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs" />
              </div>
            </div>
            <ReasonActionModal
              open
              title={`Confirm Seat Capacity Change (${capTarget.code})`}
              description={`Current enrolled students: ${capTarget.enrolled_count}. Requested capacity: ${capValue}.`}
              extraWarning={capOverrideErr}
              showOverrideCheckbox={Boolean(capOverrideErr)}
              confirmTone="primary"
              confirmLabel="Save Capacity Update"
              onClose={() => setCapTarget(null)}
              onConfirm={handleCapacityConfirm}
            />
          </div>
        </div>
      )}
    </div>
  );
}
