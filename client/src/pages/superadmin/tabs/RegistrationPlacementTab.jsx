import React, { useState, useEffect } from 'react';
import {
  Users, UserPlus, GraduationCap, CheckCircle2, XCircle, Clock,
  BookOpen, Layers, ShieldCheck, AlertCircle, RefreshCw, Check, X,
  ExternalLink, Building2, Eye, ShieldAlert
} from 'lucide-react';
import apiClient from '../../../api/client';

export const RegistrationPlacementTab = ({ showNotification }) => {
  const [subTab, setSubTab] = useState('faculty'); // 'faculty', 'student', 'hierarchy'

  // Faculty state
  const [facultyRequests, setFacultyRequests] = useState([]);
  const [facultyLoading, setFacultyLoading] = useState(false);

  // Student state
  const [studentRequests, setStudentRequests] = useState([]);
  const [studentLoading, setStudentLoading] = useState(false);

  // Academic hierarchy state
  const [hierarchy, setHierarchy] = useState({ branches: [], years: [], sections: [] });
  const [hierarchyLoading, setHierarchyLoading] = useState(false);

  // Approve modals
  const [approveModal, setApproveModal] = useState({ open: false, type: null, item: null });
  const [approveForm, setApproveForm] = useState({ employeeId: '', admissionNumber: '', sectionId: '' });
  const [processing, setProcessing] = useState(false);

  // Impact analysis modal
  const [impactModal, setImpactModal] = useState({ open: false, data: null, targetName: '' });

  const fetchFacultyRequests = async () => {
    setFacultyLoading(true);
    try {
      const res = await apiClient.get('/admin-control/faculty/requests');
      if (res.success && res.data) {
        setFacultyRequests(res.data.requests || []);
      }
    } catch (err) {
      showNotification(err.message || 'Failed to fetch faculty requests', 'error');
    } finally {
      setFacultyLoading(false);
    }
  };

  const fetchStudentRequests = async () => {
    setStudentLoading(true);
    try {
      const res = await apiClient.get('/admin-control/students/requests');
      if (res.success && res.data) {
        setStudentRequests(res.data.requests || []);
      }
    } catch (err) {
      showNotification(err.message || 'Failed to fetch student requests', 'error');
    } finally {
      setStudentLoading(false);
    }
  };

  const fetchHierarchy = async () => {
    setHierarchyLoading(true);
    try {
      const res = await apiClient.get('/admin-control/academics/hierarchy');
      if (res.success && res.data) {
        setHierarchy(res.data);
      }
    } catch (err) {
      showNotification(err.message || 'Failed to fetch academic hierarchy', 'error');
    } finally {
      setHierarchyLoading(false);
    }
  };

  useEffect(() => {
    if (subTab === 'faculty') fetchFacultyRequests();
    if (subTab === 'student') fetchStudentRequests();
    if (subTab === 'hierarchy') fetchHierarchy();
  }, [subTab]);

  const handleApproveSubmit = async (e) => {
    e.preventDefault();
    setProcessing(true);
    try {
      const { type, item } = approveModal;
      if (type === 'faculty') {
        const res = await apiClient.post(`/admin-control/faculty/requests/${item.id}/approve`, {
          employeeId: approveForm.employeeId,
        });
        showNotification(res.message || 'Faculty approved and portal account created');
        fetchFacultyRequests();
      } else if (type === 'student') {
        const res = await apiClient.post(`/admin-control/students/requests/${item.id}/approve`, {
          admissionNumber: approveForm.admissionNumber,
          sectionId: approveForm.sectionId || null,
        });
        showNotification(res.message || 'Student registration approved and enrolled');
        fetchStudentRequests();
      }
      setApproveModal({ open: false, type: null, item: null });
    } catch (err) {
      showNotification(err.message || 'Approval failed', 'error');
    } finally {
      setProcessing(false);
    }
  };

  const handleReject = async (type, id) => {
    const reason = prompt('Please specify reason for rejection:');
    if (!reason) return;

    try {
      if (type === 'faculty') {
        await apiClient.post(`/admin-control/faculty/requests/${id}/reject`, { reason });
        showNotification('Faculty request rejected');
        fetchFacultyRequests();
      }
    } catch (err) {
      showNotification(err.message || 'Rejection failed', 'error');
    }
  };

  const runImpactAnalysis = async (branch) => {
    try {
      const res = await apiClient.get(`/admin-control/academics/impact-analysis?branchId=${branch.id}`);
      if (res.success && res.data) {
        setImpactModal({ open: true, data: res.data, targetName: branch.name });
      }
    } catch (err) {
      showNotification(err.message || 'Impact analysis check failed', 'error');
    }
  };

  return (
    <div className="space-y-6">
      {/* Sub-Tabs Selector */}
      <div className="flex items-center gap-2 border-b border-slate-200 pb-3">
        {[
          { id: 'faculty', label: 'Faculty Registrations', icon: BookOpen },
          { id: 'student', label: 'Student Direct Registrations', icon: UserPlus },
          { id: 'hierarchy', label: 'Branches, Courses & Sections', icon: Layers },
        ].map((tab) => {
          const Icon = tab.icon;
          const isSelected = subTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setSubTab(tab.id)}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all ${
                isSelected
                  ? 'bg-blue-600 text-white shadow-2xs'
                  : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* SUB-TAB 1: FACULTY REGISTRATIONS */}
      {subTab === 'faculty' && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
          <div className="p-4 border-b border-slate-100 flex items-center justify-between">
            <div>
              <h3 className="font-bold text-slate-900 text-sm">Faculty Registration Approvals Queue</h3>
              <p className="text-2xs text-slate-500">Approve lecturer applications and auto-generate faculty credentials.</p>
            </div>
            <button
              onClick={fetchFacultyRequests}
              className="p-1.5 rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-50"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-2xs font-bold text-slate-500 uppercase">
                  <th className="py-3 px-4">Faculty Candidate</th>
                  <th className="py-3 px-4">Proposed Stream</th>
                  <th className="py-3 px-4">Designation</th>
                  <th className="py-3 px-4">Qualification</th>
                  <th className="py-3 px-4">Experience</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {facultyLoading ? (
                  <tr>
                    <td colSpan="7" className="py-12 text-center text-slate-400">
                      <RefreshCw className="w-5 h-5 animate-spin mx-auto text-blue-600 mb-2" />
                      Loading faculty queue...
                    </td>
                  </tr>
                ) : facultyRequests.length === 0 ? (
                  <tr>
                    <td colSpan="7" className="py-12 text-center text-slate-400">
                      No pending faculty registrations found.
                    </td>
                  </tr>
                ) : (
                  facultyRequests.map((req) => (
                    <tr key={req.id} className="hover:bg-slate-50/50">
                      <td className="py-3 px-4">
                        <div className="font-bold text-slate-900">{req.first_name} {req.last_name}</div>
                        <div className="text-2xs text-slate-400">{req.email} • {req.phone}</div>
                      </td>
                      <td className="py-3 px-4 font-semibold text-blue-600">{req.branch_name || 'MPC'}</td>
                      <td className="py-3 px-4">{req.designation || 'Lecturer'}</td>
                      <td className="py-3 px-4">{req.qualification}</td>
                      <td className="py-3 px-4">{req.experience_years} years</td>
                      <td className="py-3 px-4">
                        <span className={`px-2 py-0.5 rounded-full text-2xs font-semibold ${
                          req.status === 'approved' ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' :
                          req.status === 'rejected' ? 'bg-rose-50 text-rose-700 border border-rose-200' :
                          'bg-amber-50 text-amber-700 border border-amber-200'
                        }`}>
                          {req.status}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        {req.status === 'pending' && (
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              onClick={() => {
                                setApproveModal({ open: true, type: 'faculty', item: req });
                                setApproveForm({ employeeId: req.proposed_employee_id || `FAC-${Math.floor(100 + Math.random() * 900)}` });
                              }}
                              className="px-2.5 py-1 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 font-semibold text-2xs hover:bg-emerald-100"
                            >
                              Approve & Onboard
                            </button>
                            <button
                              onClick={() => handleReject('faculty', req.id)}
                              className="px-2.5 py-1 rounded bg-rose-50 text-rose-700 border border-rose-200 font-semibold text-2xs hover:bg-rose-100"
                            >
                              Reject
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* SUB-TAB 2: STUDENT DIRECT REGISTRATIONS */}
      {subTab === 'student' && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
          <div className="p-4 border-b border-slate-100 flex items-center justify-between">
            <div>
              <h3 className="font-bold text-slate-900 text-sm">Direct Student Registration Queue</h3>
              <p className="text-2xs text-slate-500">Approve direct institutional enrollments and assign academic sections.</p>
            </div>
            <button
              onClick={fetchStudentRequests}
              className="p-1.5 rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-50"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-2xs font-bold text-slate-500 uppercase">
                  <th className="py-3 px-4">Student Candidate</th>
                  <th className="py-3 px-4">Branch & Year</th>
                  <th className="py-3 px-4">10th Score</th>
                  <th className="py-3 px-4">Guardian Contact</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {studentLoading ? (
                  <tr>
                    <td colSpan="6" className="py-12 text-center text-slate-400">
                      <RefreshCw className="w-5 h-5 animate-spin mx-auto text-blue-600 mb-2" />
                      Loading student registrations...
                    </td>
                  </tr>
                ) : studentRequests.length === 0 ? (
                  <tr>
                    <td colSpan="6" className="py-12 text-center text-slate-400">
                      No direct student registration requests found.
                    </td>
                  </tr>
                ) : (
                  studentRequests.map((req) => (
                    <tr key={req.id} className="hover:bg-slate-50/50">
                      <td className="py-3 px-4">
                        <div className="font-bold text-slate-900">{req.first_name} {req.last_name}</div>
                        <div className="text-2xs text-slate-400">{req.email} • {req.phone}</div>
                      </td>
                      <td className="py-3 px-4 font-semibold text-blue-600">
                        {req.branch_name} ({req.year_name || '1st Year'})
                      </td>
                      <td className="py-3 px-4 font-semibold">{req.tenth_percentage}% ({req.tenth_board})</td>
                      <td className="py-3 px-4 text-2xs text-slate-500">
                        {req.guardian_name || 'N/A'} • {req.guardian_phone || 'N/A'}
                      </td>
                      <td className="py-3 px-4">
                        <span className={`px-2 py-0.5 rounded-full text-2xs font-semibold ${
                          req.status === 'approved' ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' :
                          'bg-amber-50 text-amber-700 border border-amber-200'
                        }`}>
                          {req.status}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        {req.status === 'pending' && (
                          <button
                            onClick={() => {
                              setApproveModal({ open: true, type: 'student', item: req });
                              setApproveForm({
                                admissionNumber: req.admission_number || `STU-2026-${Math.floor(1000 + Math.random() * 9000)}`,
                                sectionId: '',
                              });
                            }}
                            className="px-2.5 py-1 rounded bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-2xs transition-colors shadow-2xs"
                          >
                            Approve & Enroll
                          </button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* SUB-TAB 3: ACADEMIC HIERARCHY & IMPACT ANALYSIS */}
      {subTab === 'hierarchy' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {hierarchy.branches?.map((b) => (
              <div key={b.id} className="bg-white rounded-xl border border-slate-200 p-5 shadow-2xs">
                <div className="flex items-center justify-between mb-2">
                  <span className="font-mono text-2xs font-bold text-blue-600 px-2 py-0.5 bg-blue-50 rounded">
                    {b.code}
                  </span>
                  <button
                    onClick={() => runImpactAnalysis(b)}
                    className="text-2xs font-semibold text-slate-500 hover:text-slate-900 flex items-center gap-1"
                  >
                    <ShieldAlert className="w-3.5 h-3.5 text-amber-500" />
                    Impact Check
                  </button>
                </div>
                <h4 className="font-bold text-slate-900 text-base">{b.name}</h4>
                <p className="text-2xs text-slate-500 mt-1">{b.description || 'Intermediate collegiate branch'}</p>

                <div className="mt-4 pt-3 border-t border-slate-100 grid grid-cols-2 gap-2 text-xs">
                  <div className="p-2 rounded bg-slate-50 text-center">
                    <p className="text-2xs text-slate-400">Enrolled Students</p>
                    <p className="text-base font-bold text-slate-900">{b.student_count || 0}</p>
                  </div>
                  <div className="p-2 rounded bg-slate-50 text-center">
                    <p className="text-2xs text-slate-400">Assigned Faculty</p>
                    <p className="text-base font-bold text-slate-900">{b.faculty_count || 0}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Sections List */}
          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-2xs">
            <h4 className="font-bold text-slate-900 text-sm mb-3">Configured Class Sections & Batches</h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
              {hierarchy.sections?.map((sec) => (
                <div key={sec.id} className="p-3 rounded-lg border border-slate-200 bg-slate-50/50 text-xs">
                  <div className="flex items-center justify-between font-semibold text-slate-900">
                    <span>{sec.name}</span>
                    <span className="text-blue-600 font-mono text-2xs">{sec.branch_code}</span>
                  </div>
                  <p className="text-2xs text-slate-500 mt-0.5">{sec.year_name}</p>
                  <p className="text-2xs text-slate-400 mt-2">
                    Enrolled: <span className="font-semibold text-slate-700">{sec.enrolled_count || 0} scholars</span>
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* APPROVE DIALOG MODAL */}
      {approveModal.open && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-md p-6">
            <h3 className="text-lg font-bold text-slate-900 mb-1">
              {approveModal.type === 'faculty' ? 'Approve & Activate Faculty Account' : 'Approve & Matriculate Student'}
            </h3>
            <p className="text-xs text-slate-500 mb-4">
              Candidate: <span className="font-semibold text-slate-900">{approveModal.item?.first_name} {approveModal.item?.last_name}</span>
            </p>

            <form onSubmit={handleApproveSubmit} className="space-y-4 text-xs">
              {approveModal.type === 'faculty' ? (
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Institutional Employee ID</label>
                  <input
                    type="text"
                    required
                    value={approveForm.employeeId}
                    onChange={(e) => setApproveForm({ ...approveForm, employeeId: e.target.value })}
                    className="w-full p-2.5 rounded-lg border border-slate-200 font-mono"
                  />
                </div>
              ) : (
                <>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Admission Roll Number</label>
                    <input
                      type="text"
                      required
                      value={approveForm.admissionNumber}
                      onChange={(e) => setApproveForm({ ...approveForm, admissionNumber: e.target.value })}
                      className="w-full p-2.5 rounded-lg border border-slate-200 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Assign Classroom Section</label>
                    <select
                      value={approveForm.sectionId}
                      onChange={(e) => setApproveForm({ ...approveForm, sectionId: e.target.value })}
                      className="w-full p-2.5 rounded-lg border border-slate-200"
                    >
                      <option value="">-- Unassigned (General Pool) --</option>
                      {hierarchy.sections?.map(s => (
                        <option key={s.id} value={s.id}>{s.name} ({s.branch_code})</option>
                      ))}
                    </select>
                  </div>
                </>
              )}

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setApproveModal({ open: false, type: null, item: null })}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={processing}
                  className="px-4 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold shadow-xs disabled:opacity-50"
                >
                  {processing ? 'Processing...' : 'Confirm Approval'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* IMPACT ANALYSIS MODAL */}
      {impactModal.open && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-md p-6">
            <div className="flex items-center gap-2 mb-2 text-amber-600">
              <ShieldAlert className="w-5 h-5" />
              <h3 className="text-base font-bold text-slate-900">Academic Structure Impact Analysis</h3>
            </div>
            <p className="text-xs text-slate-500 mb-4">
              Structural dependencies for: <span className="font-semibold text-slate-900">{impactModal.targetName}</span>
            </p>

            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-500">Active Enrolled Students:</span>
                <span className="font-bold text-slate-900">{impactModal.data?.activeStudents}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Assigned Faculty Members:</span>
                <span className="font-bold text-slate-900">{impactModal.data?.activeFaculty}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Linked Fee Structure Templates:</span>
                <span className="font-bold text-slate-900">{impactModal.data?.linkedFeeStructures}</span>
              </div>
              <div className="pt-2 border-t border-slate-200 flex justify-between items-center">
                <span className="text-slate-500 font-semibold">Safe to Deactivate:</span>
                <span className={`font-bold px-2 py-0.5 rounded text-2xs ${impactModal.data?.safeToDeactivate ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'}`}>
                  {impactModal.data?.safeToDeactivate ? 'YES (No Active Students)' : 'NO (Active Dependencies Found)'}
                </span>
              </div>
            </div>

            <div className="mt-4 flex justify-end">
              <button
                onClick={() => setImpactModal({ open: false, data: null, targetName: '' })}
                className="px-4 py-1.5 rounded-lg bg-slate-900 text-white font-semibold text-xs"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
