import React, { useEffect, useState, useCallback } from 'react';
import { apiClient } from '../../../api/client';
import { ChairmanHeader, ToastBanner, ExportCsvButton } from '../ChairmanShared';

export default function StudentAcademicOpsPage({ mode = 'enrollments' }) {
  const [notice, setNotice] = useState(null);
  const [refs, setRefs] = useState({ academicYears: [], branches: [], sections: [], students: [] });
  const [rows, setRows] = useState([]);

  // Promotion state
  const [promoForm, setPromoForm] = useState({ sourceAcademicYearId: '', targetAcademicYearId: '', branchId: '', targetBranchId: '', targetSectionId: '' });
  const [promoPreview, setPromoPreview] = useState(null);

  // Transfer state
  const [xferForm, setXferForm] = useState({ studentId: '', transferType: 'SECTION_CHANGE', targetBranchId: '', targetSectionId: '', targetInstitution: '', reason: '', autoApprove: false });

  // Status state
  const [statusForm, setStatusForm] = useState({ studentId: '', newStatus: 'On Leave', reason: '' });

  const loadAll = useCallback(async () => {
    try {
      const [rRes, secRes, stRes] = await Promise.all([
        apiClient.get('/sections/reference-options'),
        apiClient.get('/sections', { params: { limit: 150 } }),
        apiClient.get('/students', { params: { limit: 150 } }),
      ]);
      const rd = rRes.data?.data || {};
      setRefs({
        academicYears: rd.academicYears || [],
        branches: rd.branches || [],
        sections: secRes.data?.data?.sections || [],
        students: stRes.data?.data?.students || [],
      });
      if (mode === 'transfers') {
        const tRes = await apiClient.get('/students/transfers');
        setRows(tRes.data?.data || []);
      } else if (mode === 'enrollments' || mode === 'status') {
        setRows(stRes.data?.data?.students || []);
      }
    } catch {}
  }, [mode]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const runPromotionPreview = async () => {
    try {
      const res = await apiClient.post('/students/progression/preview', {
        sourceAcademicYearId: Number(promoForm.sourceAcademicYearId),
        targetAcademicYearId: Number(promoForm.targetAcademicYearId),
        branchId: promoForm.branchId ? Number(promoForm.branchId) : null,
      });
      setPromoPreview(res.data?.data || null);
    } catch (err) {
      setNotice({ type: 'error', message: err.response?.data?.message || 'Promotion preview failed' });
    }
  };

  const confirmPromotion = async () => {
    if (!promoPreview) return;
    const decisions = (promoPreview.categorized?.readyForPromotion || []).map((c) => ({
      studentId: c.student_id,
      action: 'PROMOTE',
      targetBranchId: promoForm.targetBranchId ? Number(promoForm.targetBranchId) : c.branch_id,
      targetSectionId: promoForm.targetSectionId ? Number(promoForm.targetSectionId) : null,
    }));
    if (decisions.length === 0) return setNotice({ type: 'error', message: 'No ready students to promote' });
    try {
      const res = await apiClient.post('/students/progression/execute', {
        sourceAcademicYearId: Number(promoForm.sourceAcademicYearId),
        targetAcademicYearId: Number(promoForm.targetAcademicYearId),
        targetBranchId: promoForm.targetBranchId ? Number(promoForm.targetBranchId) : null,
        targetSectionId: promoForm.targetSectionId ? Number(promoForm.targetSectionId) : null,
        decisions,
      });
      const d = res.data?.data;
      setNotice({ type: 'success', message: `Batch ${d.batchCode}: Promoted ${d.promotedCount} students (old enrollments preserved cleanly)` });
      setPromoPreview(null);
      loadAll();
    } catch (err) {
      setNotice({ type: 'error', message: err.response?.data?.message || 'Promotion execution failed' });
    }
  };

  return (
    <div className="space-y-6">
      <ChairmanHeader
        eyebrow="Student Academic Operations"
        title={`Student ${mode.toUpperCase()}`}
        subtitle="Manage multi-year academic enrollments, batch promotions, transfers with approval workflow, and institutional status transitions."
        actions={<ExportCsvButton rows={rows} filename={`students-${mode}`} />}
      />

      <ToastBanner notice={notice} onClear={() => setNotice(null)} />

      {/* ENROLLMENTS */}
      {mode === 'enrollments' && (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <table className="w-full text-left text-xs">
            <thead><tr className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase text-slate-500"><th className="py-3 px-4">Admission #</th><th className="py-3 px-4">Student</th><th className="py-3 px-4">Academic Year</th><th className="py-3 px-4">Branch / Section</th><th className="py-3 px-4">Enrollment Status</th></tr></thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((st) => <tr key={st.id}><td className="py-2.5 px-4 font-mono">{st.admission_number}</td><td className="py-2.5 px-4 font-semibold">{st.first_name} {st.last_name}</td><td className="py-2.5 px-4">{st.academic_year_name || '—'}</td><td className="py-2.5 px-4">{st.branch_code} / {st.section_name || 'Unallocated'}</td><td className="py-2.5 px-4 uppercase font-bold text-[10px]">{st.enrollment_status || st.status}</td></tr>)}
            </tbody>
          </table>
        </div>
      )}

      {/* PROMOTIONS */}
      {mode === 'promotions' && (
        <div className="space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-5 grid grid-cols-1 md:grid-cols-5 gap-3 text-xs">
            <select value={promoForm.sourceAcademicYearId} onChange={(e) => setPromoForm({ ...promoForm, sourceAcademicYearId: e.target.value })} className="rounded-xl border border-slate-200 px-3 py-2 font-semibold"><option value="">-- From Academic Year --</option>{refs.academicYears.map((y) => <option key={y.id} value={y.id}>{y.name}</option>)}</select>
            <select value={promoForm.targetAcademicYearId} onChange={(e) => setPromoForm({ ...promoForm, targetAcademicYearId: e.target.value })} className="rounded-xl border border-slate-200 px-3 py-2 font-semibold"><option value="">-- To Academic Year --</option>{refs.academicYears.map((y) => <option key={y.id} value={y.id}>{y.name}</option>)}</select>
            <select value={promoForm.branchId} onChange={(e) => setPromoForm({ ...promoForm, branchId: e.target.value })} className="rounded-xl border border-slate-200 px-3 py-2"><option value="">All Branches</option>{refs.branches.map((b) => <option key={b.id} value={b.id}>{b.code}</option>)}</select>
            <button type="button" onClick={runPromotionPreview} className="rounded-xl bg-slate-900 text-white font-semibold py-2">Preview Eligibility</button>
            <button type="button" disabled={!promoPreview} onClick={confirmPromotion} className="rounded-xl bg-emerald-600 disabled:opacity-40 text-white font-semibold py-2">Confirm & Promote</button>
          </div>
          {promoPreview && (
            <div className="bg-white rounded-2xl border border-slate-200 p-5 grid grid-cols-2 md:grid-cols-5 gap-3 text-xs text-center">
              <div className="p-3 rounded-xl bg-emerald-50 font-bold text-emerald-700">Ready: {promoPreview.categorized.readyForPromotion.length}</div>
              <div className="p-3 rounded-xl bg-amber-50 font-bold text-amber-700">Needs Review: {promoPreview.categorized.requiresApproval.length}</div>
              <div className="p-3 rounded-xl bg-rose-50 font-bold text-rose-700">Retained: {promoPreview.categorized.retained.length}</div>
              <div className="p-3 rounded-xl bg-slate-100 font-bold text-slate-700">Excluded: {promoPreview.categorized.excluded.length}</div>
              <div className="p-3 rounded-xl bg-blue-50 font-bold text-blue-700">Already Promoted: {promoPreview.categorized.alreadyPromoted.length}</div>
            </div>
          )}
        </div>
      )}

      {/* TRANSFERS */}
      {mode === 'transfers' && (
        <div className="space-y-6">
          <form onSubmit={async (e) => {
            e.preventDefault();
            try {
              await apiClient.post('/students/transfers', { ...xferForm, targetBranchId: xferForm.targetBranchId ? Number(xferForm.targetBranchId) : null, targetSectionId: xferForm.targetSectionId ? Number(xferForm.targetSectionId) : null });
              setNotice({ type: 'success', message: 'Transfer request submitted cleanly' });
              setXferForm({ studentId: '', transferType: 'SECTION_CHANGE', targetBranchId: '', targetSectionId: '', targetInstitution: '', reason: '', autoApprove: false });
              loadAll();
            } catch (err) { setNotice({ type: 'error', message: err.response?.data?.message || 'Transfer request failed' }); }
          }} className="bg-white rounded-2xl border border-slate-200 p-5 grid grid-cols-1 md:grid-cols-6 gap-3 text-xs">
            <select required value={xferForm.studentId} onChange={(e) => setXferForm({ ...xferForm, studentId: e.target.value })} className="md:col-span-2 rounded-xl border border-slate-200 px-3 py-2 font-semibold"><option value="">-- Select Student --</option>{refs.students.map((s) => <option key={s.id} value={s.id}>{s.admission_number} — {s.first_name} ({s.branch_code})</option>)}</select>
            <select value={xferForm.transferType} onChange={(e) => setXferForm({ ...xferForm, transferType: e.target.value })} className="rounded-xl border border-slate-200 px-3 py-2"><option value="SECTION_CHANGE">Section Change</option><option value="BRANCH_CHANGE">Branch Change</option><option value="EXTERNAL_INSTITUTION">External Institution</option></select>
            <select value={xferForm.targetBranchId} onChange={(e) => setXferForm({ ...xferForm, targetBranchId: e.target.value })} className="rounded-xl border border-slate-200 px-3 py-2"><option value="">-- Target Branch --</option>{refs.branches.map((b) => <option key={b.id} value={b.id}>{b.code}</option>)}</select>
            <select value={xferForm.targetSectionId} onChange={(e) => setXferForm({ ...xferForm, targetSectionId: e.target.value })} className="rounded-xl border border-slate-200 px-3 py-2"><option value="">-- Target Section --</option>{refs.sections.filter((s) => !xferForm.targetBranchId || String(s.branch_id) === String(xferForm.targetBranchId)).map((s) => <option key={s.id} value={s.id}>{s.code} ({s.name})</option>)}</select>
            <button type="submit" className="rounded-xl bg-blue-600 text-white font-semibold py-2">Submit Transfer</button>
            <input required value={xferForm.reason} onChange={(e) => setXferForm({ ...xferForm, reason: e.target.value })} placeholder="Mandatory transfer reason..." className="md:col-span-6 rounded-xl border border-slate-200 px-3 py-2" />
          </form>

          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
            <table className="w-full text-left text-xs">
              <thead><tr className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase text-slate-500"><th className="py-3 px-4">Student</th><th className="py-3 px-4">Type</th><th className="py-3 px-4">From → To</th><th className="py-3 px-4">Status</th><th className="py-3 px-4 text-right">Approval</th></tr></thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((r) => (
                  <tr key={r.id}>
                    <td className="py-2.5 px-4 font-semibold">{r.admission_number} — {r.first_name}</td>
                    <td className="py-2.5 px-4">{r.transfer_type}</td>
                    <td className="py-2.5 px-4">{r.current_branch_code}/{r.current_section_name} → {r.target_institution || `${r.target_branch_code}/${r.target_section_name}`}</td>
                    <td className="py-2.5 px-4 uppercase font-bold text-[10px]">{r.status}</td>
                    <td className="py-2.5 px-4 text-right space-x-2">
                      {r.status === 'pending' && (
                        <>
                          <button type="button" onClick={async () => { await apiClient.post(`/students/transfers/${r.id}/approve`); setNotice({ type: 'success', message: 'Transfer approved' }); loadAll(); }} className="text-emerald-700 font-bold">Approve</button>
                          <button type="button" onClick={async () => { await apiClient.post(`/students/transfers/${r.id}/reject`, { remarks: 'Rejected' }); setNotice({ type: 'success', message: 'Transfer rejected' }); loadAll(); }} className="text-rose-600 font-bold">Reject</button>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* STATUS MANAGEMENT */}
      {mode === 'status' && (
        <div className="space-y-4">
          <form onSubmit={async (e) => {
            e.preventDefault();
            try {
              await apiClient.post(`/students/${statusForm.studentId}/status`, statusForm);
              setNotice({ type: 'success', message: `Student status changed to ${statusForm.newStatus} & login policy synced` });
              setStatusForm({ studentId: '', newStatus: 'On Leave', reason: '' });
              loadAll();
            } catch (err) { setNotice({ type: 'error', message: err.response?.data?.message || 'Status update failed' }); }
          }} className="bg-white rounded-2xl border border-slate-200 p-5 grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
            <select required value={statusForm.studentId} onChange={(e) => setStatusForm({ ...statusForm, studentId: e.target.value })} className="rounded-xl border border-slate-200 px-3 py-2 font-semibold"><option value="">-- Select Student --</option>{refs.students.map((s) => <option key={s.id} value={s.id}>{s.admission_number} — {s.first_name} ({s.status})</option>)}</select>
            <select value={statusForm.newStatus} onChange={(e) => setStatusForm({ ...statusForm, newStatus: e.target.value })} className="rounded-xl border border-slate-200 px-3 py-2 font-semibold"><option value="Active">Active</option><option value="On Leave">On Leave</option><option value="Pending Verification">Pending Verification</option><option value="Transferred">Transferred</option><option value="Discontinued">Discontinued</option><option value="Completed">Completed</option><option value="Suspended">Suspended (Restricts Login)</option></select>
            <input required value={statusForm.reason} onChange={(e) => setStatusForm({ ...statusForm, reason: e.target.value })} placeholder="Mandatory reason..." className="rounded-xl border border-slate-200 px-3 py-2" />
            <button type="submit" className="rounded-xl bg-blue-600 text-white font-semibold py-2">Update Status</button>
          </form>
        </div>
      )}
    </div>
  );
}
