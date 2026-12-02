import React, { useState, useEffect, useCallback } from 'react';
import { UserCheck, FileText, CheckSquare } from 'lucide-react';
import apiClient from '../../../api/client';
import { PageTransition } from '../../../components/common/PageTransition';
import { useToast } from '../../../hooks';

export default function HrRecruitmentOnboardingContractsPage({ mode = 'recruitment' }) {
  const toast = useToast();
  const [refs, setRefs] = useState({ departments: [], branches: [] });
  const [recruit, setRecruit] = useState({ requests: [], vacancies: [], applications: [], interviews: [], selections: [] });
  const [obCtr, setObCtr] = useState({ onboarding: [], contracts: [] });
  const [employees, setEmployees] = useState([]);

  const [reqForm, setReqForm] = useState({ position_title: '', positions_requested: 1, department_id: '', justification: '' });
  const [vacForm, setVacForm] = useState({ title: '', department_id: '', positions_count: 1, required_qualification: '', status: 'published', is_public: false });
  const [appForm, setAppForm] = useState({ vacancy_id: '', candidate_name: '', contact_phone: '', email: '', qualification: '', experience_years: 2 });
  const [intForm, setIntForm] = useState({ application_id: '', interview_date: '', interview_time: '10:30 AM', panel_members: 'Principal, HOD' });
  const [selForm, setSelForm] = useState({ application_id: '', designation_title: 'Lecturer', department_id: '', proposed_salary_amount: 42000 });
  const [ctrForm, setCtrForm] = useState({ employee_id: '', contract_type: 'Fixed Term 2-Year', start_date: '', end_date: '', probation_months: 6 });

  const loadAll = useCallback(async () => {
    try {
      const [rfRes, rcRes, ocRes, emRes] = await Promise.all([
        apiClient.get('/hr/v2/reference-options'),
        apiClient.get('/hr/v2/recruitment'),
        apiClient.get('/hr/v2/onboarding-contracts'),
        apiClient.get('/hr/v2/employees'),
      ]);
      const rf = rfRes.data?.data || { departments: [], branches: [] };
      const rc = rcRes.data?.data || { requests: [], vacancies: [], applications: [], interviews: [], selections: [] };
      const em = emRes.data?.data || [];
      setRefs(rf);
      setRecruit(rc);
      setObCtr(ocRes.data?.data || { onboarding: [], contracts: [] });
      setEmployees(em);
      const firstDept = rf.departments?.[0]?.id || '';
      setReqForm((p) => ({ ...p, department_id: p.department_id || firstDept }));
      setVacForm((p) => ({ ...p, department_id: p.department_id || firstDept }));
      setAppForm((p) => ({ ...p, vacancy_id: p.vacancy_id || rc.vacancies?.[0]?.id || '' }));
      setIntForm((p) => ({ ...p, application_id: p.application_id || rc.applications?.[0]?.id || '' }));
      setSelForm((p) => ({ ...p, application_id: p.application_id || rc.applications?.[0]?.id || '', department_id: p.department_id || firstDept }));
      setCtrForm((p) => ({ ...p, employee_id: p.employee_id || em[0]?.id || '' }));
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Could not load recruitment & contracts data');
    }
  }, [toast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const submitReq = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/hr/v2/recruitment-requests', { ...reqForm, department_id: reqForm.department_id || null });
      toast?.success('Staffing recruitment request submitted.');
      setReqForm((p) => ({ ...p, position_title: '', justification: '' }));
      loadAll();
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Failed to submit recruitment request');
    }
  };

  const decideReq = async (id, status) => {
    try {
      await apiClient.patch(`/hr/v2/recruitment-requests/${id}/decision`, { status });
      toast?.success(`Recruitment request ${status}.`);
      loadAll();
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Decision failed');
    }
  };

  const submitVacancy = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/hr/v2/vacancies', { ...vacForm, department_id: vacForm.department_id || null });
      toast?.success('Job vacancy published.');
      setVacForm((p) => ({ ...p, title: '', required_qualification: '' }));
      loadAll();
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Failed to publish vacancy');
    }
  };

  const submitApplication = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/hr/v2/job-applications', appForm);
      toast?.success('Candidate application recorded.');
      setAppForm((p) => ({ ...p, candidate_name: '', contact_phone: '', email: '', qualification: '' }));
      loadAll();
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Duplicate or invalid application');
    }
  };

  const screenCandidate = async (appId, status) => {
    try {
      await apiClient.patch(`/hr/v2/job-applications/${appId}/screen`, { status });
      toast?.success(`Application marked ${status}.`);
      loadAll();
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Screening update failed');
    }
  };

  const scheduleInterview = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/hr/v2/interviews', intForm);
      toast?.success('Interview panel scheduled.');
      loadAll();
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Could not schedule interview');
    }
  };

  const submitSelection = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/hr/v2/selections', { ...selForm, department_id: selForm.department_id || null });
      toast?.success('Selection forwarded for appointment approval.');
      loadAll();
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Selection failed');
    }
  };

  const decideSelection = async (selId, status) => {
    try {
      await apiClient.patch(`/hr/v2/selections/${selId}/decision`, { status });
      toast?.success(`Selection ${status} & onboarding started!`);
      loadAll();
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Selection approval failed');
    }
  };

  const completeOnboardingChecks = async (empId) => {
    try {
      await apiClient.patch(`/hr/v2/onboarding/${empId}`, {
        appointment_accepted: true, documents_submitted: true, documents_verified: true,
        terms_accepted: true, department_assigned: true, orientation_completed: true,
      });
      toast?.success('Onboarding checklist completed!');
      loadAll();
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Onboarding update failed');
    }
  };

  const submitContract = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/hr/v2/contracts', ctrForm);
      toast?.success('Employment contract created cleanly.');
      loadAll();
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Failed to save contract');
    }
  };

  return (
    <PageTransition>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <UserCheck className="w-6 h-6 text-indigo-600" />
            Recruitment, Vacancies, Interviews, Onboarding & Contracts ({mode})
          </h1>
          <p className="text-sm text-slate-600">
            End-to-end hiring pipeline: Staffing Request &rarr; Published Vacancy &rarr; Shortlist &rarr; Interview Panel &rarr; Selection &rarr; Onboarding & Contracts.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <form onSubmit={submitReq} className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3">
            <h2 className="font-semibold text-slate-900">1. Staffing Recruitment Request</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <input required placeholder="Position Title" value={reqForm.position_title} onChange={(e) => setReqForm({ ...reqForm, position_title: e.target.value })} className="border rounded-lg px-3 py-2" />
              <select value={reqForm.department_id} onChange={(e) => setReqForm({ ...reqForm, department_id: e.target.value })} className="border rounded-lg px-3 py-2">
                {refs.departments?.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
              </select>
              <input required placeholder="Justification" value={reqForm.justification} onChange={(e) => setReqForm({ ...reqForm, justification: e.target.value })} className="border rounded-lg px-3 py-2 sm:col-span-2" />
            </div>
            <button type="submit" className="px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm font-medium">Submit Staffing Request</button>
          </form>

          <form onSubmit={submitVacancy} className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3">
            <h2 className="font-semibold text-slate-900">2. Publish Job Vacancy</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <input required placeholder="Vacancy Title" value={vacForm.title} onChange={(e) => setVacForm({ ...vacForm, title: e.target.value })} className="border rounded-lg px-3 py-2" />
              <input placeholder="Required Qualification" value={vacForm.required_qualification} onChange={(e) => setVacForm({ ...vacForm, required_qualification: e.target.value })} className="border rounded-lg px-3 py-2" />
              <select value={vacForm.status} onChange={(e) => setVacForm({ ...vacForm, status: e.target.value })} className="border rounded-lg px-3 py-2">
                <option value="published">Published</option>
                <option value="draft">Draft</option>
                <option value="closed">Closed</option>
              </select>
              <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={vacForm.is_public} onChange={(e) => setVacForm({ ...vacForm, is_public: e.target.checked })} /> Public Listing</label>
            </div>
            <button type="submit" className="px-4 py-2 bg-emerald-600 text-white rounded-lg text-sm font-medium">Save Vacancy</button>
          </form>

          <form onSubmit={submitApplication} className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3">
            <h2 className="font-semibold text-slate-900">3. Register Candidate Application</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <select required value={appForm.vacancy_id} onChange={(e) => setAppForm({ ...appForm, vacancy_id: e.target.value })} className="border rounded-lg px-3 py-2">
                <option value="">Vacancy</option>
                {recruit.vacancies.map((v) => <option key={v.id} value={v.id}>{v.vacancy_code} - {v.title}</option>)}
              </select>
              <input required placeholder="Candidate Name" value={appForm.candidate_name} onChange={(e) => setAppForm({ ...appForm, candidate_name: e.target.value })} className="border rounded-lg px-3 py-2" />
              <input required placeholder="Phone" value={appForm.contact_phone} onChange={(e) => setAppForm({ ...appForm, contact_phone: e.target.value })} className="border rounded-lg px-3 py-2" />
              <input required type="email" placeholder="Candidate Email" value={appForm.email} onChange={(e) => setAppForm({ ...appForm, email: e.target.value })} className="border rounded-lg px-3 py-2" />
              <input required placeholder="Qualification" value={appForm.qualification} onChange={(e) => setAppForm({ ...appForm, qualification: e.target.value })} className="border rounded-lg px-3 py-2 sm:col-span-2" />
            </div>
            <button type="submit" className="px-4 py-2 bg-sky-600 text-white rounded-lg text-sm font-medium">Submit Application</button>
          </form>

          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3">
            <form onSubmit={scheduleInterview} className="space-y-2 text-sm border-b pb-3">
              <h2 className="font-semibold text-slate-900">4. Schedule Interview & Selection Approval</h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <select required value={intForm.application_id} onChange={(e) => setIntForm({ ...intForm, application_id: e.target.value })} className="border rounded px-2 py-1.5">
                  {recruit.applications.map((a) => <option key={a.id} value={a.id}>{a.candidate_name}</option>)}
                </select>
                <input required type="date" value={intForm.interview_date} onChange={(e) => setIntForm({ ...intForm, interview_date: e.target.value })} className="border rounded px-2 py-1.5" />
                <input required placeholder="Panel Members" value={intForm.panel_members} onChange={(e) => setIntForm({ ...intForm, panel_members: e.target.value })} className="border rounded px-2 py-1.5" />
              </div>
              <button type="submit" className="px-3 py-1.5 bg-slate-800 text-white rounded text-xs font-medium">Schedule Interview</button>
            </form>
            <form onSubmit={submitSelection} className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-sm pt-1">
              <select required value={selForm.application_id} onChange={(e) => setSelForm({ ...selForm, application_id: e.target.value })} className="border rounded px-2 py-1.5">
                {recruit.applications.map((a) => <option key={a.id} value={a.id}>Select: {a.candidate_name}</option>)}
              </select>
              <input required placeholder="Designation" value={selForm.designation_title} onChange={(e) => setSelForm({ ...selForm, designation_title: e.target.value })} className="border rounded px-2 py-1.5" />
              <button type="submit" className="px-3 py-1.5 bg-amber-600 text-white rounded text-xs font-medium">Send Selection Approval</button>
            </form>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm overflow-x-auto space-y-4">
          <h2 className="font-semibold text-slate-900 flex items-center gap-2"><FileText className="w-4 h-4 text-indigo-600" /> Recruitment Requests, Candidates & Selection Pipeline</h2>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
            <div>
              <h3 className="font-semibold text-slate-700 mb-1">Staffing Requests ({recruit.requests.length})</h3>
              {recruit.requests.map((r) => (
                <div key={r.id} className="py-1.5 border-b flex justify-between items-center">
                  <span>{r.request_number}: {r.position_title} ({r.status})</span>
                  {r.status === 'submitted' && <button onClick={() => decideReq(r.id, 'approved')} className="px-2 py-0.5 bg-emerald-600 text-white rounded">Approve</button>}
                </div>
              ))}
              <h3 className="font-semibold text-slate-700 mt-3 mb-1">Selections ({recruit.selections.length})</h3>
              {recruit.selections.map((s) => (
                <div key={s.id} className="py-1.5 border-b flex justify-between items-center">
                  <span>{s.candidate_name} ({s.designation_title}) · {s.status}</span>
                  {s.status === 'pending' && <button onClick={() => decideSelection(s.id, 'approved')} className="px-2 py-0.5 bg-indigo-600 text-white rounded">Approve & Onboard</button>}
                </div>
              ))}
            </div>
            <div>
              <h3 className="font-semibold text-slate-700 mb-1">Job Applications ({recruit.applications.length})</h3>
              {recruit.applications.map((a) => (
                <div key={a.id} className="py-1.5 border-b flex justify-between items-center">
                  <span>{a.tracking_number}: {a.candidate_name} ({a.status})</span>
                  {a.status === 'applied' && (
                    <div className="flex gap-1">
                      <button onClick={() => screenCandidate(a.id, 'shortlisted')} className="px-2 py-0.5 bg-emerald-600 text-white rounded">Shortlist</button>
                      <button onClick={() => screenCandidate(a.id, 'rejected')} className="px-2 py-0.5 bg-rose-600 text-white rounded">Reject</button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm overflow-x-auto">
            <h2 className="font-semibold text-slate-900 mb-3 flex items-center gap-2"><CheckSquare className="w-4 h-4 text-emerald-600" /> Onboarding Checklists ({obCtr.onboarding.length})</h2>
            {obCtr.onboarding.map((o) => (
              <div key={o.id} className="py-2 border-b text-xs flex justify-between items-center">
                <span><strong>{o.employee_code} - {o.full_name}</strong> · DocsVerified: {String(o.documents_verified)} · Status: {o.status}</span>
                {o.status !== 'completed' && <button onClick={() => completeOnboardingChecks(o.employee_id)} className="px-2 py-1 bg-emerald-600 text-white rounded">Verify & Complete</button>}
              </div>
            ))}
          </div>

          <form onSubmit={submitContract} className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3 text-sm">
            <h2 className="font-semibold text-slate-900">Employment Contract & Renewals ({obCtr.contracts.length})</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <select required value={ctrForm.employee_id} onChange={(e) => setCtrForm({ ...ctrForm, employee_id: e.target.value })} className="border rounded px-2 py-1.5">
                {employees.map((e) => <option key={e.id} value={e.id}>{e.employee_code} - {e.full_name}</option>)}
              </select>
              <input required placeholder="Contract Type" value={ctrForm.contract_type} onChange={(e) => setCtrForm({ ...ctrForm, contract_type: e.target.value })} className="border rounded px-2 py-1.5" />
              <input required type="date" value={ctrForm.start_date} onChange={(e) => setCtrForm({ ...ctrForm, start_date: e.target.value })} className="border rounded px-2 py-1.5" />
              <input type="date" value={ctrForm.end_date} onChange={(e) => setCtrForm({ ...ctrForm, end_date: e.target.value })} className="border rounded px-2 py-1.5" />
            </div>
            <button type="submit" className="px-4 py-1.5 bg-indigo-600 text-white rounded text-xs font-medium">Create / Renew Contract</button>
          </form>
        </div>
      </div>
    </PageTransition>
  );
}
