import React, { useState, useEffect, useCallback } from 'react';
import { Award, Shield, Clock, CheckSquare } from 'lucide-react';
import apiClient from '../../../api/client';
import { PageTransition } from '../../../components/common/PageTransition';
import { useToast } from '../../../hooks';

export default function HrAttLeaveWorkPerfExitPage({ mode = 'performance' }) {
  const toast = useToast();
  const [employees, setEmployees] = useState([]);
  const [workload, setWorkload] = useState([]);
  const [ops, setOps] = useState({
    performance: [], training: [], grievances: [], discipline: [],
    benefits: [], resignations: [], retirements: [], terminations: [], clearances: [],
  });

  const [perfForm, setPerfForm] = useState({ employee_id: '', review_period: '2026-27 Mid-Year', overall_rating: 8.5, rating_label: 'Exceeds Expectations', evaluator_comments: '', confidential_mgmt_notes: '' });
  const [trnForm, setTrnForm] = useState({ title: '', category: 'Faculty Development', provider: 'Academic Excellence Cell', duration_hours: 6 });
  const [dscForm, setDscForm] = useState({ employee_id: '', case_type: 'Policy Compliance Warning', description: '' });
  const [benForm, setBenForm] = useState({ employee_id: '', benefit_category: 'Provident Fund & Insurance', plan_name: 'Group Staff Welfare Plan', employer_contribution: 1800, employee_contribution: 1800 });
  const [exitForm, setExitForm] = useState({ exit_type: 'resignation', employee_id: '', effective_date: '', reason: '' });

  const loadAll = useCallback(async () => {
    try {
      const [emRes, opRes, wlRes] = await Promise.all([
        apiClient.get('/hr/v2/employees'),
        apiClient.get('/hr/v2/operations-compliance'),
        apiClient.get('/hr/v2/workload'),
      ]);
      const em = emRes.data?.data || [];
      setEmployees(em);
      setOps(opRes.data?.data || {});
      setWorkload(wlRes.data?.data || []);
      const firstEmp = em[0]?.id || '';
      setPerfForm((p) => ({ ...p, employee_id: p.employee_id || firstEmp }));
      setDscForm((p) => ({ ...p, employee_id: p.employee_id || firstEmp }));
      setBenForm((p) => ({ ...p, employee_id: p.employee_id || firstEmp }));
      setExitForm((p) => ({ ...p, employee_id: p.employee_id || firstEmp }));
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Could not load HR performance, compliance & exit workspace');
    }
  }, [toast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const submitPerf = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/hr/v2/performance', perfForm);
      toast?.success('Performance evaluation saved cleanly.');
      setPerfForm((p) => ({ ...p, evaluator_comments: '', confidential_mgmt_notes: '' }));
      loadAll();
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Performance save failed');
    }
  };

  const submitTraining = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/hr/v2/training', trnForm);
      toast?.success('Training & faculty development program scheduled.');
      setTrnForm({ title: '', category: 'Faculty Development', provider: 'Academic Excellence Cell', duration_hours: 6 });
      loadAll();
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Training save failed');
    }
  };

  const submitDiscipline = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/hr/v2/discipline', dscForm);
      toast?.success('Restricted disciplinary case recorded (no auto payroll deduction).');
      setDscForm((p) => ({ ...p, description: '' }));
      loadAll();
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Discipline log failed');
    }
  };

  const submitBenefit = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/hr/v2/benefits', benForm);
      toast?.success('Staff benefit enrollment updated.');
      loadAll();
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Benefit enrollment failed');
    }
  };

  const submitExit = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/hr/v2/exits', exitForm);
      toast?.success(`${exitForm.exit_type} workflow initiated (login remains active until clearance).`);
      setExitForm((p) => ({ ...p, reason: '' }));
      loadAll();
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Exit initiation failed');
    }
  };

  const approveExit = async (refId, exitType, decision) => {
    try {
      await apiClient.patch(`/hr/v2/exits/${refId}/decision`, { exit_type: exitType, decision });
      toast?.success(`Exit ${decision}; 8-area inventory & institutional clearance checklist created!`);
      loadAll();
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Exit approval failed');
    }
  };

  const clearItem = async (clrId) => {
    try {
      await apiClient.patch(`/hr/v2/clearances/${clrId}`, { status: 'cleared', remarks: 'Verified cleared' });
      toast?.success('Exit clearance verified cleanly!');
      loadAll();
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Clearance blocked');
    }
  };

  return (
    <PageTransition>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <Award className="w-6 h-6 text-indigo-600" />
            Attendance, Leave, Workload, Performance, Training, Grievances & Exit Clearance ({mode})
          </h1>
          <p className="text-sm text-slate-600">
            Timetable workload sync, evaluations, confidential grievances, benefits, resignation/retirement/termination & Inventory-linked asset return clearance.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <form onSubmit={submitPerf} className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3">
            <h2 className="font-semibold text-slate-900">Performance Review Evaluation</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-sm">
              <select required value={perfForm.employee_id} onChange={(e) => setPerfForm({ ...perfForm, employee_id: e.target.value })} className="border rounded px-2 py-1.5">
                {employees.map((e) => <option key={e.id} value={e.id}>{e.full_name}</option>)}
              </select>
              <input required placeholder="Period" value={perfForm.review_period} onChange={(e) => setPerfForm({ ...perfForm, review_period: e.target.value })} className="border rounded px-2 py-1.5" />
              <input type="number" step="0.1" min="1" max="10" value={perfForm.overall_rating} onChange={(e) => setPerfForm({ ...perfForm, overall_rating: e.target.value })} placeholder="Score (1-10)" className="border rounded px-2 py-1.5" />
              <input placeholder="Comments" value={perfForm.evaluator_comments} onChange={(e) => setPerfForm({ ...perfForm, evaluator_comments: e.target.value })} className="border rounded px-2 py-1.5" />
              <input placeholder="Confidential Mgmt Note (Hidden from Staff)" value={perfForm.confidential_mgmt_notes} onChange={(e) => setPerfForm({ ...perfForm, confidential_mgmt_notes: e.target.value })} className="border rounded px-2 py-1.5 sm:col-span-2" />
            </div>
            <button type="submit" className="px-4 py-1.5 bg-indigo-600 text-white rounded text-sm font-medium">Record Performance Review</button>
          </form>

          <form onSubmit={submitTraining} className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3">
            <h2 className="font-semibold text-slate-900">Training & Faculty Development Programs</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-sm">
              <input required placeholder="Training Title" value={trnForm.title} onChange={(e) => setTrnForm({ ...trnForm, title: e.target.value })} className="border rounded px-2 py-1.5" />
              <input required placeholder="Provider" value={trnForm.provider} onChange={(e) => setTrnForm({ ...trnForm, provider: e.target.value })} className="border rounded px-2 py-1.5" />
              <input placeholder="Category" value={trnForm.category} onChange={(e) => setTrnForm({ ...trnForm, category: e.target.value })} className="border rounded px-2 py-1.5" />
              <input type="number" min="1" value={trnForm.duration_hours} onChange={(e) => setTrnForm({ ...trnForm, duration_hours: e.target.value })} placeholder="Hours" className="border rounded px-2 py-1.5" />
            </div>
            <button type="submit" className="px-4 py-1.5 bg-emerald-600 text-white rounded text-sm font-medium">Schedule Training</button>
          </form>

          <form onSubmit={submitExit} className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3">
            <h2 className="font-semibold text-slate-900">Resignation, Retirement & Termination Workflows</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-sm">
              <select value={exitForm.exit_type} onChange={(e) => setExitForm({ ...exitForm, exit_type: e.target.value })} className="border rounded px-2 py-1.5">
                <option value="resignation">Resignation</option>
                <option value="retirement">Retirement</option>
                <option value="termination">Termination</option>
              </select>
              <select required value={exitForm.employee_id} onChange={(e) => setExitForm({ ...exitForm, employee_id: e.target.value })} className="border rounded px-2 py-1.5">
                {employees.map((e) => <option key={e.id} value={e.id}>{e.full_name}</option>)}
              </select>
              <input required type="date" value={exitForm.effective_date} onChange={(e) => setExitForm({ ...exitForm, effective_date: e.target.value })} className="border rounded px-2 py-1.5" />
              <input required placeholder="Reason / Exit Notes" value={exitForm.reason} onChange={(e) => setExitForm({ ...exitForm, reason: e.target.value })} className="border rounded px-2 py-1.5 sm:col-span-3" />
            </div>
            <button type="submit" className="px-4 py-1.5 bg-amber-600 text-white rounded text-sm font-medium">Initiate Exit Record</button>

            <div className="text-xs space-y-1 pt-2">
              {ops.resignations?.map((r) => (
                <div key={r.id} className="flex justify-between items-center border-t pt-1">
                  <span>{r.resignation_number}: {r.full_name} ({r.status})</span>
                  {r.status !== 'approved' && <button type="button" onClick={() => approveExit(r.id, 'resignation', 'approved')} className="px-2 py-0.5 bg-indigo-600 text-white rounded">Approve & Start Clearance</button>}
                </div>
              ))}
              {ops.terminations?.map((t) => (
                <div key={t.id} className="flex justify-between items-center border-t pt-1">
                  <span>{t.termination_number}: {t.full_name} ({t.status})</span>
                  {t.status === 'pending_approval' && <button type="button" onClick={() => approveExit(t.id, 'termination', 'approved')} className="px-2 py-0.5 bg-rose-600 text-white rounded">Approve & Start Clearance</button>}
                </div>
              ))}
            </div>
          </form>

          <div className="space-y-4">
            <form onSubmit={submitBenefit} className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm space-y-2 text-sm">
              <h2 className="font-semibold text-slate-900">Employee Benefits Enrollment</h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <select required value={benForm.employee_id} onChange={(e) => setBenForm({ ...benForm, employee_id: e.target.value })} className="border rounded px-2 py-1.5">
                  {employees.map((e) => <option key={e.id} value={e.id}>{e.full_name}</option>)}
                </select>
                <input required placeholder="Benefit Plan" value={benForm.plan_name} onChange={(e) => setBenForm({ ...benForm, plan_name: e.target.value })} className="border rounded px-2 py-1.5" />
                <button type="submit" className="px-3 py-1.5 bg-sky-600 text-white rounded text-xs font-medium">Enroll Benefit</button>
              </div>
            </form>

            <form onSubmit={submitDiscipline} className="bg-white rounded-xl border border-rose-200 p-4 shadow-sm space-y-2 text-sm">
              <h2 className="font-semibold text-rose-900 flex items-center gap-1"><Shield className="w-4 h-4" /> Restricted Disciplinary Record</h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <select required value={dscForm.employee_id} onChange={(e) => setDscForm({ ...dscForm, employee_id: e.target.value })} className="border rounded px-2 py-1.5">
                  {employees.map((e) => <option key={e.id} value={e.id}>{e.full_name}</option>)}
                </select>
                <input required placeholder="Description" value={dscForm.description} onChange={(e) => setDscForm({ ...dscForm, description: e.target.value })} className="border rounded px-2 py-1.5" />
                <button type="submit" className="px-3 py-1.5 bg-rose-600 text-white rounded text-xs font-medium">Record Case</button>
              </div>
            </form>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm overflow-x-auto">
            <h2 className="font-semibold text-slate-900 mb-3 flex items-center gap-2"><CheckSquare className="w-4 h-4 text-emerald-600" /> Exit Clearance Checklist (Inventory-Verified)</h2>
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 uppercase text-slate-600">
                <tr><th className="py-2 px-2">Employee</th><th className="py-2 px-2">Clearance Area</th><th className="py-2 px-2">Status</th><th className="py-2 px-2">Action</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(ops.clearances || []).map((c) => (
                  <tr key={c.id}>
                    <td className="py-1.5 px-2">{c.full_name}</td>
                    <td className="py-1.5 px-2 uppercase">{c.clearance_area.replaceAll('_', ' ')}</td>
                    <td className="py-1.5 px-2">{c.status}</td>
                    <td className="py-1.5 px-2">
                      {c.status !== 'cleared' && <button onClick={() => clearItem(c.id)} className="px-2 py-0.5 bg-emerald-600 text-white rounded">Verify Clear</button>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm overflow-x-auto">
            <h2 className="font-semibold text-slate-900 mb-3 flex items-center gap-2"><Clock className="w-4 h-4 text-indigo-600" /> Timetable-Synced Employee Workload</h2>
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 uppercase text-slate-600">
                <tr><th className="py-2 px-2">Emp ID</th><th className="py-2 px-2">Employee</th><th className="py-2 px-2">Dept</th><th className="py-2 px-2">Assigned Timetable Slots</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {workload.slice(0, 12).map((w) => (
                  <tr key={w.employee_id}>
                    <td className="py-1.5 px-2 font-mono">{w.employee_code}</td>
                    <td className="py-1.5 px-2 font-medium">{w.full_name}</td>
                    <td className="py-1.5 px-2">{w.department_name || '—'}</td>
                    <td className="py-1.5 px-2">{w.timetable_slots_count} / {w.max_weekly_periods || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </PageTransition>
  );
}
