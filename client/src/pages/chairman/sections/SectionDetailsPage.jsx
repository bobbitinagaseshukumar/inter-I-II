import React, { useEffect, useState, useCallback } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import {
  FileText,
  Info,
  Users,
  UserPlus,
  BookMarked,
  UserCheck,
  GraduationCap,
  BookOpen,
  Building,
  Clock,
  CheckSquare,
  Award,
  TrendingUp,
  Wallet,
  FolderOpen,
  Shield,
  Sliders,
  Save,
} from 'lucide-react';
import { apiClient } from '../../../api/client';
import { ChairmanHeader, ToastBanner, StatTile, ExportCsvButton } from '../ChairmanShared';
import { BranchStatusBadge, UtilizationBar } from '../branches/BranchShared';

const TABS = [
  { id: 'overview', label: '1. Overview', icon: FileText },
  { id: 'info', label: '2. Section Info', icon: Info },
  { id: 'students', label: '3. Students', icon: Users },
  { id: 'allocation', label: '4. Allocate', icon: UserPlus },
  { id: 'rolls', label: '5. Roll Numbers', icon: BookMarked },
  { id: 'class-teacher', label: '6. Class Teacher', icon: UserCheck },
  { id: 'faculty', label: '7. Faculty', icon: GraduationCap },
  { id: 'subjects', label: '8. Subjects', icon: BookOpen },
  { id: 'classroom', label: '9. Classroom', icon: Building },
  { id: 'timetable', label: '10. Timetable', icon: Clock },
  { id: 'attendance', label: '11. Attendance', icon: CheckSquare },
  { id: 'exams', label: '12. Exams', icon: Award },
  { id: 'marks', label: '13. Marks & Results', icon: TrendingUp },
  { id: 'fees', label: '14. Fee Summary', icon: Wallet },
  { id: 'documents', label: '15. Documents', icon: FolderOpen },
  { id: 'activity', label: '16. Activity History', icon: Shield },
  { id: 'custom-fields', label: '17. Custom Fields', icon: Sliders },
];

