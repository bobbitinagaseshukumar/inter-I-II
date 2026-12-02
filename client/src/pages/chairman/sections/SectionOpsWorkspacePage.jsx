import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { apiClient } from '../../../api/client';
import { ChairmanHeader, ToastBanner, ExportCsvButton, PrintPageButton, StatTile } from '../ChairmanShared';
import { AcademicYearSelect, UtilizationBar } from '../branches/BranchShared';

export default function SectionOpsWorkspacePage({ mode = 'allocation' }) {
  const [notice, setNotice] = useState(null);
  const [refs, setRefs] = useState({ academicYears: [], branches: [], sections: [], faculty: [], subjects: [], classrooms: [] });
  const [academicYearId, setAcademicYearId] = useState('');
  const [selectedSectionId, setSelectedSectionId] = useState('');
  const [rows, setRows] = useState([]);
  const [selectedStudents, setSelectedStudents] = useState([]);
  const [extraData, setExtraData] = useState(null);

  // Operational forms
  const [transferForm, setTransferForm] = useState({ studentId: '', targetBranchId: '', targetSectionId: '', reason: '', autoApprove: true });
  const [rollForm, setRollForm] = useState({ prefix: '', separator: '-', numberPadding: 3, startNumber: 1, autoGenerateOnAllocation: true, allowManualOverride: true });
  const [teacherForm, setTeacherForm] = useState({ sectionId: '', facultyId: '', assignmentType: 'CLASS_TEACHER', remarks: '' });
  const [roomForm, setRoomForm] = useState({ roomNumber: '', building: '', floor: '1st Floor', capacity: 60 });
  const [cfForm, setCfForm] = useState({ fieldName: '', fieldKey: '', fieldType: 'text', isRequired: false });
  const [settingsForm, setSettingsForm] = useState({ defaultMaxCapacity: 60, defaultWarningThreshold: 90, requireTransferApproval: true, autoGenerateRollOnAllocation: true, preventClassroomConflict: true, preserveRollOnTransfer: false });

  const loadRefs = useCallback(async () => {
    try {
      const [rRes, sRes] = await Promise.all([
        apiClient.get('/sections/reference-options'),
        apiClient.get('/sections', { params: { limit: 150 } }),
      ]);
      const rd = rRes.data?.data || {};
      const secs = sRes.data?.data?.sections || [];
      setRefs({
        academicYears: rd.academicYears || [],
        branches: rd.branches || [],
        sections: secs,
        faculty: rd.faculty || [],
        subjects: rd.subjects || [],
        classrooms: rd.classrooms || [],
      });
      if (secs.length && !selectedSectionId) setSelectedSectionId(String(secs[0].id));
      if (rd.settings) {
        setSettingsForm({
          defaultMaxCapacity: rd.settings.default_max_capacity ?? 60,
          defaultWarningThreshold: rd.settings.default_warning_threshold ?? 90,
          requireTransferApproval: rd.settings.require_transfer_approval !== false,
          autoGenerateRollOnAllocation: rd.settings.auto_generate_roll_on_allocation !== false,
          preventClassroomConflict: rd.settings.prevent_classroom_conflict !== false,
          preserveRollOnTransfer: Boolean(rd.settings.preserve_roll_on_transfer),
        });
      }
    } catch {}
  }, [selectedSectionId]);

  const loadWorkspace = useCallback(async () => {
    const params = { ...(academicYearId ? { academicYearId } : {}) };
    try {
      if (mode === 'allocation') {
        const res = await apiClient.get('/sections/unallocated-students', { params });
        setRows(res.data?.data?.students || []);
      } else if (mode === 'transfers') {
        const res = await apiClient.get('/section-transfers', { params });
        setRows(res.data?.data || []);
      } else if (mode === 'roll-numbers' && selectedSectionId) {
        const res = await apiClient.get(`/sections/${selectedSectionId}/roll-number-settings`);
        setExtraData(res.data?.data || null);
        const st = res.data?.data?.settings;
        if (st) setRollForm(st);
      } else if (mode === 'teachers') {
        const res = await apiClient.get('/sections/teachers', { params });
        setRows(res.data?.data || []);
      } else if (mode === 'subjects') {
        const res = await apiClient.get('/sections/subjects', { params });
        setRows(res.data?.data || []);
      } else if (mode === 'classrooms') {
        const res = await apiClient.get('/classrooms');
        setRows(res.data?.data || []);
      } else if (mode === 'capacity') {
        const res = await apiClient.get('/sections', { params: { ...params, limit: 150 } });
        setRows(res.data?.data?.sections || []);
      } else if (mode === 'timetable' && selectedSectionId) {
        const res = await apiClient.get(`/sections/${selectedSectionId}/timetable`);
        setRows(res.data?.data || []);
      } else if (mode === 'attendance') {
        const res = await apiClient.get('/sections/attendance', { params });
        setRows(res.data?.data?.summary || []);
      } else if (mode === 'examinations') {
        const res = await apiClient.get('/sections/examinations', { params });
        setRows(res.data?.data?.summary || []);
      } else if (mode === 'fees') {
        const res = await apiClient.get('/sections/fees', { params });
        setRows(res.data?.data?.sections || []);
      } else if (mode === 'comparison' || mode === 'reports') {
        const res = await apiClient.get('/sections/compare', { params });
        setRows(res.data?.data?.comparison || []);
      } else if (mode === 'custom-fields') {
        const res = await apiClient.get('/section-custom-fields');
        setRows(res.data?.data || []);
      }
    } catch (err) {
      setNotice({ type: 'error', message: err.response?.data?.message || 'Workspace fetch failed' });
    }
  }, [mode, academicYearId, selectedSectionId]);

  useEffect(() => {
    loadRefs();
  }, [loadRefs]);

  useEffect(() => {
    loadWorkspace();
  }, [loadWorkspace]);

  const handleBulkAllocate = async () => {
    if (!selectedSectionId || selectedStudents.length === 0) return;
    try {
      const res = await apiClient.post(`/sections/${selectedSectionId}/bulk-allocate`, { studentIds: selectedStudents, autoGenerateRoll: true });
      const d = res.data?.data;
      setNotice({ type: 'success', message: `Allocated ${d.allocatedCount} students cleanly (${d.failedCount} skipped/errors)` });
      setSelectedStudents([]);
      loadWorkspace();
    } catch (err) {
      setNotice({ type: 'error', message: err.response?.data?.message || 'Allocation failed' });
    }
  };

  return (
    <div className="space-y-6">
      <ChairmanHeader
        eyebrow="Section Operations & Analytics"
        title={`Section Management — ${mode.replace(/-/g, ' ').toUpperCase()}`}
        subtitle="Real-time backend workflows integrated across admissions, roll numbers, classrooms, faculty, attendance, exams, and fees."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {['roll-numbers', 'timetable'].includes(mode) && (
              <select value={selectedSectionId} onChange={(e) => setSelectedSectionId(e.target.value)} className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold">
                {refs.sections.map((s) => <option key={s.id} value={s.id}>{s.code} — {s.name} ({s.branch_code})</option>)}
              </select>
            )}
            <AcademicYearSelect years={refs.academicYears} value={academicYearId} onChange={setAcademicYearId} />
            <ExportCsvButton rows={rows} filename={`section-${mode}`} />
            <PrintPageButton />
          </div>
        }
      />

      <ToastBanner notice={notice} onClear={() => setNotice(null)} />

      {/* STUDENT ALLOCATION */}
      {mode === 'allocation' && (
        <div className="space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="text-xs font-bold text-slate-700">Destination Section:</span>
              <select value={selectedSectionId} onChange={(e) => setSelectedSectionId(e.target.value)} className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold">
                {refs.sections.filter((s) => s.status === 'ACTIVE').map((s) => (
                  <option key={s.id} value={s.id}>{s.code} — {s.name} ({s.student_count}/{s.maximum_capacity})</option>
                ))}
              </select>
            </div>
            <button type="button" disabled={selectedStudents.length === 0} onClick={handleBulkAllocate} className="px-4 py-2 rounded-xl bg-blue-600 disabled:opacity-40 text-white text-xs font-semibold">
              Allocate Selected ({selectedStudents.length}) Students
            </button>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
            <table className="w-full text-left text-xs">
              <thead><tr className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase text-slate-500"><th className="py-3 px-4">Select</th><th className="py-3 px-4">Admission #</th><th className="py-3 px-4">Student</th><th className="py-3 px-4">Branch</th><th className="py-3 px-4">Status</th></tr></thead>
              <tbody className="divide-y divide-slate-100">
                {rows.length === 0 ? <tr><td colSpan={5} className="py-8 text-center text-slate-400">All eligible enrolled students are already allocated to sections.</td></tr> : rows.map((st) => (
                  <tr key={st.student_id}>
                    <td className="py-2.5 px-4"><input type="checkbox" checked={selectedStudents.includes(st.student_id)} onChange={() => setSelectedStudents((p) => p.includes(st.student_id) ? p.filter((x) => x !== st.student_id) : [...p, st.student_id])} /></td>
                    <td className="py-2.5 px-4 font-mono">{st.admission_number}</td>
                    <td className="py-2.5 px-4 font-semibold">{st.first_name} {st.last_name}</td>
                    <td className="py-2.5 px-4 font-bold text-blue-700">{st.branch_code || 'Any'}</td>
                    <td className="py-2.5 px-4">{st.admission_status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TRANSFERS */}
      {mode === 'transfers' && (
        <div className="space-y-6">
          <form onSubmit={async (e) => {
            e.preventDefault();
            try {
              await apiClient.post('/section-transfers', { ...transferForm, targetBranchId: Number(transferForm.targetBranchId), targetSectionId: Number(transferForm.targetSectionId) });
              setNotice({ type: 'success', message: 'Transfer workflow executed cleanly (historical attendance/marks intact)' });
              setTransferForm({ studentId: '', targetBranchId: '', targetSectionId: '', reason: '', autoApprove: true });
              loadWorkspace();
            } catch (err) { setNotice({ type: 'error', message: err.response?.data?.message || 'Transfer failed' }); }
          }} className="bg-white rounded-2xl border border-slate-200 p-5 grid grid-cols-1 md:grid-cols-5 gap-3">
            <input required value={transferForm.studentId} onChange={(e) => setTransferForm({ ...transferForm, studentId: e.target.value })} placeholder="Student UUID" className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-mono" />
            <select required value={transferForm.targetBranchId} onChange={(e) => setTransferForm({ ...transferForm, targetBranchId: e.target.value })} className="rounded-xl border border-slate-200 px-3 py-2 text-xs">
              <option value="">-- Target Branch --</option>
              {refs.branches.map((b) => <option key={b.id} value={b.id}>{b.code}</option>)}
            </select>
            <select required value={transferForm.targetSectionId} onChange={(e) => setTransferForm({ ...transferForm, targetSectionId: e.target.value })} className="rounded-xl border border-slate-200 px-3 py-2 text-xs">
              <option value="">-- Target Section --</option>
              {refs.sections.filter((s) => !transferForm.targetBranchId || String(s.branch_id) === String(transferForm.targetBranchId)).map((s) => <option key={s.id} value={s.id}>{s.code} ({s.name})</option>)}
            </select>
            <input required value={transferForm.reason} onChange={(e) => setTransferForm({ ...transferForm, reason: e.target.value })} placeholder="Transfer Reason" className="rounded-xl border border-slate-200 px-3 py-2 text-xs" />
            <button type="submit" className="rounded-xl bg-blue-600 text-white text-xs font-semibold py-2">Submit Transfer</button>
          </form>

          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
            <table className="w-full text-left text-xs">
              <thead><tr className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase text-slate-500"><th className="py-3 px-4">Student</th><th className="py-3 px-4">From</th><th className="py-3 px-4">To</th><th className="py-3 px-4">Status</th></tr></thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((t) => (
                  <tr key={t.id}><td className="py-2.5 px-4 font-semibold">{t.admission_number} — {t.first_name}</td><td className="py-2.5 px-4">{t.current_branch_code} / {t.current_section_name}</td><td className="py-2.5 px-4">{t.target_branch_code} / {t.target_section_name}</td><td className="py-2.5 px-4 font-bold uppercase text-[10px]">{t.status}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ROLL NUMBERS */}
      {mode === 'roll-numbers' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div><label className="block text-xs font-semibold mb-1">Prefix</label><input value={rollForm.prefix || ''} onChange={(e) => setRollForm({ ...rollForm, prefix: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-mono" /></div>
            <div><label className="block text-xs font-semibold mb-1">Separator</label><input value={rollForm.separator ?? '-'} onChange={(e) => setRollForm({ ...rollForm, separator: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-mono" /></div>
            <div><label className="block text-xs font-semibold mb-1">Zero Padding</label><input type="number" min={1} max={8} value={rollForm.number_padding ?? rollForm.numberPadding ?? 3} onChange={(e) => setRollForm({ ...rollForm, numberPadding: Number(e.target.value), number_padding: Number(e.target.value) })} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs" /></div>
            <div className="flex items-end"><button type="button" onClick={async () => { await apiClient.patch(`/sections/${selectedSectionId}/roll-number-settings`, { prefix: rollForm.prefix || '', separator: rollForm.separator ?? '-', numberPadding: Number(rollForm.numberPadding || rollForm.number_padding || 3), startNumber: Number(rollForm.start_number || 1) }); setNotice({ type: 'success', message: 'Roll sequence updated' }); loadWorkspace(); }} className="w-full py-2.5 rounded-xl bg-blue-600 text-white text-xs font-semibold">Save Roll Format</button></div>
          </div>
          {extraData && <div className="text-xs text-slate-600 font-mono">Live Preview Samples: <strong>{(extraData.previewSamples || []).join('  |  ')}</strong></div>}
        </div>
      )}

      {/* TEACHERS */}
      {mode === 'teachers' && (
        <div className="space-y-4">
          <form onSubmit={async (e) => { e.preventDefault(); await apiClient.post(`/sections/${teacherForm.sectionId || selectedSectionId}/teachers`, teacherForm); setNotice({ type: 'success', message: 'Teacher role saved cleanly' }); loadWorkspace(); }} className="bg-white rounded-2xl border border-slate-200 p-4 grid grid-cols-1 md:grid-cols-4 gap-3">
            <select value={teacherForm.sectionId || selectedSectionId} onChange={(e) => setTeacherForm({ ...teacherForm, sectionId: e.target.value })} className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold">{refs.sections.map((s) => <option key={s.id} value={s.id}>{s.code} — {s.name}</option>)}</select>
            <select required value={teacherForm.facultyId} onChange={(e) => setTeacherForm({ ...teacherForm, facultyId: e.target.value })} className="rounded-xl border border-slate-200 px-3 py-2 text-xs"><option value="">-- Faculty Member --</option>{refs.faculty.filter((f) => f.is_active !== false).map((f) => <option key={f.id} value={f.id}>{f.full_name} ({f.active_section_roles} active)</option>)}</select>
            <select value={teacherForm.assignmentType} onChange={(e) => setTeacherForm({ ...teacherForm, assignmentType: e.target.value })} className="rounded-xl border border-slate-200 px-3 py-2 text-xs"><option value="CLASS_TEACHER">Class Teacher</option><option value="ASSISTANT_TEACHER">Assistant Teacher</option><option value="SECTION_COORDINATOR">Section Coordinator</option></select>
            <button type="submit" className="rounded-xl bg-blue-600 text-white text-xs font-semibold py-2">Assign Teacher</button>
          </form>
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden"><table className="w-full text-left text-xs"><thead><tr className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase text-slate-500"><th className="py-3 px-4">Section</th><th className="py-3 px-4">Role</th><th className="py-3 px-4">Faculty</th><th className="py-3 px-4">Status</th></tr></thead><tbody className="divide-y divide-slate-100">{rows.map((r) => <tr key={r.id}><td className="py-2.5 px-4 font-bold">{r.section_code} ({r.branch_code})</td><td className="py-2.5 px-4">{r.assignment_type}</td><td className="py-2.5 px-4">{r.faculty_name}</td><td className="py-2.5 px-4 font-bold text-[10px]">{r.status}</td></tr>)}</tbody></table></div>
        </div>
      )}

      {/* CLASSROOMS */}
      {mode === 'classrooms' && (
        <div className="space-y-6">
          <form onSubmit={async (e) => { e.preventDefault(); await apiClient.post('/classrooms', roomForm); setNotice({ type: 'success', message: 'Classroom created cleanly' }); setRoomForm({ roomNumber: '', building: '', floor: '1st Floor', capacity: 60 }); loadWorkspace(); }} className="bg-white rounded-2xl border border-slate-200 p-4 grid grid-cols-1 md:grid-cols-5 gap-3">
            <input required value={roomForm.roomNumber} onChange={(e) => setRoomForm({ ...roomForm, roomNumber: e.target.value })} placeholder="Room # (e.g. Room 401)" className="rounded-xl border border-slate-200 px-3 py-2 text-xs" />
            <input required value={roomForm.building} onChange={(e) => setRoomForm({ ...roomForm, building: e.target.value })} placeholder="Building" className="rounded-xl border border-slate-200 px-3 py-2 text-xs" />
            <input value={roomForm.floor} onChange={(e) => setRoomForm({ ...roomForm, floor: e.target.value })} placeholder="Floor" className="rounded-xl border border-slate-200 px-3 py-2 text-xs" />
            <input type="number" value={roomForm.capacity} onChange={(e) => setRoomForm({ ...roomForm, capacity: Number(e.target.value) })} placeholder="Capacity" className="rounded-xl border border-slate-200 px-3 py-2 text-xs" />
            <button type="submit" className="rounded-xl bg-blue-600 text-white text-xs font-semibold py-2">+ Add Classroom</button>
          </form>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">{rows.map((c) => <div key={c.id} className="bg-white rounded-2xl border border-slate-200 p-4 text-xs"><div className="font-bold text-slate-900">{c.room_number}</div><div className="text-slate-500">{c.building} • {c.floor}</div><div className="font-semibold text-blue-700 mt-1">Capacity: {c.capacity} seats</div></div>)}</div>
        </div>
      )}

      {/* CAPACITY / SUBJECTS / ATTENDANCE / EXAMS / FEES / COMPARISON / REPORTS / CUSTOM FIELDS / SETTINGS */}
      {['capacity', 'subjects', 'timetable', 'attendance', 'examinations', 'fees', 'comparison', 'reports'].includes(mode) && (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase text-slate-500">
                <th className="py-3 px-4">Section / Item</th>
                <th className="py-3 px-4">Metric 1</th>
                <th className="py-3 px-4">Metric 2</th>
                <th className="py-3 px-4">Metric 3</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((r, i) => (
                <tr key={r.id || r.section_id || i}>
                  <td className="py-2.5 px-4 font-bold text-slate-900">{r.code || r.section_code || r.subject_name || `Slot ${i + 1}`} — {r.name || r.section_name || r.subject_code || ''}</td>
                  <td className="py-2.5 px-4">{r.student_count !== undefined ? <UtilizationBar enrolled={r.student_count} capacity={r.maximum_capacity} /> : r.attendance_pct !== undefined ? `${r.attendance_pct}% Attendance` : r.pass_pct !== undefined ? `${r.pass_pct}% Pass` : r.verified_collected !== undefined ? `₹${r.verified_collected.toLocaleString()} Verified` : (r.faculty_name || r.start_time || '—')}</td>
                  <td className="py-2.5 px-4 tabular-nums">{r.utilization_pct !== undefined ? `${r.utilization_pct}% Util` : r.total_sessions !== undefined ? `${r.total_sessions} sessions` : r.avg_percentage !== undefined ? `${r.avg_percentage}% Avg` : r.outstanding_balance !== undefined ? `₹${r.outstanding_balance.toLocaleString()} Due` : '—'}</td>
                  <td className="py-2.5 px-4">{r.class_teacher_name || (r.unverified_utr_pending !== undefined ? `₹${r.unverified_utr_pending.toLocaleString()} Unverified UTR` : r.branch_code || 'Active')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {mode === 'custom-fields' && (
        <div className="space-y-4">
          <form onSubmit={async (e) => { e.preventDefault(); await apiClient.post('/section-custom-fields', cfForm); setNotice({ type: 'success', message: 'Section custom field added' }); setCfForm({ fieldName: '', fieldKey: '', fieldType: 'text', isRequired: false }); loadWorkspace(); }} className="bg-white rounded-2xl border border-slate-200 p-4 grid grid-cols-1 md:grid-cols-4 gap-3">
            <input required value={cfForm.fieldKey} onChange={(e) => setCfForm({ ...cfForm, fieldKey: e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, '_') })} placeholder="field_key" className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-mono" />
            <input required value={cfForm.fieldName} onChange={(e) => setCfForm({ ...cfForm, fieldName: e.target.value })} placeholder="Field Label" className="rounded-xl border border-slate-200 px-3 py-2 text-xs" />
            <select value={cfForm.fieldType} onChange={(e) => setCfForm({ ...cfForm, fieldType: e.target.value })} className="rounded-xl border border-slate-200 px-3 py-2 text-xs"><option value="text">Text</option><option value="number">Number</option><option value="date">Date</option><option value="boolean">Yes/No</option><option value="url">URL</option></select>
            <button type="submit" className="rounded-xl bg-blue-600 text-white text-xs font-semibold py-2">+ Add Custom Field</button>
          </form>
          <div className="bg-white rounded-2xl border border-slate-200 p-4 divide-y divide-slate-100 text-xs">{rows.map((cf) => <div key={cf.id} className="py-2 flex justify-between"><span className="font-mono font-bold text-blue-700">{cf.field_key} — {cf.field_name}</span><span>{cf.field_type}</span></div>)}</div>
        </div>
      )}

      {mode === 'settings' && (
        <form onSubmit={async (e) => { e.preventDefault(); await apiClient.put('/sections/settings', settingsForm); setNotice({ type: 'success', message: 'Section institutional governance settings saved' }); }} className="bg-white rounded-2xl border border-slate-200 p-6 grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div><label className="block font-semibold mb-1">Default Max Capacity</label><input type="number" value={settingsForm.defaultMaxCapacity} onChange={(e) => setSettingsForm({ ...settingsForm, defaultMaxCapacity: Number(e.target.value) })} className="w-full rounded-xl border border-slate-200 px-3 py-2" /></div>
          <div><label className="block font-semibold mb-1">Default Warning Threshold (%)</label><input type="number" value={settingsForm.defaultWarningThreshold} onChange={(e) => setSettingsForm({ ...settingsForm, defaultWarningThreshold: Number(e.target.value) })} className="w-full rounded-xl border border-slate-200 px-3 py-2" /></div>
          <label className="flex items-center gap-2 font-semibold"><input type="checkbox" checked={settingsForm.requireTransferApproval} onChange={(e) => setSettingsForm({ ...settingsForm, requireTransferApproval: e.target.checked })} /> Require Transfer Approval</label>
          <label className="flex items-center gap-2 font-semibold"><input type="checkbox" checked={settingsForm.autoGenerateRollOnAllocation} onChange={(e) => setSettingsForm({ ...settingsForm, autoGenerateRollOnAllocation: e.target.checked })} /> Auto-Generate Roll Numbers</label>
          <div className="md:col-span-2 flex justify-end"><button type="submit" className="px-5 py-2.5 rounded-xl bg-blue-600 text-white font-semibold">Save Governance Policy</button></div>
        </form>
      )}
    </div>
  );
}
