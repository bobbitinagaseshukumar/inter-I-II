import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Download, Lock, CheckCircle2, RefreshCw } from 'lucide-react';
import apiClient from '../../../api/client';
import { ChairmanHeader, ToastBanner } from '../ChairmanShared';

const TABS = [
  { id: 'personal', label: 'A. Personal Details' },
  { id: 'professional', label: 'B. Professional Details' },
  { id: 'qualifications', label: 'C. Qualifications' },
  { id: 'branches', label: 'D. Branch Assignments' },
  { id: 'subjects', label: 'E. Subject Assignments' },
  { id: 'sections', label: 'F. Class & Sections' },
  { id: 'class_teacher', label: 'G. Class Teacher Roles' },
  { id: 'timetable', label: 'H. Timetable' },
  { id: 'workload', label: 'I. Workload' },
  { id: 'attendance_leave', label: 'J. Attendance & Leave' },
  { id: 'salary', label: 'K. Salary Information' },
  { id: 'documents', label: 'L. Documents' },
  { id: 'login', label: 'M. Login & Access' },
  { id: 'activity', label: 'N. Activity History' },
];

export const FacultyProfilePage = () => {
  const { facultyId } = useParams();
  const navigate = useNavigate();
  const [tab, setTab] = useState('personal');
  const [notice, setNotice] = useState(null);
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState(null);
  const [list, setList] = useState([]);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      let targetId = facultyId;
      if (!targetId) {
        const dirRes = await apiClient.get('/faculty?limit=25');
        const rows = dirRes?.data?.faculty || [];
        setList(rows);
        targetId = rows[0]?.id;
      }
      if (targetId) {
        const res = await apiClient.get(`/faculty/${targetId}`);
        setData(res?.data || null);
      }
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Unable to load faculty profile' });
    } finally {
      setLoading(false);
    }
  }, [facultyId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleAccountAction = async (action) => {
    try {
      await apiClient.post(`/faculty/${data.profile.id}/account`, { action });
      setNotice({ type: 'success', message: `Account action (${action}) completed.` });
      loadData();
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Account update failed' });
    }
  };

  const p = data?.profile;

  return (
    <div className="space-y-6">
      <ChairmanHeader
        eyebrow="Faculty Profile • Complete 14-Tab Governance Dossier"
        title={p ? `${p.first_name} ${p.last_name} (${p.employee_code})` : 'Faculty Profile'}
        subtitle={p ? `${p.designation || 'Lecturer'} · ${p.department_name || 'General Department'} · ${p.employment_status}` : 'Select a lecturer from the directory.'}
        actions={
          <div className="flex items-center gap-2">
            {!facultyId && list.length > 0 && (
              <select
                value={p?.id || ''}
                onChange={(e) => navigate(`/dashboard/chairman/faculty/${e.target.value}`)}
                className="px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-semibold"
              >
                {list.map((f) => <option key={f.id} value={f.id}>{f.employee_code} — {f.full_name}</option>)}
              </select>
            )}
            <button type="button" onClick={() => navigate('/dashboard/chairman/faculty')} className="px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-semibold inline-flex items-center gap-1">
              <ArrowLeft className="w-3.5 h-3.5" /> Directory
            </button>
          </div>
        }
      />

      <ToastBanner notice={notice} onClear={() => setNotice(null)} />

      {/* 14-Tab Selector */}
      <div className="bg-white rounded-2xl border border-slate-200 p-2.5 shadow-xs overflow-x-auto">
        <div className="flex gap-1.5 min-w-max text-xs">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`px-3 py-1.5 rounded-lg font-semibold whitespace-nowrap ${
                tab === t.id ? 'bg-blue-600 text-white' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {loading || !p ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-xs text-slate-400">Loading faculty profile tabs...</div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs text-xs space-y-4">
          {tab === 'personal' && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div><span className="text-slate-400 block">Full Name</span><strong>{p.first_name} {p.last_name}</strong></div>
              <div><span className="text-slate-400 block">Mobile</span><strong>{p.contact_phone}</strong></div>
              <div><span className="text-slate-400 block">Official Email</span><strong>{p.official_email || p.login_email || '—'}</strong></div>
              <div><span className="text-slate-400 block">Personal Email</span><strong>{p.personal_email || '—'}</strong></div>
              <div><span className="text-slate-400 block">DOB / Gender</span><strong>{p.date_of_birth ? String(p.date_of_birth).slice(0, 10) : '—'} · {p.gender || '—'}</strong></div>
              <div><span className="text-slate-400 block">Emergency Contact</span><strong>{p.emergency_contact || '—'}</strong></div>
              <div className="sm:col-span-3"><span className="text-slate-400 block">Present Address</span><strong>{p.present_address || p.permanent_address || '—'}</strong></div>
            </div>
          )}

          {tab === 'professional' && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div><span className="text-slate-400 block">Employee Code</span><strong>{p.employee_code}</strong></div>
              <div><span className="text-slate-400 block">Designation</span><strong>{p.designation}</strong></div>
              <div><span className="text-slate-400 block">Department</span><strong>{p.department_name || '—'}</strong></div>
              <div><span className="text-slate-400 block">Employment Type</span><strong>{p.employment_type}</strong></div>
              <div><span className="text-slate-400 block">Joining Date</span><strong>{p.date_of_joining ? String(p.date_of_joining).slice(0, 10) : '—'}</strong></div>
              <div><span className="text-slate-400 block">Experience</span><strong>{p.years_of_experience || 0} years</strong></div>
            </div>
          )}

          {tab === 'qualifications' && (
            <div className="space-y-2">
              {(data.qualifications || []).map((q) => (
                <div key={q.id} className="p-3 rounded-xl border border-slate-200 flex justify-between">
                  <div><strong>{q.degree}</strong> {q.specialization ? `(${q.specialization})` : ''} — {q.institution}</div>
                  <span className="text-slate-500">{q.completion_year || ''} · {q.percentage_or_cgpa || ''}</span>
                </div>
              ))}
              {!data.qualifications?.length && <p className="text-slate-400">Summary: {p.qualifications || 'None listed'}</p>}
            </div>
          )}

          {tab === 'branches' && (
            <div className="space-y-2">
              {(data.branchAssignments || []).map((b) => (
                <div key={b.id} className="p-3 rounded-xl border border-slate-200 flex justify-between">
                  <div><strong>{b.branch_code} — {b.branch_name}</strong> ({b.academic_year_name})</div>
                  <span className="px-2 py-0.5 rounded bg-slate-100 font-bold">{b.status}</span>
                </div>
              ))}
              {!data.branchAssignments?.length && <p className="text-slate-400">No branch assignments yet.</p>}
            </div>
          )}

          {(tab === 'subjects' || tab === 'sections') && (
            <div className="space-y-2">
              {(data.subjectAssignments || []).map((s) => (
                <div key={s.id} className="p-3 rounded-xl border border-slate-200 flex justify-between">
                  <div><strong>{s.subject_name} ({s.subject_code})</strong> — Section {s.section_code} ({s.branch_code})</div>
                  <span>{s.academic_year_name}</span>
                </div>
              ))}
              {!data.subjectAssignments?.length && <p className="text-slate-400">No section-subject mappings found.</p>}
            </div>
          )}

          {tab === 'class_teacher' && (
            <div className="space-y-2">
              {(data.classTeacherRoles || []).map((c) => (
                <div key={c.id} className="p-3 rounded-xl border border-slate-200 flex justify-between">
                  <div><strong>{c.assignment_type}</strong> — {c.section_code} ({c.branch_code})</div>
                  <span>{c.status} · From {String(c.effective_from).slice(0, 10)}</span>
                </div>
              ))}
              {!data.classTeacherRoles?.length && <p className="text-slate-400">No class teacher history.</p>}
            </div>
          )}

          {tab === 'timetable' && (
            <div className="space-y-2">
              {(data.timetable || []).map((t) => (
                <div key={t.id} className="p-2.5 rounded-lg border border-slate-100 bg-slate-50 flex justify-between">
                  <span>Day {t.day_of_week} · Period {t.period_number} ({String(t.start_time).slice(0, 5)}–{String(t.end_time).slice(0, 5)})</span>
                  <strong>{t.subject_name} · {t.section_code} {t.room_number ? `(Room ${t.room_number})` : ''}</strong>
                </div>
              ))}
              {!data.timetable?.length && <p className="text-slate-400">No scheduled timetable entries yet.</p>}
            </div>
          )}

          {tab === 'workload' && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="p-4 rounded-xl bg-blue-50">Scheduled Weekly Periods: <strong>{data.timetable?.length || 0} / {p.max_weekly_periods || 24}</strong></div>
              <div className="p-4 rounded-xl bg-emerald-50">Active Subjects: <strong>{data.subjectAssignments?.length || 0}</strong></div>
              <div className="p-4 rounded-xl bg-slate-50">Max Daily Cap: <strong>{p.max_daily_periods || 6} periods/day</strong></div>
            </div>
          )}

          {tab === 'attendance_leave' && (() => {
            const rows = data.attendance || [];
            const total = rows.length;
            const present = rows.filter((a) => ['present', 'late', 'on duty', 'work from home'].includes(String(a.status).toLowerCase())).length;
            const absent = rows.filter((a) => String(a.status).toLowerCase() === 'absent').length;
            const leave = rows.filter((a) => String(a.status).toLowerCase().includes('leave')).length;
            const late = rows.filter((a) => a.is_late || String(a.status).toLowerCase() === 'late').length;
            const early = rows.filter((a) => Number(a.early_departure_minutes || 0) > 0).length;
            const pct = total ? ((present * 100) / total).toFixed(1) : '0.0';
            return (
              <div className="space-y-4">
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-xs">
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200"><div className="text-slate-500">Working Days</div><div className="text-xl font-bold text-slate-900 mt-0.5">{total}</div></div>
                  <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200"><div className="text-emerald-700">Present</div><div className="text-xl font-bold text-emerald-800 mt-0.5">{present}</div></div>
                  <div className="p-3 rounded-xl bg-rose-50 border border-rose-200"><div className="text-rose-700">Absent</div><div className="text-xl font-bold text-rose-800 mt-0.5">{absent}</div></div>
                  <div className="p-3 rounded-xl bg-blue-50 border border-blue-200"><div className="text-blue-700">On Leave</div><div className="text-xl font-bold text-blue-800 mt-0.5">{leave}</div></div>
                  <div className="p-3 rounded-xl bg-amber-50 border border-amber-200"><div className="text-amber-700">Late / Early</div><div className="text-xl font-bold text-amber-800 mt-0.5">{late} / {early}</div></div>
                  <div className="p-3 rounded-xl bg-indigo-50 border border-indigo-200"><div className="text-indigo-700">Attendance %</div><div className="text-xl font-bold text-indigo-800 mt-0.5">{pct}%</div></div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <h4 className="font-bold mb-2">Daily Faculty Attendance History ({rows.length})</h4>
                    <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 border border-slate-200 rounded-xl px-3">
                      {rows.slice(0, 30).map((a) => (
                        <div key={a.id} className="flex justify-between items-center py-2 text-xs">
                          <div>
                            <div className="font-semibold text-slate-800">{String(a.attendance_date).slice(0, 10)}</div>
                            <div className="text-[11px] text-slate-500">{a.check_in_time || '—'} → {a.check_out_time || '—'} {a.working_hours ? `(${a.working_hours}h)` : ''}</div>
                          </div>
                          <span className={`px-2 py-0.5 rounded-full font-bold ${String(a.status).toLowerCase() === 'present' ? 'bg-emerald-50 text-emerald-700' : String(a.status).toLowerCase() === 'absent' ? 'bg-rose-50 text-rose-700' : 'bg-blue-50 text-blue-700'}`}>{a.status}</span>
                        </div>
                      ))}
                      {!rows.length && <p className="py-4 text-center text-slate-400">No attendance logged yet.</p>}
                    </div>
                  </div>
                  <div>
                    <h4 className="font-bold mb-2">Leave Requests ({data.leaveRequests?.length || 0})</h4>
                    <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 border border-slate-200 rounded-xl px-3">
                      {(data.leaveRequests || []).map((l) => (
                        <div key={l.id} className="flex justify-between py-2 text-xs">
                          <span>{l.leave_type_code}: {String(l.start_date).slice(0, 10)} → {String(l.end_date).slice(0, 10)}</span>
                          <strong>{l.status}</strong>
                        </div>
                      ))}
                      {!data.leaveRequests?.length && <p className="py-4 text-center text-slate-400">No leave requests found.</p>}
                    </div>
                  </div>
                </div>
              </div>
            );
          })()}

          {tab === 'salary' && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-50 p-4 rounded-xl">
                <div><span className="text-slate-400 block">Pay Grade</span><strong>{data.salaryProfile?.pay_grade || 'Standard'}</strong></div>
                <div><span className="text-slate-400 block">Basic Pay</span><strong>₹{Number(data.salaryProfile?.basic_pay || 0).toLocaleString('en-IN')}</strong></div>
                <div><span className="text-slate-400 block">Allowances</span><strong>₹{Number(data.salaryProfile?.allowances || 0).toLocaleString('en-IN')}</strong></div>
                <div><span className="text-slate-400 block">Deductions</span><strong>₹{Number(data.salaryProfile?.deductions || 0).toLocaleString('en-IN')}</strong></div>
              </div>
              <h4 className="font-bold text-slate-900">Accounting Salary Payout Ledger ({data.salaryPayouts?.length || 0})</h4>
              {(data.salaryPayouts || []).map((sp) => (
                <div key={sp.id} className="flex justify-between p-2.5 border-b border-slate-100">
                  <span>{sp.expense_title} ({sp.pay_month})</span>
                  <strong className="text-emerald-700">₹{Number(sp.amount).toLocaleString('en-IN')}</strong>
                </div>
              ))}
            </div>
          )}

          {tab === 'documents' && (
            <div className="space-y-2">
              {(data.documents || []).map((d) => (
                <div key={d.id} className="p-3 rounded-xl border border-slate-200 flex justify-between items-center">
                  <div><strong>{d.document_title}</strong> ({d.document_type}) · <span className="font-bold">{d.verification_status}</span></div>
                  <button
                    type="button"
                    onClick={async () => {
                      const dl = await apiClient.get(`/faculty/documents/${d.id}/download`);
                      setNotice({ type: 'success', message: `Private signed access token generated for ${dl?.data?.originalFilename}.` });
                    }}
                    className="px-2.5 py-1 rounded border border-slate-200 hover:bg-slate-50 inline-flex items-center gap-1 font-semibold"
                  >
                    <Download className="w-3 h-3" /> Secure Token
                  </button>
                </div>
              ))}
              {!data.documents?.length && <p className="text-slate-400">No private documents uploaded yet.</p>}
            </div>
          )}

          {tab === 'login' && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-slate-50 flex flex-wrap justify-between items-center gap-3">
                <div>
                  <p>Username: <strong>{p.login_username || 'Not provisioned'}</strong> · Email: <strong>{p.login_email || p.official_email || '—'}</strong></p>
                  <p>Account Status: <strong>{p.user_id ? (p.login_active ? 'Active' : 'Suspended / Disabled') : 'Not Created'}</strong></p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {!p.user_id ? (
                    <button type="button" onClick={() => handleAccountAction('CREATE')} className="px-3 py-1.5 rounded-lg bg-blue-600 text-white font-semibold">Create Login Account</button>
                  ) : (
                    <>
                      <button type="button" onClick={() => handleAccountAction(p.login_active ? 'DEACTIVATE' : 'ACTIVATE')} className="px-3 py-1.5 rounded-lg border border-slate-300 font-semibold">
                        {p.login_active ? 'Deactivate Login' : 'Activate Login'}
                      </button>
                      <button type="button" onClick={() => handleAccountAction('RESET_PASSWORD')} className="px-3 py-1.5 rounded-lg bg-blue-600 text-white font-semibold">Send Password Reset</button>
                    </>
                  )}
                </div>
              </div>
            </div>
          )}

          {tab === 'activity' && (
            <div className="space-y-2">
              {(data.activityLogs || []).map((a) => (
                <div key={a.id} className="p-2.5 border-b border-slate-100 flex justify-between">
                  <span><strong>{a.action}</strong> — {a.reason || ''}</span>
                  <span className="text-slate-500">{String(a.created_at).slice(0, 16).replace('T', ' ')}</span>
                </div>
              ))}
              {!data.activityLogs?.length && <p className="text-slate-400">No logged activity entries.</p>}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default FacultyProfilePage;
