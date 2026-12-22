import React, { useState, useEffect, useCallback } from 'react';
import { QrCode, Save, AlertTriangle, RotateCcw, CheckSquare } from 'lucide-react';
import apiClient from '../../../api/client';
import { PageTransition } from '../../../components/common/PageTransition';
import { useToast } from '../../../hooks';

const ALL_STATUSES = ['Present', 'Absent', 'On Leave', 'Late', 'Half Day', 'On Duty', 'Medical Leave', 'Not Marked'];

const STATUS_STYLE = {
  Present: 'bg-emerald-600 text-white border-emerald-600',
  Absent: 'bg-rose-600 text-white border-rose-600',
  Late: 'bg-amber-600 text-white border-amber-600',
  'On Leave': 'bg-blue-600 text-white border-blue-600',
  'Medical Leave': 'bg-sky-600 text-white border-sky-600',
  'On Duty': 'bg-violet-600 text-white border-violet-600',
  'Half Day': 'bg-orange-600 text-white border-orange-600',
  'Not Marked': 'bg-slate-700 text-white border-slate-700',
};

export default function AttendanceMarkingWorkspacesPage({ mode = 'daily' }) {
  const toast = useToast();
  const [refs, setRefs] = useState({ academicYears: [], branches: [], sections: [], subjects: [], faculty: [] });
  const [timetableSlots, setTimetableSlots] = useState([]);
  const [myTodaySlots, setMyTodaySlots] = useState([]);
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
  const [initialMarks, setInitialMarks] = useState({});
  const [metaFields, setMetaFields] = useState({}); // studentId -> { arrivalTime, departureTime, remarks }
  const [selectedIds, setSelectedIds] = useState([]);
  const [bulkStatus, setBulkStatus] = useState('Present');
  const [pendingBulkAction, setPendingBulkAction] = useState(null); // { label, apply }
  const [notes, setNotes] = useState('');
  const [isCancelledClass, setIsCancelledClass] = useState(false);
  const [cancellationReason, setCancellationReason] = useState('');
  const [qrToken, setQrToken] = useState(null);
  const [saving, setSaving] = useState(false);

  const loadRefs = useCallback(async () => {
    try {
      const [rRes, ttRes, myTtRes] = await Promise.all([
        apiClient.get('/attendance/v2/reference-options'),
        apiClient.get('/timetables/v2/entries').catch(() => ({ data: { data: [] } })),
        apiClient.get('/attendance/v2/faculty/my-today-timetable').catch(() => ({ data: { data: { slots: [] } } })),
      ]);
      const rData = rRes.data?.data || rRes.data || {};
      setRefs(rData);
      setTimetableSlots(ttRes.data?.data || ttRes.data || []);
      setMyTodaySlots(myTtRes.data?.data?.slots || []);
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
      const initMeta = {};
      for (const s of d.roster || []) {
        init[s.student_id] = s.status || 'Not Marked';
        initMeta[s.student_id] = {
          arrivalTime: s.arrivalTime || '',
          departureTime: s.departureTime || '',
          remarks: s.remarks || '',
        };
      }
      setMarks(init);
      setInitialMarks(init);
      setMetaFields(initMeta);
      setSelectedIds([]);
    } catch {
      toast.error('Failed to load enrolled student roster');
    }
  }, [scope.academicYearId, scope.sectionId, scope.sessionDate, scope.sessionPeriod, mode]);

  useEffect(() => {
    loadRoster();
  }, [loadRoster]);

  const toggleSelect = (studentId) => {
    setSelectedIds((prev) => (prev.includes(studentId) ? prev.filter((id) => id !== studentId) : [...prev, studentId]));
  };

  const toggleSelectAll = () => {
    const all = (rosterData.roster || []).map((s) => s.student_id);
    setSelectedIds((prev) => (prev.length === all.length ? [] : all));
  };

  const queueBulkAction = (label, statusToApply, targetSelectedOnly = false) => {
    if (targetSelectedOnly && !selectedIds.length) {
      return toast.error('Select at least one student checkbox first');
    }
    setPendingBulkAction({
      label,
      apply: () => {
        setMarks((prev) => {
          const next = { ...prev };
          const list = targetSelectedOnly
            ? (rosterData.roster || []).filter((s) => selectedIds.includes(s.student_id))
            : rosterData.roster || [];
          for (const s of list) {
            next[s.student_id] = !targetSelectedOnly && statusToApply === 'Present' && s.approvedLeaveType ? 'On Leave' : statusToApply;
          }
          return next;
        });
        setPendingBulkAction(null);
        toast.success(`Applied "${statusToApply}" (${targetSelectedOnly ? `${selectedIds.length} selected` : 'all eligible'}). Review & save.`);
      },
    });
  };

  const clearUnsavedChanges = () => {
    setMarks({ ...initialMarks });
    setSelectedIds([]);
    toast.success('Unsaved changes cleared back to last saved state');
  };

  const submitAttendance = async (allowUpdate = false) => {
    if (!scope.sectionId) return toast.error('Select a section first');
    if (rosterData.session?.is_locked) return toast.error('This session is locked. Reopen it from Approvals first.');

    const sec = refs.sections?.find((s) => String(s.id) === String(scope.sectionId));
    const records = isCancelledClass
      ? []
      : (rosterData.roster || [])
          .filter((s) => (marks[s.student_id] || 'Not Marked') !== 'Not Marked')
          .map((s) => ({
            studentId: s.student_id,
            enrollmentId: s.enrollment_id,
            status: marks[s.student_id],
            arrivalTime: metaFields[s.student_id]?.arrivalTime || null,
            departureTime: metaFields[s.student_id]?.departureTime || null,
            remarks: metaFields[s.student_id]?.remarks || null,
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
        { headers: { 'Idempotency-Key': `att-${scope.sectionId}-${scope.sessionDate}-${scope.sessionPeriod || 0}-${Date.now()}` } }
      );
      toast.success(isCancelledClass ? 'Class recorded as cancelled (excluded from student %)' : 'Attendance saved to Neon PostgreSQL cleanly');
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
    daily: 'Daily Attendance Register & Roll Call',
    mark: 'Attendance Marking Workbench',
    bulk: 'Bulk Section Attendance Entry',
    'period-wise': 'Period-Wise Timetable Attendance & QR Session',
  };

  const sectionSlots = timetableSlots.filter((t) => !scope.sectionId || String(t.section_id) === String(scope.sectionId));

  return (
    <PageTransition>
      <div className="space-y-5">
        <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-2xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-blue-600">Real Enrollment Roster • Zero Duplicates</span>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 mt-0.5">{titles[mode]}</h1>
          </div>
          <div className="flex flex-wrap gap-2">
            <button onClick={generateQr} className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl border border-indigo-200 bg-indigo-50 text-indigo-800">
              <QrCode className="w-3.5 h-3.5" /> Start QR Window
            </button>
            <button onClick={() => submitAttendance()} disabled={saving || Boolean(rosterData.session?.is_locked)} className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white">
              <Save className="w-3.5 h-3.5" /> {rosterData.session ? 'Update Saved Attendance' : 'Save Attendance'}
            </button>
          </div>
        </div>

        {/* Faculty Quick Timetable Today */}
        {myTodaySlots.length > 0 && (
          <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-2xs space-y-2">
            <div className="text-xs font-bold text-slate-800">My Assigned Periods Today</div>
            <div className="flex flex-wrap gap-2">
              {myTodaySlots.map((slot) => (
                <button
                  key={slot.id}
                  type="button"
                  onClick={() =>
                    setScope((p) => ({
                      ...p,
                      academicYearId: slot.academic_year_id || p.academicYearId,
                      branchId: slot.branch_id || p.branchId,
                      sectionId: slot.section_id,
                      subjectId: slot.subject_id || '',
                      timetableEntryId: slot.id,
                      sessionPeriod: slot.period_number || '',
                      sessionType: 'period',
                    }))
                  }
                  className={`px-3 py-2 rounded-xl border text-left text-xs ${slot.attendance_submitted ? 'bg-emerald-50 border-emerald-200 text-emerald-900' : 'bg-blue-50 border-blue-200 text-blue-900'}`}
                >
                  <div className="font-bold">P{slot.period_number || ''} • {slot.subject_name}</div>
                  <div className="text-[11px]">{slot.branch_code} {slot.section_code} • {slot.attendance_submitted ? 'Submitted' : 'Pending'}</div>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Scope Selector */}
        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-2xs grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
          <select value={scope.academicYearId} onChange={(e) => setScope((p) => ({ ...p, academicYearId: e.target.value }))} className="px-3 py-2 border border-slate-200 rounded-xl bg-white">
            {refs.academicYears?.map((y) => <option key={y.id} value={y.id}>{y.name}</option>)}
          </select>
          <input type="date" value={scope.sessionDate} onChange={(e) => setScope((p) => ({ ...p, sessionDate: e.target.value }))} className="px-3 py-2 border border-slate-200 rounded-xl" />
          <select value={scope.sectionId} onChange={(e) => setScope((p) => ({ ...p, sectionId: e.target.value, timetableEntryId: '' }))} className="px-3 py-2 border border-slate-200 rounded-xl bg-white">
            {refs.sections?.map((s) => <option key={s.id} value={s.id}>{s.code} — {s.name}</option>)}
          </select>
          {mode === 'period-wise' && (
            <>
              <select
                value={scope.timetableEntryId}
                onChange={(e) => {
                  const slot = timetableSlots.find((x) => x.id === e.target.value);
                  setScope((p) => ({
                    ...p,
                    timetableEntryId: e.target.value,
                    subjectId: slot?.subject_id || p.subjectId,
                    sessionPeriod: slot?.period_number || p.sessionPeriod,
                  }));
                }}
                className="px-3 py-2 border border-slate-200 rounded-xl bg-white"
              >
                <option value="">Scheduled Slot ({sectionSlots.length})</option>
                {sectionSlots.map((t) => (
                  <option key={t.id} value={t.id}>Day {t.day_of_week} • {t.period_name} • {t.subject_name} ({t.faculty_name})</option>
                ))}
              </select>
              <select value={scope.subjectId} onChange={(e) => setScope((p) => ({ ...p, subjectId: e.target.value }))} className="px-3 py-2 border border-slate-200 rounded-xl bg-white">
                <option value="">Subject (optional)</option>
                {refs.subjects?.map((sub) => <option key={sub.id} value={sub.id}>{sub.code} — {sub.name}</option>)}
              </select>
            </>
          )}
        </div>

        {/* Bulk Actions Toolbar */}
        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-2xs flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <button onClick={toggleSelectAll} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 font-semibold">
              <CheckSquare className="w-3.5 h-3.5" /> {selectedIds.length === (rosterData.roster?.length || 0) && selectedIds.length > 0 ? 'Unselect All' : 'Select All'} ({selectedIds.length})
            </button>
            <button onClick={() => queueBulkAction(`Mark all ${rosterData.roster?.length || 0} eligible students Present (approved leaves preserved)?`, 'Present', false)} className="px-3 py-1.5 rounded-lg border border-emerald-300 bg-emerald-50 text-emerald-800 font-semibold">
              Mark All Present
            </button>
            <button onClick={() => queueBulkAction(`Mark ${selectedIds.length} selected student(s) Present?`, 'Present', true)} className="px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 font-semibold">
              Selected → Present
            </button>
            <button onClick={() => queueBulkAction(`Mark ${selectedIds.length} selected student(s) Absent?`, 'Absent', true)} className="px-3 py-1.5 rounded-lg border border-rose-200 bg-rose-50 text-rose-800 font-semibold">
              Selected → Absent
            </button>
            <div className="inline-flex items-center gap-1">
              <select value={bulkStatus} onChange={(e) => setBulkStatus(e.target.value)} className="px-2 py-1.5 border border-slate-200 rounded-lg bg-white">
                {ALL_STATUSES.filter((s) => s !== 'Not Marked').map((st) => <option key={st} value={st}>{st}</option>)}
              </select>
              <button onClick={() => queueBulkAction(`Apply "${bulkStatus}" to ${selectedIds.length} selected student(s)?`, bulkStatus, true)} className="px-2.5 py-1.5 rounded-lg bg-slate-800 text-white font-semibold">
                Apply
              </button>
            </div>
          </div>
          <button onClick={clearUnsavedChanges} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 font-semibold">
            <RotateCcw className="w-3.5 h-3.5" /> Clear Unsaved
          </button>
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
              <div className="font-bold text-indigo-950">Active Dynamic QR Attendance Token (Time-Limited • Replay Protected)</div>
              <div className="font-mono text-sm font-bold text-indigo-700 mt-1 select-all">{qrToken.token_code}</div>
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
            Mark Class / Period as Cancelled (Excluded from Student Denominator)
          </label>
          {isCancelledClass ? (
            <input value={cancellationReason} onChange={(e) => setCancellationReason(e.target.value)} placeholder="Cancellation reason..." className="flex-1 min-w-[240px] px-3 py-1.5 border border-amber-300 bg-amber-50/40 rounded-xl" />
          ) : (
            <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Optional session remarks..." className="flex-1 min-w-[240px] px-3 py-1.5 border border-slate-200 rounded-xl" />
          )}
        </div>

        {/* Roster Sheet */}
        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-bold text-slate-800">{rosterData.roster?.length || 0} Active Enrolled Student(s)</span>
            <span className={`px-2.5 py-0.5 rounded-full font-semibold ${rosterData.session ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>
              {rosterData.session ? `Saved Session (${rosterData.session.approval_status})` : 'Not Yet Marked'}
            </span>
          </div>

          <div className="space-y-2">
            {(rosterData.roster || []).map((st) => {
              const cur = marks[st.student_id] || 'Not Marked';
              const meta = metaFields[st.student_id] || {};
              return (
                <div key={st.student_id} className="p-3 rounded-xl border border-slate-200 flex flex-col xl:flex-row xl:items-center justify-between gap-3 bg-slate-50/40">
                  <div className="flex items-center gap-3 min-w-[220px]">
                    <input type="checkbox" checked={selectedIds.includes(st.student_id)} onChange={() => toggleSelect(st.student_id)} className="w-4 h-4 rounded" />
                    {st.profile_photo_url ? (
                      <img src={st.profile_photo_url} alt={st.full_name} className="w-8 h-8 rounded-full object-cover border border-slate-200" />
                    ) : (
                      <div className="w-8 h-8 rounded-full bg-slate-200 text-slate-600 font-bold text-[11px] flex items-center justify-center">
                        {String(st.full_name || 'S').slice(0, 1).toUpperCase()}
                      </div>
                    )}
                    <div>
                      <div className="font-bold text-sm text-slate-900">{st.full_name}</div>
                      <div className="text-xs text-slate-500">
                        {st.admission_number} {st.roll_number ? `• Roll #${st.roll_number}` : ''}
                        {st.approvedLeaveType && <span className="ml-2 text-blue-700 font-semibold">• Approved {st.approvedLeaveType} Leave</span>}
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {ALL_STATUSES.map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => setMarks((p) => ({ ...p, [st.student_id]: opt }))}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors ${
                          cur === opt ? STATUS_STYLE[opt] : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                  <div className="flex items-center gap-1.5 text-xs">
                    {cur === 'Late' && (
                      <input
                        type="time"
                        value={meta.arrivalTime || ''}
                        onChange={(e) => setMetaFields((p) => ({ ...p, [st.student_id]: { ...p[st.student_id], arrivalTime: e.target.value } }))}
                        className="px-2 py-1 border border-amber-300 rounded-lg bg-white"
                      />
                    )}
                    <input
                      value={meta.remarks || ''}
                      onChange={(e) => setMetaFields((p) => ({ ...p, [st.student_id]: { ...p[st.student_id], remarks: e.target.value } }))}
                      placeholder="Remark..."
                      className="w-32 px-2 py-1 border border-slate-200 rounded-lg bg-white"
                    />
                  </div>
                </div>
              );
            })}
            {!rosterData.roster?.length && <p className="text-xs text-slate-400 py-6 text-center">No active enrollments found for selected section & academic year.</p>}
          </div>
        </div>

        {/* Confirmation Modal for Bulk Actions */}
        {pendingBulkAction && (
          <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl max-w-sm w-full p-5 space-y-3 shadow-xl">
              <h3 className="text-sm font-bold text-slate-900">Confirm Bulk Attendance Action</h3>
              <p className="text-xs text-slate-600">{pendingBulkAction.label}</p>
              <div className="flex justify-end gap-2 pt-2">
                <button onClick={() => setPendingBulkAction(null)} className="px-3 py-1.5 text-xs font-semibold border border-slate-200 rounded-xl">Cancel</button>
                <button onClick={pendingBulkAction.apply} className="px-4 py-1.5 text-xs font-semibold bg-blue-600 text-white rounded-xl">Confirm Apply</button>
              </div>
            </div>
          </div>
        )}
      </div>
    </PageTransition>
  );
}