export default function SectionDetailsPage() {
  const { sectionId: routeId } = useParams();
  const navigate = useNavigate();

  const [allSections, setAllSections] = useState([]);
  const [selectedId, setSelectedId] = useState(routeId || '');
  const [refs, setRefs] = useState({ faculty: [], subjects: [], classrooms: [] });
  const [activeTab, setActiveTab] = useState('overview');
  const [notice, setNotice] = useState(null);

  const [summaryData, setSummaryData] = useState(null);
  const [tabData, setTabData] = useState(null);
  const [loadingTab, setLoadingTab] = useState(false);

  const [editForm, setEditForm] = useState({});
  const [customValues, setCustomValues] = useState({});
  const [quickClassTeacherId, setQuickClassTeacherId] = useState('');
  const [quickSubjectId, setQuickSubjectId] = useState('');
  const [quickClassroomId, setQuickClassroomId] = useState('');

  useEffect(() => {
    Promise.all([apiClient.get('/sections', { params: { limit: 150, includeArchived: 'true' } }), apiClient.get('/sections/reference-options')])
      .then(([sRes, rRes]) => {
        const list = sRes.data?.data?.sections || [];
        setAllSections(list);
        if (!routeId && list.length) setSelectedId(String(list[0].id));
        else if (routeId) setSelectedId(String(routeId));
        const rd = rRes.data?.data || {};
        setRefs({ faculty: rd.faculty || [], subjects: rd.subjects || [], classrooms: rd.classrooms || [] });
      })
      .catch(() => {});
  }, [routeId]);

  const loadSummary = useCallback(async () => {
    if (!selectedId) return;
    try {
      const res = await apiClient.get(`/sections/${selectedId}/summary`);
      const d = res.data?.data;
      setSummaryData(d);
      if (d?.section) {
        setEditForm({
          sectionName: d.section.name,
          sectionCode: d.section.code,
          displayName: d.section.display_name || d.section.name,
          description: d.section.description || '',
          status: d.section.status || 'ACTIVE',
        });
      }
      const cv = {};
      (d?.customFields || []).forEach((f) => {
        cv[f.custom_field_id] = f.value?.value ?? '';
      });
      setCustomValues(cv);
    } catch (err) {
      setNotice({ type: 'error', message: err.response?.data?.message || 'Unable to load section summary' });
    }
  }, [selectedId]);

  const loadTab = useCallback(async () => {
    if (!selectedId) return;
    setLoadingTab(true);
    try {
      let res;
      switch (activeTab) {
        case 'students':
          res = await apiClient.get(`/sections/${selectedId}/students`);
          break;
        case 'allocation':
          res = await apiClient.get('/sections/unallocated-students');
          break;
        case 'rolls':
          res = await apiClient.get(`/sections/${selectedId}/roll-number-settings`);
          break;
        case 'class-teacher':
        case 'faculty':
          res = await apiClient.get(`/sections/${selectedId}/teachers`);
          break;
        case 'subjects':
          res = await apiClient.get(`/sections/${selectedId}/subjects`);
          break;
        case 'classroom':
          res = await apiClient.get('/classrooms');
          break;
        case 'timetable':
          res = await apiClient.get(`/sections/${selectedId}/timetable`);
          break;
        case 'attendance':
          res = await apiClient.get(`/sections/${selectedId}/attendance`);
          break;
        case 'exams':
        case 'marks':
          res = await apiClient.get(`/sections/${selectedId}/examinations`);
          break;
        case 'fees':
          res = await apiClient.get(`/sections/${selectedId}/fees`);
          break;
        case 'documents':
          res = await apiClient.get(`/sections/${selectedId}/documents`);
          break;
        case 'activity':
          res = await apiClient.get(`/sections/${selectedId}/audit-logs`);
          break;
        default:
          setTabData(null);
          setLoadingTab(false);
          return;
      }
      setTabData(res.data?.data || null);
    } catch (err) {
      setNotice({ type: 'error', message: err.response?.data?.message || `Failed to load ${activeTab}` });
    } finally {
      setLoadingTab(false);
    }
  }, [selectedId, activeTab]);

  useEffect(() => {
    loadSummary();
  }, [loadSummary]);

  useEffect(() => {
    loadTab();
  }, [loadTab]);

  const handleSaveInfo = async (e) => {
    e.preventDefault();
    try {
      await apiClient.patch(`/sections/${selectedId}`, editForm);
      setNotice({ type: 'success', message: 'Section information updated' });
      loadSummary();
    } catch (err) {
      setNotice({ type: 'error', message: err.response?.data?.message || 'Update failed' });
    }
  };

  const handleQuickAssignTeacher = async (e) => {
    e.preventDefault();
    if (!quickClassTeacherId) return;
    try {
      await apiClient.post(`/sections/${selectedId}/teachers`, {
        facultyId: quickClassTeacherId,
        assignmentType: 'CLASS_TEACHER',
      });
      setQuickClassTeacherId('');
      setNotice({ type: 'success', message: 'Class Teacher assigned & synced' });
      loadSummary();
      loadTab();
    } catch (err) {
      setNotice({ type: 'error', message: err.response?.data?.message || 'Teacher assignment failed' });
    }
  };

  const handleQuickAssignSubject = async (e) => {
    e.preventDefault();
    if (!quickSubjectId) return;
    try {
      await apiClient.post(`/sections/${selectedId}/subjects`, { subjectId: Number(quickSubjectId) });
      setQuickSubjectId('');
      setNotice({ type: 'success', message: 'Subject mapped to section' });
      loadSummary();
      loadTab();
    } catch (err) {
      setNotice({ type: 'error', message: err.response?.data?.message || 'Subject mapping failed' });
    }
  };

  const handleAssignClassroom = async (e) => {
    e.preventDefault();
    if (!quickClassroomId) return;
    try {
      await apiClient.post(`/sections/${selectedId}/classroom-assignment`, { classroomId: Number(quickClassroomId) });
      setNotice({ type: 'success', message: 'Classroom assigned without conflicts' });
      loadSummary();
      loadTab();
    } catch (err) {
      setNotice({ type: 'error', message: err.response?.data?.message || 'Classroom assignment failed' });
    }
  };

  const handleSaveCustomValues = async (e) => {
    e.preventDefault();
    try {
      await apiClient.put(`/sections/${selectedId}/custom-values`, { values: customValues });
      setNotice({ type: 'success', message: 'Section custom fields saved' });
      loadSummary();
    } catch (err) {
      setNotice({ type: 'error', message: err.response?.data?.message || 'Save failed' });
    }
  };

  const sec = summaryData?.section;
  const m = summaryData?.metrics || {};

  return (
    <div className="space-y-6">
      <ChairmanHeader
        eyebrow="17-Tab Section Control Centre"
        title={sec ? `${sec.code} — ${sec.name}` : 'Section Details Workspace'}
        subtitle={sec ? `${sec.branch_code} • ${sec.academic_year_name} • ${sec.study_year_name || ''}` : 'Select a section'}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={selectedId}
              onChange={(e) => {
                setSelectedId(e.target.value);
                navigate(`/dashboard/chairman/sections/${e.target.value}`);
              }}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold"
            >
              {allSections.map((s) => (
                <option key={s.id} value={s.id}>{s.code} — {s.name} ({s.branch_code})</option>
              ))}
            </select>
            {sec && <BranchStatusBadge status={sec.status} />}
          </div>
        }
      />

      <ToastBanner notice={notice} onClear={() => setNotice(null)} />

      <div className="bg-white rounded-2xl border border-slate-200 p-2 overflow-x-auto">
        <div className="flex items-center gap-1 min-w-max">
          {TABS.map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold ${
                  activeTab === t.id ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-2xs space-y-5">
        {loadingTab && <div className="text-xs text-slate-400">Loading tab dataset...</div>}

        {activeTab === 'overview' && summaryData && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <StatTile label="Allocated Students" value={m.allocatedStudents || 0} sub={`of ${m.maximumCapacity || 60} capacity`} tone="blue" />
              <StatTile label="Available Seats" value={m.availableSeats || 0} sub={`${m.utilizationPct || 0}% utilized`} tone="emerald" />
              <StatTile label="Mapped Subjects" value={m.subjectsCount || 0} tone="indigo" />
              <StatTile label="Attendance Avg" value={`${m.attendanceAveragePct || 0}%`} sub={`${m.upcomingExaminationsCount || 0} upcoming exams`} tone="amber" />
            </div>
            <UtilizationBar enrolled={m.allocatedStudents || 0} capacity={m.maximumCapacity || 60} />
            {m.needsClassTeacher && (
              <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs text-amber-800 font-semibold">
                Pending Action: No Class Teacher assigned yet for this section. Switch to Tab 6 to assign one cleanly.
              </div>
            )}
          </div>
        )}

        {activeTab === 'info' && (
          <form onSubmit={handleSaveInfo} className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <input value={editForm.sectionCode || ''} onChange={(e) => setEditForm({ ...editForm, sectionCode: e.target.value.toUpperCase() })} placeholder="Section Code" className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-mono font-bold" />
            <input value={editForm.sectionName || ''} onChange={(e) => setEditForm({ ...editForm, sectionName: e.target.value })} placeholder="Section Name" className="rounded-xl border border-slate-200 px-3 py-2 text-xs" />
            <textarea rows={2} value={editForm.description || ''} onChange={(e) => setEditForm({ ...editForm, description: e.target.value })} placeholder="Description" className="md:col-span-2 rounded-xl border border-slate-200 px-3 py-2 text-xs" />
            <div className="md:col-span-2 flex justify-end">
              <button type="submit" className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold">
                <Save className="w-3.5 h-3.5" /> Save Section Info
              </button>
            </div>
          </form>
        )}

        {activeTab === 'students' && tabData && (
          <div className="space-y-3">
            <div className="flex justify-between items-center">
              <span className="text-xs font-semibold text-slate-600">{tabData.students?.length || 0} active students in section</span>
              <ExportCsvButton rows={tabData.students || []} filename={`section-${selectedId}-students`} />
            </div>
            <table className="w-full text-left text-xs">
              <thead><tr className="border-b border-slate-200 text-[11px] uppercase text-slate-500"><th className="py-2 px-3">Roll #</th><th className="py-2 px-3">Admission #</th><th className="py-2 px-3">Student Name</th><th className="py-2 px-3">Phone</th></tr></thead>
              <tbody className="divide-y divide-slate-100">
                {(tabData.students || []).map((st) => (
                  <tr key={st.enrollment_id}>
                    <td className="py-2 px-3 font-mono font-bold">{st.roll_number || 'Pending'}</td>
                    <td className="py-2 px-3 font-mono">{st.admission_number}</td>
                    <td className="py-2 px-3 font-semibold text-blue-700"><Link to={`/dashboard/chairman/students/${st.student_id}`}>{st.first_name} {st.last_name}</Link></td>
                    <td className="py-2 px-3">{st.primary_phone}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {activeTab === 'allocation' && (
          <div className="space-y-4">
            <div className="flex justify-between items-center">
              <span className="text-xs font-semibold text-slate-600">Unallocated Enrolled Students ({tabData?.students?.length || 0})</span>
              <Link to="/dashboard/chairman/sections/allocation" className="px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold">Open Bulk Allocation Console →</Link>
            </div>
            <div className="divide-y divide-slate-100 text-xs">
              {(tabData?.students || []).map((u) => (
                <div key={u.student_id} className="py-2 flex justify-between">
                  <span><strong>{u.admission_number}</strong> — {u.first_name} {u.last_name} ({u.branch_code || 'Unassigned'})</span>
                  <button
                    type="button"
                    onClick={async () => {
                      await apiClient.post(`/sections/${selectedId}/allocate-students`, { studentId: u.student_id });
                      setNotice({ type: 'success', message: `${u.first_name} allocated to section` });
                      loadSummary();
                      loadTab();
                    }}
                    className="px-3 py-1 rounded-lg bg-slate-900 text-white font-semibold"
                  >
                    Allocate Here
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'rolls' && tabData && (
          <div className="space-y-4 text-xs">
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between">
              <div>
                <div className="font-bold text-slate-900">Format: {tabData.settings?.prefix}{tabData.settings?.separator}001</div>
                <div className="text-slate-500">Preview: {(tabData.previewSamples || []).join(', ')}</div>
              </div>
              <button
                type="button"
                onClick={async () => {
                  const r = await apiClient.post(`/sections/${selectedId}/generate-roll-numbers`);
                  setNotice({ type: 'success', message: `Generated ${r.data?.data?.generatedCount || 0} missing roll numbers` });
                  loadTab();
                }}
                className="px-4 py-2 rounded-xl bg-blue-600 text-white font-semibold"
              >
                Auto-Generate Missing Rolls
              </button>
            </div>
          </div>
        )}

        {(activeTab === 'class-teacher' || activeTab === 'faculty') && (
          <div className="space-y-4">
            <form onSubmit={handleQuickAssignTeacher} className="flex flex-wrap gap-2 bg-slate-50 p-3 rounded-xl border border-slate-200">
              <select value={quickClassTeacherId} onChange={(e) => setQuickClassTeacherId(e.target.value)} className="flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold">
                <option value="">-- Assign New Primary Class Teacher --</option>
                {refs.faculty.filter((f) => f.is_active !== false).map((f) => <option key={f.id} value={f.id}>{f.full_name} ({f.employee_code})</option>)}
              </select>
              <button type="submit" className="px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold">Assign Class Teacher</button>
            </form>
            <table className="w-full text-left text-xs">
              <thead><tr className="border-b border-slate-200 text-[11px] uppercase text-slate-500"><th className="py-2 px-3">Role</th><th className="py-2 px-3">Faculty</th><th className="py-2 px-3">Effective From</th><th className="py-2 px-3">Status</th></tr></thead>
              <tbody className="divide-y divide-slate-100">
                {(Array.isArray(tabData) ? tabData : []).map((t) => (
                  <tr key={t.id}><td className="py-2 px-3 font-bold">{t.assignment_type}</td><td className="py-2 px-3">{t.faculty_name}</td><td className="py-2 px-3">{String(t.effective_from).slice(0, 10)}</td><td className="py-2 px-3">{t.status}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {activeTab === 'subjects' && (
          <div className="space-y-4">
            <form onSubmit={handleQuickAssignSubject} className="flex gap-2 bg-slate-50 p-3 rounded-xl border border-slate-200">
              <select value={quickSubjectId} onChange={(e) => setQuickSubjectId(e.target.value)} className="flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold">
                <option value="">-- Map Subject to Section --</option>
                {refs.subjects.map((s) => <option key={s.id} value={s.id}>{s.code} — {s.name}</option>)}
              </select>
              <button type="submit" className="px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold">Assign Subject</button>
            </form>
            <table className="w-full text-left text-xs">
              <thead><tr className="border-b border-slate-200 text-[11px] uppercase text-slate-500"><th className="py-2 px-3">Code</th><th className="py-2 px-3">Subject</th><th className="py-2 px-3">Type</th></tr></thead>
              <tbody className="divide-y divide-slate-100">
                {(Array.isArray(tabData) ? tabData : []).map((s) => (
                  <tr key={s.id}><td className="py-2 px-3 font-mono font-bold">{s.subject_code}</td><td className="py-2 px-3 font-semibold">{s.subject_name}</td><td className="py-2 px-3">{s.is_compulsory ? 'Compulsory' : 'Optional'}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {activeTab === 'classroom' && (
          <form onSubmit={handleAssignClassroom} className="flex gap-2 bg-slate-50 p-4 rounded-xl border border-slate-200">
            <select value={quickClassroomId} onChange={(e) => setQuickClassroomId(e.target.value)} className="flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold">
              <option value="">-- Select Classroom ({sec?.room_number || 'Currently Unassigned'}) --</option>
              {(Array.isArray(tabData) ? tabData : []).map((c) => <option key={c.id} value={c.id}>{c.room_number} ({c.building} • Cap {c.capacity})</option>)}
            </select>
            <button type="submit" className="px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold">Assign Classroom</button>
          </form>
        )}

        {activeTab === 'timetable' && (
          <div className="text-xs">
            {(Array.isArray(tabData) ? tabData : []).length === 0 ? (
              <div className="text-slate-400 py-6 text-center">No timetable slots configured for this section yet.</div>
            ) : (
              <table className="w-full text-left">
                <thead><tr className="border-b border-slate-200 text-[11px] uppercase text-slate-500"><th className="py-2 px-3">Day</th><th className="py-2 px-3">Time</th><th className="py-2 px-3">Subject</th><th className="py-2 px-3">Faculty</th><th className="py-2 px-3">Room</th></tr></thead>
                <tbody className="divide-y divide-slate-100">
                  {tabData.map((r, i) => <tr key={i}><td className="py-2 px-3">Day {r.day_of_week}</td><td className="py-2 px-3">{r.start_time} - {r.end_time}</td><td className="py-2 px-3 font-semibold">{r.subject_name}</td><td className="py-2 px-3">{r.faculty_name}</td><td className="py-2 px-3">{r.room_number}</td></tr>)}
                </tbody>
              </table>
            )}
          </div>
        )}

        {activeTab === 'attendance' && tabData?.summary && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {tabData.summary.map((a) => (
              <React.Fragment key={a.section_id}>
                <StatTile label="Attendance Average" value={`${a.attendance_pct}%`} tone="emerald" />
                <StatTile label="Sessions Recorded" value={a.total_sessions} tone="blue" />
                <StatTile label="Present / Absent Marks" value={`${a.present_count} / ${a.absent_count}`} tone="slate" />
              </React.Fragment>
            ))}
          </div>
        )}

        {(activeTab === 'exams' || activeTab === 'marks') && tabData?.summary && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {tabData.summary.map((e) => (
              <React.Fragment key={e.section_id}>
                <StatTile label="Examinations" value={e.exams_count} tone="blue" />
                <StatTile label="Average Score" value={`${e.avg_percentage}%`} tone="indigo" />
                <StatTile label="Pass Rate" value={`${e.pass_pct}%`} tone="emerald" />
              </React.Fragment>
            ))}
          </div>
        )}

        {activeTab === 'fees' && tabData?.sections && (
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            {tabData.sections.map((f) => (
              <React.Fragment key={f.section_id}>
                <StatTile label="Assigned Fees" value={`₹${f.total_assigned_fees.toLocaleString()}`} tone="slate" />
                <StatTile label="Verified Collected" value={`₹${f.verified_collected.toLocaleString()}`} tone="emerald" />
                <StatTile label="Outstanding" value={`₹${f.outstanding_balance.toLocaleString()}`} tone="rose" />
                <StatTile label="Unverified UTR Queue" value={`₹${f.unverified_utr_pending.toLocaleString()}`} sub="Excluded from paid" tone="amber" />
              </React.Fragment>
            ))}
          </div>
        )}

        {activeTab === 'documents' && (
          <div className="divide-y divide-slate-100 text-xs">
            {(Array.isArray(tabData) ? tabData : []).length === 0 ? (
              <div className="text-slate-400 py-6 text-center">No learning materials or section documents linked yet.</div>
            ) : (
              tabData.map((d) => <div key={d.id} className="py-2 flex justify-between"><span className="font-semibold">{d.title} ({d.subject_name})</span><span className="text-slate-500">{d.material_type}</span></div>)
            )}
          </div>
        )}

        {activeTab === 'activity' && (
          <div className="divide-y divide-slate-100 text-xs">
            {(Array.isArray(tabData) ? tabData : []).map((a) => (
              <div key={a.id} className="py-2 flex justify-between">
                <span><strong>{a.action}</strong> by {a.actor_role}</span>
                <span className="text-slate-400 tabular-nums">{new Date(a.created_at).toLocaleString()}</span>
              </div>
            ))}
          </div>
        )}

        {activeTab === 'custom-fields' && summaryData && (
          <form onSubmit={handleSaveCustomValues} className="space-y-4">
            {(summaryData.customFields || []).length === 0 ? (
              <div className="text-xs text-slate-400">No custom section fields defined yet.</div>
            ) : (
              <>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {summaryData.customFields.map((cf) => (
                    <div key={cf.custom_field_id}>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">{cf.field_name}</label>
                      <input
                        value={customValues[cf.custom_field_id] ?? ''}
                        onChange={(e) => setCustomValues({ ...customValues, [cf.custom_field_id]: e.target.value })}
                        className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                      />
                    </div>
                  ))}
                </div>
                <button type="submit" className="px-5 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold">Save Custom Values</button>
              </>
            )}
          </form>
        )}
      </div>
    </div>
  );
}
