import React, { useEffect, useState, useCallback } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import {
  FileText,
  Settings,
  UserCheck,
  Users,
  BookOpen,
  Building,
  BarChart3,
  CheckSquare,
  Calendar,
  GraduationCap,
  Clock,
  Award,
  Wallet,
  TrendingUp,
  Sliders,
  ShieldCheck,
  Save,
  Plus,
} from 'lucide-react';
import { apiClient } from '../../../api/client';
import { ChairmanHeader, ToastBanner, StatTile, ExportCsvButton } from '../ChairmanShared';
import { BranchStatusBadge, UtilizationBar, AcademicYearSelect, ReasonActionModal } from './BranchShared';

const TABS = [
  { id: 'overview', label: '1. Overview & Edit', icon: FileText },
  { id: 'configuration', label: '2. Academic Config', icon: Settings },
  { id: 'coordinators', label: '3. Coordinator', icon: UserCheck },
  { id: 'faculty', label: '4. Assigned Faculty', icon: Users },
  { id: 'subjects', label: '5. Subjects', icon: BookOpen },
  { id: 'sections', label: '6. Sections', icon: Building },
  { id: 'capacity', label: '7. Capacity & History', icon: BarChart3 },
  { id: 'admissions', label: '8. Admissions', icon: CheckSquare },
  { id: 'year-mapping', label: '9. Year Mapping', icon: Calendar },
  { id: 'students', label: '10. Students', icon: GraduationCap },
  { id: 'attendance', label: '11. Attendance', icon: Clock },
  { id: 'examinations', label: '12. Examinations', icon: Award },
  { id: 'fees', label: '13. Fee Overview', icon: Wallet },
  { id: 'comparison', label: '14. Performance Snapshot', icon: TrendingUp },
  { id: 'custom-fields', label: '15. Custom Fields', icon: Sliders },
  { id: 'audit', label: '16. Audit Logs', icon: ShieldCheck },
];

