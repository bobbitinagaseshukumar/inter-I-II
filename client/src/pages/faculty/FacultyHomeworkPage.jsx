import React, { useState, useEffect } from 'react';
import {
  FileText, Plus, CheckCircle2, Clock, AlertTriangle, Eye, User,
  Calendar, Award, MessageSquare, Download, Layers, X, RefreshCw,
  Search, Filter, ChevronRight
} from 'lucide-react';
import apiClient from '../../api/client';
import { useToast } from '../../hooks';

export default function FacultyHomeworkPage() {
  const toast = useToast();

  const [loading, setLoading] = useState(false);
  const [homeworkList, setHomeworkList] = useState([]);
  const [sections, setSections] = useState([]);

  // Modals
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [submissionsModal, setSubmissionsModal] = useState({ open: false, homework: null, list: [] });
  const [evaluatingSubmission, setEvaluatingSubmission] = useState(null);

  // Create Form
  const [form, setForm] = useState({
    title: '',
    description: '',
    section_id: '',
    subject_id: 1,
    due_date: '',
    max_marks: 25,
    attachment_name: 'Assignment_Questions.pdf',
    attachment_url: 'https://images.unsplash.com/photo-1456513080510-7bf3a84b82f8?auto=format&fit=crop&w=1200&q=80',
  });

  // Evaluate Form
  const [evalForm, setEvalForm] = useState({
    marks_awarded: '',
    feedback: '',
  });

  useEffect(() => {
    fetchHomework();
    fetchSections();
  }, []);

  const fetchHomework = async () => {
    setLoading(true);
    try {
      const res = await apiClient.get('/homework/homework');
      if (res.success) {
        setHomeworkList(res.data || []);
      }
    } catch (err) {
      toast.error(err.message || 'Failed to fetch homework list.');
    } finally {
      setLoading(false);
    }
  };

  const fetchSections = async () => {
    try {
      const res = await apiClient.get('/timetables/sections');
      if (res.success && res.data?.length > 0) {
        setSections(res.data);
        setForm((prev) => ({ ...prev, section_id: res.data[0].id }));
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleCreateHomework = async (e) => {
    e.preventDefault();
    try {
      const payload = {
        title: form.title,
        description: form.description,
        section_id: parseInt(form.section_id),
        subject_id: parseInt(form.subject_id),
        due_date: new Date(form.due_date).toISOString(),
        max_marks: parseFloat(form.max_marks),
        attachments: form.attachment_url
          ? [{ file_name: form.attachment_name, file_url: form.attachment_url }]
          : [],
      };

      const res = await apiClient.post('/homework/homework', payload);
      if (res.success) {
        toast.success('Homework published successfully.');
        setCreateModalOpen(false);
        setForm({
          title: '',
          description: '',
          section_id: sections[0]?.id || '',
          subject_id: 1,
          due_date: '',
          max_marks: 25,
          attachment_name: 'Assignment_Questions.pdf',
          attachment_url: '',
        });
        fetchHomework();
      }
    } catch (err) {
      toast.error(err.message || 'Failed to create homework.');
    }
  };

  const handleOpenSubmissions = async (hw) => {
    try {
      const res = await apiClient.get(`/homework/homework/${hw.id}/submissions`);
      if (res.success) {
        setSubmissionsModal({ open: true, homework: hw, list: res.data || [] });
      }
    } catch (err) {
      toast.error(err.message || 'Failed to load submissions.');
    }
  };

  const handleEvaluateSubmission = async (e) => {
    e.preventDefault();
    if (!evaluatingSubmission) return;
    try {
      const res = await apiClient.patch(`/homework/submissions/${evaluatingSubmission.id}/evaluate`, {
        marks_awarded: parseFloat(evalForm.marks_awarded),
        feedback: evalForm.feedback,
      });

      if (res.success) {
        toast.success('Submission evaluated and marks recorded.');
        setEvaluatingSubmission(null);
        // Refresh submissions list
        const refreshed = await apiClient.get(`/homework/homework/${submissionsModal.homework.id}/submissions`);
        if (refreshed.success) {
          setSubmissionsModal((prev) => ({ ...prev, list: refreshed.data || [] }));
        }
      }
    } catch (err) {
      toast.error(err.message || 'Failed to submit evaluation.');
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
                Faculty Academic Workbench
              </span>
            </div>
            <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-slate-900 mt-1">
              Homework & Assignment Management
            </h1>
            <p className="text-sm text-slate-500 mt-0.5">
              Create student assignments, track submissions, verify deadlines, and evaluate grades with feedback.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setCreateModalOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-lg text-sm shadow-sm transition"
            >
              <Plus className="w-4 h-4" />
              New Assignment
            </button>
            <button
              onClick={fetchHomework}
              className="p-2.5 bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 rounded-lg shadow-sm"
              title="Refresh Records"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Homework Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {homeworkList.map((hw) => {
            const isPastDue = new Date(hw.due_date) < new Date();
            return (
              <div
                key={hw.id}
                className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-4 hover:border-blue-300 transition"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-blue-100 text-blue-800">
                      {hw.subject_name || 'Subject'}
                    </span>
                    <h3 className="font-bold text-slate-900 text-sm mt-1">{hw.title}</h3>
                    <p className="text-xs text-slate-500">{hw.section_name ? `Section ${hw.section_name}` : 'All Sections'}</p>
                  </div>
                  <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                    isPastDue ? 'bg-red-100 text-red-800' : 'bg-emerald-100 text-emerald-800'
                  }`}>
                    {isPastDue ? 'PAST DUE' : 'ACTIVE'}
                  </span>
                </div>

                <p className="text-xs text-slate-600 line-clamp-3">
                  {hw.description || 'No additional instructions.'}
                </p>

                <div className="text-xs text-slate-500 space-y-1 border-t border-slate-100 pt-3">
                  <div className="flex items-center justify-between">
                    <span>Due Date:</span>
                    <strong className="text-slate-800">
                      {new Date(hw.due_date).toLocaleDateString()} {new Date(hw.due_date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </strong>
                  </div>
                  <div className="flex items-center justify-between">
                    <span>Max Score:</span>
                    <strong className="text-slate-800">{hw.max_marks} marks</strong>
                  </div>
                  <div className="flex items-center justify-between">
                    <span>Submissions:</span>
                    <strong className="text-blue-600 font-bold">{hw.submission_count || 0} submitted</strong>
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-100">
                  <button
                    onClick={() => handleOpenSubmissions(hw)}
                    className="w-full py-2 px-3 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    Review & Grade Submissions
                  </button>
                </div>
              </div>
            );
          })}
          {homeworkList.length === 0 && (
            <div className="col-span-3 p-12 text-center text-slate-400 bg-white border border-slate-200 rounded-xl">
              No homework assignments created yet. Click &ldquo;New Assignment&rdquo; to assign work.
            </div>
          )}
        </div>

        {/* ========================================================= */}
        {/* MODAL: CREATE HOMEWORK                                    */}
        {/* ========================================================= */}
        {createModalOpen && (
          <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
            <form
              onSubmit={handleCreateHomework}
              className="bg-white rounded-xl shadow-xl border border-slate-200 max-w-lg w-full p-5 space-y-4"
            >
              <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                <h3 className="font-bold text-slate-900 text-sm">Assign New Homework</h3>
                <button
                  type="button"
                  onClick={() => setCreateModalOpen(false)}
                  className="p-1 hover:bg-slate-100 rounded text-slate-400"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-3 text-xs">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Assignment Title</label>
                  <input
                    type="text"
                    value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900"
                    placeholder="e.g. Chapter 4 Integration Practice Problems"
                    required
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Target Section</label>
                    <select
                      value={form.section_id}
                      onChange={(e) => setForm({ ...form, section_id: e.target.value })}
                      className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900"
                      required
                    >
                      {sections.map((sec) => (
                        <option key={sec.id} value={sec.id}>
                          {sec.branch_name} Sec {sec.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Max Marks</label>
                    <input
                      type="number"
                      value={form.max_marks}
                      onChange={(e) => setForm({ ...form, max_marks: e.target.value })}
                      className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900"
                      required
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Submission Deadline</label>
                  <input
                    type="datetime-local"
                    value={form.due_date}
                    onChange={(e) => setForm({ ...form, due_date: e.target.value })}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900"
                    required
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Instructions / Problem List</label>
                  <textarea
                    value={form.description}
                    onChange={(e) => setForm({ ...form, description: e.target.value })}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900"
                    rows="3"
                    placeholder="Complete exercises 4.1 to 4.5. Show step-by-step working."
                    required
                  ></textarea>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Attachment URL / Cloud Resource</label>
                  <input
                    type="url"
                    value={form.attachment_url}
                    onChange={(e) => setForm({ ...form, attachment_url: e.target.value })}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900"
                    placeholder="https://..."
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setCreateModalOpen(false)}
                  className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold"
                >
                  Assign to Students
                </button>
              </div>
            </form>
          </div>
        )}

        {/* ========================================================= */}
        {/* MODAL: REVIEW SUBMISSIONS & EVALUATE                      */}
        {/* ========================================================= */}
        {submissionsModal.open && (
          <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-white rounded-xl shadow-2xl border border-slate-200 max-w-4xl w-full p-6 space-y-4 max-h-[90vh] overflow-y-auto">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div>
                  <h3 className="font-bold text-slate-900 text-base">
                    Submissions: {submissionsModal.homework.title}
                  </h3>
                  <p className="text-xs text-slate-500">
                    Max Marks: {submissionsModal.homework.max_marks} • Total Submissions: {submissionsModal.list.length}
                  </p>
                </div>
                <button
                  onClick={() => setSubmissionsModal({ open: false, homework: null, list: [] })}
                  className="p-1 hover:bg-slate-100 rounded text-slate-400"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Submissions List */}
              <div className="border border-slate-200 rounded-xl overflow-hidden">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-700 font-bold">
                      <th className="p-3">Student Name</th>
                      <th className="p-3">Admission No</th>
                      <th className="p-3">Submitted At</th>
                      <th className="p-3">Status</th>
                      <th className="p-3">Marks</th>
                      <th className="p-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {submissionsModal.list.map((sub) => (
                      <tr key={sub.id} className="hover:bg-slate-50">
                        <td className="p-3 font-bold text-slate-900">{sub.student_name}</td>
                        <td className="p-3 font-mono text-slate-500">{sub.admission_number}</td>
                        <td className="p-3 text-slate-600">
                          {new Date(sub.submitted_at).toLocaleString()}
                          {sub.is_late && (
                            <span className="ml-1.5 px-1.5 py-0.5 rounded text-[10px] font-bold bg-red-100 text-red-800">
                              LATE
                            </span>
                          )}
                        </td>
                        <td className="p-3">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                            sub.status === 'evaluated' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                          }`}>
                            {sub.status.toUpperCase()}
                          </span>
                        </td>
                        <td className="p-3 font-bold text-slate-900">
                          {sub.marks_awarded != null ? sub.marks_awarded : '-'} / {submissionsModal.homework.max_marks}
                        </td>
                        <td className="p-3 text-right">
                          <button
                            onClick={() => {
                              setEvaluatingSubmission(sub);
                              setEvalForm({
                                marks_awarded: sub.marks_awarded || '',
                                feedback: sub.feedback || '',
                              });
                            }}
                            className="px-2.5 py-1 bg-blue-600 hover:bg-blue-700 text-white rounded text-[11px] font-medium"
                          >
                            {sub.status === 'evaluated' ? 'Re-grade' : 'Grade'}
                          </button>
                        </td>
                      </tr>
                    ))}
                    {submissionsModal.list.length === 0 && (
                      <tr>
                        <td colSpan="6" className="p-8 text-center text-slate-400">
                          No student submissions received yet for this assignment.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* MODAL: GRADE & FEEDBACK SUBMISSION                        */}
        {/* ========================================================= */}
        {evaluatingSubmission && (
          <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
            <form
              onSubmit={handleEvaluateSubmission}
              className="bg-white rounded-xl shadow-2xl border border-slate-200 max-w-md w-full p-5 space-y-4"
            >
              <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                <h3 className="font-bold text-slate-900 text-sm">
                  Grade Submission: {evaluatingSubmission.student_name}
                </h3>
                <button
                  type="button"
                  onClick={() => setEvaluatingSubmission(null)}
                  className="p-1 hover:bg-slate-100 rounded text-slate-400"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {evaluatingSubmission.submission_text && (
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg text-xs space-y-1">
                  <span className="font-bold text-slate-700">Student Remarks / Response:</span>
                  <p className="text-slate-800">{evaluatingSubmission.submission_text}</p>
                </div>
              )}

              <div className="space-y-3 text-xs">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Marks Awarded (Max {submissionsModal.homework?.max_marks})
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    max={submissionsModal.homework?.max_marks}
                    value={evalForm.marks_awarded}
                    onChange={(e) => setEvalForm({ ...evalForm, marks_awarded: e.target.value })}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900 font-bold"
                    placeholder="e.g. 23.5"
                    required
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Faculty Feedback</label>
                  <textarea
                    value={evalForm.feedback}
                    onChange={(e) => setEvalForm({ ...evalForm, feedback: e.target.value })}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900"
                    rows="3"
                    placeholder="Excellent work. Pay attention to simplification in question 3."
                  ></textarea>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setEvaluatingSubmission(null)}
                  className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold"
                >
                  Save Marks & Send Feedback
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
