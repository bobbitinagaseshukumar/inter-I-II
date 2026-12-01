import React, { useState, useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Calendar, Clock, BookOpen, FileCheck, Bookmark, Download,
  CheckCircle2, AlertTriangle, Eye, Send, Upload, Star,
  Search, Filter, ChevronRight, MapPin, User, FileText, X, RefreshCw, CreditCard
} from 'lucide-react';
import apiClient from '../../api/client';
import { useToast } from '../../hooks';

const DAYS_OF_WEEK = [
  { id: 1, name: 'Monday', short: 'Mon' },
  { id: 2, name: 'Tuesday', short: 'Tue' },
  { id: 3, name: 'Wednesday', short: 'Wed' },
  { id: 4, name: 'Thursday', short: 'Thu' },
  { id: 5, name: 'Friday', short: 'Fri' },
  { id: 6, name: 'Saturday', short: 'Sat' },
];

const STUDENT_PORTAL_TAB_ROUTES = {
  timetable: '/dashboard/student/timetable',
  homework: '/dashboard/student/homework',
  answersheets: '/dashboard/student/answersheets',
  questionpapers: '/dashboard/student/questionpapers',
  materials: '/dashboard/student/materials',
};

export default function StudentLearningPortal({ defaultTab = 'timetable' }) {
  const toast = useToast();
  const location = useLocation();
  const navigate = useNavigate();

  const resolveTabFromPath = (pathname, fallback) => {
    const clean = pathname.replace(/\/+$/, '');
    if (clean.endsWith('/homework')) return 'homework';
    if (clean.endsWith('/answersheets') || clean.endsWith('/answer-sheets')) return 'answersheets';
    if (clean.endsWith('/questionpapers') || clean.endsWith('/question-papers')) return 'questionpapers';
    if (clean.endsWith('/materials')) return 'materials';
    if (clean.endsWith('/timetable')) return 'timetable';
    return fallback;
  };

  // Tabs: 'timetable' | 'homework' | 'answersheets' | 'questionpapers' | 'materials'
  const [activeTab, setActiveTab] = useState(() => resolveTabFromPath(location.pathname, defaultTab));
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setActiveTab(resolveTabFromPath(location.pathname, defaultTab));
  }, [location.pathname, defaultTab]);

  // Data States
  const [timetableData, setTimetableData] = useState({ entries: [], section: null });
  const [periods, setPeriods] = useState([]);
  const [homeworkList, setHomeworkList] = useState([]);
  const [answerSheets, setAnswerSheets] = useState([]);
  const [questionPapers, setQuestionPapers] = useState([]);
  const [materials, setMaterials] = useState([]);
  const [onlyBookmarked, setOnlyBookmarked] = useState(false);

  // Homework Submission Modal
  const [submitModal, setSubmitModal] = useState({ open: false, hw: null });
  const [submissionForm, setSubmissionForm] = useState({
    submission_text: '',
    file_name: 'My_Assignment_Solution.pdf',
    file_url: 'https://images.unsplash.com/photo-1588072432836-e10032774350?auto=format&fit=crop&w=1200&q=80',
  });

  // Answer Sheet Preview Modal
  const [previewSheet, setPreviewSheet] = useState(null);

  useEffect(() => {
    fetchActiveData();
  }, [activeTab]);

  const fetchActiveData = async () => {
    setLoading(true);
    try {
      if (activeTab === 'timetable') {
        const [timeRes, perRes] = await Promise.all([
          apiClient.get('/timetables/my-schedule'),
          apiClient.get('/timetables/periods'),
        ]);
        if (timeRes.success) setTimetableData(timeRes.data || { entries: [] });
        if (perRes.success) setPeriods(perRes.data || []);
      } else if (activeTab === 'homework') {
        const res = await apiClient.get('/homework/homework/my-homework');
        if (res.success) setHomeworkList(res.data || []);
      } else if (activeTab === 'answersheets') {
        const res = await apiClient.get('/academic-documents/answer-sheets/my-sheets');
        if (res.success) setAnswerSheets(res.data || []);
      } else if (activeTab === 'questionpapers') {
        const res = await apiClient.get('/academic-documents/question-papers');
        if (res.success) setQuestionPapers(res.data || []);
      } else if (activeTab === 'materials') {
        const res = await apiClient.get('/academic-documents/learning-materials');
        if (res.success) setMaterials(res.data || []);
      }
    } catch (err) {
      toast.error(err.message || 'Failed to load portal content.');
    } finally {
      setLoading(false);
    }
  };

  // Submit Homework
  const handleSubmitHomework = async (e) => {
    e.preventDefault();
    if (!submitModal.hw) return;
    try {
      const payload = {
        homework_id: submitModal.hw.id,
        submission_text: submissionForm.submission_text,
        files: submissionForm.file_url
          ? [{ file_name: submissionForm.file_name, file_url: submissionForm.file_url }]
          : [],
      };

      const res = await apiClient.post('/homework/homework/submissions', payload);
      if (res.success) {
        toast.success('Assignment submitted successfully!');
        setSubmitModal({ open: false, hw: null });
        setSubmissionForm({ submission_text: '', file_name: 'My_Solution.pdf', file_url: '' });
        fetchActiveData();
      }
    } catch (err) {
      toast.error(err.message || 'Submission failed. The deadline may have passed.');
    }
  };

  // Toggle Bookmark
  const handleToggleBookmark = async (materialId) => {
    try {
      const res = await apiClient.post(`/academic-documents/learning-materials/${materialId}/bookmark`);
      if (res.success) {
        toast.success(res.message);
        setMaterials((prev) =>
          prev.map((m) =>
            m.id === materialId ? { ...m, is_bookmarked: !m.is_bookmarked } : m
          )
        );
      }
    } catch (err) {
      toast.error('Failed to update bookmark.');
    }
  };

  const filteredMaterials = onlyBookmarked
    ? materials.filter((m) => m.is_bookmarked)
    : materials;

  return (
    <div className="min-h-screen bg-white text-slate-800 p-4 md:p-8">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between pb-6 border-b border-slate-200 gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-100 text-blue-800 border border-blue-200">
                Student Academic Learning Portal
              </span>
            </div>
            <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-slate-900 mt-1">
              My Academic Space
            </h1>
            <p className="text-sm text-slate-500 mt-0.5">
              Live timetable, assignments submission, evaluated answer sheets, question papers & study materials.
            </p>
          </div>

          <div className="flex items-center gap-2 self-start md:self-auto">
            <Link
              to="/dashboard/student/fees"
              className="inline-flex items-center gap-2 px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg shadow-sm"
            >
              <CreditCard className="w-3.5 h-3.5" />
              <span>Fee Management & Receipts</span>
            </Link>
            <button
              onClick={fetchActiveData}
              className="inline-flex items-center gap-2 px-3.5 py-2 bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-lg shadow-sm"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Refresh
            </button>
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="flex items-center gap-2 overflow-x-auto border-b border-slate-200 pb-2">
          {[
            { id: 'timetable', label: 'My Timetable', icon: Calendar },
            { id: 'homework', label: 'Homework & Assignments', icon: BookOpen },
            { id: 'answersheets', label: 'My Answer Sheets', icon: FileCheck },
            { id: 'questionpapers', label: 'Question Papers & Solutions', icon: FileText },
            { id: 'materials', label: 'Study Library & Notes', icon: Bookmark },
          ].map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => {
                  setActiveTab(tab.id);
                  if (location.pathname.startsWith('/dashboard/student') && STUDENT_PORTAL_TAB_ROUTES[tab.id]) {
                    navigate(STUDENT_PORTAL_TAB_ROUTES[tab.id]);
                  }
                }}
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition ${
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
        {/* TAB 1: MY TIMETABLE                                       */}
        {/* ========================================================= */}
        {activeTab === 'timetable' && (
          <div className="space-y-4">
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 flex items-center justify-between text-xs">
              <div className="flex items-center gap-2">
                <span className="font-bold text-slate-900">Your Enrolled Section:</span>
                <span className="px-2 py-0.5 rounded bg-blue-100 text-blue-800 font-semibold">
                  {timetableData.section ? `${timetableData.section.branch_name} Section ${timetableData.section.name}` : 'Section A'}
                </span>
              </div>
              <span className="text-slate-500 font-medium">Standard Academic Working Week</span>
            </div>

            {/* Timetable Grid */}
            <div className="border border-slate-200 rounded-xl overflow-x-auto shadow-sm bg-white">
              <table className="w-full text-left border-collapse min-w-[800px]">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-xs">
                    <th className="p-3 font-bold text-slate-700 w-28 border-r border-slate-200">Day</th>
                    {periods.map((p) => (
                      <th
                        key={p.id}
                        className={`p-3 text-center border-r border-slate-200 last:border-r-0 ${
                          p.is_break ? 'bg-amber-50/50 w-20' : 'min-w-[120px]'
                        }`}
                      >
                        <div className="font-bold text-slate-800">{p.name}</div>
                        <div className="text-[10px] text-slate-500 font-medium">
                          {p.start_time.slice(0, 5)} - {p.end_time.slice(0, 5)}
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-xs">
                  {DAYS_OF_WEEK.map((day) => (
                    <tr key={day.id} className="hover:bg-slate-50/50">
                      <td className="p-3 font-bold text-slate-900 bg-slate-50/80 border-r border-slate-200">
                        {day.name}
                      </td>
                      {periods.map((period) => {
                        if (period.is_break) {
                          return (
                            <td
                              key={period.id}
                              className="p-2 text-center bg-slate-100/60 border-r border-slate-200 text-slate-400 font-semibold text-[10px] uppercase select-none"
                            >
                              {period.name}
                            </td>
                          );
                        }

                        const entry = (timetableData.entries || []).find(
                          (e) => e.day_of_week === day.id && e.period_id === period.id
                        );

                        if (!entry) {
                          return (
                            <td key={period.id} className="p-2 text-center border-r border-slate-200 text-slate-300">
                              -
                            </td>
                          );
                        }

                        const isLab = entry.class_type === 'practical' || entry.lab_name;

                        return (
                          <td key={period.id} className="p-2 border-r border-slate-200">
                            <div className={`p-2 rounded-lg border text-left ${
                              isLab ? 'bg-purple-50 border-purple-200 text-purple-950' : 'bg-blue-50 border-blue-200 text-blue-950'
                            }`}>
                              <div className="font-bold text-xs truncate">{entry.subject_name}</div>
                              <div className="text-[10px] text-slate-600 truncate mt-0.5">{entry.faculty_name}</div>
                              <div className="text-[10px] text-slate-500 truncate">{entry.lab_name || entry.classroom_name || 'Room 101'}</div>
                            </div>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* TAB 2: HOMEWORK & ASSIGNMENTS                             */}
        {/* ========================================================= */}
        {activeTab === 'homework' && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {homeworkList.map((hw) => {
                const isPastDue = new Date(hw.due_date) < new Date();
                const isSubmitted = !!hw.submission;

                return (
                  <div
                    key={hw.id}
                    className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-4 flex flex-col justify-between"
                  >
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-blue-100 text-blue-800">
                          {hw.subject_name}
                        </span>
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          isSubmitted
                            ? 'bg-emerald-100 text-emerald-800'
                            : isPastDue
                            ? 'bg-red-100 text-red-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}>
                          {isSubmitted ? 'SUBMITTED' : isPastDue ? 'OVERDUE' : 'PENDING'}
                        </span>
                      </div>

                      <h3 className="font-bold text-slate-900 text-sm">{hw.title}</h3>
                      <p className="text-xs text-slate-600 line-clamp-3">
                        {hw.description}
                      </p>

                      <div className="text-xs text-slate-500 space-y-1 border-t border-slate-100 pt-3">
                        <div className="flex items-center justify-between">
                          <span>Faculty:</span>
                          <strong className="text-slate-800">{hw.faculty_name}</strong>
                        </div>
                        <div className="flex items-center justify-between">
                          <span>Deadline:</span>
                          <strong className="text-slate-800">{new Date(hw.due_date).toLocaleString()}</strong>
                        </div>
                        <div className="flex items-center justify-between">
                          <span>Max Marks:</span>
                          <strong className="text-slate-800">{hw.max_marks} marks</strong>
                        </div>
                      </div>

                      {/* Evaluated Marks & Feedback */}
                      {hw.submission && (
                        <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg text-xs space-y-1">
                          <div className="flex items-center justify-between font-bold">
                            <span>Evaluated Score:</span>
                            <span className="text-emerald-700">
                              {hw.submission.marks_awarded != null ? `${hw.submission.marks_awarded} / ${hw.max_marks}` : 'Under Evaluation'}
                            </span>
                          </div>
                          {hw.submission.feedback && (
                            <p className="text-slate-600 italic">
                              &ldquo;{hw.submission.feedback}&rdquo;
                            </p>
                          )}
                        </div>
                      )}
                    </div>

                    {!isSubmitted && (
                      <button
                        onClick={() => {
                          setSubmitModal({ open: true, hw });
                          setSubmissionForm({
                            submission_text: '',
                            file_name: 'Homework_Solution.pdf',
                            file_url: 'https://images.unsplash.com/photo-1588072432836-e10032774350?auto=format&fit=crop&w=1200&q=80',
                          });
                        }}
                        className="w-full py-2 px-3 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition"
                      >
                        <Send className="w-3.5 h-3.5" />
                        Submit Assignment
                      </button>
                    )}
                  </div>
                );
              })}
              {homeworkList.length === 0 && (
                <div className="col-span-3 p-12 text-center text-slate-400 bg-white border border-slate-200 rounded-xl">
                  No active homework assignments for your section.
                </div>
              )}
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* TAB 3: MY EVALUATED ANSWER SHEETS                         */}
        {/* ========================================================= */}
        {activeTab === 'answersheets' && (
          <div className="space-y-4">
            <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 text-xs text-blue-900 flex items-center gap-3">
              <CheckCircle2 className="w-5 h-5 text-blue-600 shrink-0" />
              <span>
                These are your verified, official evaluated answer sheets published by the examination authority. Click any card to inspect question marks and evaluator feedback.
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {answerSheets.map((sheet) => (
                <div
                  key={sheet.id}
                  className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-4 hover:border-blue-300 transition"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-blue-100 text-blue-800">
                        {sheet.subject_name}
                      </span>
                      <h3 className="font-bold text-slate-900 text-sm mt-1">{sheet.exam_title}</h3>
                      <p className="text-xs text-slate-500">Evaluated by {sheet.evaluator_name || 'Faculty'}</p>
                    </div>
                    <div className="text-right">
                      <div className="text-lg font-bold text-slate-900">{sheet.marks_awarded}</div>
                      <div className="text-[10px] text-slate-400">/ {sheet.max_marks} MARKS</div>
                    </div>
                  </div>

                  {sheet.evaluator_remarks && (
                    <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg text-xs space-y-1">
                      <span className="font-semibold text-slate-700">Remarks:</span>
                      <p className="text-slate-600 italic">&ldquo;{sheet.evaluator_remarks}&rdquo;</p>
                    </div>
                  )}

                  <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
                    <span className="text-[11px] text-slate-400">
                      Published: {new Date(sheet.uploaded_at).toLocaleDateString()}
                    </span>
                    <button
                      onClick={() => setPreviewSheet(sheet)}
                      className="inline-flex items-center gap-1 text-xs text-blue-600 hover:text-blue-800 font-semibold"
                    >
                      <Eye className="w-3.5 h-3.5" /> View Answer Sheet
                    </button>
                  </div>
                </div>
              ))}
              {answerSheets.length === 0 && (
                <div className="col-span-3 p-12 text-center text-slate-400 bg-white border border-slate-200 rounded-xl">
                  No evaluated answer sheets have been published to your account yet.
                </div>
              )}
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* TAB 4: QUESTION PAPERS & MODEL ANSWERS                   */}
        {/* ========================================================= */}
        {activeTab === 'questionpapers' && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {questionPapers.map((paper) => (
                <div key={paper.id} className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-3">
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
                  </div>

                  <div className="text-xs text-slate-600 border-t border-slate-100 pt-2 space-y-1">
                    <div>Exam: <strong>{paper.exam_title || 'Annual Final Examination'}</strong></div>
                  </div>

                  <div className="pt-2 border-t border-slate-100 flex items-center justify-end">
                    <a
                      href={paper.file_url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold"
                    >
                      <Download className="w-3.5 h-3.5" /> Download Paper
                    </a>
                  </div>
                </div>
              ))}
              {questionPapers.length === 0 && (
                <div className="col-span-3 p-12 text-center text-slate-400 bg-white border border-slate-200 rounded-xl">
                  No question papers are currently released for your curriculum.
                </div>
              )}
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* TAB 5: STUDY LIBRARY & BOOKMARKS                         */}
        {/* ========================================================= */}
        {activeTab === 'materials' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between bg-slate-50 p-3 rounded-xl border border-slate-200 text-xs">
              <span className="text-slate-600 font-medium">
                Showing {filteredMaterials.length} study resources
              </span>
              <button
                onClick={() => setOnlyBookmarked(!onlyBookmarked)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-semibold transition ${
                  onlyBookmarked ? 'bg-amber-500 text-white shadow-sm' : 'bg-white border border-slate-300 text-slate-700'
                }`}
              >
                <Bookmark className="w-3.5 h-3.5" />
                {onlyBookmarked ? 'Bookmarked Only' : 'Show All'}
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {filteredMaterials.map((mat) => (
                <div key={mat.id} className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-3 relative">
                  <button
                    onClick={() => handleToggleBookmark(mat.id)}
                    className="absolute top-4 right-4 p-1.5 rounded-full hover:bg-slate-100 text-slate-400 hover:text-amber-500 transition"
                    title="Bookmark Resource"
                  >
                    <Bookmark
                      className={`w-4 h-4 ${mat.is_bookmarked ? 'text-amber-500 fill-amber-500' : ''}`}
                    />
                  </button>

                  <div>
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-800">
                      {mat.category.replace(/_/g, ' ').toUpperCase()}
                    </span>
                    <h4 className="font-bold text-slate-900 text-sm mt-1 pr-6">{mat.title}</h4>
                    <p className="text-xs text-slate-500">{mat.subject_name} • {mat.unit_name || 'Module'}</p>
                  </div>

                  {mat.description && (
                    <p className="text-xs text-slate-600 line-clamp-2">{mat.description}</p>
                  )}

                  <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs">
                    <span className="text-slate-400">By: {mat.uploaded_by_name || 'Faculty'}</span>
                    <a
                      href={mat.file_url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-blue-600 hover:text-blue-800 font-semibold"
                    >
                      <Download className="w-3.5 h-3.5" /> Read
                    </a>
                  </div>
                </div>
              ))}
              {filteredMaterials.length === 0 && (
                <div className="col-span-3 p-12 text-center text-slate-400 bg-white border border-slate-200 rounded-xl">
                  No materials found.
                </div>
              )}
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* MODAL: SUBMIT HOMEWORK                                    */}
        {/* ========================================================= */}
        {submitModal.open && submitModal.hw && (
          <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
            <form
              onSubmit={handleSubmitHomework}
              className="bg-white rounded-xl shadow-xl border border-slate-200 max-w-md w-full p-5 space-y-4"
            >
              <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                <h3 className="font-bold text-slate-900 text-sm">
                  Submit: {submitModal.hw.title}
                </h3>
                <button
                  type="button"
                  onClick={() => setSubmitModal({ open: false, hw: null })}
                  className="p-1 hover:bg-slate-100 rounded text-slate-400"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-3 text-xs">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Written Answer / Solution Notes</label>
                  <textarea
                    value={submissionForm.submission_text}
                    onChange={(e) => setSubmissionForm({ ...submissionForm, submission_text: e.target.value })}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900"
                    rows="3"
                    placeholder="Enter written steps or solution notes..."
                  ></textarea>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Uploaded File Link / Scanned Solution URL
                  </label>
                  <input
                    type="url"
                    value={submissionForm.file_url}
                    onChange={(e) => setSubmissionForm({ ...submissionForm, file_url: e.target.value })}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900"
                    placeholder="https://..."
                    required
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setSubmitModal({ open: false, hw: null })}
                  className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold"
                >
                  Submit Assignment
                </button>
              </div>
            </form>
          </div>
        )}

        {/* ========================================================= */}
        {/* MODAL: ANSWER SHEET PREVIEW                               */}
        {/* ========================================================= */}
        {previewSheet && (
          <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-white rounded-xl shadow-2xl border border-slate-200 max-w-3xl w-full p-5 space-y-4">
              <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                <div>
                  <h3 className="font-bold text-slate-900 text-sm">
                    {previewSheet.exam_title} - {previewSheet.subject_name}
                  </h3>
                  <p className="text-xs text-slate-500">
                    Official Score: {previewSheet.marks_awarded} / {previewSheet.max_marks} marks
                  </p>
                </div>
                <button
                  onClick={() => setPreviewSheet(null)}
                  className="p-1 hover:bg-slate-100 rounded text-slate-400"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="h-96 w-full bg-slate-100 rounded-lg overflow-hidden flex items-center justify-center">
                <img
                  src={previewSheet.file_url}
                  alt="Answer Sheet"
                  className="max-h-full max-w-full object-contain"
                />
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs">
                <span className="text-slate-500">File: {previewSheet.file_name}</span>
                <a
                  href={previewSheet.file_url}
                  target="_blank"
                  rel="noreferrer"
                  className="px-3 py-1.5 bg-blue-600 text-white font-medium rounded-lg inline-flex items-center gap-1"
                >
                  <Download className="w-3.5 h-3.5" /> Open Full Image
                </a>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