export default function BranchDetailsPage() {
  const { branchId: routeBranchId } = useParams();
  const navigate = useNavigate();

  const [branchesList, setBranchesList] = useState([]);
  const [selectedBranchId, setSelectedBranchId] = useState(routeBranchId || '');
  const [refs, setRefs] = useState({ academicYears: [], faculty: [], subjects: [], studyYears: [] });
  const [academicYearId, setAcademicYearId] = useState('');
  const [activeTab, setActiveTab] = useState('overview');
  const [notice, setNotice] = useState(null);

  const [overviewData, setOverviewData] = useState(null);
  const [tabData, setTabData] = useState(null);
  const [tabLoading, setTabLoading] = useState(false);

  // Forms inside tabs
  const [editForm, setEditForm] = useState({});
  const [yearCfgForm, setYearCfgForm] = useState({});
  const [coordForm, setCoordForm] = useState({ facultyId: '', roleTitle: 'Head of Department / Coordinator', reason: '' });
  const [capForm, setCapForm] = useState({ newCapacity: 120, admissionCapacity: 120, reservedCapacity: 0, reason: '' });
  const [capOverrideModal, setCapOverrideModal] = useState(null);
  const [customValuesForm, setCustomValuesForm] = useState({});
  const [quickSubjectId, setQuickSubjectId] = useState('');
  const [quickSectionName, setQuickSectionName] = useState('');
  const [quickFacultyId, setQuickFacultyId] = useState('');

  useEffect(() => {
    Promise.all([
      apiClient.get('/branches/manage', { params: { includeArchived: 'true', limit: 100 } }),
      apiClient.get('/branches/reference-options'),
    ])
      .then(([bRes, rRes]) => {
        const list = bRes.data?.data?.branches || [];
        setBranchesList(list);
        if (!routeBranchId && list.length > 0) {
          setSelectedBranchId(String(list[0].id));
        } else if (routeBranchId) {
          setSelectedBranchId(String(routeBranchId));
        }
        const rData = rRes.data?.data || {};
        setRefs({
          academicYears: rData.academicYears || [],
          faculty: rData.faculty || [],
          subjects: rData.subjects || [],
          studyYears: rData.studyYears || [],
        });
      })
      .catch(() => setNotice({ type: 'error', message: 'Unable to load branch metadata' }));
  }, [routeBranchId]);

  const loadOverview = useCallback(async () => {
    if (!selectedBranchId) return;
    try {
      const res = await apiClient.get(`/branches/${selectedBranchId}`, {
        params: academicYearId ? { academicYearId } : undefined,
      });
      const d = res.data?.data;
      setOverviewData(d);
      if (d?.branch) {
        setEditForm({
          code: d.branch.code,
          name: d.branch.name,
          displayName: d.branch.display_name || d.branch.name,
          branchCategory: d.branch.branch_category || '',
          durationYears: d.branch.duration_years || 2,
          eligibilityCriteria: d.branch.eligibility_criteria || '',
          description: d.branch.description || '',
          showOnWebsite: d.branch.show_on_website !== false,
          status: d.branch.status || 'ACTIVE',
        });
      }
      if (d?.yearConfig) {
        setYearCfgForm({
          totalCapacity: d.yearConfig.total_capacity,
          admissionCapacity: d.yearConfig.admission_capacity,
          reservedCapacity: d.yearConfig.reserved_capacity || 0,
          minAttendancePercentage: d.yearConfig.min_attendance_percentage || 75,
          examPattern: d.yearConfig.exam_pattern || '',
          academicInstructions: d.yearConfig.academic_instructions || '',
          isAvailable: d.yearConfig.is_available !== false,
          isAdmissionOpen: d.yearConfig.is_admission_open !== false,
        });
        setCapForm({
          newCapacity: d.yearConfig.total_capacity,
          admissionCapacity: d.yearConfig.admission_capacity,
          reservedCapacity: d.yearConfig.reserved_capacity || 0,
          reason: '',
        });
      } else if (d?.branch) {
        setCapForm((p) => ({
          ...p,
          newCapacity: d.branch.seat_capacity || 120,
          admissionCapacity: d.branch.seat_capacity || 120,
        }));
      }
      const cvMap = {};
      (d?.customFields || []).forEach((cf) => {
        cvMap[cf.field_id] = cf.value_text || '';
      });
      setCustomValuesForm(cvMap);
    } catch (err) {
      setNotice({ type: 'error', message: err.response?.data?.message || 'Failed to load branch details' });
    }
  }, [selectedBranchId, academicYearId]);

  const loadActiveTabData = useCallback(async () => {
    if (!selectedBranchId) return;
    const params = academicYearId ? { academicYearId } : undefined;
    setTabLoading(true);
    try {
      let res;
      switch (activeTab) {
        case 'coordinators':
          res = await apiClient.get(`/branches/${selectedBranchId}/coordinators`, { params });
          break;
        case 'faculty':
          res = await apiClient.get(`/branches/${selectedBranchId}/faculty`, { params });
          break;
        case 'subjects':
          res = await apiClient.get(`/branches/${selectedBranchId}/subjects`, { params });
          break;
        case 'sections':
          res = await apiClient.get(`/branches/${selectedBranchId}/sections`, { params });
          break;
        case 'capacity':
          res = await apiClient.get(`/branches/${selectedBranchId}/capacity-history`, { params });
          break;
        case 'year-mapping':
          res = await apiClient.get(`/branches/${selectedBranchId}/year-configurations`);
          break;
        case 'students':
          res = await apiClient.get(`/branches/${selectedBranchId}/students`, { params });
          break;
        case 'attendance':
          res = await apiClient.get(`/branches/${selectedBranchId}/attendance`, { params });
          break;
        case 'examinations':
          res = await apiClient.get(`/branches/${selectedBranchId}/examinations`, { params });
          break;
        case 'fees':
          res = await apiClient.get(`/branches/${selectedBranchId}/fees`, { params });
          break;
        case 'comparison':
          res = await apiClient.get(`/branches/compare`, {
            params: { branchIds: selectedBranchId, ...(params || {}) },
          });
          break;
        case 'audit':
          res = await apiClient.get(`/branches/${selectedBranchId}/audit-logs`);
          break;
        default:
          setTabData(null);
          setTabLoading(false);
          return;
      }
      setTabData(res.data?.data || null);
    } catch (err) {
      setNotice({ type: 'error', message: err.response?.data?.message || `Failed to load ${activeTab} tab` });
    } finally {
      setTabLoading(false);
    }
  }, [selectedBranchId, academicYearId, activeTab]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  useEffect(() => {
    loadActiveTabData();
  }, [loadActiveTabData]);

  const handleSaveBasicEdit = async (e) => {
    e.preventDefault();
    try {
      await apiClient.patch(`/branches/${selectedBranchId}`, editForm);
      setNotice({ type: 'success', message: 'Branch profile updated in PostgreSQL' });
      loadOverview();
    } catch (err) {
      setNotice({ type: 'error', message: err.response?.data?.message || 'Update failed' });
    }
  };

  const handleSaveYearCfg = async (e) => {
    e.preventDefault();
    const targetYear = academicYearId || overviewData?.academicYear?.id;
    if (!targetYear) return;
    try {
      await apiClient.put(`/branches/${selectedBranchId}/year-configurations`, {
        ...yearCfgForm,
        academicYearId: Number(targetYear),
      });
      setNotice({ type: 'success', message: 'Academic year configuration synchronized' });
      loadOverview();
    } catch (err) {
      setNotice({ type: 'error', message: err.response?.data?.message || 'Failed to save year configuration' });
    }
  };

  const handleAssignCoordinator = async (e) => {
    e.preventDefault();
    if (!coordForm.facultyId) return;
    try {
      await apiClient.post(`/branches/${selectedBranchId}/coordinators`, {
        ...coordForm,
        academicYearId: academicYearId || overviewData?.academicYear?.id || null,
      });
      setNotice({ type: 'success', message: 'Branch coordinator updated with history tracking' });
      setCoordForm({ facultyId: '', roleTitle: 'Head of Department / Coordinator', reason: '' });
      loadOverview();
      loadActiveTabData();
    } catch (err) {
      setNotice({ type: 'error', message: err.response?.data?.message || 'Failed to assign coordinator' });
    }
  };

  const submitCapacityChange = async (overrideBelowEnrollment = false, overrideReason = null) => {
    try {
      await apiClient.post(`/branches/${selectedBranchId}/capacity`, {
        academicYearId: academicYearId || overviewData?.academicYear?.id || null,
        newCapacity: Number(capForm.newCapacity),
        admissionCapacity: Number(capForm.admissionCapacity),
        reservedCapacity: Number(capForm.reservedCapacity || 0),
        overrideBelowEnrollment,
        reason: overrideReason || capForm.reason,
      });
      setNotice({ type: 'success', message: 'Seat capacity updated & immutable history recorded' });
      setCapOverrideModal(null);
      setCapForm((p) => ({ ...p, reason: '' }));
      loadOverview();
      loadActiveTabData();
    } catch (err) {
      const code = err.response?.data?.code;
      if (code === 'CAPACITY_BELOW_ENROLLMENT') {
        setCapOverrideModal(err.response?.data?.message);
      } else {
        setNotice({ type: 'error', message: err.response?.data?.message || 'Capacity update failed' });
      }
    }
  };

  const handleToggleAdmissions = async (openState) => {
    const targetYear = academicYearId || overviewData?.academicYear?.id;
    if (!targetYear) return;
    try {
      await apiClient.post(`/branches/${selectedBranchId}/admissions/toggle`, {
        academicYearId: Number(targetYear),
        isAdmissionOpen: openState,
        admissionCapacity: Number(yearCfgForm.admissionCapacity ?? overviewData?.counts?.admission_capacity ?? 120),
      });
      setNotice({ type: 'success', message: openState ? 'Branch admissions opened' : 'Branch admissions closed' });
      loadOverview();
    } catch (err) {
      setNotice({ type: 'error', message: err.response?.data?.message || 'Toggle failed' });
    }
  };

  const handleQuickAddSubject = async (e) => {
    e.preventDefault();
    const targetYear = academicYearId || overviewData?.academicYear?.id;
    if (!quickSubjectId || !targetYear) return;
    try {
      await apiClient.post(`/branches/${selectedBranchId}/subjects`, {
        academicYearId: Number(targetYear),
        subjectId: Number(quickSubjectId),
      });
      setQuickSubjectId('');
      setNotice({ type: 'success', message: 'Subject mapped to branch' });
      loadActiveTabData();
      loadOverview();
    } catch (err) {
      setNotice({ type: 'error', message: err.response?.data?.message || 'Subject mapping failed' });
    }
  };

  const handleQuickAddSection = async (e) => {
    e.preventDefault();
    const targetYear = academicYearId || overviewData?.academicYear?.id;
    if (!quickSectionName.trim() || !targetYear) return;
    try {
      await apiClient.post(`/branches/${selectedBranchId}/sections`, {
        academicYearId: Number(targetYear),
        sectionName: quickSectionName.trim(),
        capacity: 60,
      });
      setQuickSectionName('');
      setNotice({ type: 'success', message: 'Section created under branch' });
      loadActiveTabData();
      loadOverview();
    } catch (err) {
      setNotice({ type: 'error', message: err.response?.data?.message || 'Section creation failed' });
    }
  };

  const handleQuickAssignFaculty = async (e) => {
    e.preventDefault();
    const targetYear = academicYearId || overviewData?.academicYear?.id;
    if (!quickFacultyId || !targetYear) return;
    try {
      await apiClient.post(`/branches/${selectedBranchId}/faculty`, {
        academicYearId: Number(targetYear),
        facultyId: quickFacultyId,
      });
      setQuickFacultyId('');
      setNotice({ type: 'success', message: 'Faculty assigned to branch' });
      loadActiveTabData();
      loadOverview();
    } catch (err) {
      setNotice({ type: 'error', message: err.response?.data?.message || 'Faculty assignment failed' });
    }
  };

  const handleSaveCustomValues = async (e) => {
    e.preventDefault();
    try {
      await apiClient.put(`/branches/${selectedBranchId}/custom-values`, {
        academicYearId: academicYearId || overviewData?.academicYear?.id || null,
        values: customValuesForm,
      });
      setNotice({ type: 'success', message: 'Custom branch field values saved' });
      loadOverview();
    } catch (err) {
      setNotice({ type: 'error', message: err.response?.data?.message || 'Could not save custom fields' });
    }
  };

  const br = overviewData?.branch;

  return (
    <div className="space-y-6">
      <ChairmanHeader
        eyebrow="16-Tab Branch Control Workspace"
        title={br ? `${br.code} — ${br.name}` : 'Branch Details Workspace'}
        subtitle="Inspect and manage every operational, academic, financial, and audit dimension of this branch."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={selectedBranchId}
              onChange={(e) => {
                setSelectedBranchId(e.target.value);
                navigate(`/dashboard/chairman/branches/${e.target.value}`);
              }}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-800"
            >
              {branchesList.map((b) => (
                <option key={b.id} value={b.id}>{b.code} — {b.name}</option>
              ))}
            </select>
            <AcademicYearSelect
              years={refs.academicYears}
              value={academicYearId}
              onChange={setAcademicYearId}
            />
            {br && <BranchStatusBadge status={br.status} />}
          </div>
        }
      />

      <ToastBanner notice={notice} onClear={() => setNotice(null)} />

      {/* 16-Tab Navigation Strip */}
      <div className="bg-white rounded-2xl border border-slate-200 p-2 overflow-x-auto">
        <div className="flex items-center gap-1 min-w-max">
          {TABS.map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition ${
                  active
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Tab Content Container */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-2xs space-y-6">
        {tabLoading && <div className="text-xs text-slate-400">Loading tab data...</div>}

        {/* TAB 1: OVERVIEW & EDIT */}
        {activeTab === 'overview' && overviewData && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <StatTile label="Enrolled Students" value={overviewData.counts.enrolled_students_count} tone="blue" />
              <StatTile label="Total Capacity" value={overviewData.counts.total_capacity} sub={`${overviewData.counts.available_seats} seats open`} tone="emerald" />
              <StatTile label="Sections / Subjects" value={`${overviewData.counts.sections_count} / ${overviewData.counts.subjects_count}`} tone="indigo" />
              <StatTile label="Assigned Faculty" value={overviewData.counts.faculty_count} tone="amber" />
            </div>

            <form onSubmit={handleSaveBasicEdit} className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Branch Code</label>
                <input
                  value={editForm.code || ''}
                  onChange={(e) => setEditForm({ ...editForm, code: e.target.value.toUpperCase() })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold uppercase"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Branch Name</label>
                <input
                  value={editForm.name || ''}
                  onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Display Name</label>
                <input
                  value={editForm.displayName || ''}
                  onChange={(e) => setEditForm({ ...editForm, displayName: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Category</label>
                <input
                  value={editForm.branchCategory || ''}
                  onChange={(e) => setEditForm({ ...editForm, branchCategory: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">Eligibility Criteria</label>
                <input
                  value={editForm.eligibilityCriteria || ''}
                  onChange={(e) => setEditForm({ ...editForm, eligibilityCriteria: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">Description</label>
                <textarea
                  rows={3}
                  value={editForm.description || ''}
                  onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                />
              </div>
              <div className="flex items-center gap-6">
                <label className="flex items-center gap-2 text-xs font-semibold">
                  <input
                    type="checkbox"
                    checked={Boolean(editForm.showOnWebsite)}
                    onChange={(e) => setEditForm({ ...editForm, showOnWebsite: e.target.checked })}
                  />
                  Show on Public Website
                </label>
              </div>
              <div className="flex justify-end">
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
                >
                  <Save className="w-3.5 h-3.5" /> Save Basic Details
                </button>
              </div>
            </form>
          </div>
        )}

        {/* TAB 2: ACADEMIC CONFIGURATION */}
        {activeTab === 'configuration' && (
          <form onSubmit={handleSaveYearCfg} className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Total Seat Capacity (Year-Specific)</label>
              <input
                type="number"
                value={yearCfgForm.totalCapacity ?? 120}
                onChange={(e) => setYearCfgForm({ ...yearCfgForm, totalCapacity: Number(e.target.value) })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Admission Seat Quota</label>
              <input
                type="number"
                value={yearCfgForm.admissionCapacity ?? 120}
                onChange={(e) => setYearCfgForm({ ...yearCfgForm, admissionCapacity: Number(e.target.value) })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Min Attendance (%)</label>
              <input
                type="number"
                value={yearCfgForm.minAttendancePercentage ?? 75}
                onChange={(e) => setYearCfgForm({ ...yearCfgForm, minAttendancePercentage: Number(e.target.value) })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Exam Pattern</label>
              <input
                value={yearCfgForm.examPattern || ''}
                onChange={(e) => setYearCfgForm({ ...yearCfgForm, examPattern: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">Academic Instructions</label>
              <textarea
                rows={3}
                value={yearCfgForm.academicInstructions || ''}
                onChange={(e) => setYearCfgForm({ ...yearCfgForm, academicInstructions: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
              />
            </div>
            <div className="flex items-center gap-6">
              <label className="flex items-center gap-2 text-xs font-semibold">
                <input
                  type="checkbox"
                  checked={yearCfgForm.isAvailable !== false}
                  onChange={(e) => setYearCfgForm({ ...yearCfgForm, isAvailable: e.target.checked })}
                />
                Available This Academic Year
              </label>
              <label className="flex items-center gap-2 text-xs font-semibold">
                <input
                  type="checkbox"
                  checked={yearCfgForm.isAdmissionOpen !== false}
                  onChange={(e) => setYearCfgForm({ ...yearCfgForm, isAdmissionOpen: e.target.checked })}
                />
                Admissions Open
              </label>
            </div>
            <div className="flex justify-end">
              <button type="submit" className="px-5 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold">
                Save Year Configuration
              </button>
            </div>
          </form>
        )}

        {/* TAB 3: COORDINATORS */}
        {activeTab === 'coordinators' && (
          <div className="space-y-6">
            <form onSubmit={handleAssignCoordinator} className="grid grid-cols-1 md:grid-cols-4 gap-3 bg-slate-50 p-4 rounded-xl border border-slate-200">
              <select
                value={coordForm.facultyId}
                onChange={(e) => setCoordForm({ ...coordForm, facultyId: e.target.value })}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold"
              >
                <option value="">-- Select New Coordinator --</option>
                {refs.faculty.filter((f) => f.is_active !== false).map((f) => (
                  <option key={f.id} value={f.id}>{f.full_name} ({f.employee_code || 'Faculty'})</option>
                ))}
              </select>
              <input
                value={coordForm.roleTitle}
                onChange={(e) => setCoordForm({ ...coordForm, roleTitle: e.target.value })}
                placeholder="Role Title"
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
              />
              <input
                value={coordForm.reason}
                onChange={(e) => setCoordForm({ ...coordForm, reason: e.target.value })}
                placeholder="Assignment / Replacement Reason"
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
              />
              <button type="submit" className="rounded-xl bg-blue-600 text-white text-xs font-semibold px-4 py-2">
                Assign Coordinator
              </button>
            </form>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] uppercase text-slate-500">
                    <th className="py-2 px-3">Faculty Name</th>
                    <th className="py-2 px-3">Role Title</th>
                    <th className="py-2 px-3">From / To</th>
                    <th className="py-2 px-3">Reason</th>
                    <th className="py-2 px-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(Array.isArray(tabData) ? tabData : []).map((c) => (
                    <tr key={c.id}>
                      <td className="py-2.5 px-3 font-semibold text-slate-900">{c.faculty_name}</td>
                      <td className="py-2.5 px-3">{c.role_title}</td>
                      <td className="py-2.5 px-3 tabular-nums">
                        {String(c.assigned_from).slice(0, 10)} → {c.assigned_to ? String(c.assigned_to).slice(0, 10) : 'Present'}
                      </td>
                      <td className="py-2.5 px-3 text-slate-600">{c.assignment_reason || '—'}</td>
                      <td className="py-2.5 px-3">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${c.is_active ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>
                          {c.is_active ? 'ACTIVE' : 'HISTORICAL'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 4: FACULTY */}
        {activeTab === 'faculty' && (
          <div className="space-y-4">
            <form onSubmit={handleQuickAssignFaculty} className="flex flex-wrap gap-2 bg-slate-50 p-3 rounded-xl border border-slate-200">
              <select
                value={quickFacultyId}
                onChange={(e) => setQuickFacultyId(e.target.value)}
                className="flex-1 min-w-[220px] rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold"
              >
                <option value="">-- Assign Faculty Member to Branch --</option>
                {refs.faculty.filter((f) => f.is_active !== false).map((f) => (
                  <option key={f.id} value={f.id}>{f.full_name} ({f.designation || 'Lecturer'})</option>
                ))}
              </select>
              <button type="submit" className="px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold">
                <Plus className="w-3.5 h-3.5 inline mr-1" /> Assign Faculty
              </button>
            </form>
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] uppercase text-slate-500">
                  <th className="py-2 px-3">Faculty</th>
                  <th className="py-2 px-3">Role / Class Teacher</th>
                  <th className="py-2 px-3">Section / Subject</th>
                  <th className="py-2 px-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(Array.isArray(tabData) ? tabData : []).map((f) => (
                  <tr key={f.id}>
                    <td className="py-2.5 px-3 font-semibold text-slate-900">{f.faculty_name}</td>
                    <td className="py-2.5 px-3">{f.assignment_role} {f.is_class_teacher ? '(Class Teacher)' : ''}</td>
                    <td className="py-2.5 px-3">{f.section_name || 'All'} • {f.subject_name || 'General'}</td>
                    <td className="py-2.5 px-3 uppercase font-bold text-[11px]">{f.status || 'active'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* TAB 5: SUBJECTS */}
        {activeTab === 'subjects' && (
          <div className="space-y-4">
            <form onSubmit={handleQuickAddSubject} className="flex flex-wrap gap-2 bg-slate-50 p-3 rounded-xl border border-slate-200">
              <select
                value={quickSubjectId}
                onChange={(e) => setQuickSubjectId(e.target.value)}
                className="flex-1 min-w-[220px] rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold"
              >
                <option value="">-- Map Existing Master Subject --</option>
                {refs.subjects.map((s) => (
                  <option key={s.id} value={s.id}>{s.code} — {s.name}</option>
                ))}
              </select>
              <button type="submit" className="px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold">
                Attach Subject
              </button>
            </form>
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] uppercase text-slate-500">
                  <th className="py-2 px-3">Code</th>
                  <th className="py-2 px-3">Subject Name</th>
                  <th className="py-2 px-3">Type</th>
                  <th className="py-2 px-3">Credits / Hours</th>
                  <th className="py-2 px-3">Max / Pass</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(Array.isArray(tabData) ? tabData : []).map((s) => (
                  <tr key={s.id}>
                    <td className="py-2.5 px-3 font-bold text-blue-700">{s.subject_code}</td>
                    <td className="py-2.5 px-3 font-semibold text-slate-900">{s.subject_name}</td>
                    <td className="py-2.5 px-3 uppercase text-[11px]">{s.subject_type}</td>
                    <td className="py-2.5 px-3 tabular-nums">{s.credits} cr • {s.weekly_hours} hrs/wk</td>
                    <td className="py-2.5 px-3 tabular-nums">{s.max_marks} / {s.pass_marks}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* TAB 6: SECTIONS */}
        {activeTab === 'sections' && (
          <div className="space-y-4">
            <form onSubmit={handleQuickAddSection} className="flex flex-wrap gap-2 bg-slate-50 p-3 rounded-xl border border-slate-200">
              <input
                value={quickSectionName}
                onChange={(e) => setQuickSectionName(e.target.value)}
                placeholder="New Section Name (e.g. Section C)"
                className="flex-1 min-w-[200px] rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
              />
              <button type="submit" className="px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold">
                Create Section
              </button>
              <Link to="/dashboard/chairman/branches/sections" className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700">
                Full Section Transfer Workspace →
              </Link>
            </form>
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] uppercase text-slate-500">
                  <th className="py-2 px-3">Section</th>
                  <th className="py-2 px-3">Class Teacher</th>
                  <th className="py-2 px-3">Enrollment vs Capacity</th>
                  <th className="py-2 px-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(Array.isArray(tabData) ? tabData : []).map((sec) => (
                  <tr key={sec.id}>
                    <td className="py-2.5 px-3 font-semibold text-slate-900">{sec.section_name} ({sec.section_code})</td>
                    <td className="py-2.5 px-3">{sec.teacher_full_name || sec.class_teacher_name || 'Unassigned'}</td>
                    <td className="py-2.5 px-3 w-56"><UtilizationBar enrolled={sec.enrolled_count} capacity={sec.capacity} /></td>
                    <td className="py-2.5 px-3 font-bold text-[11px] uppercase">{sec.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* TAB 7: CAPACITY & IMMUTABLE HISTORY */}
        {activeTab === 'capacity' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3 bg-slate-50 p-4 rounded-xl border border-slate-200">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">New Total Capacity</label>
                <input
                  type="number"
                  value={capForm.newCapacity}
                  onChange={(e) => setCapForm({ ...capForm, newCapacity: Number(e.target.value) })}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">Admission Quota</label>
                <input
                  type="number"
                  value={capForm.admissionCapacity}
                  onChange={(e) => setCapForm({ ...capForm, admissionCapacity: Number(e.target.value) })}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">Mandatory Change Reason *</label>
                <input
                  value={capForm.reason}
                  onChange={(e) => setCapForm({ ...capForm, reason: e.target.value })}
                  placeholder="Reason for seat adjustment..."
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
                />
              </div>
              <div className="flex items-end">
                <button
                  type="button"
                  disabled={capForm.reason.trim().length < 3}
                  onClick={() => submitCapacityChange(false)}
                  className="w-full rounded-xl bg-blue-600 disabled:opacity-40 text-white text-xs font-semibold py-2.5"
                >
                  Apply Capacity Update
                </button>
              </div>
            </div>
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] uppercase text-slate-500">
                  <th className="py-2 px-3">Date / Actor</th>
                  <th className="py-2 px-3">Previous → New</th>
                  <th className="py-2 px-3">Enrolled Then</th>
                  <th className="py-2 px-3">Mandatory Reason</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(Array.isArray(tabData) ? tabData : []).map((h) => (
                  <tr key={h.id}>
                    <td className="py-2.5 px-3">
                      <div className="font-semibold">{h.changed_by_name}</div>
                      <div className="text-[11px] text-slate-400">{new Date(h.changed_at).toLocaleString()}</div>
                    </td>
                    <td className="py-2.5 px-3 font-bold tabular-nums">{h.previous_capacity} → {h.new_capacity} seats</td>
                    <td className="py-2.5 px-3 tabular-nums">{h.enrolled_at_change} {h.override_below_enrollment ? '(Override)' : ''}</td>
                    <td className="py-2.5 px-3 text-slate-700">{h.reason}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* TAB 8: ADMISSIONS AVAILABILITY */}
        {activeTab === 'admissions' && overviewData && (
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 p-4 rounded-xl bg-slate-50 border border-slate-200">
            <div>
              <h4 className="text-sm font-bold text-slate-900">
                Admissions Status for {overviewData.academicYear?.name || 'Current Year'}
              </h4>
              <p className="text-xs text-slate-500 mt-1">
                Admission Quota: {overviewData.counts.admission_capacity} seats • Enrolled: {overviewData.counts.enrolled_students_count} • Applications: {overviewData.counts.admission_applications_count}
              </p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => handleToggleAdmissions(true)}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
              >
                Open Admissions
              </button>
              <button
                type="button"
                onClick={() => handleToggleAdmissions(false)}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold"
              >
                Close Admissions
              </button>
            </div>
          </div>
        )}

        {/* TAB 9: YEAR MAPPING */}
        {activeTab === 'year-mapping' && (
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-[11px] uppercase text-slate-500">
                <th className="py-2 px-3">Academic Year</th>
                <th className="py-2 px-3">Available</th>
                <th className="py-2 px-3">Admissions</th>
                <th className="py-2 px-3">Total Capacity</th>
                <th className="py-2 px-3">Enrolled</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(Array.isArray(tabData) ? tabData : []).map((row) => (
                <tr key={row.id}>
                  <td className="py-2.5 px-3 font-semibold">{row.academic_year_name}</td>
                  <td className="py-2.5 px-3">{row.is_available ? 'Enabled' : 'Disabled'}</td>
                  <td className="py-2.5 px-3">{row.is_admission_open ? 'Open' : 'Closed'}</td>
                  <td className="py-2.5 px-3 tabular-nums font-bold">{row.total_capacity}</td>
                  <td className="py-2.5 px-3 tabular-nums">{row.enrolled_count}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {/* TAB 10: STUDENTS */}
        {activeTab === 'students' && tabData && (
          <div className="space-y-4">
            <div className="flex justify-between items-center">
              <span className="text-xs font-semibold text-slate-600">
                Showing {tabData.students?.length || 0} of {tabData.pagination?.total || 0} enrolled students
              </span>
              <ExportCsvButton rows={tabData.students || []} filename={`branch-${selectedBranchId}-students`} />
            </div>
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] uppercase text-slate-500">
                  <th className="py-2 px-3">Admission #</th>
                  <th className="py-2 px-3">Student Name</th>
                  <th className="py-2 px-3">Section</th>
                  <th className="py-2 px-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(tabData.students || []).map((st) => (
                  <tr key={st.enrollment_id}>
                    <td className="py-2.5 px-3 font-mono">{st.admission_number || st.roll_number || '—'}</td>
                    <td className="py-2.5 px-3 font-semibold">{st.first_name} {st.last_name}</td>
                    <td className="py-2.5 px-3">{st.section_name || 'Unassigned'}</td>
                    <td className="py-2.5 px-3 uppercase font-bold text-[11px]">{st.enrollment_status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* TAB 11: ATTENDANCE */}
        {activeTab === 'attendance' && tabData?.branches && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {(tabData.branches || []).map((a) => (
              <React.Fragment key={a.branch_id}>
                <StatTile label="Attendance Rate" value={`${a.attendance_pct}%`} sub={`${a.total_sessions} sessions recorded`} tone="emerald" />
                <StatTile label="Present / Total Marks" value={`${a.present_marks} / ${a.total_marks}`} tone="blue" />
                <StatTile label="Students Below 75%" value={a.below_75_count} tone="rose" />
              </React.Fragment>
            ))}
          </div>
        )}

        {/* TAB 12: EXAMINATIONS */}
        {activeTab === 'examinations' && tabData?.branches && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {(tabData.branches || []).map((ex) => (
              <React.Fragment key={ex.branch_id}>
                <StatTile label="Pass Rate" value={`${ex.pass_rate_pct}%`} sub={`${ex.exams_count} examinations`} tone="emerald" />
                <StatTile label="Average Score" value={`${ex.avg_percentage}%`} tone="indigo" />
                <StatTile label="Evaluated Entries" value={ex.entries_count} sub={`${ex.passed_count} passed`} tone="blue" />
              </React.Fragment>
            ))}
          </div>
        )}

        {/* TAB 13: FEES */}
        {activeTab === 'fees' && tabData?.branches && (
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            {(tabData.branches || []).map((f) => (
              <React.Fragment key={f.branch_id}>
                <StatTile label="Expected Branch Fees" value={`₹${f.total_expected_fee.toLocaleString()}`} tone="slate" />
                <StatTile label="Verified Collected" value={`₹${f.total_verified_collected.toLocaleString()}`} sub={`${f.collection_pct}% collected`} tone="emerald" />
                <StatTile label="Pending Dues" value={`₹${f.total_pending_dues.toLocaleString()}`} tone="rose" />
                <StatTile label="Unverified UTR Queue" value={`₹${f.unverified_utr_pending_amount.toLocaleString()}`} sub="Excluded from revenue" tone="amber" />
              </React.Fragment>
            ))}
          </div>
        )}

        {/* TAB 14: COMPARISON SNAPSHOT */}
        {activeTab === 'comparison' && tabData?.comparison && (
          <div className="space-y-3">
            {(tabData.comparison || []).map((c) => (
              <div key={c.branch_id} className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <StatTile label="Seat Utilization" value={`${c.seat_utilization_pct}%`} tone="blue" />
                <StatTile label="Attendance %" value={`${c.attendance_pct}%`} tone="emerald" />
                <StatTile label="Exam Pass %" value={`${c.exam_pass_rate_pct}%`} tone="indigo" />
                <StatTile label="Fee Collection %" value={`${c.fee_collection_pct}%`} tone="amber" />
              </div>
            ))}
          </div>
        )}

        {/* TAB 15: CUSTOM FIELDS */}
        {activeTab === 'custom-fields' && overviewData && (
          <form onSubmit={handleSaveCustomValues} className="space-y-4">
            {(overviewData.customFields || []).length === 0 ? (
              <div className="text-xs text-slate-500">
                No custom branch fields configured yet.{' '}
                <Link to="/dashboard/chairman/branches/custom-fields" className="text-blue-600 font-semibold underline">
                  Define Custom Fields →
                </Link>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {overviewData.customFields.map((cf) => (
                    <div key={cf.field_id}>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">{cf.field_label}</label>
                      <input
                        type={cf.field_type === 'number' ? 'number' : cf.field_type === 'date' ? 'date' : 'text'}
                        value={customValuesForm[cf.field_id] ?? ''}
                        onChange={(e) => setCustomValuesForm({ ...customValuesForm, [cf.field_id]: e.target.value })}
                        className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                      />
                    </div>
                  ))}
                </div>
                <button type="submit" className="px-5 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold">
                  Save Custom Values
                </button>
              </>
            )}
          </form>
        )}

        {/* TAB 16: AUDIT LOGS */}
        {activeTab === 'audit' && (
          <div className="divide-y divide-slate-100 text-xs">
            {(Array.isArray(tabData) ? tabData : []).map((log) => (
              <div key={log.id} className="py-3 flex items-start justify-between gap-4">
                <div>
                  <span className="font-bold text-slate-900">{log.action}</span>
                  <span className="text-slate-500 ml-2">by {log.actor_role}</span>
                  {log.new_values && (
                    <pre className="mt-1 text-[10px] text-slate-500 bg-slate-50 p-2 rounded-lg max-w-2xl overflow-x-auto">
                      {JSON.stringify(log.new_values)}
                    </pre>
                  )}
                </div>
                <span className="text-slate-400 shrink-0 tabular-nums">
                  {new Date(log.created_at).toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      <ReasonActionModal
        open={Boolean(capOverrideModal)}
        title="Capacity Below Current Student Enrollment"
        description={capOverrideModal}
        extraWarning="Existing student enrollments will NOT be deleted or dropped. Future admissions will remain blocked until enrollment drops below the new quota."
        showOverrideCheckbox
        confirmLabel="Override & Save Capacity"
        onClose={() => setCapOverrideModal(null)}
        onConfirm={({ reason }) => submitCapacityChange(true, reason)}
      />
    </div>
  );
}
