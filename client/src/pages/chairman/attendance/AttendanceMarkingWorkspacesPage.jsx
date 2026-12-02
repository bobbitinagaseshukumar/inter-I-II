import React, { useState, useEffect, useCallback } from 'react';
import { QrCode, CheckCircle2, Save, Users, Clock, AlertTriangle } from 'lucide-react';
import apiClient from '../../../api/client';
import { PageTransition } from '../../../components/common/PageTransition';
import { useToast } from '../../../hooks';

export default function AttendanceMarkingWorkspacesPage({ mode = 'daily' }) {
  const toast = useToast();
  const [refs, setRefs] = useState({ academicYears: [], branches: [], sections: [], subjects: [], faculty: [] });
  const [timetableSlots, setTimetableSlots] = useState([]);
  const [scope, setScope] = useState({
    academicYearId: '',
    branchId: '',
    sectionId: '',
    sessionDate: new Date().toISOString().slice(0, 10),
    sessionPeriod: '',
    subjectId: '',
    timetableEntryId: '',
    sessionType: mode === 'period-wise' ? 'period' : 'daily',
  });
  const [rosterData, setRosterData] = useState({ session: null, holiday: null, roster: [] });
  const [marks, setMarks] = useState({});
  const [notes, setNotes] = useState('');
  const [isCancelledClass, setIsCancelledClass] = useState(false);
  const [cancellationReason, setCancellationReason] = useState('');
  const [confirmAllOpen, setConfirmAllOpen] = useState(false);
  const [qrToken, setQrToken] = useState(null);
  const [saving, setSaving] = useState(false);

  const loadRefs = useCallback(async () => {
    try {
      const [rRes, ttRes] = await Promise.all([
        apiClient.get('/attendance/v2/reference-options'),
        apiClient.get('/timetables/v2/entries'),
      ]);
      const rData = rRes.data?.data || rRes.data || {};
      setRefs(rData);
      setTimetableSlots(ttRes.data?.data || ttRes.data || []);
      setScope((p) => ({
        ...p,
        academicYearId: p.academicYearId || rData.academicYears?.find((y) => y.is_current)?.id || rData.academicYears?.[0]?.id || '',
        branchId: p.branchId || rData.branches?.[0]?.id || '',
        sectionId: p.sectionId || rData.sections?.[0]?.id || '',
      }));
    } catch {
      toast.error('Failed to load attendance reference data');
    }
  }, []);

  useEffect(() => {
    loadRefs();
  }, [loadRefs]);

  const loadRoster = useCallback(async () => {
    if (!scope.sectionId || !scope.sessionDate) return;
    try {
      const res = await apiClient.get('/attendance/v2/roster', {
        params: {
          academicYearId: scope.academicYearId || undefined,
          sectionId: scope.sectionId,
          sessionDate: scope.sessionDate,
          sessionPeriod: scope.sessionPeriod || undefined,
          sessionType: mode === 'period-wise' ? 'period' : 'daily',
        },
      });
      const d = res.data?.data || res.data || { roster: [] };
      setRosterData(d);
      const init = {};
      for (const s of d.roster || []) {
        init[s.student_id] = s.status || 'Not Marked';
      }
      setMarks(init);
    } catch {
      toast.error('Failed to load enrolled student roster');
    }
  }, [scope.academicYearId, scope.sectionId, scope.sessionDate, scope.sessionPeriod, mode]);

  useEffect(() => {
    loadRoster();
  }, [loadRoster]);

  const handleBulkAllPresentConfirmed = () => {
    const next = {};
    for (const s of rosterData.roster || []) {
      next[s.student_id] = s.approvedLeaveType ? 'On Leave' : 'Present';
    }
    setMarks(next);
    setConfirmAllOpen(false);
    toast.success('All eligible students marked Present (review & click Save Attendance)');
  };

  const submitAttendance = async (allowUpdate = false) => {
    if (!scope.sectionId) return toast.error('Select a section first');
    const sec = refs.sections?.find((s) => String(s.id) === String(scope.sectionId));
    const records = isCancelledClass
      ? []
      : (rosterData.roster || [])
          .filter((s) => (marks[s.student_id] || 'Not Marked') !== 'Not Marked')
          .map((s) => ({
            studentId: s.student_id,
            enrollmentId: s.enrollment_id,
            status: marks[s.student_id],
          }));
    if (!isCancelledClass && !records.length) return toast.error('Mark at least one student status before saving');
    if (isCancelledClass && (!cancellationReason || cancellationReason.trim().length < 3)) {
      return toast.error('Provide a short reason when marking a class as cancelled');
    }

    setSaving(true);
    try {
      await apiClient.post(
        '/attendance/v2/sessions',
        {
          academicYearId: Number(scope.academicYearId),
          branchId: Number(sec?.branch_id || scope.branchId),
          yearId: sec?.year_id ? Number(sec.year_id) : null,
          sectionId: Number(scope.sectionId),
          subjectId: scope.subjectId ? Number(scope.subjectId) : null,
          timetableEntryId: scope.timetableEntryId || null,
          sessionDate: scope.sessionDate,
          sessionPeriod: scope.sessionPeriod ? Number(scope.sessionPeriod) : null,
          sessionType: mode === 'period-wise' ? 'period' : 'daily',
          notes,
          allowUpdate: allowUpdate || Boolean(rosterData.session),
          bulkMarkConfirmed: true,
          isCancelledClass,
          cancellationReason: isCancelledClass ? cancellationReason.trim() : null,
          records,
        },
        { headers: { 'Idempotency-Key': `att-${scope.sectionId}-${scope.sessionDate}-${Date.now()}` } }
      );
      toast.success(isCancelledClass ? 'Class recorded as cancelled (excluded from student %)!' : 'Attendance synchronized with PostgreSQL cleanly');
      loadRoster();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to save attendance');
    } finally {
      setSaving(false);
    }
  };

  const generateQr = async () => {
    const sec = refs.sections?.find((s) => String(s.id) === String(scope.sectionId));
    if (!sec) return;
    try {
      const res = await apiClient.post('/attendance/v2/qr/generate', {
        academicYearId: Number(scope.academicYearId),
        branchId: Number(sec.branch_id),
        sectionId: Number(sec.id),
        subjectId: scope.subjectId ? Number(scope.subjectId) : null,
        timetableEntryId: scope.timetableEntryId || null,
        sessionDate: scope.sessionDate,
        sessionPeriod: scope.sessionPeriod ? Number(scope.sessionPeriod) : 1,
        ttlSeconds: 180,
      });
      setQrToken(res.data?.data || res.data);
      toast.success('Time-limited dynamic QR token active (180 seconds)');
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not generate QR token');
    }
  };

  const titles = {
    daily: 'Daily Class Attendance Sheet',
    mark: 'Mark Attendance Workbench',
    bulk: 'Bulk Section Attendance Entry',
    'period-wise': 'Timetable-Linked Period-wise Attendance & QR Session',
  };

  return (
    <PageTransition>
      <div className="space-y-6">
        <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-2xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-blue-600">Real Enrollment Roster</span>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 mt-0.5">{titles[mode]}</h1>
          </div>
          <div className="flex flex-wrap gap-2">
            <button onClick={() => setConfirmAllOpen(true)} className="px-3.5 py-2 text-xs font-semibold rounded-xl border border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100">
              Mark All Present...
            </button>
            <button onClick={generateQr} className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl border border-indigo-200 bg-indigo-50 text-indigo-800">
              <QrCode className="w-3.5 h-3.5" /> Start QR Window
            </button>
            <button onClick={() => submitAttendance()} disabled={saving} className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-xl bg-blue-600 hover:bg-blue-700 text-white">
              <Save className="w-3.5 h-3.5" /> {rosterData.session ? 'Update Saved Attendance' : 'Save Attendance'}
            </button>
          </div>
        </div>

        {/* Scope Selector */}
        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-2xs grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <select value={scope.academicYearId} onChange={(e) => setScope((p) => ({ ...p, academicYearId: e.target.value }))} className="px-3 py-2 text-xs border border-slate-200 rounded-xl bg-white">
            {refs.academicYears?.map((y) => <option key={y.id} value={y.id}>{y.name}</option>)}
          </select>
          <input type="date" value={scope.sessionDate} onChange={(e) => setScope((p) => ({ ...p, sessionDate: e.target.value }))} className="px-3 py-2 text-xs border border-slate-200 rounded-xl" />
          <select value={scope.sectionId} onChange={(e) => setScope((p) => ({ ...p, sectionId: e.target.value }))} className="px-3 py-2 text-xs border border-slate-200 rounded-xl bg-white">
            {refs.sections?.map((s) => <option key={s.id} value={s.id}>{s.code} — {s.name}</option>)}
          </select>
          {mode === 'period-wise' && (
            <select
              value={scope.timetableEntryId}
              onChange={(e) => {
                const slot = timetableSlots.find((x) => x.id === e.target.value);
                setScope((p) => ({
                  ...p,
                  timetableEntryId: e.target.value,
                  subjectId: slot?.subject_id || '',
                  sessionPeriod: slot?.period_number || '',
                }));
              }}
              className="px-3 py-2 text-xs border border-slate-200 rounded-xl bg-white lg:col-span-2"
            >
              <option value="">Select Scheduled Timetable Slot ({timetableSlots.length})</option>
              {timetableSlots.filter((t) => !scope.sectionId || String(t.section_id) === String(scope.sectionId)).map((t) => (
                <option key={t.id} value={t.id}>Day {t.day_of_week} • {t.period_name} • {t.subject_name} ({t.faculty_name})</option>
              ))}
            </select>
          )}
        </div>

        {rosterData.holiday && (
          <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 text-xs text-amber-900 font-semibold flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-700" />
            Calendar Notice: "{rosterData.holiday.holiday_name}" ({rosterData.holiday.day_category}) falls on {scope.sessionDate}.
          </div>
        )}

        {qrToken && (
          <div className="bg-indigo-50 border border-indigo-200 rounded-2xl p-4 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="font-bold text-indigo-950">Active Dynamic QR Attendance Token (One Scan Per Enrolled Student)</div>
              <div className="font-mono text-sm font-bold text-indigo-700 mt-1">{qrToken.token_code}</div>
              <div className="text-indigo-700 mt-0.5">Expires at: {new Date(qrToken.expires_at).toLocaleTimeString()}</div>
            </div>
            <button onClick={() => setQrToken(null)} className="px-3 py-1.5 rounded-lg bg-white border border-indigo-200 font-semibold text-indigo-700">Hide Token</button>
          </div>
        )}

        {rosterData.session?.is_locked && (
          <div className="bg-rose-50 border border-rose-200 rounded-2xl p-4 text-xs text-rose-900 font-semibold">
            Session Locked: Authorized Chairman or Principal must reopen this session in "Attendance Approval & Locking" before modifications are permitted.
          </div>
        )}

        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-2xs flex flex-wrap items-center justify-between gap-3 text-xs">
          <label className="inline-flex items-center gap-2 font-semibold text-slate-800 cursor-pointer">
            <input type="checkbox" checked={isCancelledClass} onChange={(e) => setIsCancelledClass(e.target.checked)} />
            Mark Class / Period as Cancelled (Preserved in Audit Trail, Excluded from Student Denominator)
          </label>
          {isCancelledClass && (
            <input
              value={cancellationReason}
              onChange={(e) => setCancellationReason(e.target.value)}
              placeholder="Cancellation reason (e.g. Faculty Seminar / Weather Closure)..."
              className="flex-1 min-w-[240px] px-3 py-1.5 border border-amber-300 bg-amber-50/40 rounded-xl"
            />
          )}
        </div>

        {/* Roster Sheet */}
        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-bold text-slate-800">{rosterData.roster?.length || 0} Enrolled Student(s)</span>
            <span className={`px-2.5 py-0.5 rounded-full font-semibold ${rosterData.session ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>
              {rosterData.session ? `Saved Session (${rosterData.session.approval_status})` : 'Not Yet Marked'}
            </span>
          </div>

          <div className="space-y-2">
            {(rosterData.roster || []).map((st) => {
              const cur = marks[st.student_id] || 'Not Marked';
              return (
                <div key={st.student_id} className="p-3 rounded-xl border border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-3 bg-slate-50/40">
                  <div>
                    <div className="font-bold text-sm text-slate-900">{st.full_name}</div>
                    <div className="text-xs text-slate-500">
                      {st.admission_number} {st.roll_number ? `• Roll #${st.roll_number}` : ''}
                      {st.approvedLeaveType && <span className="ml-2 text-blue-700 font-semibold">• Approved {st.approvedLeaveType} Leave</span>}
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {['Present', 'Absent', 'On Leave', 'Late', 'Not Marked'].map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => setMarks((p) => ({ ...p, [st.student_id]: opt }))}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                          cur === opt
                            ? opt === 'Present'
                              ? 'bg-emerald-600 text-white border-emerald-600'
                              : opt === 'Absent'
                              ? 'bg-rose-600 text-white border-rose-600'
                              : opt === 'Late'
                              ? 'bg-amber-600 text-white border-amber-600'
                              : opt === 'On Leave'
                              ? 'bg-blue-600 text-white border-blue-600'
                              : 'bg-slate-700 text-white border-slate-700'
                            : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
            {!rosterData.roster?.length && <p className="text-xs text-slate-400 py-6 text-center">No active enrollments found for selected section & academic year.</p>}
          </div>
        </div>

        {/* Explicit Bulk Confirmation Dialog */}
        {confirmAllOpen && (
          <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl max-w-sm w-full p-5 space-y-3 shadow-xl">
              <h3 className="text-sm font-bold text-slate-900">Confirm Bulk Mark Present</h3>
              <p className="text-xs text-slate-600">
                Mark all {rosterData.roster?.length || 0} enrolled students without approved leaves as <strong>Present</strong>? You can still adjust individual absentees before saving.
              </p>
              <div className="flex justify-end gap-2 pt-2">
                <button onClick={() => setConfirmAllOpen(false)} className="px-3 py-1.5 text-xs font-semibold border border-slate-200 rounded-xl">Cancel</button>
                <button onClick={handleBulkAllPresentConfirmed} className="px-4 py-1.5 text-xs font-semibold bg-emerald-600 text-white rounded-xl">Confirm Mark Present</button>
              </div>
            </div>
          </div>
        )}
      </div>
    </PageTransition>
  );
}
