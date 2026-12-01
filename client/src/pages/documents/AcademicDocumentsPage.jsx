import React, { useState, useEffect } from 'react';
import {
  FileText, CheckCircle2, Clock, AlertTriangle, Eye, Shield,
  Upload, Search, Filter, BookOpen, Layers, Check, X, Trash2,
  Calendar, User, Lock, Award, ArrowUpRight, RefreshCw, Bookmark,
  FileCheck, HelpCircle, Download
} from 'lucide-react';
import apiClient from '../../api/client';
import { useToast } from '../../hooks';

export default function AcademicDocumentsPage({ defaultTab = 'answer-sheets' }) {
  const toast = useToast();

  // Tabs: 'answer-sheets' | 'question-papers' | 'materials' | 'audit-logs'
  const [activeTab, setActiveTab] = useState(defaultTab);

  useEffect(() => {
    if (defaultTab) setActiveTab(defaultTab);
  }, [defaultTab]);
  const [loading, setLoading] = useState(false);

  // Core Data
  const [answerSheets, setAnswerSheets] = useState([]);
  const [questionPapers, setQuestionPapers] = useState([]);
  const [materials, setMaterials] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);

  // Filters
  const [statusFilter, setStatusFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Modals
  const [uploadSheetModal, setUploadSheetModal] = useState(false);
  const [uploadPaperModal, setUploadPaperModal] = useState(false);
  const [uploadMaterialModal, setUploadMaterialModal] = useState(false);
  const [reviewModal, setReviewModal] = useState({ open: false, sheet: null });
  const [deleteModal, setDeleteModal] = useState({ open: false, sheetId: null, reason: '' });
  const [previewDoc, setPreviewDoc] = useState(null);

  // Forms
  const [sheetForm, setSheetForm] = useState({
    student_admission_number: '',
    examination_id: 1,
    subject_id: 1,
    marks_awarded: '',
    max_marks: 100,
    file_url: 'https://images.unsplash.com/photo-1588072432836-e10032774350?auto=format&fit=crop&w=1200&q=80',
    file_name: 'Evaluated_Answer_Sheet.pdf',
    evaluator_remarks: '',
  });

  const [paperForm, setPaperForm] = useState({
    title: '',
    document_type: 'question_paper',
    branch_id: 1,
    year_id: 1,
    subject_id: 1,
    examination_id: 1,
    exam_year: 2026,
    file_url: 'https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?auto=format&fit=crop&w=1200&q=80',
    file_name: 'Question_Paper.pdf',
    release_at: '',
    status: 'published',
  });

  const [materialForm, setMaterialForm] = useState({
    title: '',
    category: 'lecture_notes',
    branch_id: 1,
    year_id: 1,
    subject_id: 1,
    unit_name: 'Unit 1',
    description: '',
    file_url: 'https://images.unsplash.com/photo-1456513080510-7bf3a84b82f8?auto=format&fit=crop&w=1200&q=80',
    file_name: 'Study_Material_Unit1.pdf',
    download_allowed: true,
  });

  useEffect(() => {
    fetchActiveData();
  }, [activeTab, statusFilter]);

  const fetchActiveData = async () => {
    setLoading(true);
    try {
      if (activeTab === 'answer-sheets') {
        const params = new URLSearchParams();
        if (statusFilter !== 'all') params.append('status', statusFilter);
        const res = await apiClient.get(`/academic-documents/answer-sheets?${params.toString()}`);
        if (res.success) setAnswerSheets(res.data || []);
      } else if (activeTab === 'question-papers') {
        const res = await apiClient.get('/academic-documents/question-papers');
        if (res.success) setQuestionPapers(res.data || []);
      } else if (activeTab === 'materials') {
        const res = await apiClient.get('/academic-documents/learning-materials');
        if (res.success) setMaterials(res.data || []);
      } else if (activeTab === 'audit-logs') {
        const res = await apiClient.get('/academic-documents/audit-logs');
        if (res.success) setAuditLogs(res.data || []);
      }
    } catch (err) {
      toast.error(err.message || 'Failed to fetch academic records.');
    } finally {
      setLoading(false);
    }
  };

  // 1. UPLOAD ANSWER SHEET
  const handleUploadSheet = async (e) => {
    e.preventDefault();
    try {
      const res = await apiClient.post('/academic-documents/answer-sheets', {
        ...sheetForm,
        examination_id: parseInt(sheetForm.examination_id),
        subject_id: parseInt(sheetForm.subject_id),
        marks_awarded: sheetForm.marks_awarded ? parseFloat(sheetForm.marks_awarded) : null,
        max_marks: parseFloat(sheetForm.max_marks),
      });

      if (res.success) {
        toast.success('Answer sheet uploaded and indexed successfully.');
        setUploadSheetModal(false);
        fetchActiveData();
      }
    } catch (err) {
      toast.error(err.message || 'Upload failed. Ensure student admission number exists.');
    }
  };

  // 2. APPROVE / PUBLISH ANSWER SHEET
  const handleUpdateSheetStatus = async (sheetId, newStatus, comments = '') => {
    try {
      const res = await apiClient.patch(`/academic-documents/answer-sheets/${sheetId}/status`, {
        status: newStatus,
        comments,
      });

      if (res.success) {
        toast.success(`Answer sheet marked as ${newStatus.replace(/_/g, ' ')}.`);
        setReviewModal({ open: false, sheet: null });
        fetchActiveData();
      }
    } catch (err) {
      toast.error(err.message || 'Status update failed.');
    }
  };

  // 3. DELETE ANSWER SHEET
  const handleDeleteSheet = async () => {
    if (!deleteModal.reason.trim()) {
      toast.warning('A reason is mandatory for document removal compliance.');
      return;
    }
    try {
      const res = await apiClient.delete(`/academic-documents/answer-sheets/${deleteModal.sheetId}`, {
        data: { reason: deleteModal.reason },
      });

      if (res.success) {
        toast.success('Answer sheet deleted and archived with audit reason.');
        setDeleteModal({ open: false, sheetId: null, reason: '' });
        fetchActiveData();
      }
    } catch (err) {
      toast.error(err.message || 'Deletion failed.');
    }
  };

  // 4. UPLOAD QUESTION PAPER
  const handleUploadPaper = async (e) => {
    e.preventDefault();
    try {
      const res = await apiClient.post('/academic-documents/question-papers', {
        ...paperForm,
        branch_id: parseInt(paperForm.branch_id),
        year_id: parseInt(paperForm.year_id),
        subject_id: parseInt(paperForm.subject_id),
        examination_id: parseInt(paperForm.examination_id),
        exam_year: parseInt(paperForm.exam_year),
        release_at: paperForm.release_at ? new Date(paperForm.release_at).toISOString() : null,
      });

      if (res.success) {
        toast.success('Question paper / Model answer uploaded and registered.');
        setUploadPaperModal(false);
        fetchActiveData();
      }
    } catch (err) {
      toast.error(err.message || 'Failed to upload question paper.');
    }
  };

  // 5. UPLOAD STUDY MATERIAL
  const handleUploadMaterial = async (e) => {
    e.preventDefault();
    try {
      const res = await apiClient.post('/academic-documents/learning-materials', {
        ...materialForm,
        branch_id: parseInt(materialForm.branch_id),
        year_id: parseInt(materialForm.year_id),
        subject_id: parseInt(materialForm.subject_id),
      });

      if (res.success) {
        toast.success('Study material published to student portal.');
        setUploadMaterialModal(false);
        fetchActiveData();
      }
    } catch (err) {
      toast.error(err.message || 'Failed to upload study material.');
    }
  };

  return (
    <div className="min-h-screen bg-white text-slate-800 p-4 md:p-8">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between pb-6 border-b border-slate-200 gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-100 text-blue-800 border border-blue-200">
                Institutional Academic Repository
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800 border border-emerald-200">
                Governed Audit Mode
              </span>
            </div>
            <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-slate-900 mt-1">
              Academic Documents & Answer Sheets Portal
            </h1>
            <p className="text-sm text-slate-500 mt-0.5">
              Principal & Chairman verified portal for digital answer sheets, scheduled question papers, and study resources.
            </p>
          </div>

          <div className="flex items-center gap-2">
            {activeTab === 'answer-sheets' && (
              <button
                onClick={() => setUploadSheetModal(true)}
                className="inline-flex items-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-lg text-sm shadow-sm transition"
              >
                <Upload className="w-4 h-4" />
                Upload Answer Sheet
              </button>
            )}
            {activeTab === 'question-papers' && (
              <button
                onClick={() => setUploadPaperModal(true)}
                className="inline-flex items-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-lg text-sm shadow-sm transition"
              >
                <Upload className="w-4 h-4" />
                Upload Question Paper
              </button>
            )}
            {activeTab === 'materials' && (
              <button
                onClick={() => setUploadMaterialModal(true)}
                className="inline-flex items-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-lg text-sm shadow-sm transition"
              >
                <Upload className="w-4 h-4" />
                Add Study Material
              </button>
            )}
            <button
              onClick={fetchActiveData}
              className="p-2.5 bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 rounded-lg shadow-sm"
              title="Refresh Records"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Tab Selector */}
        <div className="flex items-center gap-2 border-b border-slate-200 pb-2">
          {[
            { id: 'answer-sheets', label: 'Evaluated Answer Sheets', icon: FileCheck },
            { id: 'question-papers', label: 'Question Papers & Solutions', icon: BookOpen },
            { id: 'materials', label: 'Study Materials Library', icon: Layers },
            { id: 'audit-logs', label: 'Document Audit Trail', icon: Shield },
          ].map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => {
                  setActiveTab(tab.id);
                  setStatusFilter('all');
                }}
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold transition ${
                  isActive
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                }`}
              >
                <Icon className="w-4 h-4" />
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* ========================================================= */}
        {/* TAB 1: EVALUATED ANSWER SHEETS REVIEW QUEUE               */}
        {/* ========================================================= */}
        {activeTab === 'answer-sheets' && (
          <div className="space-y-4">
            {/* Filter bar */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-slate-50 p-3 rounded-xl border border-slate-200 text-xs">
              <div className="flex items-center gap-2 w-full sm:w-auto">
                <Filter className="w-4 h-4 text-slate-500" />
                <span className="font-semibold text-slate-700">Filter Status:</span>
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-slate-800 font-medium"
                >
                  <option value="all">All States</option>
                  <option value="pending_review">Pending Review</option>
                  <option value="approved_for_publishing">Approved for Publishing</option>
                  <option value="published">Published to Students</option>
                  <option value="rejected">Rejected / Needs Re-check</option>
                </select>
              </div>

              <div className="text-slate-500 text-xs">
                Total answer sheets in queue: <strong>{answerSheets.length}</strong>
              </div>
            </div>

            {/* Answer Sheets Table */}
            <div className="border border-slate-200 rounded-xl overflow-hidden shadow-sm bg-white">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-700 font-bold">
                    <th className="p-3">Student & Admission</th>
                    <th className="p-3">Examination</th>
                    <th className="p-3">Subject</th>
                    <th className="p-3">Marks Awarded</th>
                    <th className="p-3">Status</th>
                    <th className="p-3">Evaluator / Uploaded</th>
                    <th className="p-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {answerSheets.map((sheet) => (
                    <tr key={sheet.id} className="hover:bg-slate-50">
                      <td className="p-3">
                        <div className="font-bold text-slate-900">{sheet.student_name}</div>
                        <div className="font-mono text-slate-500 text-[11px]">{sheet.admission_number}</div>
                      </td>
                      <td className="p-3 font-medium text-slate-800">{sheet.exam_title}</td>
                      <td className="p-3 text-slate-700">{sheet.subject_name}</td>
                      <td className="p-3">
                        <span className="font-bold text-slate-900">
                          {sheet.marks_awarded != null ? sheet.marks_awarded : '-'}
                        </span>
                        <span className="text-slate-400"> / {sheet.max_marks}</span>
                      </td>
                      <td className="p-3">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          sheet.status === 'published'
                            ? 'bg-emerald-100 text-emerald-800'
                            : sheet.status === 'approved_for_publishing'
                            ? 'bg-blue-100 text-blue-800'
                            : sheet.status === 'rejected'
                            ? 'bg-red-100 text-red-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}>
                          {sheet.status.replace(/_/g, ' ').toUpperCase()}
                        </span>
                      </td>
                      <td className="p-3 text-slate-500">
                        <div>{sheet.evaluator_name || 'Faculty Member'}</div>
                        <div className="text-[10px]">{new Date(sheet.uploaded_at).toLocaleDateString()}</div>
                      </td>
                      <td className="p-3 text-right space-x-2">
                        <button
                          onClick={() => setPreviewDoc(sheet)}
                          className="p-1 hover:bg-slate-100 rounded text-slate-600 hover:text-blue-600"
                          title="Preview Document"
                        >
                          <Eye className="w-3.5 h-3.5 inline" />
                        </button>
                        <button
                          onClick={() => setReviewModal({ open: true, sheet })}
                          className="px-2.5 py-1 bg-slate-900 hover:bg-slate-800 text-white rounded text-[11px] font-medium"
                        >
                          Review
                        </button>
                        <button
                          onClick={() => setDeleteModal({ open: true, sheetId: sheet.id, reason: '' })}
                          className="p-1 hover:bg-red-50 rounded text-slate-400 hover:text-red-600"
                          title="Delete with Reason"
                        >
                          <Trash2 className="w-3.5 h-3.5 inline" />
                        </button>
                      </td>
                    </tr>
                  ))}
                  {answerSheets.length === 0 && (
                    <tr>
                      <td colSpan="7" className="p-8 text-center text-slate-400">
                        No answer sheets found for the current filter.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* TAB 2: QUESTION PAPERS & MODEL ANSWERS                   */}
        {/* ========================================================= */}
        {activeTab === 'question-papers' && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {questionPapers.map((paper) => (
                <div key={paper.id} className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                        paper.document_type === 'answer_key' ? 'bg-purple-100 text-purple-800' : 'bg-blue-100 text-blue-800'
                      }`}>
                        {paper.document_type.replace(/_/g, ' ').toUpperCase()}
                      </span>
                      <h4 className="font-bold text-slate-900 text-sm mt-1">{paper.title}</h4>
                      <p className="text-xs text-slate-500">{paper.subject_name} • Year {paper.exam_year}</p>
                    </div>
                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                      paper.status === 'published' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                    }`}>
                      {paper.status.toUpperCase()}
                    </span>
                  </div>

                  <div className="text-xs text-slate-600 space-y-1 border-t border-slate-100 pt-2">
                    <div>Examination: <strong>{paper.exam_title || 'Annual Final Exam'}</strong></div>
                    <div>
                      Release Schedule:{' '}
                      <strong className="text-slate-800">
                        {paper.release_at ? new Date(paper.release_at).toLocaleString() : 'Immediate (Public)'}
                      </strong>
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                    <span className="text-[11px] text-slate-400">Downloads: {paper.download_count || 0}</span>
                    <a
                      href={paper.file_url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-xs text-blue-600 hover:text-blue-800 font-semibold"
                    >
                      <Download className="w-3.5 h-3.5" /> View Paper
                    </a>
                  </div>
                </div>
              ))}
              {questionPapers.length === 0 && (
                <div className="col-span-3 p-8 text-center text-slate-400 bg-white border border-slate-200 rounded-xl">
                  No question papers or answer keys published yet.
                </div>
              )}
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* TAB 3: STUDY MATERIALS LIBRARY                            */}
        {/* ========================================================= */}
        {activeTab === 'materials' && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {materials.map((mat) => (
                <div key={mat.id} className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-800">
                        {mat.category.replace(/_/g, ' ').toUpperCase()}
                      </span>
                      <h4 className="font-bold text-slate-900 text-sm mt-1">{mat.title}</h4>
                      <p className="text-xs text-slate-500">{mat.subject_name} • {mat.unit_name || 'Module'}</p>
                    </div>
                  </div>

                  {mat.description && (
                    <p className="text-xs text-slate-600 line-clamp-2">{mat.description}</p>
                  )}

                  <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs">
                    <span className="text-slate-400">By: {mat.uploaded_by_name || 'Faculty'}</span>
                    <a
                      href={mat.file_url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-blue-600 hover:text-blue-800 font-semibold"
                    >
                      <Download className="w-3.5 h-3.5" /> Download
                    </a>
                  </div>
                </div>
              ))}
              {materials.length === 0 && (
                <div className="col-span-3 p-8 text-center text-slate-400 bg-white border border-slate-200 rounded-xl">
                  No study materials uploaded yet.
                </div>
              )}
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* TAB 4: AUDIT LOGS                                         */}
        {/* ========================================================= */}
        {activeTab === 'audit-logs' && (
          <div className="border border-slate-200 rounded-xl overflow-hidden shadow-sm bg-white">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-700 font-bold">
                  <th className="p-3">Timestamp</th>
                  <th className="p-3">Action</th>
                  <th className="p-3">Document Type</th>
                  <th className="p-3">Performed By</th>
                  <th className="p-3">Details / Audit Metadata</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {auditLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50">
                    <td className="p-3 font-mono text-slate-500">
                      {new Date(log.created_at).toLocaleString()}
                    </td>
                    <td className="p-3">
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-800">
                        {log.action.toUpperCase()}
                      </span>
                    </td>
                    <td className="p-3 font-medium text-slate-700">{log.document_type}</td>
                    <td className="p-3 font-bold text-slate-900">{log.actor_name || 'Admin'}</td>
                    <td className="p-3 text-slate-600 truncate max-w-xs">
                      {JSON.stringify(log.metadata || {})}
                    </td>
                  </tr>
                ))}
                {auditLogs.length === 0 && (
                  <tr>
                    <td colSpan="5" className="p-8 text-center text-slate-400">
                      No document audit logs recorded.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* ========================================================= */}
        {/* MODAL: UPLOAD EVALUATED ANSWER SHEET                      */}
        {/* ========================================================= */}
        {uploadSheetModal && (
          <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
            <form
              onSubmit={handleUploadSheet}
              className="bg-white rounded-xl shadow-xl border border-slate-200 max-w-md w-full p-5 space-y-4"
            >
              <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                <h3 className="font-bold text-slate-900 text-sm">Upload Evaluated Answer Sheet</h3>
                <button
                  type="button"
                  onClick={() => setUploadSheetModal(false)}
                  className="p-1 hover:bg-slate-100 rounded text-slate-400"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-3 text-xs">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Student Admission Number</label>
                  <input
                    type="text"
                    value={sheetForm.student_admission_number}
                    onChange={(e) => setSheetForm({ ...sheetForm, student_admission_number: e.target.value })}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900 font-mono"
                    placeholder="e.g. ADM-2026-0001"
                    required
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Marks Awarded</label>
                    <input
                      type="number"
                      step="0.5"
                      value={sheetForm.marks_awarded}
                      onChange={(e) => setSheetForm({ ...sheetForm, marks_awarded: e.target.value })}
                      className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900"
                      placeholder="e.g. 88.5"
                      required
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Maximum Marks</label>
                    <input
                      type="number"
                      value={sheetForm.max_marks}
                      onChange={(e) => setSheetForm({ ...sheetForm, max_marks: e.target.value })}
                      className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900"
                      required
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Scanned Document URL / Cloud Link</label>
                  <input
                    type="url"
                    value={sheetForm.file_url}
                    onChange={(e) => setSheetForm({ ...sheetForm, file_url: e.target.value })}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900"
                    required
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Evaluator Feedback / Remarks</label>
                  <textarea
                    value={sheetForm.evaluator_remarks}
                    onChange={(e) => setSheetForm({ ...sheetForm, evaluator_remarks: e.target.value })}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900"
                    rows="2"
                    placeholder="Good derivation, check problem 4 step 2."
                  ></textarea>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setUploadSheetModal(false)}
                  className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold"
                >
                  Upload & Register
                </button>
              </div>
            </form>
          </div>
        )}

        {/* ========================================================= */}
        {/* MODAL: REVIEW & APPROVE ANSWER SHEET                      */}
        {/* ========================================================= */}
        {reviewModal.open && reviewModal.sheet && (
          <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-white rounded-xl shadow-xl border border-slate-200 max-w-md w-full p-5 space-y-4">
              <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                <h3 className="font-bold text-slate-900 text-sm">Review Evaluated Answer Sheet</h3>
                <button
                  onClick={() => setReviewModal({ open: false, sheet: null })}
                  className="p-1 hover:bg-slate-100 rounded text-slate-400"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg text-xs space-y-1">
                <div>Student: <strong>{reviewModal.sheet.student_name}</strong> ({reviewModal.sheet.admission_number})</div>
                <div>Exam: <strong>{reviewModal.sheet.exam_title}</strong> • Subject: <strong>{reviewModal.sheet.subject_name}</strong></div>
                <div>Marks: <strong>{reviewModal.sheet.marks_awarded} / {reviewModal.sheet.max_marks}</strong></div>
              </div>

              <div className="flex flex-col gap-2 pt-2">
                <button
                  onClick={() => handleUpdateSheetStatus(reviewModal.sheet.id, 'published', 'Approved and published immediately.')}
                  className="w-full py-2 px-4 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-semibold text-xs flex items-center justify-center gap-1.5"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  Approve & Publish to Student
                </button>
                <button
                  onClick={() => handleUpdateSheetStatus(reviewModal.sheet.id, 'approved_for_publishing', 'Approved, pending bulk batch release.')}
                  className="w-full py-2 px-4 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-semibold text-xs flex items-center justify-center gap-1.5"
                >
                  <Check className="w-4 h-4" />
                  Approve (Keep in Staging)
                </button>
                <button
                  onClick={() => handleUpdateSheetStatus(reviewModal.sheet.id, 'rejected', 'Scanned pages unclear, please re-scan.')}
                  className="w-full py-2 px-4 bg-red-100 hover:bg-red-200 text-red-800 rounded-lg font-semibold text-xs flex items-center justify-center gap-1.5"
                >
                  <X className="w-4 h-4" />
                  Reject / Send for Re-evaluation
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* MODAL: DELETE WITH COMPLIANCE REASON                      */}
        {/* ========================================================= */}
        {deleteModal.open && (
          <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-white rounded-xl shadow-xl border border-slate-200 max-w-md w-full p-5 space-y-4">
              <div className="flex items-center gap-2 text-red-600 font-bold text-sm">
                <AlertTriangle className="w-5 h-5" />
                Mandatory Audit Deletion Confirmation
              </div>
              <p className="text-xs text-slate-600">
                Academic regulations require an official justification before an answer sheet can be expunged.
              </p>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Reason for Removal</label>
                <textarea
                  value={deleteModal.reason}
                  onChange={(e) => setDeleteModal({ ...deleteModal, reason: e.target.value })}
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900 text-xs"
                  rows="3"
                  placeholder="e.g. Duplicate scan uploaded or replaced with re-evaluated sheet."
                  required
                ></textarea>
              </div>
              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  onClick={() => setDeleteModal({ open: false, sheetId: null, reason: '' })}
                  className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  onClick={handleDeleteSheet}
                  className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg text-xs font-semibold"
                >
                  Confirm Permanent Delete
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* MODAL: UPLOAD QUESTION PAPER / MODEL SOLUTION             */}
        {/* ========================================================= */}
        {uploadPaperModal && (
          <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
            <form
              onSubmit={handleUploadPaper}
              className="bg-white rounded-xl shadow-xl border border-slate-200 max-w-md w-full p-5 space-y-4"
            >
              <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                <h3 className="font-bold text-slate-900 text-sm">Upload Question Paper or Solution</h3>
                <button
                  type="button"
                  onClick={() => setUploadPaperModal(false)}
                  className="p-1 hover:bg-slate-100 rounded text-slate-400"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-3 text-xs">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Document Title</label>
                  <input
                    type="text"
                    value={paperForm.title}
                    onChange={(e) => setPaperForm({ ...paperForm, title: e.target.value })}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900"
                    placeholder="e.g. Mathematics 1A Half-Yearly Question Paper 2026"
                    required
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Type</label>
                    <select
                      value={paperForm.document_type}
                      onChange={(e) => setPaperForm({ ...paperForm, document_type: e.target.value })}
                      className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900"
                    >
                      <option value="question_paper">Question Paper</option>
                      <option value="answer_key">Answer Key / Solution</option>
                      <option value="model_paper">Model Question Paper</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Exam Year</label>
                    <input
                      type="number"
                      value={paperForm.exam_year}
                      onChange={(e) => setPaperForm({ ...paperForm, exam_year: e.target.value })}
                      className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900"
                      required
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Document Link / PDF URL</label>
                  <input
                    type="url"
                    value={paperForm.file_url}
                    onChange={(e) => setPaperForm({ ...paperForm, file_url: e.target.value })}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900"
                    required
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Scheduled Release Date & Time (Optional)
                  </label>
                  <input
                    type="datetime-local"
                    value={paperForm.release_at}
                    onChange={(e) => setPaperForm({ ...paperForm, release_at: e.target.value })}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900"
                  />
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    Leave blank to make available to students immediately.
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setUploadPaperModal(false)}
                  className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold"
                >
                  Publish Document
                </button>
              </div>
            </form>
          </div>
        )}

        {/* ========================================================= */}
        {/* MODAL: UPLOAD STUDY MATERIAL                              */}
        {/* ========================================================= */}
        {uploadMaterialModal && (
          <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
            <form
              onSubmit={handleUploadMaterial}
              className="bg-white rounded-xl shadow-xl border border-slate-200 max-w-md w-full p-5 space-y-4"
            >
              <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                <h3 className="font-bold text-slate-900 text-sm">Add Learning Material</h3>
                <button
                  type="button"
                  onClick={() => setUploadMaterialModal(false)}
                  className="p-1 hover:bg-slate-100 rounded text-slate-400"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-3 text-xs">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Title</label>
                  <input
                    type="text"
                    value={materialForm.title}
                    onChange={(e) => setMaterialForm({ ...materialForm, title: e.target.value })}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900"
                    placeholder="e.g. Thermodynamics Chapter Notes & Formula Sheet"
                    required
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Category</label>
                    <select
                      value={materialForm.category}
                      onChange={(e) => setMaterialForm({ ...materialForm, category: e.target.value })}
                      className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900"
                    >
                      <option value="lecture_notes">Lecture Notes</option>
                      <option value="slides">Presentation Slides</option>
                      <option value="worksheet">Practice Worksheet</option>
                      <option value="syllabus">Syllabus Guide</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Unit / Chapter</label>
                    <input
                      type="text"
                      value={materialForm.unit_name}
                      onChange={(e) => setMaterialForm({ ...materialForm, unit_name: e.target.value })}
                      className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Material URL / File Link</label>
                  <input
                    type="url"
                    value={materialForm.file_url}
                    onChange={(e) => setMaterialForm({ ...materialForm, file_url: e.target.value })}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900"
                    required
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Description (Optional)</label>
                  <textarea
                    value={materialForm.description}
                    onChange={(e) => setMaterialForm({ ...materialForm, description: e.target.value })}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900"
                    rows="2"
                  ></textarea>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setUploadMaterialModal(false)}
                  className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold"
                >
                  Publish Material
                </button>
              </div>
            </form>
          </div>
        )}

        {/* ========================================================= */}
        {/* PREVIEW DOCUMENT MODAL                                    */}
        {/* ========================================================= */}
        {previewDoc && (
          <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-white rounded-xl shadow-2xl border border-slate-200 max-w-3xl w-full p-5 space-y-4">
              <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                <div>
                  <h3 className="font-bold text-slate-900 text-sm">
                    {previewDoc.student_name} - {previewDoc.subject_name}
                  </h3>
                  <p className="text-xs text-slate-500">
                    Marks: {previewDoc.marks_awarded} / {previewDoc.max_marks} • Status: {previewDoc.status}
                  </p>
                </div>
                <button
                  onClick={() => setPreviewDoc(null)}
                  className="p-1 hover:bg-slate-100 rounded text-slate-400"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="h-96 w-full bg-slate-100 rounded-lg overflow-hidden flex items-center justify-center">
                <img
                  src={previewDoc.file_url}
                  alt="Answer Sheet Preview"
                  className="max-h-full max-w-full object-contain"
                />
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs">
                <span className="text-slate-500">File: {previewDoc.file_name}</span>
                <a
                  href={previewDoc.file_url}
                  target="_blank"
                  rel="noreferrer"
                  className="px-3 py-1.5 bg-blue-600 text-white font-medium rounded-lg inline-flex items-center gap-1"
                >
                  <Download className="w-3.5 h-3.5" />
                  Open in New Window
                </a>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
