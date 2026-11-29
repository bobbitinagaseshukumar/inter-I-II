import React, { useState, useEffect } from 'react';
import {
  FileText, CheckCircle2, XCircle, Clock, AlertTriangle, UserCheck,
  Search, Filter, ChevronRight, Eye, Shield, Award, ArrowUpRight,
  RefreshCw, FileCheck, HelpCircle, Layers, Check, X
} from 'lucide-react';
import apiClient from '../../../api/client';

export const AdmissionApprovalTab = ({ showNotification }) => {
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(false);
  const [metrics, setMetrics] = useState({});
  const [statusFilter, setStatusFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ total: 0, pages: 1 });

  // Detail & Modals
  const [selectedApp, setSelectedApp] = useState(null);
  const [dossierLoading, setDossierLoading] = useState(false);
  const [dossierData, setDossierData] = useState(null);

  // Action Modals
  const [actionModal, setActionModal] = useState({ open: false, type: null, app: null });
  const [actionForm, setActionForm] = useState({
    allocatedBranchId: 1,
    allocatedSectionId: '',
    scholarshipPercentage: 0,
    notes: '',
    rejectionCategory: 'ineligible_marks',
    reason: '',
    waitlistPosition: 1,
    waitlistValidUntil: '',
    correctionInstructions: '',
    selectedDocId: '',
    yearId: 1,
    sectionId: '',
  });
  const [actionSubmitting, setActionSubmitting] = useState(false);

  const fetchApplications = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (statusFilter !== 'all') params.append('status', statusFilter);
      if (searchQuery.trim()) params.append('search', searchQuery.trim());
      params.append('page', page);
      params.append('limit', '15');

      const res = await apiClient.get(`/admin-control/admissions/applications?${params.toString()}`);
      if (res.success && res.data) {
        setApplications(res.data.applications || []);
        setPagination(res.data.pagination || { total: 0, pages: 1 });
        setMetrics(res.data.metrics || {});
      }
    } catch (err) {
      showNotification(err.message || 'Failed to fetch admission applications', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchApplications();
  }, [statusFilter, page]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setPage(1);
    fetchApplications();
  };

  const openDossier = async (app) => {
    setSelectedApp(app);
    setDossierLoading(true);
    try {
      const res = await apiClient.get(`/admin-control/admissions/applications/${app.id}`);
      if (res.success && res.data) {
        setDossierData(res.data);
      }
    } catch (err) {
      showNotification(err.message || 'Failed to load applicant dossier', 'error');
    } finally {
      setDossierLoading(false);
    }
  };

  const handleDocumentVerify = async (docId, verificationStatus, rejectionReason = '') => {
    try {
      const res = await apiClient.post(
        `/admin-control/admissions/applications/${selectedApp.id}/documents/${docId}/verify`,
        { verificationStatus, rejectionReason }
      );
      showNotification(res.message || 'Document verification updated');
      openDossier(selectedApp);
      fetchApplications();
    } catch (err) {
      showNotification(err.message || 'Failed to verify document', 'error');
    }
  };

  const handleActionSubmit = async (e) => {
    e.preventDefault();
    setActionSubmitting(true);
    try {
      const { type, app } = actionModal;
      let endpoint = '';
      let payload = {};

      if (type === 'approve') {
        endpoint = `/admin-control/admissions/applications/${app.id}/approve`;
        payload = {
          allocatedBranchId: actionForm.allocatedBranchId || app.first_preference_branch_id || 1,
          allocatedSectionId: actionForm.allocatedSectionId || null,
          scholarshipPercentage: parseFloat(actionForm.scholarshipPercentage) || 0,
          notes: actionForm.notes,
        };
      } else if (type === 'reject') {
        endpoint = `/admin-control/admissions/applications/${app.id}/reject`;
        payload = {
          rejectionCategory: actionForm.rejectionCategory,
          reason: actionForm.reason,
        };
      } else if (type === 'waitlist') {
        endpoint = `/admin-control/admissions/applications/${app.id}/waitlist`;
        payload = {
          branchId: app.first_preference_branch_id || 1,
          position: parseInt(actionForm.waitlistPosition, 10) || 1,
          validUntil: actionForm.waitlistValidUntil || null,
          reason: actionForm.notes,
        };
      } else if (type === 'correction') {
        endpoint = `/admin-control/admissions/applications/${app.id}/request-correction`;
        payload = {
          instructions: actionForm.correctionInstructions,
          documentId: actionForm.selectedDocId || null,
        };
      } else if (type === 'enroll') {
        endpoint = `/admin-control/admissions/applications/${app.id}/enroll`;
        payload = {
          branchId: app.allocated_branch_id || app.first_preference_branch_id || 1,
          sectionId: actionForm.sectionId || null,
          yearId: 1,
        };
      }

      const res = await apiClient.post(endpoint, payload);
      showNotification(res.message || 'Action executed successfully');
      setActionModal({ open: false, type: null, app: null });
      if (selectedApp?.id === app.id) {
        openDossier(app);
      }
      fetchApplications();
    } catch (err) {
      showNotification(err.message || 'Action execution failed', 'error');
    } finally {
      setActionSubmitting(false);
    }
  };

  const getStatusBadge = (status) => {
    const map = {
      submitted: { bg: 'bg-blue-50', text: 'text-blue-700', border: 'border-blue-200', label: 'Submitted' },
      under_review: { bg: 'bg-amber-50', text: 'text-amber-700', border: 'border-amber-200', label: 'Under Review' },
      documents_verified: { bg: 'bg-purple-50', text: 'text-purple-700', border: 'border-purple-200', label: 'Docs Verified' },
      approved: { bg: 'bg-emerald-50', text: 'text-emerald-700', border: 'border-emerald-200', label: 'Approved' },
      rejected: { bg: 'bg-rose-50', text: 'text-rose-700', border: 'border-rose-200', label: 'Rejected' },
      waitlisted: { bg: 'bg-orange-50', text: 'text-orange-700', border: 'border-orange-200', label: 'Waitlisted' },
      correction_requested: { bg: 'bg-yellow-50', text: 'text-yellow-700', border: 'border-yellow-200', label: 'Correction Req.' },
      enrolled: { bg: 'bg-emerald-600', text: 'text-white', border: 'border-emerald-600', label: 'Enrolled' },
    };
    const s = map[status] || { bg: 'bg-slate-50', text: 'text-slate-700', border: 'border-slate-200', label: status };
    return (
      <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-2xs font-semibold border ${s.bg} ${s.text} ${s.border}`}>
        {s.label}
      </span>
    );
  };

  return (
    <div className="space-y-6">
      {/* Metric Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
        {[
          { label: 'Total Apps', value: metrics.total || 0, color: 'text-slate-900', bg: 'bg-slate-50' },
          { label: 'Submitted', value: metrics.submitted || 0, color: 'text-blue-600', bg: 'bg-blue-50' },
          { label: 'In Review', value: metrics.under_review || 0, color: 'text-amber-600', bg: 'bg-amber-50' },
          { label: 'Docs Verified', value: metrics.documents_verified || 0, color: 'text-purple-600', bg: 'bg-purple-50' },
          { label: 'Approved', value: metrics.approved || 0, color: 'text-emerald-600', bg: 'bg-emerald-50' },
          { label: 'Waitlisted', value: metrics.waitlisted || 0, color: 'text-orange-600', bg: 'bg-orange-50' },
          { label: 'Correction', value: metrics.correction_requested || 0, color: 'text-yellow-600', bg: 'bg-yellow-50' },
          { label: 'Enrolled', value: metrics.enrolled || 0, color: 'text-indigo-600', bg: 'bg-indigo-50' },
        ].map((m, idx) => (
          <div key={idx} className="bg-white p-3.5 rounded-xl border border-slate-200/80 shadow-2xs">
            <p className="text-3xs font-bold text-slate-400 uppercase tracking-wider">{m.label}</p>
            <p className={`text-xl font-bold mt-1 ${m.color}`}>{m.value}</p>
          </div>
        ))}
      </div>

      {/* Filters & Search Toolbar */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="flex items-center gap-2 overflow-x-auto w-full sm:w-auto">
          {[
            { id: 'all', label: 'All Applications' },
            { id: 'submitted', label: 'Submitted' },
            { id: 'under_review', label: 'Under Review' },
            { id: 'documents_verified', label: 'Docs Verified' },
            { id: 'approved', label: 'Approved' },
            { id: 'waitlisted', label: 'Waitlisted' },
            { id: 'correction_requested', label: 'Correction Req.' },
            { id: 'enrolled', label: 'Enrolled' },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => { setStatusFilter(tab.id); setPage(1); }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all ${
                statusFilter === tab.id
                  ? 'bg-blue-600 text-white shadow-2xs'
                  : 'bg-slate-50 text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <form onSubmit={handleSearchSubmit} className="flex items-center gap-2 w-full sm:w-auto">
          <div className="relative flex-1 sm:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder="Search by name, app #, email..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 rounded-lg border border-slate-200 text-xs focus:ring-2 focus:ring-blue-500 focus:outline-none"
            />
          </div>
          <button
            type="submit"
            className="px-3 py-1.5 bg-slate-900 text-white rounded-lg text-xs font-semibold hover:bg-slate-800 transition-colors"
          >
            Search
          </button>
          <button
            type="button"
            onClick={() => { setSearchQuery(''); setStatusFilter('all'); fetchApplications(); }}
            className="p-1.5 rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-50"
            title="Reset filters"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </form>
      </div>

      {/* Applications Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/80 border-b border-slate-200 text-2xs font-bold text-slate-500 uppercase tracking-wider">
                <th className="py-3 px-4">Application #</th>
                <th className="py-3 px-4">Applicant Name</th>
                <th className="py-3 px-4">Branch Pref.</th>
                <th className="py-3 px-4">10th Marks</th>
                <th className="py-3 px-4">App Fee</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Applied On</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs text-slate-700">
              {loading ? (
                <tr>
                  <td colSpan="8" className="py-12 text-center text-slate-400">
                    <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-blue-600" />
                    Loading applications...
                  </td>
                </tr>
              ) : applications.length === 0 ? (
                <tr>
                  <td colSpan="8" className="py-12 text-center text-slate-400">
                    No admission applications found for selected filters.
                  </td>
                </tr>
              ) : (
                applications.map((app) => (
                  <tr key={app.id} className="hover:bg-slate-50/60 transition-colors">
                    <td className="py-3 px-4 font-mono font-semibold text-slate-900">
                      {app.application_number}
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-semibold text-slate-900">{app.first_name} {app.last_name}</div>
                      <div className="text-2xs text-slate-400">{app.email} • {app.phone}</div>
                    </td>
                    <td className="py-3 px-4 font-semibold text-blue-600">
                      {app.first_preference_code || 'MPC'}
                    </td>
                    <td className="py-3 px-4">
                      <span className="font-semibold text-slate-900">{app.previous_percentage}%</span>
                      <span className="text-2xs text-slate-400 block">{app.previous_board || 'State Board'}</span>
                    </td>
                    <td className="py-3 px-4">
                      {app.application_fee_paid ? (
                        <span className="inline-flex items-center gap-1 text-2xs text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full font-semibold border border-emerald-200">
                          <Check className="w-3 h-3" /> Paid
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-2xs text-slate-500 bg-slate-50 px-2 py-0.5 rounded-full font-semibold border border-slate-200">
                          Pending
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      {getStatusBadge(app.status)}
                    </td>
                    <td className="py-3 px-4 text-slate-400 text-2xs">
                      {new Date(app.created_at).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => openDossier(app)}
                          className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-2xs transition-colors flex items-center gap-1"
                          title="View Applicant Dossier"
                        >
                          <Eye className="w-3 h-3" /> Dossier
                        </button>
                        {app.status !== 'approved' && app.status !== 'enrolled' && (
                          <button
                            onClick={() => {
                              setActionModal({ open: true, type: 'approve', app });
                              setActionForm(prev => ({ ...prev, allocatedBranchId: app.first_preference_branch_id || 1 }));
                            }}
                            className="px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 font-semibold text-2xs transition-colors"
                            title="Approve Application"
                          >
                            Approve
                          </button>
                        )}
                        {app.status === 'approved' && (
                          <button
                            onClick={() => setActionModal({ open: true, type: 'enroll', app })}
                            className="px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-2xs transition-colors shadow-2xs"
                            title="Enroll & Matriculate"
                          >
                            Enroll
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
        {pagination.pages > 1 && (
          <div className="p-3 bg-slate-50/50 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
            <span>Showing page {pagination.page} of {pagination.pages} ({pagination.total} total)</span>
            <div className="flex items-center gap-1">
              <button
                disabled={page <= 1}
                onClick={() => setPage(p => p - 1)}
                className="px-3 py-1 rounded border border-slate-200 bg-white disabled:opacity-40 hover:bg-slate-50"
              >
                Previous
              </button>
              <button
                disabled={page >= pagination.pages}
                onClick={() => setPage(p => p + 1)}
                className="px-3 py-1 rounded border border-slate-200 bg-white disabled:opacity-40 hover:bg-slate-50"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      {/* DOSSIER MODAL */}
      {selectedApp && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-4xl max-h-[90vh] overflow-y-auto">
            <div className="p-6 border-b border-slate-100 flex items-center justify-between sticky top-0 bg-white/95 backdrop-blur-xs z-10">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-bold text-blue-600 bg-blue-50 px-2 py-0.5 rounded border border-blue-200">
                    {selectedApp.application_number}
                  </span>
                  {getStatusBadge(selectedApp.status)}
                </div>
                <h2 className="text-xl font-bold text-slate-900 mt-1">
                  {selectedApp.first_name} {selectedApp.last_name}
                </h2>
                <p className="text-xs text-slate-500">
                  {selectedApp.email} • {selectedApp.phone}
                </p>
              </div>
              <button
                onClick={() => { setSelectedApp(null); setDossierData(null); }}
                className="p-2 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-6">
              {dossierLoading ? (
                <div className="py-12 text-center text-slate-400">
                  <RefreshCw className="w-6 h-6 animate-spin mx-auto text-blue-600 mb-2" />
                  Loading full applicant dossier...
                </div>
              ) : dossierData ? (
                <>
                  {/* Action Quickbar inside Dossier */}
                  <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-3">
                    <span className="text-xs font-semibold text-slate-700">Administrative Decision Actions:</span>
                    <div className="flex items-center gap-2 flex-wrap">
                      <button
                        onClick={() => setActionModal({ open: true, type: 'approve', app: selectedApp })}
                        className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-semibold text-xs hover:bg-emerald-700 transition-colors"
                      >
                        Approve Application
                      </button>
                      <button
                        onClick={() => setActionModal({ open: true, type: 'waitlist', app: selectedApp })}
                        className="px-3 py-1.5 rounded-lg bg-orange-500 text-white font-semibold text-xs hover:bg-orange-600 transition-colors"
                      >
                        Place on Waitlist
                      </button>
                      <button
                        onClick={() => setActionModal({ open: true, type: 'correction', app: selectedApp })}
                        className="px-3 py-1.5 rounded-lg bg-amber-500 text-white font-semibold text-xs hover:bg-amber-600 transition-colors"
                      >
                        Request Correction
                      </button>
                      <button
                        onClick={() => setActionModal({ open: true, type: 'reject', app: selectedApp })}
                        className="px-3 py-1.5 rounded-lg bg-rose-600 text-white font-semibold text-xs hover:bg-rose-700 transition-colors"
                      >
                        Reject
                      </button>
                      {selectedApp.status === 'approved' && (
                        <button
                          onClick={() => setActionModal({ open: true, type: 'enroll', app: selectedApp })}
                          className="px-3 py-1.5 rounded-lg bg-indigo-600 text-white font-semibold text-xs hover:bg-indigo-700 transition-colors"
                        >
                          Enroll Student Now
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Profile Details Grid */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                    <div className="p-4 rounded-xl border border-slate-200 bg-white">
                      <p className="text-2xs font-bold text-slate-400 uppercase tracking-wider mb-2">Academic Qualifications</p>
                      <div className="space-y-1.5 text-slate-700">
                        <div className="flex justify-between">
                          <span className="text-slate-400">10th Board:</span>
                          <span className="font-semibold">{dossierData.application.previous_board || 'N/A'}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-400">Percentage:</span>
                          <span className="font-semibold text-emerald-600">{dossierData.application.previous_percentage}%</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-400">Passing Year:</span>
                          <span className="font-semibold">{dossierData.application.previous_passing_year || 2026}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-400">School:</span>
                          <span className="font-semibold truncate">{dossierData.application.previous_institution || 'Secondary School'}</span>
                        </div>
                      </div>
                    </div>

                    <div className="p-4 rounded-xl border border-slate-200 bg-white">
                      <p className="text-2xs font-bold text-slate-400 uppercase tracking-wider mb-2">Branch Preferences</p>
                      <div className="space-y-1.5 text-slate-700">
                        <div className="flex justify-between">
                          <span className="text-slate-400">1st Preference:</span>
                          <span className="font-semibold text-blue-600">{dossierData.application.first_preference_branch || 'MPC'}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-400">2nd Preference:</span>
                          <span className="font-semibold">{dossierData.application.second_preference_branch || 'BiPC'}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-400">Allocated Branch:</span>
                          <span className="font-bold text-emerald-600">{dossierData.application.allocated_branch_name || 'Not Allocated Yet'}</span>
                        </div>
                      </div>
                    </div>

                    <div className="p-4 rounded-xl border border-slate-200 bg-white">
                      <p className="text-2xs font-bold text-slate-400 uppercase tracking-wider mb-2">Guardian Information</p>
                      <div className="space-y-1.5 text-slate-700">
                        <div className="flex justify-between">
                          <span className="text-slate-400">Guardian Name:</span>
                          <span className="font-semibold">{dossierData.application.guardian_name || 'N/A'}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-400">Guardian Phone:</span>
                          <span className="font-semibold">{dossierData.application.guardian_phone || 'N/A'}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-400">Parent Email:</span>
                          <span className="font-semibold truncate">{dossierData.application.parent_email || 'N/A'}</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Uploaded Documents & Verification Section */}
                  <div className="bg-white rounded-xl border border-slate-200 p-4">
                    <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider mb-3 flex items-center gap-2">
                      <FileCheck className="w-4 h-4 text-blue-600" />
                      Uploaded Verification Documents ({dossierData.documents?.length || 0})
                    </h3>
                    {dossierData.documents?.length === 0 ? (
                      <p className="text-xs text-slate-400 py-3">No document uploads found for this application.</p>
                    ) : (
                      <div className="divide-y divide-slate-100 text-xs">
                        {dossierData.documents.map((doc) => (
                          <div key={doc.id} className="py-2.5 flex items-center justify-between gap-3">
                            <div>
                              <span className="font-semibold text-slate-900 capitalize block">
                                {doc.document_type.replace(/_/g, ' ')}
                              </span>
                              <span className="text-2xs text-slate-400 font-mono">
                                {doc.original_filename} • Status: <span className="font-semibold text-slate-700">{doc.verification_status}</span>
                              </span>
                              {doc.rejection_reason && (
                                <p className="text-2xs text-rose-600 mt-0.5">Reason: {doc.rejection_reason}</p>
                              )}
                            </div>
                            <div className="flex items-center gap-1.5">
                              {doc.verification_status !== 'verified' && (
                                <button
                                  onClick={() => handleDocumentVerify(doc.id, 'verified')}
                                  className="px-2.5 py-1 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 text-2xs font-semibold hover:bg-emerald-100"
                                >
                                  Verify Document
                                </button>
                              )}
                              {doc.verification_status !== 'rejected' && (
                                <button
                                  onClick={() => {
                                    const reason = prompt('Specify rejection reason for document:');
                                    if (reason) handleDocumentVerify(doc.id, 'rejected', reason);
                                  }}
                                  className="px-2.5 py-1 rounded bg-rose-50 text-rose-700 border border-rose-200 text-2xs font-semibold hover:bg-rose-100"
                                >
                                  Reject Doc
                                </button>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Decision History Audit Log */}
                  <div className="bg-white rounded-xl border border-slate-200 p-4">
                    <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider mb-3 flex items-center gap-2">
                      <Clock className="w-4 h-4 text-purple-600" />
                      Admission Decision Audit Trail ({dossierData.decisions?.length || 0})
                    </h3>
                    {dossierData.decisions?.length === 0 ? (
                      <p className="text-xs text-slate-400 py-3">No decisions recorded yet.</p>
                    ) : (
                      <div className="space-y-2 text-xs">
                        {dossierData.decisions.map((dec) => (
                          <div key={dec.id} className="p-3 rounded-lg bg-slate-50 border border-slate-100">
                            <div className="flex items-center justify-between text-2xs text-slate-400">
                              <span className="font-semibold text-slate-700">
                                {dec.decided_by_name || 'Admin'} ({dec.decided_by_role || 'Staff'})
                              </span>
                              <span>{new Date(dec.created_at).toLocaleString('en-IN')}</span>
                            </div>
                            <div className="mt-1 flex items-center gap-2">
                              <span className="font-bold uppercase text-slate-900">{dec.action}:</span>
                              <span className="text-slate-600">{dec.from_status} → {dec.to_status}</span>
                            </div>
                            {dec.reason && (
                              <p className="text-2xs text-slate-500 mt-1 italic">"{dec.reason}"</p>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </>
              ) : null}
            </div>
          </div>
        </div>
      )}

      {/* ACTION DIALOG MODAL */}
      {actionModal.open && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-md p-6">
            <h3 className="text-lg font-bold text-slate-900 capitalize mb-1">
              {actionModal.type === 'approve' && 'Approve Admission Application'}
              {actionModal.type === 'reject' && 'Reject Admission Application'}
              {actionModal.type === 'waitlist' && 'Place Applicant on Waitlist'}
              {actionModal.type === 'correction' && 'Request Document Correction'}
              {actionModal.type === 'enroll' && 'Matriculate & Enroll Student'}
            </h3>
            <p className="text-xs text-slate-500 mb-4">
              Application: <span className="font-semibold text-slate-900">{actionModal.app?.application_number}</span> ({actionModal.app?.first_name} {actionModal.app?.last_name})
            </p>

            <form onSubmit={handleActionSubmit} className="space-y-4 text-xs">
              {actionModal.type === 'approve' && (
                <>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Allocated Academic Stream / Branch</label>
                    <select
                      value={actionForm.allocatedBranchId}
                      onChange={(e) => setActionForm({ ...actionForm, allocatedBranchId: parseInt(e.target.value, 10) })}
                      className="w-full p-2 rounded-lg border border-slate-200 focus:ring-2 focus:ring-blue-500"
                    >
                      <option value={1}>MPC (Mathematics, Physics, Chemistry)</option>
                      <option value={2}>BiPC (Biology, Physics, Chemistry)</option>
                      <option value={3}>MA (Mathematics & Arts)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Merit Scholarship / Fee Concession (%)</label>
                    <input
                      type="number"
                      min="0"
                      max="100"
                      value={actionForm.scholarshipPercentage}
                      onChange={(e) => setActionForm({ ...actionForm, scholarshipPercentage: e.target.value })}
                      placeholder="0"
                      className="w-full p-2 rounded-lg border border-slate-200"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Approval Notes / Remarks</label>
                    <textarea
                      rows="2"
                      value={actionForm.notes}
                      onChange={(e) => setActionForm({ ...actionForm, notes: e.target.value })}
                      placeholder="Optional notes for the student dossier..."
                      className="w-full p-2 rounded-lg border border-slate-200"
                    />
                  </div>
                </>
              )}

              {actionModal.type === 'reject' && (
                <>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Rejection Category</label>
                    <select
                      value={actionForm.rejectionCategory}
                      onChange={(e) => setActionForm({ ...actionForm, rejectionCategory: e.target.value })}
                      className="w-full p-2 rounded-lg border border-slate-200"
                    >
                      <option value="ineligible_marks">Ineligible Marks / Cutoff Not Met</option>
                      <option value="seat_full">Stream Intake Seats Full</option>
                      <option value="incomplete_documents">Incomplete Verification Documents</option>
                      <option value="document_fraud">Discrepancy / Document Verification Failed</option>
                      <option value="other">Other Administrative Reason</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Mandatory Rejection Reason</label>
                    <textarea
                      required
                      rows="3"
                      value={actionForm.reason}
                      onChange={(e) => setActionForm({ ...actionForm, reason: e.target.value })}
                      placeholder="Provide specific justification for rejection..."
                      className="w-full p-2 rounded-lg border border-slate-200"
                    />
                  </div>
                </>
              )}

              {actionModal.type === 'waitlist' && (
                <>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Waitlist Position Rank</label>
                    <input
                      type="number"
                      min="1"
                      required
                      value={actionForm.waitlistPosition}
                      onChange={(e) => setActionForm({ ...actionForm, waitlistPosition: e.target.value })}
                      className="w-full p-2 rounded-lg border border-slate-200"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Valid Until (Optional)</label>
                    <input
                      type="date"
                      value={actionForm.waitlistValidUntil}
                      onChange={(e) => setActionForm({ ...actionForm, waitlistValidUntil: e.target.value })}
                      className="w-full p-2 rounded-lg border border-slate-200"
                    />
                  </div>
                </>
              )}

              {actionModal.type === 'correction' && (
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Correction Instructions for Candidate</label>
                  <textarea
                    required
                    rows="3"
                    value={actionForm.correctionInstructions}
                    onChange={(e) => setActionForm({ ...actionForm, correctionInstructions: e.target.value })}
                    placeholder="Specify which document or data needs re-upload..."
                    className="w-full p-2 rounded-lg border border-slate-200"
                  />
                </div>
              )}

              {actionModal.type === 'enroll' && (
                <div className="p-3 rounded-lg bg-indigo-50 border border-indigo-100 text-indigo-900">
                  <p className="font-semibold">Automatic Matriculation Engine:</p>
                  <ul className="list-disc pl-4 mt-1.5 space-y-1 text-2xs text-indigo-800">
                    <li>Generates official College Admission ID & Roll Number</li>
                    <li>Creates Student Portal User Account with credentials</li>
                    <li>Creates Parent Account linked to student records</li>
                    <li>Initializes Student Fee Account with active fee structure</li>
                  </ul>
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setActionModal({ open: false, type: null, app: null })}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={actionSubmitting}
                  className="px-4 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold shadow-xs disabled:opacity-50"
                >
                  {actionSubmitting ? 'Processing...' : 'Confirm Action'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
