import React, { useEffect, useState, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  User,
  Users,
  GraduationCap,
  CheckSquare,
  Award,
  Wallet,
  FolderOpen,
  Lock,
  Clock,
  Save,
  Download,
} from 'lucide-react';
import { apiClient } from '../../../api/client';
import { ChairmanHeader, ToastBanner, StatTile } from '../ChairmanShared';

const TABS = [
  { id: 'personal', label: 'A. Personal Info', icon: User },
  { id: 'parents', label: 'B. Parents & Guardians', icon: Users },
  { id: 'academics', label: 'C. Academic History', icon: GraduationCap },
  { id: 'attendance', label: 'D. Attendance', icon: CheckSquare },
  { id: 'exams', label: 'E. Exams & Marks', icon: Award },
  { id: 'fees', label: 'F. Fees & Payments', icon: Wallet },
  { id: 'documents', label: 'G. Documents', icon: FolderOpen },
  { id: 'account', label: 'H. Login & Access', icon: Lock },
  { id: 'activity', label: 'I. Activity History', icon: Clock },
];

export default function StudentProfilePage() {
  const { studentId: routeId } = useParams();
  const navigate = useNavigate();

  const [studentsList, setStudentsList] = useState([]);
  const [selectedId, setSelectedId] = useState(routeId || '');
  const [activeTab, setActiveTab] = useState('personal');
  const [notice, setNotice] = useState(null);

  const [headerData, setHeaderData] = useState(null);
  const [tabData, setTabData] = useState(null);
  const [editForm, setEditForm] = useState({});
  const [parentForm, setParentForm] = useState({ relationshipType: 'Father', fatherName: '', fatherPhone: '' });

  useEffect(() => {
    apiClient.get('/students', { params: { limit: 150 } }).then((res) => {
      const list = res.data?.data?.students || [];
      setStudentsList(list);
      if (!routeId && list.length) setSelectedId(list[0].id);
      else if (routeId) setSelectedId(routeId);
    }).catch(() => {});
  }, [routeId]);

  const loadHeader = useCallback(async () => {
    if (!selectedId) return;
    try {
      const res = await apiClient.get(`/students/${selectedId}`);
      const d = res.data?.data;
      setHeaderData(d);
      if (d?.student) {
        setEditForm({
          firstName: d.student.first_name || '',
          lastName: d.student.last_name || '',
          primaryPhone: d.student.primary_phone || '',
          personalEmail: d.student.personal_email || '',
          presentAddress: d.student.present_address || '',
          bloodGroup: d.student.blood_group || '',
          reason: '',
        });
      }
    } catch (err) {
      setNotice({ type: 'error', message: err.response?.data?.message || 'Unable to load student profile' });
    }
  }, [selectedId]);

  const loadTab = useCallback(async () => {
    if (!selectedId) return;
    try {
      let res;
      if (activeTab === 'parents') res = await apiClient.get(`/students/${selectedId}/parents`);
      else if (activeTab === 'academics') res = await apiClient.get(`/students/${selectedId}/academics`);
      else if (activeTab === 'attendance') res = await apiClient.get(`/students/${selectedId}/attendance`);
      else if (activeTab === 'exams') res = await apiClient.get(`/students/${selectedId}/examinations`);
      else if (activeTab === 'fees') res = await apiClient.get(`/students/${selectedId}/fees`);
      else if (activeTab === 'documents') res = await apiClient.get(`/students/${selectedId}/documents`);
      else if (activeTab === 'activity') res = await apiClient.get(`/students/${selectedId}/activity`);
      else {
        setTabData(null);
        return;
      }
      setTabData(res.data?.data || null);
    } catch (err) {
      setNotice({ type: 'error', message: err.response?.data?.message || 'Failed to load profile tab' });
    }
  }, [selectedId, activeTab]);

  useEffect(() => {
    loadHeader();
  }, [loadHeader]);

  useEffect(() => {
    loadTab();
  }, [loadTab]);

  const st = headerData?.student;

  return (
    <div className="space-y-6">
      <ChairmanHeader
        eyebrow="Canonical 360° Student Dossier"
        title={st ? `${st.first_name} ${st.last_name} (${st.admission_number})` : 'Student Profile'}
        subtitle={st ? `Branch: ${st.branch_code || '—'} • Section: ${st.section_name || 'Unallocated'} • Roll #: ${st.active_roll_number || '—'} • ${st.academic_year_name || ''}` : 'Inspect canonical student records'}
        actions={
          <select
            value={selectedId}
            onChange={(e) => {
              setSelectedId(e.target.value);
              navigate(`/dashboard/chairman/students/${e.target.value}`);
            }}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold"
          >
            {studentsList.map((s) => (
              <option key={s.id} value={s.id}>{s.admission_number} — {s.first_name} {s.last_name}</option>
            ))}
          </select>
        }
      />

      <ToastBanner notice={notice} onClear={() => setNotice(null)} />

      {st && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-blue-100 text-blue-700 flex items-center justify-center text-lg font-bold">
              {st.first_name?.[0]}
            </div>
            <div>
              <div className="text-lg font-bold text-slate-900">{st.first_name} {st.last_name}</div>
              <div className="text-xs text-slate-500">
                Adm: <span className="font-mono font-bold text-slate-800">{st.admission_number}</span> • Roll: <span className="font-mono font-bold text-blue-700">{st.active_roll_number || 'Pending'}</span> • Phone: {st.primary_phone}
              </div>
            </div>
          </div>
          <div className="flex gap-2">
            <span className="px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-bold">{st.status}</span>
            <span className="px-3 py-1 rounded-full bg-slate-100 text-slate-700 text-xs font-bold">Portal: {st.portal_access_status || (st.user_id ? 'active' : 'not created')}</span>
          </div>
        </div>
      )}

      {/* 9-Tab Selector */}
      <div className="bg-white rounded-2xl border border-slate-200 p-2 overflow-x-auto">
        <div className="flex gap-1 min-w-max">
          {TABS.map((t) => {
            const Icon = t.icon;
            return (
              <button key={t.id} type="button" onClick={() => setActiveTab(t.id)} className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold ${activeTab === t.id ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'}`}>
                <Icon className="w-3.5 h-3.5" /> {t.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-2xs space-y-5">
        {activeTab === 'personal' && st && (
          <form onSubmit={async (e) => {
            e.preventDefault();
            await apiClient.put(`/students/${selectedId}`, editForm);
            setNotice({ type: 'success', message: 'Canonical student record updated in PostgreSQL' });
            loadHeader();
          }} className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <input value={editForm.firstName} onChange={(e) => setEditForm({ ...editForm, firstName: e.target.value })} placeholder="First Name" className="rounded-xl border border-slate-200 px-3 py-2 font-semibold" />
            <input value={editForm.lastName} onChange={(e) => setEditForm({ ...editForm, lastName: e.target.value })} placeholder="Last Name" className="rounded-xl border border-slate-200 px-3 py-2" />
            <input value={editForm.primaryPhone} onChange={(e) => setEditForm({ ...editForm, primaryPhone: e.target.value })} placeholder="Primary Phone" className="rounded-xl border border-slate-200 px-3 py-2 font-semibold" />
            <input value={editForm.personalEmail} onChange={(e) => setEditForm({ ...editForm, personalEmail: e.target.value })} placeholder="Personal Email" className="rounded-xl border border-slate-200 px-3 py-2" />
            <input value={editForm.presentAddress} onChange={(e) => setEditForm({ ...editForm, presentAddress: e.target.value })} placeholder="Present Address" className="md:col-span-2 rounded-xl border border-slate-200 px-3 py-2" />
            <div className="md:col-span-2 flex justify-end"><button type="submit" className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-blue-600 text-white font-semibold"><Save className="w-3.5 h-3.5" /> Save Personal Updates</button></div>
          </form>
        )}

        {activeTab === 'parents' && (
          <div className="space-y-4 text-xs">
            <form onSubmit={async (e) => {
              e.preventDefault();
              await apiClient.post(`/students/${selectedId}/guardians`, parentForm);
              setNotice({ type: 'success', message: 'Parent/guardian linked without duplication' });
              setParentForm({ relationshipType: 'Father', fatherName: '', fatherPhone: '' });
              loadTab();
            }} className="grid grid-cols-1 md:grid-cols-4 gap-3 bg-slate-50 p-3 rounded-xl border border-slate-200">
              <input value={parentForm.relationshipType} onChange={(e) => setParentForm({ ...parentForm, relationshipType: e.target.value })} placeholder="Relation (Father/Mother)" className="rounded-xl border border-slate-200 bg-white px-3 py-2" />
              <input required value={parentForm.fatherName} onChange={(e) => setParentForm({ ...parentForm, fatherName: e.target.value })} placeholder="Parent Name" className="rounded-xl border border-slate-200 bg-white px-3 py-2" />
              <input required value={parentForm.fatherPhone} onChange={(e) => setParentForm({ ...parentForm, fatherPhone: e.target.value })} placeholder="Phone" className="rounded-xl border border-slate-200 bg-white px-3 py-2" />
              <button type="submit" className="rounded-xl bg-blue-600 text-white font-semibold py-2">Link Parent Record</button>
            </form>
            {(Array.isArray(tabData) ? tabData : []).map((p) => (
              <div key={p.link_id} className="p-3 rounded-xl border border-slate-200 flex justify-between">
                <div><strong>{p.relationship_type}:</strong> {p.father_name || p.mother_name || p.guardian_name} • {p.father_phone || p.guardian_phone}</div>
                <span className="text-emerald-700 font-bold uppercase text-[10px]">{p.verification_status}</span>
              </div>
            ))}
          </div>
        )}

        {activeTab === 'academics' && (
          <table className="w-full text-left text-xs">
            <thead><tr className="border-b border-slate-200 text-[11px] uppercase text-slate-500"><th className="py-2 px-3">Academic Year</th><th className="py-2 px-3">Branch</th><th className="py-2 px-3">Section</th><th className="py-2 px-3">Roll #</th><th className="py-2 px-3">Status</th></tr></thead>
            <tbody className="divide-y divide-slate-100">
              {(Array.isArray(tabData) ? tabData : []).map((enr) => (
                <tr key={enr.id}><td className="py-2 px-3 font-semibold">{enr.academic_year_name}</td><td className="py-2 px-3 font-bold text-blue-700">{enr.branch_code}</td><td className="py-2 px-3">{enr.section_name || '—'}</td><td className="py-2 px-3 font-mono">{enr.roll_number || '—'}</td><td className="py-2 px-3 uppercase font-bold text-[10px]">{enr.status}</td></tr>
              ))}
            </tbody>
          </table>
        )}

        {activeTab === 'attendance' && tabData?.summary && (
          <div className="space-y-5">
            <div className="grid grid-cols-2 md:grid-cols-6 gap-3">
              <StatTile label="Attendance Rate" value={`${tabData.summary.attendance_pct}%`} tone={Number(tabData.summary.attendance_pct) >= Number(tabData.policy?.minimum_percentage || 75) ? 'emerald' : 'rose'} />
              <StatTile label="Present Days" value={tabData.summary.present_days} sub={`of ${tabData.summary.total_sessions} eligible`} tone="blue" />
              <StatTile label="Absent Days" value={tabData.summary.absent_days} tone="rose" />
              <StatTile label="Approved Leave" value={tabData.summary.leave_days ?? 0} tone="slate" />
              <StatTile label="Late Arrivals" value={tabData.summary.late_days ?? 0} tone="amber" />
              <StatTile label="OD / Half Day" value={`${tabData.summary.od_days ?? 0} / ${tabData.summary.half_days ?? 0}`} tone="slate" />
            </div>

            {Number(tabData.summary.total_sessions) > 0 && Number(tabData.summary.attendance_pct) < Number(tabData.policy?.minimum_percentage || 75) && (
              <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-900 font-semibold">
                Attendance Shortage Warning: Student is below the required institutional minimum of {tabData.policy?.minimum_percentage || 75}%.
              </div>
            )}

            {Boolean(tabData.subjectWise?.length) && (
              <div className="space-y-2">
                <h4 className="text-xs font-bold uppercase text-slate-500">Subject-Wise Attendance</h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs">
                  {tabData.subjectWise.map((sb) => {
                    const pct = sb.total ? Math.round((sb.attended * 100) / sb.total) : 0;
                    return (
                      <div key={sb.subject_code} className="p-3 rounded-xl border border-slate-200 flex items-center justify-between">
                        <div>
                          <div className="font-bold text-slate-900">{sb.subject_name}</div>
                          <div className="text-[11px] text-slate-500">{sb.attended}/{sb.total} attended • {sb.absent} abs</div>
                        </div>
                        <span className={`px-2 py-0.5 rounded-full font-bold ${pct >= Number(tabData.policy?.minimum_percentage || 75) ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'}`}>{pct}%</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
              <div className="space-y-2">
                <h4 className="font-bold uppercase text-slate-500">Monthly Summary</h4>
                <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
                  {(tabData.monthly || []).map((m) => (
                    <div key={m.month_key} className="px-3 py-2 flex items-center justify-between bg-white">
                      <span className="font-semibold text-slate-800">{m.month_key}</span>
                      <span className="text-slate-600">{m.present} P • {m.absent ?? 0} A • {m.on_leave ?? 0} L / {m.total}</span>
                    </div>
                  ))}
                  {!tabData.monthly?.length && <div className="px-3 py-4 text-slate-400 text-center">No monthly attendance records yet.</div>}
                </div>
              </div>
              <div className="space-y-2">
                <h4 className="font-bold uppercase text-slate-500">Recent Daily History</h4>
                <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden max-h-60 overflow-y-auto">
                  {(tabData.recent || []).map((r) => (
                    <div key={r.id} className="px-3 py-2 flex items-center justify-between bg-white">
                      <div>
                        <div className="font-semibold text-slate-800">{String(r.session_date).slice(0, 10)} {r.session_period ? `• P${r.session_period}` : '• Daily'}</div>
                        <div className="text-[11px] text-slate-500">{r.subject_name}</div>
                      </div>
                      <span className={`px-2 py-0.5 rounded-full font-bold ${String(r.status).toLowerCase() === 'present' ? 'bg-emerald-50 text-emerald-700' : String(r.status).toLowerCase() === 'absent' ? 'bg-rose-50 text-rose-700' : 'bg-amber-50 text-amber-700'}`}>{r.status}</span>
                    </div>
                  ))}
                  {!tabData.recent?.length && <div className="px-3 py-4 text-slate-400 text-center">No daily attendance logs yet.</div>}
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'exams' && (
          <table className="w-full text-left text-xs">
            <thead><tr className="border-b border-slate-200 text-[11px] uppercase text-slate-500"><th className="py-2 px-3">Examination</th><th className="py-2 px-3">Subject</th><th className="py-2 px-3">Marks</th><th className="py-2 px-3">Grade</th></tr></thead>
            <tbody className="divide-y divide-slate-100">
              {(Array.isArray(tabData) ? tabData : []).length === 0 ? <tr><td colSpan={4} className="py-6 text-center text-slate-400">No examination marks published for this student yet.</td></tr> : tabData.map((m) => <tr key={m.id}><td className="py-2 px-3">{m.exam_title || m.exam_name}</td><td className="py-2 px-3 font-semibold">{m.subject_name}</td><td className="py-2 px-3 font-bold">{m.is_absent ? 'ABSENT' : `${m.marks_obtained} / ${m.maximum_marks}`}</td><td className="py-2 px-3">{m.grade || '—'}</td></tr>)}
            </tbody>
          </table>
        )}

        {activeTab === 'fees' && tabData?.summary && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <StatTile label="Total Assigned Fees" value={`₹${tabData.summary.totalAssigned.toLocaleString()}`} tone="slate" />
            <StatTile label="Verified Paid" value={`₹${tabData.summary.verifiedPaid.toLocaleString()}`} tone="emerald" />
            <StatTile label="Pending Balance" value={`₹${tabData.summary.pendingBalance.toLocaleString()}`} tone="rose" />
          </div>
        )}

        {activeTab === 'documents' && (
          <div className="divide-y divide-slate-100 text-xs">
            {(Array.isArray(tabData) ? tabData : []).map((d) => (
              <div key={d.id} className="py-2.5 flex items-center justify-between">
                <div><strong>{d.document_title}</strong> ({d.document_category}) • Status: <span className="font-bold uppercase text-blue-700">{d.verification_status}</span></div>
                <button type="button" onClick={async () => {
                  const dl = await apiClient.get(`/students/documents/${d.id}/download`);
                  setNotice({ type: 'success', message: `Signed private token issued (${dl.data?.data?.signedToken?.slice(0, 8)}...)` });
                }} className="inline-flex items-center gap-1 px-3 py-1 rounded-lg border border-slate-200 font-semibold"><Download className="w-3.5 h-3.5" /> Signed Link</button>
              </div>
            ))}
          </div>
        )}

        {activeTab === 'account' && st && (
          <div className="space-y-4 text-xs">
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between">
              <div>
                <div className="font-bold text-slate-900">Portal Username: {st.username || 'Not Provisioned Yet'}</div>
                <div className="text-slate-500">Email: {st.college_email || st.personal_email} • Last Login: {st.last_login_at ? new Date(st.last_login_at).toLocaleString() : 'Never'}</div>
              </div>
              <button type="button" onClick={async () => {
                await apiClient.post(`/students/${selectedId}/portal-access`, { action: st.user_id ? 'reset_password' : 'create' });
                setNotice({ type: 'success', message: st.user_id ? 'Password reset token dispatched' : 'Portal login created safely' });
                loadHeader();
              }} className="px-4 py-2 rounded-xl bg-blue-600 text-white font-semibold">
                {st.user_id ? 'Send Password Reset' : 'Create Student Login'}
              </button>
            </div>
          </div>
        )}

        {activeTab === 'activity' && tabData && (
          <div className="divide-y divide-slate-100 text-xs">
            {(tabData.activityLogs || []).map((a) => (
              <div key={a.id} className="py-2 flex justify-between">
                <span><strong>{a.action}</strong> — {a.reason} ({a.actor_role})</span>
                <span className="text-slate-400 tabular-nums">{new Date(a.created_at).toLocaleString()}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
