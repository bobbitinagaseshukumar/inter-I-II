import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Search, CheckCircle2, XCircle, HelpCircle, UserCheck, GraduationCap, Eye, RefreshCw } from 'lucide-react';
import apiClient from '../../../api/client';
import { ChairmanHeader, ToastBanner, ExportCsvButton } from '../ChairmanShared';

const MODE_CONFIG = {
  applications: { title: 'Online Applications', status: '', sub: 'Search, filter, inspect and adjudicate all submitted online applications.' },
  new: { title: 'New Applications', status: 'SUBMITTED', sub: 'Fresh online applications awaiting initial document screening.' },
  shortlisted: { title: 'Shortlisted Applicants', status: 'SHORTLISTED', sub: 'Merit-eligible applicants shortlisted for interview or final approval.' },
  approved: { title: 'Approved Admissions', status: 'APPROVED', sub: 'Approved candidates ready for Confirm Admission & Enroll Student transaction.' },
  rejected: { title: 'Rejected Applications', status: 'REJECTED', sub: 'Applications declined with documented eligibility or criteria reasons.' },
  waitlisted: { title: 'Waitlisted Applicants', status: 'WAITLISTED', sub: 'Ranked waitlist candidates pending branch or section seat vacancies.' },
  'branch-wise': { title: 'Branch-wise Admissions', status: '', sub: 'Filter applications and confirmed admissions grouped across academic branches.' },
  'section-wise': { title: 'Section-wise Admissions', status: '', sub: 'Inspect applications and enrolled allocations organized by classroom section.' },
  enrollment: { title: 'Student Enrollment & Matriculation', status: 'APPROVED', sub: 'Convert approved admission offers atomically into official Student, Parent & Fee profiles.' },
  parents: { title: 'Applicant Parent Directory', status: '', sub: 'Inspect and verify guardian details associated with admission applications and enrollments.' },
};

