import React, { useState, useEffect, useCallback } from 'react';
import { Users, DollarSign, Shield, FileText } from 'lucide-react';
import apiClient from '../../api/client';
import { PageTransition } from '../../components/common/PageTransition';
import { useToast } from '../../hooks';

export default function PortalHrWorkspace({ role = 'faculty' }) {
  const toast = useToast();
  const [myData, setMyData] = useState(null);
  const [grievanceForm, setGrievanceForm] = useState({ category: 'Workplace Issues', subject: '', description: '' });
  const [resigForm, setResigForm] = useState({ exit_type: 'resignation', effective_date: '', notice_period_days: 30, reason: '' });

  const loadAll = useCallback(async () => {
    try {
      const res = await apiClient.get('/hr/v2/my-overview');
      setMyData(res.data?.data || null);
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Could not load HR employee portal');
    }
  }, [toast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const submitGrievance = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/hr/v2/grievances', grievanceForm);
      toast?.success('Confidential HR grievance lodged cleanly.');
      setGrievanceForm({ category: 'Workplace Issues', subject: '', description: '' });
      loadAll();
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Grievance submission failed');
    }
  };

  const submitResignation = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/hr/v2/exits', resigForm);
      toast?.success('Resignation notice submitted to reporting manager & HR.');
      setResigForm({ exit_type: 'resignation', effective_date: '', notice_period_days: 30, reason: '' });
      loadAll();
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Resignation request failed');
    }
  };

  const emp = myData?.profile;

  return (
    <PageTransition>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <Users className="w-6 h-6 text-indigo-600" /> Employee Self-Service HR & Payslip Portal ({role.replaceAll('_', ' ')})
          </h1>
          <p className="text-sm text-slate-600">
            Personal employee dossier, salary structure & verified payslips, leave/attendance history, training & confidential HR requests.
          </p>
        </div>

        {emp ? (
          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
            <div><strong>Employee ID:</strong> {emp.employee_code}</div>
            <div><strong>Name:</strong> {emp.full_name}</div>
            <div><strong>Status:</strong> {emp.employment_status} ({emp.employment_type})</div>
            <div><strong>Department:</strong> {emp.department_name || '—'}</div>
            <div><strong>Branch:</strong> {emp.branch_name || '—'}</div>
            <div><strong>Designation:</strong> {emp.designation_title}</div>
          </div>
        ) : (
          <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 text-sm text-amber-900">
            No linked employee HR profile found for this login user yet. Contact HR Administration to link your profile cleanly.
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <form onSubmit={submitGrievance} className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3">
            <h2 className="font-semibold text-slate-900 flex items-center gap-2"><Shield className="w-4 h-4 text-indigo-600" /> Lodge Confidential HR Grievance</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-sm">
              <select value={grievanceForm.category} onChange={(e) => setGrievanceForm({ ...grievanceForm, category: e.target.value })} className="border rounded px-2 py-1.5">
                <option value="Workplace Issues">Workplace Issues</option>
                <option value="Salary Concerns">Salary Concerns</option>
                <option value="Workload">Workload</option>
                <option value="Facilities">Facilities</option>
              </select>
              <input required placeholder="Subject" value={grievanceForm.subject} onChange={(e) => setGrievanceForm({ ...grievanceForm, subject: e.target.value })} className="border rounded px-2 py-1.5" />
              <textarea required rows="2" placeholder="Confidential Description (Restricted to Authorized HR Personnel)" value={grievanceForm.description} onChange={(e) => setGrievanceForm({ ...grievanceForm, description: e.target.value })} className="border rounded px-2 py-1.5 sm:col-span-2" />
            </div>
            <button type="submit" className="px-4 py-1.5 bg-indigo-600 text-white rounded text-sm font-medium">Submit Grievance</button>
          </form>

          <form onSubmit={submitResignation} className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3">
            <h2 className="font-semibold text-slate-900 flex items-center gap-2"><FileText className="w-4 h-4 text-amber-600" /> Submit Resignation Request</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-sm">
              <input required type="date" value={resigForm.effective_date} onChange={(e) => setResigForm({ ...resigForm, effective_date: e.target.value })} className="border rounded px-2 py-1.5" />
              <input type="number" min="0" value={resigForm.notice_period_days} onChange={(e) => setResigForm({ ...resigForm, notice_period_days: e.target.value })} placeholder="Notice Days" className="border rounded px-2 py-1.5" />
              <input required placeholder="Reason for Resignation" value={resigForm.reason} onChange={(e) => setResigForm({ ...resigForm, reason: e.target.value })} className="border rounded px-2 py-1.5 sm:col-span-2" />
            </div>
            <button type="submit" className="px-4 py-1.5 bg-amber-600 text-white rounded text-sm font-medium">Submit Resignation</button>
          </form>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm overflow-x-auto">
          <h2 className="font-semibold text-slate-900 mb-3 flex items-center gap-2"><DollarSign className="w-4 h-4 text-emerald-600" /> My Salary Versions, Payslips, Attendance, Leaves &amp; Workload</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
            <div>
              <h3 className="font-semibold text-slate-700 mb-1">Issued Payslips ({myData?.payslips?.length ?? 0})</h3>
              {(myData?.payslips || []).map((ps) => (
                <div key={ps.id} className="py-1.5 border-b">
                  <div className="font-semibold">{ps.payroll_month} · ₹{Number(ps.net_payable || 0).toLocaleString()}</div>
                  <div className="text-slate-500">{ps.payslip_number} ({ps.payment_status})</div>
                </div>
              ))}
              {!(myData?.payslips || []).length && <div className="text-slate-400">No payslips issued yet.</div>}
            </div>
            <div>
              <h3 className="font-semibold text-slate-700 mb-1">Salary Versions ({myData?.salary_versions?.length ?? 0})</h3>
              {(myData?.salary_versions || []).map((s) => <div key={s.id} className="py-1 border-b">v{s.version_number}: Net ₹{Number(s.net_salary || 0).toLocaleString()} ({s.approval_status})</div>)}
            </div>
            <div>
              <h3 className="font-semibold text-slate-700 mb-1">Recent Attendance &amp; Leaves</h3>
              {(myData?.attendance || []).slice(0, 5).map((a) => <div key={a.id} className="py-1 border-b">{String(a.attendance_date).slice(0, 10)}: {a.status}</div>)}
              {(myData?.leaves || []).slice(0, 3).map((lv) => <div key={lv.id} className="py-1 border-b text-indigo-700">Leave {lv.leave_type_code}: {String(lv.start_date).slice(0, 10)} ({lv.status})</div>)}
            </div>
            <div>
              <h3 className="font-semibold text-slate-700 mb-1">Performance, Training &amp; Load</h3>
              <div className="py-1 border-b font-semibold text-blue-700">Weekly Teaching Slots: {myData?.workload_slots?.length ?? 0}</div>
              {(myData?.performance_reviews || []).map((p) => <div key={p.id} className="py-1 border-b">{p.review_period}: {p.overall_rating}/10 ({p.rating_label})</div>)}
            </div>
          </div>
        </div>
      </div>
    </PageTransition>
  );
}
