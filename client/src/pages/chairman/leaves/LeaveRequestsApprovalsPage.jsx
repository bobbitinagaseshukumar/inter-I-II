import React, { useState, useEffect, useCallback } from 'react';
import { CheckCircle2, XCircle, AlertTriangle, RotateCcw, Plus } from 'lucide-react';
import apiClient from '../../../api/client';
import { PageTransition } from '../../../components/common/PageTransition';
import { useToast } from '../../../hooks';

export default function LeaveRequestsApprovalsPage({ mode = 'approvals' }) {
  const toast = useToast();
  const [refs, setRefs] = useState({ leaveTypes: [], branches: [], departments: [], faculty: [] });
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [confirmDecision, setConfirmDecision] = useState(null);
  const [remarks, setRemarks] = useState('');

  const [applyForm, setApplyForm] = useState({
    personType: mode === 'faculty-leaves' ? 'faculty' : mode === 'staff-leaves' ? 'staff' : 'faculty',
    facultyId: '',
    leaveTypeCode: 'CL',
    startDate: new Date().toISOString().slice(0, 10),
    endDate: new Date().toISOString().slice(0, 10),
    reason: '',
    isEmergency: mode === 'emergency',
    isConfidentialMedical: false,
  });

  const filterParamsForMode = useCallback(() => {
    switch (mode) {
      case 'student-leaves': return { personType: 'student' };
      case 'parent-leaves': return { personType: 'parent' };
      case 'faculty-leaves': return { personType: 'faculty' };
      case 'staff-leaves': return { personType: 'staff' };
      case 'approved': return { status: 'APPROVED' };
      case 'rejected': return { status: 'REJECTED' };
      case 'pending': return { status: 'PENDING' };
      case 'approvals': return { status: 'PENDING' };
      case 'emergency': return { emergencyOnly: 'true' };
      case 'department-wise': return {};
      case 'branch-wise': return { personType: 'student' };
      default: return {};
    }
  }, [mode]);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [rRes, lRes] = await Promise.all([
        apiClient.get('/leaves/v2/reference-options'),
        apiClient.get('/leaves/v2/requests', { params: filterParamsForMode() }),
      ]);
      const rData = rRes.data?.data || {};
      setRefs(rData);
      if (!applyForm.facultyId && rData.faculty?.[0]?.id) {
        setApplyForm((p) => ({ ...p, facultyId: rData.faculty[0].id }));
      }
      setRequests(lRes.data?.data || []);
    } catch {
      toast.error('Failed to load leave queue');
    } finally {
      setLoading(false);
    }
  }, [filterParamsForMode, applyForm.facultyId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const submitAdminEmergencyOrFaculty = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/leaves/v2/requests', applyForm, { headers: { 'Idempotency-Key': `lv-${Date.now()}` } });
      toast.success('Leave application logged cleanly (Pending Approval)');
      setApplyForm((p) => ({ ...p, reason: '' }));
      loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Submission failed');
    }
  };

  const executeDecision = async () => {
    if (!confirmDecision) return;
    try {
      const tbl = confirmDecision.source_table === 'faculty_leave_requests' ? 'faculty' : 'student';
      await apiClient.post(`/leaves/v2/requests/${tbl}/${confirmDecision.id}/decision`, {
        decision: confirmDecision.action,
        remarks: remarks.trim() || `${confirmDecision.action} via Approval Queue`,
      });
      toast.success(`Request ${confirmDecision.request_number || ''} updated to ${confirmDecision.action}`);
      setConfirmDecision(null);
      setRemarks('');
      loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Decision action failed');
    }
  };

  const titles = {
    'student-leaves': 'Student Leave Requests Register',
    'parent-leaves': 'Parent-Submitted Child Leave Applications',
    'faculty-leaves': 'Faculty Leave Applications & Substitution Triggers',
    'staff-leaves': 'Non-Teaching Staff Leave Requests (Canonical User Directory)',
    approvals: 'Unified Multi-Stage Leave Approval Queue',
    approved: 'Approved Institutional Leave Records',
    rejected: 'Rejected Leave Applications Archive',
    pending: 'Pending Leave Requests Awaiting Action',
    emergency: 'Emergency Leave Fast-Track & Audit Queue',
    'department-wise': 'Department-Wise Leave Breakdown',
    'branch-wise': 'Branch-Wise Student Leave Breakdown',
  };

  return (
    <PageTransition>
      <div className="space-y-6">
        <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-2xs">
          <span className="text-[11px] font-bold uppercase tracking-wider text-blue-600">Leave Workflow Engine</span>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 mt-0.5">{titles[mode] || 'Leave Queue'}</h1>
        </div>

        {(mode === 'emergency' || mode === 'faculty-leaves') && (
          <form onSubmit={submitAdminEmergencyOrFaculty} className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-3 text-xs">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
              <Plus className="w-4 h-4 text-blue-600" /> {mode === 'emergency' ? 'Submit Emergency Leave Case (With Full Audit Trail)' : 'Submit Faculty Leave Request'}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              <select value={applyForm.facultyId} onChange={(e) => setApplyForm((p) => ({ ...p, facultyId: e.target.value }))} className="px-3 py-2 border border-slate-200 rounded-xl bg-white" required>
                {refs.faculty?.map((f) => <option key={f.id} value={f.id}>{f.full_name} ({f.employee_code})</option>)}
              </select>
              <select value={applyForm.leaveTypeCode} onChange={(e) => setApplyForm((p) => ({ ...p, leaveTypeCode: e.target.value }))} className="px-3 py-2 border border-slate-200 rounded-xl bg-white">
                {(refs.leaveTypes || []).map((lt) => <option key={lt.id} value={lt.code}>{lt.code} — {lt.name}</option>)}
              </select>
              <input type="date" value={applyForm.startDate} onChange={(e) => setApplyForm((p) => ({ ...p, startDate: e.target.value }))} className="px-3 py-2 border border-slate-200 rounded-xl" required />
              <input type="date" value={applyForm.endDate} onChange={(e) => setApplyForm((p) => ({ ...p, endDate: e.target.value }))} className="px-3 py-2 border border-slate-200 rounded-xl" required />
              <input value={applyForm.reason} onChange={(e) => setApplyForm((p) => ({ ...p, reason: e.target.value }))} placeholder="Reason..." className="px-3 py-2 border border-slate-200 rounded-xl" required />
            </div>
            <button type="submit" className="px-4 py-2 rounded-xl bg-blue-600 text-white font-semibold">Submit Leave Request</button>
          </form>
        )}

        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs overflow-x-auto">
          {loading ? (
            <div className="py-10 text-center text-xs text-slate-400">Loading leave records...</div>
          ) : (
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] text-slate-500 uppercase">
                  <th className="py-2 pr-3">Req # / Applicant</th>
                  <th className="py-2 pr-3">Dates & Working Days</th>
                  <th className="py-2 pr-3">Type / Reason</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2">Actions</th>
                </tr>
              </thead>
              <tbody>
                {requests.map((r) => (
                  <tr key={`${r.source_table}-${r.id}`} className="border-b border-slate-100">
                    <td className="py-2.5 pr-3">
                      <div className="font-bold text-slate-900">{r.person_name} <span className="text-[11px] font-normal text-slate-500 uppercase">({r.person_type})</span></div>
                      <div className="text-[11px] text-slate-500">{r.request_number || 'LEGACY'} • {r.branch_code || r.department_name || r.employee_code || ''}</div>
                    </td>
                    <td className="py-2.5 pr-3">
                      {String(r.start_date).slice(0, 10)} → {String(r.end_date).slice(0, 10)} ({r.working_days ?? r.total_days}d)
                    </td>
                    <td className="py-2.5 pr-3">
                      <div className="font-semibold">{r.leave_type_name || r.leave_type_code || r.leave_type} {r.is_emergency ? '🚨 Emergency' : ''}</div>
                      <div className="text-slate-600 max-w-xs truncate">{r.reason}</div>
                    </td>
                    <td className="py-2.5 pr-3">
                      <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${r.status === 'APPROVED' ? 'bg-emerald-50 text-emerald-700' : r.status === 'REJECTED' ? 'bg-rose-50 text-rose-700' : 'bg-amber-50 text-amber-800'}`}>
                        {r.status}
                      </span>
                    </td>
                    <td className="py-2.5">
                      {['PENDING', 'RETURNED', 'DOCS_REQUESTED'].includes(r.status) && (
                        <div className="flex flex-wrap gap-1.5">
                          <button onClick={() => setConfirmDecision({ ...r, action: 'APPROVED' })} className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-semibold">Approve</button>
                          <button onClick={() => setConfirmDecision({ ...r, action: 'REJECTED' })} className="px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 font-semibold">Reject</button>
                          <button onClick={() => setConfirmDecision({ ...r, action: 'RETURNED' })} className="px-2 py-1 rounded-lg bg-slate-100 text-slate-700 font-semibold">Return</button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
                {!requests.length && <tr><td colSpan={5} className="py-8 text-center text-slate-400">No leave requests matched this view.</td></tr>}
              </tbody>
            </table>
          )}
        </div>

        {confirmDecision && (
          <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl max-w-md w-full p-5 space-y-3 shadow-xl text-xs">
              <h3 className="text-sm font-bold text-slate-900">Confirm Decision: {confirmDecision.action}</h3>
              <p className="text-slate-600">Reviewing <strong>{confirmDecision.request_number}</strong> for {confirmDecision.person_name} ({confirmDecision.working_days ?? confirmDecision.total_days} working days).</p>
              <textarea value={remarks} onChange={(e) => setRemarks(e.target.value)} rows={2} placeholder="Official approval / rejection remarks..." className="w-full px-3 py-2 border border-slate-200 rounded-xl" />
              <div className="flex justify-end gap-2">
                <button onClick={() => setConfirmDecision(null)} className="px-3 py-1.5 rounded-xl border border-slate-200 font-semibold">Cancel</button>
                <button onClick={executeDecision} className="px-4 py-1.5 rounded-xl bg-blue-600 text-white font-semibold">Confirm {confirmDecision.action}</button>
              </div>
            </div>
          </div>
        )}
      </div>
    </PageTransition>
  );
}