export const AdmissionApplicationsWorkspacePage = ({ mode = 'applications' }) => {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const cfg = MODE_CONFIG[mode] || MODE_CONFIG.applications;

  const [notice, setNotice] = useState(null);
  const [loading, setLoading] = useState(true);
  const [apps, setApps] = useState([]);
  const [enrollments, setEnrollments] = useState([]);
  const [pagination, setPagination] = useState({ total: 0, page: 1, pages: 1 });
  const [refs, setRefs] = useState({ academicYears: [], branches: [], sections: [], feeStructures: [] });

  const [filters, setFilters] = useState({
    status: cfg.status || '',
    branchId: '',
    academicYearId: '',
    campaignId: params.get('campaignId') || '',
    search: '',
    page: 1,
  });

  // Enroll Modal state
  const [enrollModal, setEnrollModal] = useState({ open: false, app: null });
  const [enrollForm, setEnrollForm] = useState({
    branchId: '',
    sectionId: '',
    yearId: 1,
    accountMode: 'create',
    feeStructureId: '',
    scholarshipPercentage: 0,
    manualAdmissionNumber: '',
    sendConfirmationEmail: true,
  });
  const [submitting, setSubmitting] = useState(false);

  // Decision Modal state
  const [decisionModal, setDecisionModal] = useState({ open: false, type: '', app: null, reason: '', instructions: '' });

  useEffect(() => {
    setFilters((f) => ({ ...f, status: cfg.status || '', page: 1 }));
  }, [mode, cfg.status]);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (filters.status) qs.set('status', filters.status);
      if (filters.branchId) qs.set('branchId', filters.branchId);
      if (filters.academicYearId) qs.set('academicYearId', filters.academicYearId);
      if (filters.campaignId) qs.set('campaignId', filters.campaignId);
      if (filters.search.trim()) qs.set('search', filters.search.trim());
      qs.set('page', filters.page);
      qs.set('limit', '20');

      const [refsRes, appsRes, enrRes] = await Promise.all([
        apiClient.get('/admissions/reference-options'),
        apiClient.get(`/admissions/applications?${qs.toString()}`),
        mode === 'enrollment' ? apiClient.get('/admissions/enrollments') : Promise.resolve({ data: [] }),
      ]);
      setRefs(refsRes?.data || {});
      setApps(appsRes?.data?.applications || []);
      setPagination(appsRes?.data?.pagination || { total: 0, page: 1, pages: 1 });
      if (mode === 'enrollment') setEnrollments(enrRes?.data || []);
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Unable to load applications' });
    } finally {
      setLoading(false);
    }
  }, [filters, mode]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleDecisionSubmit = async (e) => {
    e.preventDefault();
    const { type, app, reason } = decisionModal;
    setSubmitting(true);
    try {
      const endpointMap = {
        SHORTLIST: 'shortlist',
        APPROVE: 'approve',
        REJECT: 'reject',
        REQUEST_CORRECTION: 'request-correction',
        WAITLIST: 'waitlist',
      };
      await apiClient.post(
        `/admissions/applications/${app.id}/${endpointMap[type]}`,
        { reason, instructions: reason },
        { headers: { 'Idempotency-Key': `dec-${type}-${app.id}-${Date.now()}` } }
      );
      setNotice({ type: 'success', message: `Application ${app.application_number} updated (${type}).` });
      setDecisionModal({ open: false, type: '', app: null, reason: '', instructions: '' });
      loadData();
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Decision action failed' });
    } finally {
      setSubmitting(false);
    }
  };

  const openEnroll = (app) => {
    setEnrollForm({
      branchId: app.allocated_branch_id || app.first_preference_branch_id || app.target_branch_id || '',
      sectionId: app.allocated_section_id || app.preferred_section_id || '',
      yearId: app.target_year_id || 1,
      accountMode: 'create',
      feeStructureId: '',
      scholarshipPercentage: app.scholarship_percentage || 0,
      manualAdmissionNumber: '',
      sendConfirmationEmail: true,
    });
    setEnrollModal({ open: true, app });
  };

  const handleConfirmEnroll = async (e) => {
    e.preventDefault();
    const app = enrollModal.app;
    setSubmitting(true);
    try {
      const res = await apiClient.post(
        `/admissions/applications/${app.id}/enroll`,
        {
          branchId: enrollForm.branchId ? Number(enrollForm.branchId) : null,
          sectionId: enrollForm.sectionId ? Number(enrollForm.sectionId) : null,
          academicYearId: app.academic_year_id,
          yearId: Number(enrollForm.yearId || 1),
          accountMode: enrollForm.accountMode,
          feeStructureId: enrollForm.feeStructureId ? Number(enrollForm.feeStructureId) : null,
          scholarshipPercentage: Number(enrollForm.scholarshipPercentage || 0),
          manualAdmissionNumber: enrollForm.manualAdmissionNumber.trim() || null,
          sendConfirmationEmail: enrollForm.sendConfirmationEmail,
        },
        { headers: { 'Idempotency-Key': `enroll-${app.id}` } }
      );
      setNotice({
        type: 'success',
        message: `Enrolled cleanly! Student ${app.applicant_name} assigned Admission No: ${res?.data?.admissionNumber}`,
      });
      setEnrollModal({ open: false, app: null });
      loadData();
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Enrollment failed cleanly without partial writes' });
    } finally {
      setSubmitting(false);
    }
  };

  const availableSections = (refs.sections || []).filter(
    (s) => (!enrollForm.branchId || Number(s.branch_id) === Number(enrollForm.branchId)) && (!enrollModal.app?.academic_year_id || Number(s.academic_year_id) === Number(enrollModal.app.academic_year_id))
  );

  return (
    <div className="space-y-6">
      <ChairmanHeader
        eyebrow="Admission Management • Workspace"
        title={cfg.title}
        subtitle={cfg.sub}
        actions={
          <div className="flex items-center gap-2">
            <ExportCsvButton
              filename={`admissions-${mode}.csv`}
              columns={[
                { key: 'application_number', label: 'Application No' },
                { key: 'applicant_name', label: 'Student Name' },
                { key: 'father_name', label: 'Father Name' },
                { key: 'father_phone', label: 'Parent Phone' },
                { key: 'branch_code', label: 'Branch' },
                { key: 'status', label: 'Status' },
              ]}
              rows={apps}
            />
            <button type="button" onClick={loadData} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700">
              <RefreshCw className="w-3.5 h-3.5" /> Refresh
            </button>
          </div>
        }
      />

      <ToastBanner notice={notice} onClear={() => setNotice(null)} />

      {/* Filter Bar */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
        <div className="lg:col-span-2 relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            value={filters.search}
            onChange={(e) => setFilters({ ...filters, search: e.target.value, page: 1 })}
            placeholder="Search Application No, Student, Parent or Phone..."
            className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-200"
          />
        </div>
        <select
          value={filters.academicYearId}
          onChange={(e) => setFilters({ ...filters, academicYearId: e.target.value, page: 1 })}
          className="px-3 py-2 rounded-lg border border-slate-200 bg-white"
        >
          <option value="">All Academic Years</option>
          {(refs.academicYears || []).map((y) => <option key={y.id} value={y.id}>{y.name}</option>)}
        </select>
        <select
          value={filters.branchId}
          onChange={(e) => setFilters({ ...filters, branchId: e.target.value, page: 1 })}
          className="px-3 py-2 rounded-lg border border-slate-200 bg-white"
        >
          <option value="">All Branches</option>
          {(refs.branches || []).map((b) => <option key={b.id} value={b.id}>{b.code} — {b.name}</option>)}
        </select>
        <select
          value={filters.status}
          onChange={(e) => setFilters({ ...filters, status: e.target.value, page: 1 })}
          className="px-3 py-2 rounded-lg border border-slate-200 bg-white"
        >
          <option value="">All Statuses</option>
          {['SUBMITTED', 'UNDER_REVIEW', 'CORRECTION_REQUIRED', 'SHORTLISTED', 'INTERVIEW_SCHEDULED', 'APPROVED', 'REJECTED', 'WAITLISTED', 'ENROLLED'].map((st) => (
            <option key={st} value={st}>{st}</option>
          ))}
        </select>
      </div>

      {/* Applications Table */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-600 uppercase text-[10px]">
              <tr>
                <th className="px-4 py-3">Application No</th>
                <th className="px-4 py-3">Applicant</th>
                <th className="px-4 py-3">{mode === 'parents' ? 'Father / Mother / Guardian' : 'Parent & Phone'}</th>
                <th className="px-4 py-3">Branch / Section</th>
                <th className="px-4 py-3">Marks</th>
                <th className="px-4 py-3">Docs</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr><td colSpan={8} className="px-4 py-8 text-center text-slate-400">Loading records...</td></tr>
              ) : apps.length === 0 ? (
                <tr><td colSpan={8} className="px-4 py-8 text-center text-slate-400">No applications matching filters.</td></tr>
              ) : (
                apps.map((a) => (
                  <tr key={a.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-mono font-semibold text-blue-700">{a.application_number}</td>
                    <td className="px-4 py-3">
                      <p className="font-bold text-slate-900">{a.applicant_name}</p>
                      <p className="text-[11px] text-slate-500">{a.applicant_phone}</p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-800">{a.father_name}</p>
                      <p className="text-[11px] text-slate-500">{a.father_phone} {a.parent_email ? `· ${a.parent_email}` : ''}</p>
                    </td>
                    <td className="px-4 py-3">
                      <span className="font-semibold">{a.branch_code}</span>
                      {a.section_name && <span className="text-slate-500"> · {a.section_name}</span>}
                      <p className="text-[11px] text-slate-400">{a.academic_year_name}</p>
                    </td>
                    <td className="px-4 py-3 font-semibold">{a.tenth_gpa_or_marks || (a.previous_percentage ? `${a.previous_percentage}%` : '—')}</td>
                    <td className="px-4 py-3">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        a.verification_status === 'VERIFIED' ? 'bg-emerald-50 text-emerald-700' :
                        a.verification_status === 'ACTION_REQUIRED' ? 'bg-rose-50 text-rose-700' : 'bg-amber-50 text-amber-700'
                      }`}>
                        {a.verified_docs || 0}/{a.total_docs || 0} {a.verification_status || 'PENDING'}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        a.status === 'ENROLLED' ? 'bg-emerald-100 text-emerald-800' :
                        a.status === 'APPROVED' ? 'bg-blue-100 text-blue-800' :
                        a.status === 'REJECTED' ? 'bg-rose-100 text-rose-800' : 'bg-slate-100 text-slate-700'
                      }`}>{a.status}</span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex flex-wrap justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => navigate(`/dashboard/chairman/admissions/review/${a.id}`)}
                          className="px-2 py-1 rounded border border-slate-200 hover:bg-slate-50 text-slate-700 inline-flex items-center gap-1 font-semibold"
                        >
                          <Eye className="w-3 h-3" /> Inspect
                        </button>
                        {!['APPROVED', 'REJECTED', 'ENROLLED'].includes(String(a.status).toUpperCase()) && (
                          <>
                            <button
                              type="button"
                              onClick={() => setDecisionModal({ open: true, type: 'SHORTLIST', app: a, reason: '' })}
                              className="px-2 py-1 rounded bg-cyan-50 text-cyan-700 hover:bg-cyan-100 font-semibold"
                            >
                              Shortlist
                            </button>
                            <button
                              type="button"
                              onClick={() => setDecisionModal({ open: true, type: 'APPROVE', app: a, reason: '' })}
                              className="px-2 py-1 rounded bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
                            >
                              Approve
                            </button>
                            <button
                              type="button"
                              onClick={() => setDecisionModal({ open: true, type: 'REJECT', app: a, reason: '' })}
                              className="px-2 py-1 rounded bg-rose-50 text-rose-700 hover:bg-rose-100 font-semibold"
                            >
                              Reject
                            </button>
                          </>
                        )}
                        {String(a.status).toUpperCase() === 'APPROVED' && (
                          <button
                            type="button"
                            onClick={() => openEnroll(a)}
                            className="px-2.5 py-1 rounded bg-blue-600 hover:bg-blue-700 text-white font-bold inline-flex items-center gap-1"
                          >
                            <GraduationCap className="w-3.5 h-3.5" /> Enroll Student
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        {/* Pagination */}
        <div className="px-4 py-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-600">
          <span>Showing page {pagination.page} of {pagination.pages} ({pagination.total} applications)</span>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={filters.page <= 1}
              onClick={() => setFilters({ ...filters, page: filters.page - 1 })}
              className="px-3 py-1 rounded border border-slate-200 disabled:opacity-40"
            >
              Prev
            </button>
            <button
              type="button"
              disabled={filters.page >= pagination.pages}
              onClick={() => setFilters({ ...filters, page: filters.page + 1 })}
              className="px-3 py-1 rounded border border-slate-200 disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      </div>

      {/* Confirmed Enrollments Ledger when mode === 'enrollment' */}
      {mode === 'enrollment' && enrollments.length > 0 && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3">
          <h3 className="text-sm font-bold text-slate-900">Recent Completed Enrollments ({enrollments.length})</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase text-[10px]">
                <tr>
                  <th className="px-3 py-2">Admission No</th>
                  <th className="px-3 py-2">Application No</th>
                  <th className="px-3 py-2">Student Name</th>
                  <th className="px-3 py-2">Branch / Section</th>
                  <th className="px-3 py-2">Fee Assigned</th>
                  <th className="px-3 py-2">Enrolled Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {enrollments.map((e) => (
                  <tr key={e.id}>
                    <td className="px-3 py-2 font-mono font-bold text-emerald-700">{e.admission_number}</td>
                    <td className="px-3 py-2 font-mono text-slate-600">{e.application_number}</td>
                    <td className="px-3 py-2 font-semibold">{e.applicant_name}</td>
                    <td className="px-3 py-2">{e.branch_code} {e.section_name ? `/ ${e.section_name}` : ''}</td>
                    <td className="px-3 py-2 font-semibold">₹{Number(e.fee_assigned || 0).toLocaleString('en-IN')}</td>
                    <td className="px-3 py-2 text-slate-500">{String(e.enrollment_date).slice(0, 10)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Decision Modal */}
      {decisionModal.open && (
        <div className="fixed inset-0 bg-slate-900/50 flex items-center justify-center z-50 p-4">
          <form onSubmit={handleDecisionSubmit} className="bg-white rounded-2xl border border-slate-200 max-w-md w-full p-6 space-y-4 text-xs shadow-xl">
            <h3 className="text-base font-bold text-slate-900">
              Confirm Decision: {decisionModal.type} ({decisionModal.app?.application_number})
            </h3>
            <div>
              <label className="font-semibold text-slate-700 block mb-1">
                {['REJECT', 'REQUEST_CORRECTION'].includes(decisionModal.type) ? 'Reason / Instructions *' : 'Remarks (Optional)'}
              </label>
              <textarea
                rows={3}
                required={['REJECT', 'REQUEST_CORRECTION'].includes(decisionModal.type)}
                value={decisionModal.reason}
                onChange={(e) => setDecisionModal({ ...decisionModal, reason: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-200"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setDecisionModal({ open: false, type: '', app: null, reason: '' })} className="px-3.5 py-2 rounded-lg border border-slate-200">
                Cancel
              </button>
              <button type="submit" disabled={submitting} className="px-4 py-2 rounded-lg bg-blue-600 text-white font-semibold">
                {submitting ? 'Saving...' : 'Confirm'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Atomic Enroll Modal */}
      {enrollModal.open && (
        <div className="fixed inset-0 bg-slate-900/50 flex items-center justify-center z-50 p-4">
          <form onSubmit={handleConfirmEnroll} className="bg-white rounded-2xl border border-slate-200 max-w-lg w-full p-6 space-y-4 text-xs shadow-xl">
            <h3 className="text-base font-bold text-slate-900">Confirm Admission & Enroll Student</h3>
            <p className="text-slate-500">
              Applicant: <strong>{enrollModal.app?.applicant_name}</strong> ({enrollModal.app?.application_number})
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Assigned Branch *</label>
                <select
                  required
                  value={enrollForm.branchId}
                  onChange={(e) => setEnrollForm({ ...enrollForm, branchId: e.target.value, sectionId: '' })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white"
                >
                  {(refs.branches || []).map((b) => <option key={b.id} value={b.id}>{b.code} — {b.name}</option>)}
                </select>
              </div>
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Assigned Section</label>
                <select
                  value={enrollForm.sectionId}
                  onChange={(e) => setEnrollForm({ ...enrollForm, sectionId: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white"
                >
                  <option value="">Unassigned (Allocate Later)</option>
                  {availableSections.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.code} ({s.active_enrolled}/{s.max_admission_capacity})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Fee Structure Assignment</label>
                <select
                  value={enrollForm.feeStructureId}
                  onChange={(e) => setEnrollForm({ ...enrollForm, feeStructureId: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white"
                >
                  <option value="">Auto-Match Branch Fee Structure</option>
                  {(refs.feeStructures || []).map((fs) => <option key={fs.id} value={fs.id}>{fs.name} (₹{fs.total_amount})</option>)}
                </select>
              </div>
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Student Login Mode</label>
                <select
                  value={enrollForm.accountMode}
                  onChange={(e) => setEnrollForm({ ...enrollForm, accountMode: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white"
                >
                  <option value="create">Create Student Login Account</option>
                  <option value="skip">Defer Login Creation</option>
                </select>
              </div>
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Scholarship % (Optional)</label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={enrollForm.scholarshipPercentage}
                  onChange={(e) => setEnrollForm({ ...enrollForm, scholarshipPercentage: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200"
                />
              </div>
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Custom Admission No (Optional)</label>
                <input
                  value={enrollForm.manualAdmissionNumber}
                  onChange={(e) => setEnrollForm({ ...enrollForm, manualAdmissionNumber: e.target.value })}
                  placeholder="Auto sequential ADM-YYYY-XXXX"
                  className="w-full px-3 py-2 rounded-lg border border-slate-200"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setEnrollModal({ open: false, app: null })} className="px-3.5 py-2 rounded-lg border border-slate-200">
                Cancel
              </button>
              <button type="submit" disabled={submitting} className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold">
                {submitting ? 'Enrolling...' : 'Confirm Admission & Enroll Student'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

export default AdmissionApplicationsWorkspacePage;
