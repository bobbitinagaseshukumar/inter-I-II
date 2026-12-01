import React, { useState, useEffect, useMemo } from 'react';
import {
  Award,
  BookOpen,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  FileText,
  Upload,
  Download,
  Search,
  Filter,
  BarChart3,
  TrendingUp,
  RefreshCw,
  Plus,
  Eye,
  Check,
  Printer,
  ShieldCheck,
  FileCheck,
  ChevronRight,
  GraduationCap,
} from 'lucide-react';

import { PageTransition } from '../../components/common/PageTransition';
import { Button } from '../../components/ui/Button';
import { StatusBadge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import { useToast } from '../../hooks';
import apiClient from '../../api/client';

export default function MarksManagementPage({ defaultTab = 'faculty-entry', portalMode = 'admin' }) {
  const toast = useToast();
  const isStudentOrParent = portalMode === 'student' || portalMode === 'parent';
  const isFaculty = portalMode === 'faculty';

  // Navigation Tabs: 'faculty-entry' | 'workflow' | 'student-results' | 'report-card' | 'analytics' | 'config-lab' | 'excel'
  const [activeTab, setActiveTab] = useState(defaultTab);
  const [authorizedWards, setAuthorizedWards] = useState([]);

  useEffect(() => {
    if (defaultTab) setActiveTab(defaultTab);
  }, [defaultTab]);

  useEffect(() => {
    if (isStudentOrParent) {
      apiClient
        .get('/fees/my-students')
        .then((res) => {
          const list = res?.data?.students || [];
          setAuthorizedWards(list);
          if (list.length > 0) setSelectedStudentId(list[0].id);
        })
        .catch(() => {});
    }
  }, [isStudentOrParent]);

  // Scope & Selection
  const [sessions, setSessions] = useState([]);
  const [selectedSessionId, setSelectedSessionId] = useState('ses-m02');
  const [sessionData, setSessionData] = useState(null);
  const [studentMarksState, setStudentMarksState] = useState([]);

  // Student Transcript & Report Card State
  const [selectedStudentId, setSelectedStudentId] = useState('stu-101');
  const [studentProfile, setStudentProfile] = useState(null);
  const [reportCard, setReportCard] = useState(null);

  // Analytics & Corrections
  const [analytics, setAnalytics] = useState(null);
  const [corrections, setCorrections] = useState([]);
  const [isCorrectionModalOpen, setIsCorrectionModalOpen] = useState(false);
  const [correctionForm, setCorrectionForm] = useState({
    student_marks_id: '',
    requested_marks: '',
    requested_status: 'present',
    reason: '',
  });

  // Assessment Config Creation
  const [isConfigModalOpen, setIsConfigModalOpen] = useState(false);
  const [newConfigForm, setNewConfigForm] = useState({
    stream: 'MPC',
    academic_year: '1st Year',
    section: 'A',
    subject_name: 'Chemistry',
    assessment_name: 'Unit Test 2',
    assessment_type: 'unit_test',
    maximum_marks: 50,
    minimum_passing_marks: 17.5,
    weightage: 20,
    allow_decimal: true,
  });

  // Excel preview
  const [excelPreview, setExcelPreview] = useState(null);

  // Loading flags
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  // Search in faculty entry
  const [searchQuery, setSearchQuery] = useState('');

  // 1. Initial Load of Sessions
  useEffect(() => {
    fetchSessions();
  }, []);

  // 2. Load Session Details when selected
  useEffect(() => {
    if (selectedSessionId) {
      fetchSessionDetails(selectedSessionId);
    }
  }, [selectedSessionId]);

  // 3. Tab-specific data fetching
  useEffect(() => {
    if (activeTab === 'student-results') {
      fetchStudentTranscript(selectedStudentId);
    } else if (activeTab === 'report-card') {
      fetchReportCard(selectedStudentId);
    } else if (activeTab === 'analytics') {
      fetchAnalytics();
    } else if (activeTab === 'workflow') {
      fetchWorkflowData();
    }
  }, [activeTab, selectedStudentId]);

  const fetchSessions = async () => {
    setLoading(true);
    try {
      const res = await apiClient.get('/marks/sessions');
      const list = res.data?.data || res.data || [];
      setSessions(list);
      if (list.length > 0 && !selectedSessionId) {
        setSelectedSessionId(list[0].id);
      }
    } catch (err) {
      toast.error('Failed to load assessment sessions');
    } finally {
      setLoading(false);
    }
  };

  const fetchSessionDetails = async (sessionId) => {
    setLoading(true);
    try {
      const res = await apiClient.get(`/marks/sessions/${sessionId}`);
      const data = res.data?.data || res.data;
      setSessionData(data);
      setStudentMarksState(data.students || []);
    } catch (err) {
      toast.error('Failed to load session details');
    } finally {
      setLoading(false);
    }
  };

  const fetchStudentTranscript = async (stuId) => {
    setLoading(true);
    try {
      const res = await apiClient.get(`/marks/student/${stuId}`);
      setStudentProfile(res.data?.data || res.data);
    } catch (err) {
      toast.error('Failed to load student academic transcript');
    } finally {
      setLoading(false);
    }
  };

  const fetchReportCard = async (stuId) => {
    setLoading(true);
    try {
      const res = await apiClient.get(`/marks/report-cards/${stuId}`);
      setReportCard(res.data?.data || res.data);
    } catch (err) {
      toast.error('Failed to generate report card');
    } finally {
      setLoading(false);
    }
  };

  const fetchAnalytics = async () => {
    setLoading(true);
    try {
      const res = await apiClient.get('/marks/analytics/overview');
      setAnalytics(res.data?.data || res.data);
    } catch (err) {
      toast.error('Failed to load analytics');
    } finally {
      setLoading(false);
    }
  };

  const fetchWorkflowData = async () => {
    try {
      const [sessRes, corrRes] = await Promise.all([
        apiClient.get('/marks/sessions'),
        apiClient.get('/marks/corrections'),
      ]);
      setSessions(sessRes.data?.data || sessRes.data || []);
      setCorrections(corrRes.data?.data || corrRes.data || []);
    } catch (err) {
      toast.error('Failed to load workflow items');
    }
  };

  // Handle Marks Input Change
  const handleMarkChange = (studentId, value) => {
    setStudentMarksState((prev) =>
      prev.map((s) => (s.student_id === studentId ? { ...s, marks_obtained: value } : s))
    );
  };

  // Handle Marks Status Change
  const handleStatusChange = (studentId, status) => {
    setStudentMarksState((prev) =>
      prev.map((s) =>
        s.student_id === studentId
          ? {
              ...s,
              marks_status: status,
              marks_obtained: status === 'present' ? s.marks_obtained || 0 : '',
            }
          : s
      )
    );
  };

  // Handle Remarks Change
  const handleRemarkChange = (studentId, remarks) => {
    setStudentMarksState((prev) =>
      prev.map((s) => (s.student_id === studentId ? { ...s, remarks } : s))
    );
  };

  // Save Bulk Marks (Draft or Submission)
  const handleSaveMarks = async (isDraft = false) => {
    setSaving(true);
    try {
      await apiClient.post(`/marks/sessions/${selectedSessionId}/bulk`, {
        studentMarks: studentMarksState,
        isDraft,
      });
      toast.success(isDraft ? 'Draft marks saved securely' : 'Marks submitted for verification!');
      fetchSessionDetails(selectedSessionId);
      fetchSessions();
    } catch (err) {
      toast.error(err.response?.data?.message || err.message || 'Validation error');
    } finally {
      setSaving(false);
    }
  };

  // Workflow Actions
  const handleWorkflowAction = async (action, sessionId) => {
    try {
      if (action === 'submit') {
        await apiClient.post(`/marks/sessions/${sessionId}/submit`);
        toast.success('Session submitted for administrative verification');
      } else if (action === 'verify') {
        await apiClient.post(`/marks/sessions/${sessionId}/verify`, { status: 'verified', remarks: 'Verified' });
        toast.success('Assessment verified by department coordinator');
      } else if (action === 'approve') {
        await apiClient.post(`/marks/sessions/${sessionId}/approve`);
        toast.success('Assessment approved by examination head');
      } else if (action === 'publish') {
        await apiClient.post(`/marks/sessions/${sessionId}/publish`);
        toast.success('Results published and locked for official transcript viewing!');
      }
      fetchWorkflowData();
      fetchSessions();
    } catch (err) {
      toast.error('Workflow action failed: ' + (err.response?.data?.message || err.message));
    }
  };

  // Create New Assessment Pattern
  const handleCreateConfig = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/marks/configs', newConfigForm);
      toast.success('New assessment pattern configured successfully');
      setIsConfigModalOpen(false);
    } catch (err) {
      toast.error('Failed to configure assessment: ' + err.message);
    }
  };

  // Submit Correction Request
  const handleCreateCorrection = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/marks/corrections', correctionForm);
      toast.success('Marks correction inquiry submitted for review');
      setIsCorrectionModalOpen(false);
      fetchWorkflowData();
    } catch (err) {
      toast.error('Failed to submit correction: ' + err.message);
    }
  };

  // Review Correction Request
  const handleReviewCorrection = async (corrId, status) => {
    try {
      await apiClient.patch(`/marks/corrections/${corrId}/review`, {
        status,
        reviewRemarks: `Reviewed and ${status} by department verifier`,
      });
      toast.success(`Correction inquiry marked as ${status}`);
      fetchWorkflowData();
    } catch (err) {
      toast.error('Correction review failed: ' + err.message);
    }
  };

  // Simulate Excel Validation
  const handleValidateExcel = async () => {
    const mockRows = [
      { 'Roll Number': '260101', 'Marks Obtained': 45.0, Status: 'Present', Remarks: '' },
      { 'Roll Number': '260102', 'Marks Obtained': 38.0, Status: 'Present', Remarks: '' },
      { 'Roll Number': '260103', 'Marks Obtained': '', Status: 'Absent', Remarks: 'Unwell' },
      { 'Roll Number': '260104', 'Marks Obtained': 120.0, Status: 'Present', Remarks: 'Invalid score' }, // Exceeds max marks
      { 'Roll Number': '999999', 'Marks Obtained': 40.0, Status: 'Present', Remarks: 'Unknown student' },
    ];

    try {
      const res = await apiClient.post('/marks/excel/validate', {
        rows: mockRows,
        config_id: sessionData?.assessment_config_id,
      });
      setExcelPreview(res.data?.data || res.data);
      toast.info('Spreadsheet validation preview generated');
    } catch (err) {
      toast.error('Excel validation failed');
    }
  };

  // Summary statistics for current session
  const stats = useMemo(() => {
    const total = studentMarksState.length;
    const present = studentMarksState.filter((s) => s.marks_status === 'present').length;
    const absent = studentMarksState.filter((s) => s.marks_status === 'absent').length;
    const exemptions = studentMarksState.filter((s) => s.marks_status.includes('exemption')).length;
    const minPass = sessionData?.config?.minimum_passing_marks || 35;
    const pass = studentMarksState.filter(
      (s) => s.marks_status === 'present' && Number(s.marks_obtained) >= minPass
    ).length;

    return { total, present, absent, exemptions, pass };
  }, [studentMarksState, sessionData]);

  // Filtered student roster
  const filteredStudents = useMemo(() => {
    return studentMarksState.filter((s) => {
      return (
        s.student_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        s.roll_number.includes(searchQuery)
      );
    });
  }, [studentMarksState, searchQuery]);

  return (
    <PageTransition>
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Module Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-slate-200">
          <div>
            <span className="text-[11px] font-semibold uppercase tracking-wider text-blue-600 block mb-1">
              {isStudentOrParent
                ? portalMode === 'parent'
                  ? 'Parent Monitoring • Academic Results'
                  : 'Student Digital Campus • Marks & Results'
                : 'Academic Operations • Marks & Grading'}
            </span>
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
              {isStudentOrParent
                ? portalMode === 'parent'
                  ? 'Ward Performance & Report Card'
                  : 'Examination Marks & Transcript'
                : 'Marks Entry & Performance System'}
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-1">
              {isStudentOrParent
                ? 'Official published examination results, subject grades & printable progress report'
                : 'Assessment configuration, faculty marks recording, multi-stage approval & grade calculations'}
            </p>
          </div>

          {!isStudentOrParent && (
            <div className="flex flex-wrap items-center gap-2.5">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setIsConfigModalOpen(true)}
                className="gap-1.5"
              >
                <Plus className="w-4 h-4 text-primary" />
                Configure Assessment
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setIsCorrectionModalOpen(true)}
                className="gap-1.5"
              >
                <FileText className="w-4 h-4 text-warning" />
                Request Correction
              </Button>
            </div>
          )}
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap gap-2 border-b border-border pb-3">
          {[
            { id: 'faculty-entry', label: 'Faculty Marks Entry', icon: Award },
            { id: 'workflow', label: 'Verification & Approval', icon: ShieldCheck },
            { id: 'student-results', label: isStudentOrParent ? 'Published Results' : 'Student & Parent Transcript', icon: Eye },
            { id: 'report-card', label: 'Official Report Card', icon: GraduationCap },
            { id: 'analytics', label: 'Performance Analytics', icon: BarChart3 },
            { id: 'excel', label: 'Excel Import / Export', icon: Upload },
          ]
            .filter((tab) => {
              if (isStudentOrParent) return ['student-results', 'report-card'].includes(tab.id);
              if (isFaculty) return ['faculty-entry', 'workflow', 'student-results', 'excel'].includes(tab.id);
              return true;
            })
            .map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg transition-all ${
                  isActive
                    ? 'bg-primary text-primary-foreground shadow-sm'
                    : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                }`}
              >
                <Icon className="w-4 h-4" />
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* TAB 1: FACULTY MARKS ENTRY */}
        {activeTab === 'faculty-entry' && (
          <div className="space-y-6">
            {/* Session Selector & Assessment Metadata Card */}
            <div className="bg-card border border-border rounded-xl p-5 shadow-xs">
              <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                <div className="w-full md:w-1/2">
                  <label className="block text-xs font-semibold text-muted-foreground uppercase mb-1">
                    Select Assessment Session for Marks Entry
                  </label>
                  <select
                    value={selectedSessionId}
                    onChange={(e) => setSelectedSessionId(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm bg-background border border-border rounded-lg text-foreground focus:ring-2 focus:ring-primary focus:outline-none"
                  >
                    {sessions.map((sess) => (
                      <option key={sess.id} value={sess.id}>
                        {sess.stream} {sess.academic_year} (Sec {sess.section}) • {sess.subject_name} — {sess.assessment_name} [{sess.status.toUpperCase()}]
                      </option>
                    ))}
                  </select>
                </div>

                {sessionData && (
                  <div className="flex flex-wrap gap-4 text-xs">
                    <div className="bg-muted/40 p-2.5 rounded-lg border border-border">
                      <span className="text-muted-foreground block font-medium">Maximum Marks</span>
                      <span className="text-base font-bold text-foreground">
                        {sessionData.config?.maximum_marks || 100}
                      </span>
                    </div>
                    <div className="bg-muted/40 p-2.5 rounded-lg border border-border">
                      <span className="text-muted-foreground block font-medium">Passing Marks</span>
                      <span className="text-base font-bold text-foreground">
                        {sessionData.config?.minimum_passing_marks || 35}
                      </span>
                    </div>
                    <div className="bg-muted/40 p-2.5 rounded-lg border border-border">
                      <span className="text-muted-foreground block font-medium">Weightage</span>
                      <span className="text-base font-bold text-foreground">
                        {sessionData.config?.weightage || 100}%
                      </span>
                    </div>
                    <div className="bg-muted/40 p-2.5 rounded-lg border border-border">
                      <span className="text-muted-foreground block font-medium">Session Status</span>
                      <span className="text-xs font-bold uppercase text-primary">
                        {sessionData.status}
                      </span>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Summary Statistics Bar */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              <div className="bg-card border border-border rounded-xl p-3.5 text-center shadow-xs">
                <span className="text-xs text-muted-foreground font-medium">Total Students</span>
                <p className="text-2xl font-bold text-foreground mt-0.5">{stats.total}</p>
              </div>
              <div className="bg-emerald-500/10 border border-emerald-500/20 rounded-xl p-3.5 text-center shadow-xs">
                <span className="text-xs text-emerald-600 dark:text-emerald-400 font-medium">Present</span>
                <p className="text-2xl font-bold text-emerald-700 dark:text-emerald-300 mt-0.5">{stats.present}</p>
              </div>
              <div className="bg-rose-500/10 border border-rose-500/20 rounded-xl p-3.5 text-center shadow-xs">
                <span className="text-xs text-rose-600 dark:text-rose-400 font-medium">Absent</span>
                <p className="text-2xl font-bold text-rose-700 dark:text-rose-300 mt-0.5">{stats.absent}</p>
              </div>
              <div className="bg-blue-500/10 border border-blue-500/20 rounded-xl p-3.5 text-center shadow-xs">
                <span className="text-xs text-blue-600 dark:text-blue-400 font-medium">Exemptions</span>
                <p className="text-2xl font-bold text-blue-700 dark:text-blue-300 mt-0.5">{stats.exemptions}</p>
              </div>
              <div className="bg-purple-500/10 border border-purple-500/20 rounded-xl p-3.5 text-center shadow-xs">
                <span className="text-xs text-purple-600 dark:text-purple-400 font-medium">Passing</span>
                <p className="text-2xl font-bold text-purple-700 dark:text-purple-300 mt-0.5">{stats.pass}</p>
              </div>
            </div>

            {/* Student Marks Table */}
            <div className="bg-card border border-border rounded-xl overflow-hidden shadow-xs">
              <div className="p-3.5 border-b border-border flex items-center justify-between gap-3">
                <div className="relative w-72">
                  <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
                  <input
                    type="text"
                    placeholder="Search roll or student name..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full pl-8 pr-3 py-1.5 text-xs bg-background border border-border rounded-lg text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                  />
                </div>

                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => handleSaveMarks(true)}
                    loading={saving}
                    className="text-xs"
                  >
                    Save Draft
                  </Button>
                  <Button
                    size="sm"
                    onClick={() => handleSaveMarks(false)}
                    loading={saving}
                    className="text-xs bg-primary text-primary-foreground font-semibold"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 mr-1" />
                    Submit for Verification
                  </Button>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm border-collapse">
                  <thead>
                    <tr className="bg-muted/50 border-b border-border text-xs font-semibold text-muted-foreground uppercase">
                      <th className="py-3 px-4">Roll Number</th>
                      <th className="py-3 px-4">Student Name</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4">
                        Marks Obtained (Max: {sessionData?.config?.maximum_marks || 100})
                      </th>
                      <th className="py-3 px-4">Result Indicator</th>
                      <th className="py-3 px-4">Remarks</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {filteredStudents.map((student) => {
                      const max = sessionData?.config?.maximum_marks || 100;
                      const minPass = sessionData?.config?.minimum_passing_marks || 35;
                      const isPassing =
                        student.marks_status === 'present' && Number(student.marks_obtained) >= minPass;
                      const isExceeding =
                        student.marks_status === 'present' && Number(student.marks_obtained) > max;

                      return (
                        <tr key={student.student_id} className="hover:bg-muted/20 transition-colors">
                          <td className="py-3 px-4 font-mono font-bold text-xs text-foreground">
                            {student.roll_number}
                          </td>
                          <td className="py-3 px-4 font-medium text-foreground">{student.student_name}</td>
                          <td className="py-3 px-4">
                            <select
                              value={student.marks_status}
                              onChange={(e) => handleStatusChange(student.student_id, e.target.value)}
                              className="px-2 py-1 text-xs bg-background border border-border rounded text-foreground focus:outline-none"
                            >
                              <option value="present">Present</option>
                              <option value="absent">Absent</option>
                              <option value="medical_exemption">Medical Exemption</option>
                              <option value="official_exemption">Official Exemption</option>
                            </select>
                          </td>
                          <td className="py-3 px-4">
                            {student.marks_status === 'present' ? (
                              <input
                                type="number"
                                step={sessionData?.config?.allow_decimal ? '0.5' : '1'}
                                value={student.marks_obtained !== null ? student.marks_obtained : ''}
                                onChange={(e) => handleMarkChange(student.student_id, e.target.value)}
                                className={`w-28 px-2.5 py-1 text-xs font-mono font-bold bg-background border rounded text-foreground focus:outline-none ${
                                  isExceeding
                                    ? 'border-rose-500 bg-rose-500/10'
                                    : 'border-border focus:border-primary'
                                }`}
                              />
                            ) : (
                              <span className="text-xs font-semibold uppercase text-muted-foreground">
                                {student.marks_status.replace('_', ' ')}
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-4">
                            {student.marks_status === 'present' ? (
                              <span
                                className={`px-2 py-0.5 text-xs font-bold rounded ${
                                  isExceeding
                                    ? 'bg-rose-500 text-white'
                                    : isPassing
                                    ? 'bg-emerald-500/10 text-emerald-600'
                                    : 'bg-rose-500/10 text-rose-600'
                                }`}
                              >
                                {isExceeding ? 'Exceeds Max' : isPassing ? 'PASS' : 'FAIL'}
                              </span>
                            ) : (
                              <span className="text-xs text-muted-foreground">-</span>
                            )}
                          </td>
                          <td className="py-3 px-4">
                            <input
                              type="text"
                              placeholder="Optional feedback..."
                              value={student.remarks || ''}
                              onChange={(e) => handleRemarkChange(student.student_id, e.target.value)}
                              className="w-full px-2.5 py-1 text-xs bg-background border border-border rounded text-foreground placeholder:text-muted-foreground/60 focus:outline-none"
                            />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: VERIFICATION & APPROVAL WORKFLOW */}
        {activeTab === 'workflow' && (
          <div className="space-y-6">
            <div className="bg-card border border-border rounded-xl p-5 shadow-xs">
              <h4 className="font-bold text-base text-foreground mb-4">
                Academic Assessment Submissions & Multi-Stage Governance
              </h4>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm border-collapse">
                  <thead>
                    <tr className="bg-muted/40 border-b border-border text-xs font-semibold text-muted-foreground uppercase">
                      <th className="py-2.5 px-4">Scope</th>
                      <th className="py-2.5 px-4">Subject & Assessment</th>
                      <th className="py-2.5 px-4">Date</th>
                      <th className="py-2.5 px-4">Status</th>
                      <th className="py-2.5 px-4">Workflow Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {sessions.map((sess) => (
                      <tr key={sess.id} className="hover:bg-muted/20">
                        <td className="py-3 px-4">
                          <span className="font-bold text-foreground">
                            {sess.stream} {sess.academic_year}
                          </span>
                          <span className="block text-xs text-muted-foreground">Section {sess.section}</span>
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-semibold text-foreground">{sess.subject_name}</div>
                          <span className="text-xs text-muted-foreground">{sess.assessment_name}</span>
                        </td>
                        <td className="py-3 px-4 text-xs font-mono">{sess.assessment_date}</td>
                        <td className="py-3 px-4">
                          <span
                            className={`px-2.5 py-1 text-xs font-bold rounded-full uppercase ${
                              sess.status === 'published'
                                ? 'bg-emerald-500/10 text-emerald-600 border border-emerald-500/30'
                                : sess.status === 'approved'
                                ? 'bg-blue-500/10 text-blue-600 border border-blue-500/30'
                                : sess.status === 'verified'
                                ? 'bg-purple-500/10 text-purple-600 border border-purple-500/30'
                                : sess.status === 'submitted'
                                ? 'bg-amber-500/10 text-amber-600 border border-amber-500/30'
                                : 'bg-muted text-muted-foreground'
                            }`}
                          >
                            {sess.status}
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex flex-wrap gap-1.5">
                            {sess.status === 'draft' && (
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => handleWorkflowAction('submit', sess.id)}
                                className="text-xs text-amber-600 border-amber-500/30"
                              >
                                Submit
                              </Button>
                            )}
                            {sess.status === 'submitted' && (
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => handleWorkflowAction('verify', sess.id)}
                                className="text-xs text-purple-600 border-purple-500/30"
                              >
                                Verify
                              </Button>
                            )}
                            {sess.status === 'verified' && (
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => handleWorkflowAction('approve', sess.id)}
                                className="text-xs text-blue-600 border-blue-500/30"
                              >
                                Approve
                              </Button>
                            )}
                            {sess.status === 'approved' && (
                              <Button
                                size="sm"
                                onClick={() => handleWorkflowAction('publish', sess.id)}
                                className="text-xs bg-emerald-600 text-white shadow-xs hover:bg-emerald-700"
                              >
                                Publish & Lock
                              </Button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Marks Correction Inquiries Sub-Table */}
            <div className="bg-card border border-border rounded-xl p-5 shadow-xs">
              <h4 className="font-bold text-base text-foreground mb-4">Pending Marks Correction Inquiries</h4>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm border-collapse">
                  <thead>
                    <tr className="bg-muted/40 border-b border-border text-xs font-semibold text-muted-foreground uppercase">
                      <th className="py-2.5 px-4">Student</th>
                      <th className="py-2.5 px-4">Score Adjustment</th>
                      <th className="py-2.5 px-4">Reason</th>
                      <th className="py-2.5 px-4">Status</th>
                      <th className="py-2.5 px-4">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {corrections.map((corr) => (
                      <tr key={corr.id} className="hover:bg-muted/20">
                        <td className="py-3 px-4 font-medium text-foreground">
                          {corr.student_name} ({corr.roll_number})
                        </td>
                        <td className="py-3 px-4 text-xs">
                          <span className="line-through text-rose-500 font-bold">{corr.old_marks}</span>
                          <span className="mx-1 text-muted-foreground">→</span>
                          <span className="text-emerald-500 font-bold">{corr.requested_marks}</span>
                        </td>
                        <td className="py-3 px-4 text-xs text-muted-foreground max-w-xs truncate">{corr.reason}</td>
                        <td className="py-3 px-4">
                          <span
                            className={`px-2 py-0.5 text-xs font-bold rounded uppercase ${
                              corr.status === 'approved'
                                ? 'bg-emerald-500/10 text-emerald-600'
                                : 'bg-amber-500/10 text-amber-600'
                            }`}
                          >
                            {corr.status}
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          {corr.status === 'pending' && (
                            <div className="flex gap-1.5">
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => handleReviewCorrection(corr.id, 'approved')}
                                className="text-xs text-emerald-600 border-emerald-500/30"
                              >
                                Approve
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => handleReviewCorrection(corr.id, 'rejected')}
                                className="text-xs text-rose-600 border-rose-500/30"
                              >
                                Reject
                              </Button>
                            </div>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: STUDENT & PARENT RESULTS TRANSCRIPT */}
        {activeTab === 'student-results' && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-card border border-border rounded-xl p-4">
              <div>
                <span className="text-xs font-bold text-muted-foreground uppercase">Student Academic Transcript</span>
                <p className="text-sm font-semibold text-foreground">
                  Displays official published results, subject performance, and grades
                </p>
              </div>
              <select
                value={selectedStudentId}
                onChange={(e) => setSelectedStudentId(e.target.value)}
                className="px-3 py-1.5 text-sm bg-background border border-border rounded-lg text-foreground focus:ring-2 focus:ring-primary focus:outline-none"
              >
                {isStudentOrParent && authorizedWards.length > 0 ? (
                  authorizedWards.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.roll_number || w.admission_number || 'Student'} - {w.name || `${w.first_name || ''} ${w.last_name || ''}`.trim()}
                    </option>
                  ))
                ) : (
                  <>
                    <option value="stu-101">260101 - Aarav Sharma</option>
                    <option value="stu-102">260102 - Bhavna Reddy</option>
                    <option value="stu-103">260103 - Chaitanya Varma</option>
                    <option value="stu-104">260104 - Divya Nair</option>
                  </>
                )}
              </select>
            </div>

            {studentProfile && (
              <div className="space-y-6">
                {/* Transcript Header Card */}
                <div className="bg-card border border-border rounded-2xl p-6 shadow-xs">
                  <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 pb-6 border-b border-border">
                    <div>
                      <h3 className="text-xl font-bold text-foreground">{studentProfile.student.name}</h3>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        Roll: <span className="font-mono font-bold text-foreground">{studentProfile.student.roll_number}</span> • Stream: {studentProfile.student.stream} ({studentProfile.student.academic_year}, Section {studentProfile.student.section})
                      </p>
                    </div>

                    <div className="flex items-center gap-4">
                      <div className="text-right">
                        <span className="text-xs text-muted-foreground font-medium">Cumulative Percentage</span>
                        <div className="text-3xl font-extrabold text-foreground">
                          {studentProfile.summary.overallPercentage}%
                        </div>
                      </div>
                      <span className="px-3 py-1 text-sm font-extrabold rounded-xl bg-primary/10 text-primary border border-primary/20">
                        Grade {studentProfile.summary.overallGrade}
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-6 text-center">
                    <div className="p-3 bg-muted/30 rounded-xl">
                      <span className="text-xs text-muted-foreground">Total Maximum Marks</span>
                      <p className="text-xl font-bold text-foreground mt-0.5">{studentProfile.summary.totalMaximumMarks}</p>
                    </div>
                    <div className="p-3 bg-emerald-500/10 rounded-xl">
                      <span className="text-xs text-emerald-600">Total Marks Obtained</span>
                      <p className="text-xl font-bold text-emerald-700 dark:text-emerald-300 mt-0.5">{studentProfile.summary.totalMarksObtained}</p>
                    </div>
                    <div className="p-3 bg-blue-500/10 rounded-xl">
                      <span className="text-xs text-blue-600">Assessments Evaluated</span>
                      <p className="text-xl font-bold text-blue-700 dark:text-blue-300 mt-0.5">{studentProfile.summary.totalAssessments}</p>
                    </div>
                    <div className="p-3 bg-purple-500/10 rounded-xl">
                      <span className="text-xs text-purple-600">Result Standing</span>
                      <p className="text-xl font-bold text-purple-700 dark:text-purple-300 mt-0.5">{studentProfile.summary.resultStatus}</p>
                    </div>
                  </div>
                </div>

                {/* Published Assessments Breakdown */}
                <div className="bg-card border border-border rounded-xl p-5 shadow-xs">
                  <h4 className="font-bold text-base text-foreground mb-4">Published Subject Assessments</h4>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm border-collapse">
                      <thead>
                        <tr className="bg-muted/40 border-b border-border text-xs font-semibold text-muted-foreground uppercase">
                          <th className="py-2.5 px-4">Subject</th>
                          <th className="py-2.5 px-4">Assessment Name</th>
                          <th className="py-2.5 px-4">Max Marks</th>
                          <th className="py-2.5 px-4">Marks Obtained</th>
                          <th className="py-2.5 px-4">Percentage</th>
                          <th className="py-2.5 px-4">Grade</th>
                          <th className="py-2.5 px-4">Standing</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {studentProfile.assessments.map((a) => (
                          <tr key={a.mark_id} className="hover:bg-muted/20">
                            <td className="py-3 px-4 font-semibold text-foreground">{a.subject_name}</td>
                            <td className="py-3 px-4 text-muted-foreground text-xs">{a.assessment_name}</td>
                            <td className="py-3 px-4 text-muted-foreground">{a.maximum_marks}</td>
                            <td className="py-3 px-4 font-mono font-bold text-foreground">
                              {a.marks_status === 'present' ? a.marks_obtained : a.marks_status.replace('_', ' ')}
                            </td>
                            <td className="py-3 px-4 font-mono font-bold">{a.percentage}%</td>
                            <td className="py-3 px-4">
                              <span className="px-2 py-0.5 text-xs font-bold rounded bg-primary/10 text-primary">
                                {a.grade}
                              </span>
                            </td>
                            <td className="py-3 px-4">
                              <span
                                className={`px-2 py-0.5 text-xs font-bold rounded ${
                                  a.isPass ? 'bg-emerald-500/10 text-emerald-600' : 'bg-rose-500/10 text-rose-600'
                                }`}
                              >
                                {a.isPass ? 'PASS' : 'FAIL'}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 4: OFFICIAL REPORT CARD GENERATOR */}
        {activeTab === 'report-card' && (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <h4 className="font-bold text-lg text-foreground">Official Academic Progress Report Card</h4>
              <Button size="sm" onClick={() => window.print()} className="gap-1.5">
                <Printer className="w-4 h-4" />
                Print Official Transcript
              </Button>
            </div>

            {reportCard && (
              <div className="bg-card border-2 border-primary/20 rounded-2xl p-8 shadow-sm space-y-6 max-w-4xl mx-auto">
                {/* Institution Header */}
                <div className="text-center pb-6 border-b-2 border-border space-y-1">
                  <div className="flex items-center justify-center gap-2 mb-2">
                    <GraduationCap className="w-8 h-8 text-primary" />
                    <h2 className="text-2xl font-extrabold text-foreground tracking-tight">
                      {reportCard.institution.name}
                    </h2>
                  </div>
                  <p className="text-xs font-semibold text-muted-foreground uppercase tracking-widest">
                    {reportCard.institution.affiliation}
                  </p>
                  <p className="text-xs text-muted-foreground">{reportCard.institution.address}</p>
                  <div className="pt-2">
                    <span className="px-3 py-1 rounded bg-primary/10 text-primary text-xs font-bold uppercase tracking-wider">
                      {reportCard.report_title}
                    </span>
                  </div>
                </div>

                {/* Student Particulars Grid */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 p-4 bg-muted/20 rounded-xl text-xs">
                  <div>
                    <span className="text-muted-foreground block font-medium">Student Name:</span>
                    <strong className="text-foreground text-sm">{reportCard.student.name}</strong>
                  </div>
                  <div>
                    <span className="text-muted-foreground block font-medium">Roll Number:</span>
                    <strong className="text-foreground text-sm font-mono">{reportCard.student.roll_number}</strong>
                  </div>
                  <div>
                    <span className="text-muted-foreground block font-medium">Academic Program:</span>
                    <strong className="text-foreground text-sm">{reportCard.student.stream}</strong>
                  </div>
                  <div>
                    <span className="text-muted-foreground block font-medium">Cohort / Section:</span>
                    <strong className="text-foreground text-sm">{reportCard.student.academic_year} (Sec {reportCard.student.section})</strong>
                  </div>
                </div>

                {/* Subject Scores Table */}
                <div className="border border-border rounded-xl overflow-hidden">
                  <table className="w-full text-left text-sm border-collapse">
                    <thead>
                      <tr className="bg-muted/60 text-xs font-bold text-foreground uppercase border-b border-border">
                        <th className="py-2.5 px-4">Subject</th>
                        <th className="py-2.5 px-4">Max Marks</th>
                        <th className="py-2.5 px-4">Marks Obtained</th>
                        <th className="py-2.5 px-4">Percentage</th>
                        <th className="py-2.5 px-4">Grade</th>
                        <th className="py-2.5 px-4">Result</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {reportCard.subject_marks.map((sm, idx) => (
                        <tr key={idx} className="hover:bg-muted/10">
                          <td className="py-2.5 px-4 font-semibold text-foreground">{sm.subject_name}</td>
                          <td className="py-2.5 px-4 text-muted-foreground">{sm.maximum_marks}</td>
                          <td className="py-2.5 px-4 font-mono font-bold text-foreground">{sm.marks_obtained}</td>
                          <td className="py-2.5 px-4 font-mono">{sm.percentage}%</td>
                          <td className="py-2.5 px-4 font-bold text-primary">{sm.grade}</td>
                          <td className="py-2.5 px-4 font-semibold text-emerald-600">{sm.isPass ? 'PASSED' : 'FAILED'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Overall Summary Bar */}
                <div className="flex flex-col sm:flex-row items-center justify-between p-4 bg-primary/5 border border-primary/20 rounded-xl gap-3">
                  <div>
                    <span className="text-xs text-muted-foreground">Cumulative Grade Point Average</span>
                    <p className="text-2xl font-black text-foreground">
                      {reportCard.summary.overallPercentage}% (Grade {reportCard.summary.overallGrade})
                    </p>
                  </div>
                  <div className="text-right">
                    <span className="text-xs text-muted-foreground">Final Academic Standing</span>
                    <p className="text-lg font-bold text-emerald-600">{reportCard.summary.resultStatus}</p>
                  </div>
                </div>

                {/* Signatures */}
                <div className="grid grid-cols-3 gap-4 pt-10 text-center text-xs">
                  {reportCard.authorized_signatures.map((sig, i) => (
                    <div key={i} className="space-y-1">
                      <div className="border-b border-foreground/40 w-36 mx-auto mb-2"></div>
                      <p className="font-bold text-foreground">{sig.name}</p>
                      <p className="text-muted-foreground text-[11px]">{sig.designation}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 5: ACADEMIC PERFORMANCE ANALYTICS */}
        {activeTab === 'analytics' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
              <div className="bg-card border border-border rounded-xl p-4 shadow-xs">
                <span className="text-xs text-muted-foreground font-medium">Evaluated Students</span>
                <p className="text-3xl font-extrabold text-foreground mt-1">{analytics?.totalStudentsEvaluated || 0}</p>
              </div>
              <div className="bg-emerald-500/10 border border-emerald-500/20 rounded-xl p-4 shadow-xs">
                <span className="text-xs text-emerald-600 dark:text-emerald-400 font-medium">Overall Pass Rate</span>
                <p className="text-3xl font-extrabold text-emerald-700 dark:text-emerald-300 mt-1">{analytics?.passRate || 0}%</p>
              </div>
              <div className="bg-blue-500/10 border border-blue-500/20 rounded-xl p-4 shadow-xs">
                <span className="text-xs text-blue-600 dark:text-blue-400 font-medium">Highest Score</span>
                <p className="text-3xl font-extrabold text-blue-700 dark:text-blue-300 mt-1">{analytics?.highestScore || 0}</p>
              </div>
              <div className="bg-purple-500/10 border border-purple-500/20 rounded-xl p-4 shadow-xs">
                <span className="text-xs text-purple-600 dark:text-purple-400 font-medium">Cohort Average</span>
                <p className="text-3xl font-extrabold text-purple-700 dark:text-purple-300 mt-1">{analytics?.averageScore || 0}</p>
              </div>
            </div>
          </div>
        )}

        {/* TAB 6: EXCEL IMPORT / EXPORT */}
        {activeTab === 'excel' && (
          <div className="space-y-6">
            <div className="bg-card border border-border rounded-xl p-6 shadow-xs">
              <h4 className="font-bold text-lg text-foreground mb-2">Excel Marks Batch Import & Validation</h4>
              <p className="text-sm text-muted-foreground mb-6">
                Upload student assessment marks via spreadsheets. The system verifies roll numbers, validates maximum marks, flags duplicate records, and provides a preview before commit.
              </p>

              <div className="flex flex-wrap gap-4 mb-8">
                <Button variant="outline" onClick={() => toast.success('Template downloaded')}>
                  <Download className="w-4 h-4 mr-2" />
                  Download Assessment Template (.xlsx)
                </Button>
                <Button onClick={handleValidateExcel}>
                  <Upload className="w-4 h-4 mr-2" />
                  Run Simulated Excel Validation
                </Button>
              </div>

              {excelPreview && (
                <div className="border border-border rounded-xl p-5 bg-muted/20">
                  <div className="flex items-center justify-between mb-4">
                    <h5 className="font-bold text-sm text-foreground">Spreadsheet Audit Summary</h5>
                    <div className="flex gap-3 text-xs">
                      <span>Total Rows: <strong>{excelPreview.totalRows}</strong></span>
                      <span className="text-emerald-600">Valid: <strong>{excelPreview.validCount}</strong></span>
                      <span className="text-rose-600">Errors: <strong>{excelPreview.errorCount}</strong></span>
                    </div>
                  </div>

                  {excelPreview.errors.length > 0 && (
                    <div className="mb-4 p-3 bg-rose-500/10 border border-rose-500/20 rounded-lg text-xs text-rose-700 dark:text-rose-300">
                      <p className="font-bold mb-1">Errors Detected:</p>
                      <ul className="list-disc list-inside space-y-0.5">
                        {excelPreview.errors.map((err, i) => (
                          <li key={i}>
                            Row {err.row}: {err.error}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="bg-muted border-b border-border text-muted-foreground uppercase">
                          <th className="py-2 px-3">Roll</th>
                          <th className="py-2 px-3">Name</th>
                          <th className="py-2 px-3">Marks</th>
                          <th className="py-2 px-3">Status</th>
                          <th className="py-2 px-3">Remarks</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {excelPreview.validRecords.map((r, i) => (
                          <tr key={i} className="hover:bg-muted/30">
                            <td className="py-2 px-3 font-mono font-bold text-foreground">{r.roll_number}</td>
                            <td className="py-2 px-3 font-medium text-foreground">{r.name}</td>
                            <td className="py-2 px-3 font-mono font-bold text-emerald-600">{r.marks_obtained}</td>
                            <td className="py-2 px-3 uppercase">{r.marks_status}</td>
                            <td className="py-2 px-3 text-muted-foreground">{r.remarks || '-'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* MODAL: CONFIGURE ASSESSMENT */}
        <Modal
          isOpen={isConfigModalOpen}
          onClose={() => setIsConfigModalOpen(false)}
          title="Configure Assessment Pattern"
        >
          <form onSubmit={handleCreateConfig} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-muted-foreground uppercase mb-1">
                Assessment Name
              </label>
              <input
                type="text"
                placeholder="e.g. Unit Test 2, Midterm Theory, Lab Practical"
                value={newConfigForm.assessment_name}
                onChange={(e) => setNewConfigForm({ ...newConfigForm, assessment_name: e.target.value })}
                className="w-full px-3 py-2 text-sm bg-background border border-border rounded-lg text-foreground focus:outline-none"
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-muted-foreground uppercase mb-1">
                  Maximum Marks
                </label>
                <input
                  type="number"
                  value={newConfigForm.maximum_marks}
                  onChange={(e) => setNewConfigForm({ ...newConfigForm, maximum_marks: Number(e.target.value) })}
                  className="w-full px-3 py-2 text-sm bg-background border border-border rounded-lg text-foreground focus:outline-none"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-muted-foreground uppercase mb-1">
                  Passing Marks
                </label>
                <input
                  type="number"
                  value={newConfigForm.minimum_passing_marks}
                  onChange={(e) => setNewConfigForm({ ...newConfigForm, minimum_passing_marks: Number(e.target.value) })}
                  className="w-full px-3 py-2 text-sm bg-background border border-border rounded-lg text-foreground focus:outline-none"
                  required
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-4 border-t border-border">
              <Button type="button" variant="outline" onClick={() => setIsConfigModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit">Save Assessment Pattern</Button>
            </div>
          </form>
        </Modal>

        {/* MODAL: CORRECTION REQUEST */}
        <Modal
          isOpen={isCorrectionModalOpen}
          onClose={() => setIsCorrectionModalOpen(false)}
          title="File Marks Correction Inquiry"
        >
          <form onSubmit={handleCreateCorrection} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-muted-foreground uppercase mb-1">
                Select Student Record
              </label>
              <select
                value={correctionForm.student_marks_id}
                onChange={(e) => setCorrectionForm({ ...correctionForm, student_marks_id: e.target.value })}
                className="w-full px-3 py-2 text-sm bg-background border border-border rounded-lg text-foreground focus:outline-none"
                required
              >
                <option value="">-- Choose student mark entry --</option>
                {studentMarksState.map((s) => (
                  <option key={s.student_id} value={s.mark_id || s.student_id}>
                    {s.roll_number} - {s.student_name} (Current: {s.marks_obtained !== null ? s.marks_obtained : s.marks_status})
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-muted-foreground uppercase mb-1">
                  Requested Marks
                </label>
                <input
                  type="number"
                  step="0.5"
                  placeholder="New verified score"
                  value={correctionForm.requested_marks}
                  onChange={(e) => setCorrectionForm({ ...correctionForm, requested_marks: e.target.value })}
                  className="w-full px-3 py-2 text-sm bg-background border border-border rounded-lg text-foreground focus:outline-none"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-muted-foreground uppercase mb-1">
                  Status
                </label>
                <select
                  value={correctionForm.requested_status}
                  onChange={(e) => setCorrectionForm({ ...correctionForm, requested_status: e.target.value })}
                  className="w-full px-3 py-2 text-sm bg-background border border-border rounded-lg text-foreground focus:outline-none"
                >
                  <option value="present">Present</option>
                  <option value="medical_exemption">Medical Exemption</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-muted-foreground uppercase mb-1">
                Reason & Evaluator Note
              </label>
              <textarea
                rows={3}
                placeholder="Reason for re-evaluation adjustment..."
                value={correctionForm.reason}
                onChange={(e) => setCorrectionForm({ ...correctionForm, reason: e.target.value })}
                className="w-full px-3 py-2 text-sm bg-background border border-border rounded-lg text-foreground focus:outline-none"
                required
              />
            </div>

            <div className="flex justify-end gap-2 pt-4 border-t border-border">
              <Button type="button" variant="outline" onClick={() => setIsCorrectionModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit">Submit Correction</Button>
            </div>
          </form>
        </Modal>
      </div>
    </PageTransition>
  );
}
