import React, { useState, useEffect, useMemo } from 'react';
import {
  Calendar,
  FileCheck2,
  Users,
  MapPin,
  Clock,
  ShieldAlert,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Plus,
  QrCode,
  Search,
  Filter,
  Printer,
  Download,
  Eye,
  RefreshCw,
  Sparkles,
  Layers,
  ChevronRight,
  GraduationCap,
  Building,
  UserCheck,
  Check,
} from 'lucide-react';

import { PageTransition } from '../../components/common/PageTransition';
import { Button } from '../../components/ui/Button';
import { StatusBadge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import { useToast } from '../../hooks';
import apiClient from '../../api/client';

export default function ExaminationManagementPage({ portalMode = 'admin', defaultTab = 'exam-timetables' }) {
  const toast = useToast();
  const isStudentOrParent = portalMode === 'student' || portalMode === 'parent';
  const isFaculty = portalMode === 'faculty';

  // Navigation Tabs: 'exam-timetables' | 'hall-seating' | 'registration-eligibility' | 'hall-tickets' | 'invigilators' | 'exam-day-ops' | 'incidents'
  const [activeTab, setActiveTab] = useState(defaultTab === 'create' ? 'exam-timetables' : defaultTab);

  useEffect(() => {
    if (defaultTab === 'create') {
      setActiveTab('exam-timetables');
      setIsExamModalOpen(true);
    } else if (defaultTab) {
      setActiveTab(defaultTab);
    }
  }, [defaultTab]);

  // Core Data States
  const [examinations, setExaminations] = useState([]);
  const [selectedExamId, setSelectedExamId] = useState(1);
  const [examDetails, setExamDetails] = useState(null);
  const [dashboardStats, setDashboardStats] = useState(null);

  // Timetable & Subjects
  const [isSubjectModalOpen, setIsSubjectModalOpen] = useState(false);
  const [subjectForm, setSubjectForm] = useState({
    subject_id: 1,
    subject_name: 'Chemistry',
    stream: 'MPC',
    academic_year: '1st Year',
    section: 'A',
    exam_date: '2026-12-15',
    start_time: '09:00',
    end_time: '12:00',
    duration_minutes: 180,
    maximum_marks: 100,
    passing_marks: 35,
    examination_mode: 'theory',
  });
  const [scheduleAudit, setScheduleAudit] = useState(null);

  // Halls & Seating
  const [halls, setHalls] = useState([]);
  const [selectedSubjectExamId, setSelectedSubjectExamId] = useState(101);
  const [seatingPlan, setSeatingPlan] = useState([]);
  const [seatingMethod, setSeatingMethod] = useState('sequential');
  const [allocating, setAllocating] = useState(false);

  // Registration & Eligibility
  const [registrations, setRegistrations] = useState([]);

  // Hall Tickets & Verification
  const [selectedTicketStudentId, setSelectedTicketStudentId] = useState('stu-101');
  const [hallTicket, setHallTicket] = useState(null);
  const [verifyTokenInput, setVerifyTokenInput] = useState('');
  const [verificationResult, setVerificationResult] = useState(null);

  // Invigilators
  const [invigilatorDuties, setInvigilatorDuties] = useState([]);
  const [isInvigilatorModalOpen, setIsInvigilatorModalOpen] = useState(false);
  const [invigilatorForm, setInvigilatorForm] = useState({
    examination_subject_id: 101,
    faculty_id: 'fac-002',
    duty_role: 'hall_invigilator',
    reporting_time: '08:15',
  });

  // Exam Day Attendance
  const [examAttendance, setExamAttendance] = useState({});

  // Incidents
  const [incidents, setIncidents] = useState([]);
  const [isIncidentModalOpen, setIsIncidentModalOpen] = useState(false);
  const [incidentForm, setIncidentForm] = useState({
    examination_subject_id: 101,
    student_id: 'stu-105',
    incident_type: 'unauthorized_materials',
    description: '',
  });

  // Create Exam Modal
  const [isExamModalOpen, setIsExamModalOpen] = useState(false);
  const [newExamForm, setNewExamForm] = useState({
    name: 'Final Model Examination 2027',
    examination_type: 'model',
    branches: ['MPC', 'BiPC'],
    years: ['1st Year', '2nd Year'],
    start_date: '2027-02-01',
    end_date: '2027-02-10',
    instructions: 'Standard collegiate examination instructions apply.',
  });

  const [loading, setLoading] = useState(false);

  // 1. Initial Load of Dashboard & Exams
  useEffect(() => {
    fetchDashboardStats();
    fetchExaminations();
    fetchHalls();
  }, []);

  // 2. Fetch Selected Exam Details when changed
  useEffect(() => {
    if (selectedExamId) {
      fetchExamDetails(selectedExamId);
    }
  }, [selectedExamId]);

  // 3. Tab-specific data fetching
  useEffect(() => {
    if (activeTab === 'hall-seating' && selectedSubjectExamId) {
      fetchSeatingPlan(selectedSubjectExamId);
    } else if (activeTab === 'hall-tickets' && selectedTicketStudentId) {
      fetchStudentTicket(selectedExamId, selectedTicketStudentId);
    } else if (activeTab === 'invigilators') {
      fetchInvigilators();
    } else if (activeTab === 'incidents') {
      fetchIncidents();
    }
  }, [activeTab, selectedSubjectExamId, selectedExamId, selectedTicketStudentId]);

  const fetchDashboardStats = async () => {
    try {
      const res = await apiClient.get('/examinations/dashboard/stats');
      setDashboardStats(res.data?.data || res.data);
    } catch (err) {
      console.error(err);
    }
  };

  const fetchExaminations = async () => {
    setLoading(true);
    try {
      const res = await apiClient.get('/examinations');
      const list = res.data?.data || res.data || [];
      setExaminations(list);
      if (list.length > 0 && !selectedExamId) {
        setSelectedExamId(list[0].id);
      }
    } catch (err) {
      toast.error('Failed to load examinations');
    } finally {
      setLoading(false);
    }
  };

  const fetchExamDetails = async (examId) => {
    setLoading(true);
    try {
      const res = await apiClient.get(`/examinations/${examId}`);
      const data = res.data?.data || res.data;
      setExamDetails(data);
      if (data.subjects && data.subjects.length > 0) {
        setSelectedSubjectExamId(data.subjects[0].id);
      }
    } catch (err) {
      toast.error('Failed to load examination details');
    } finally {
      setLoading(false);
    }
  };

  const fetchHalls = async () => {
    try {
      const res = await apiClient.get('/examinations/halls/list');
      setHalls(res.data?.data || res.data || []);
    } catch (err) {
      console.error(err);
    }
  };

  const fetchSeatingPlan = async (subjExamId) => {
    setLoading(true);
    try {
      const res = await apiClient.get(`/examinations/subjects/${subjExamId}/seating`);
      setSeatingPlan(res.data?.data || res.data || []);
    } catch (err) {
      toast.error('Failed to load seating plan');
    } finally {
      setLoading(false);
    }
  };

  const fetchStudentTicket = async (examId, stuId) => {
    setLoading(true);
    try {
      const res = await apiClient.get(`/examinations/${examId}/students/${stuId}/hall-ticket`);
      setHallTicket(res.data?.data || res.data);
    } catch (err) {
      toast.error('Hall ticket unavailable: ' + (err.response?.data?.message || err.message));
      setHallTicket(null);
    } finally {
      setLoading(false);
    }
  };

  const fetchInvigilators = async () => {
    try {
      const res = await apiClient.get('/examinations/faculty/duties');
      setInvigilatorDuties(res.data?.data || res.data || []);
    } catch (err) {
      console.error(err);
    }
  };

  const fetchIncidents = async () => {
    try {
      const res = await apiClient.get('/examinations/incidents/list');
      setIncidents(res.data?.data || res.data || []);
    } catch (err) {
      console.error(err);
    }
  };

  // Schedule Validation
  const handleValidateSchedule = async () => {
    try {
      const res = await apiClient.get(`/examinations/${selectedExamId}/validate-schedule`);
      setScheduleAudit(res.data?.data || res.data);
      if (res.data?.data?.hasConflicts) {
        toast.warning('Schedule conflicts detected! Please review overlapping slots.');
      } else {
        toast.success('Clean schedule! No examination conflicts detected.');
      }
    } catch (err) {
      toast.error('Validation failed: ' + err.message);
    }
  };

  // Add Subject Exam Slot
  const handleAddSubject = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post(`/examinations/${selectedExamId}/subjects`, subjectForm);
      toast.success(`Scheduled ${subjectForm.subject_name} examination slot`);
      setIsSubjectModalOpen(false);
      fetchExamDetails(selectedExamId);
    } catch (err) {
      toast.error(err.response?.data?.message || err.message || 'Scheduling failed');
    }
  };

  // Automated Seating Plan Generator
  const handleGenerateSeating = async () => {
    setAllocating(true);
    try {
      const hallIds = halls.map((h) => h.id);
      const res = await apiClient.post(`/examinations/subjects/${selectedSubjectExamId}/allocate-halls`, {
        hallIds,
        method: seatingMethod,
      });
      toast.success(`Automated seating generated for ${res.data?.data?.allocatedStudents} students!`);
      fetchSeatingPlan(selectedSubjectExamId);
      fetchDashboardStats();
    } catch (err) {
      toast.error(err.response?.data?.message || err.message || 'Seating allocation failed');
    } finally {
      setAllocating(false);
    }
  };

  // Generate All Hall Tickets
  const handleGenerateAllTickets = async () => {
    try {
      const res = await apiClient.post(`/examinations/${selectedExamId}/hall-tickets/generate`);
      toast.success(`Generated official hall tickets for ${res.data?.data?.generatedCount} eligible candidates!`);
      fetchDashboardStats();
      fetchStudentTicket(selectedExamId, selectedTicketStudentId);
    } catch (err) {
      toast.error('Generation failed: ' + err.message);
    }
  };

  // Verify Hall Ticket Token
  const handleVerifyToken = async (e) => {
    e.preventDefault();
    if (!verifyTokenInput) return;
    try {
      const res = await apiClient.get(`/examinations/verify/${verifyTokenInput}`);
      setVerificationResult(res.data?.data || res.data);
    } catch (err) {
      toast.error('Token verification error');
    }
  };

  // Assign Invigilator
  const handleAssignInvigilator = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/examinations/invigilators', invigilatorForm);
      toast.success('Invigilator duty allocated successfully without conflicts');
      setIsInvigilatorModalOpen(false);
      fetchInvigilators();
      fetchDashboardStats();
    } catch (err) {
      toast.error(err.response?.data?.message || err.message || 'Allocation failed');
    }
  };

  // Report Malpractice Incident
  const handleReportIncident = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/examinations/incidents', incidentForm);
      toast.success('Incident logged for administrative adjudication');
      setIsIncidentModalOpen(false);
      fetchIncidents();
      fetchDashboardStats();
    } catch (err) {
      toast.error('Incident logging failed: ' + err.message);
    }
  };

  // Review Incident
  const handleReviewIncident = async (incId, status) => {
    try {
      await apiClient.patch(`/examinations/incidents/${incId}/review`, {
        status,
        resolution: `Adjudicated as ${status} by disciplinary board`,
      });
      toast.success(`Incident adjudicated: ${status}`);
      fetchIncidents();
      fetchDashboardStats();
    } catch (err) {
      toast.error('Adjudication update failed');
    }
  };

  return (
    <PageTransition>
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Module Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-slate-200">
          <div>
            <span className="text-[11px] font-semibold uppercase tracking-wider text-blue-600 block mb-1">
              {isStudentOrParent ? 'Examinations & Hall Tickets' : 'Academic Operations • Examinations'}
            </span>
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
              {isStudentOrParent ? 'Exam Schedule & Hall Tickets' : 'Examination Operations'}
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-1">
              {isStudentOrParent
                ? 'View upcoming examination schedules, room seating & downloadable digital hall tickets'
                : 'Examination scheduling, conflict auditing, hall allocation, seating plans & exam-day operations'}
            </p>
          </div>

          {!isStudentOrParent && !isFaculty && (
            <div className="flex flex-wrap items-center gap-2.5">
              <Button
                variant="outline"
                size="sm"
                onClick={handleValidateSchedule}
                className="gap-1.5"
              >
                <ShieldAlert className="w-4 h-4 text-primary" />
                Audit Schedule Conflicts
              </Button>
              <Button
                size="sm"
                onClick={handleGenerateAllTickets}
                className="gap-1.5 bg-primary text-primary-foreground font-semibold"
              >
                <QrCode className="w-4 h-4" />
                Generate Hall Tickets
              </Button>
            </div>
          )}
        </div>

        {/* Executive KPI Stats Banner (Admin / Faculty Only) */}
        {!isStudentOrParent && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <div className="bg-card border border-border rounded-xl p-3.5 text-center shadow-xs">
            <span className="text-xs text-muted-foreground font-medium">Total Examinations</span>
            <p className="text-2xl font-bold text-foreground mt-0.5">{dashboardStats?.totalExaminations || 2}</p>
          </div>
          <div className="bg-emerald-500/10 border border-emerald-500/20 rounded-xl p-3.5 text-center shadow-xs">
            <span className="text-xs text-emerald-600 dark:text-emerald-400 font-medium">Active Exams</span>
            <p className="text-2xl font-bold text-emerald-700 dark:text-emerald-300 mt-0.5">{dashboardStats?.activeExaminations || 1}</p>
          </div>
          <div className="bg-blue-500/10 border border-blue-500/20 rounded-xl p-3.5 text-center shadow-xs">
            <span className="text-xs text-blue-600 dark:text-blue-400 font-medium">Subject Slots</span>
            <p className="text-2xl font-bold text-blue-700 dark:text-blue-300 mt-0.5">{dashboardStats?.totalScheduledSlots || 3}</p>
          </div>
          <div className="bg-purple-500/10 border border-purple-500/20 rounded-xl p-3.5 text-center shadow-xs">
            <span className="text-xs text-purple-600 dark:text-purple-400 font-medium">Registered Candidates</span>
            <p className="text-2xl font-bold text-purple-700 dark:text-purple-300 mt-0.5">{dashboardStats?.registeredStudents || 8}</p>
          </div>
          <div className="bg-amber-500/10 border border-amber-500/20 rounded-xl p-3.5 text-center shadow-xs">
            <span className="text-xs text-amber-600 dark:text-amber-400 font-medium">Halls Available</span>
            <p className="text-2xl font-bold text-amber-700 dark:text-amber-300 mt-0.5">{dashboardStats?.totalHalls || 4}</p>
          </div>
          <div className="bg-rose-500/10 border border-rose-500/20 rounded-xl p-3.5 text-center shadow-xs">
            <span className="text-xs text-rose-600 dark:text-rose-400 font-medium">Open Incidents</span>
            <p className="text-2xl font-bold text-rose-700 dark:text-rose-300 mt-0.5">{dashboardStats?.openIncidents || 1}</p>
          </div>
        </div>
        )}

        {/* Global Examination Selector */}
        <div className="bg-card border border-border rounded-xl p-4 mb-6 shadow-xs flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="w-full md:w-1/2">
            <label className="block text-xs font-semibold text-muted-foreground uppercase mb-1">
              Active Examination Selection
            </label>
            <select
              value={selectedExamId}
              onChange={(e) => setSelectedExamId(Number(e.target.value))}
              className="w-full px-3.5 py-2 text-sm bg-background border border-border rounded-lg text-foreground focus:ring-2 focus:ring-primary focus:outline-none"
            >
              {examinations.map((exam) => (
                <option key={exam.id} value={exam.id}>
                  {exam.name} ({exam.academic_year_name}) • {exam.start_date} to {exam.end_date} [{exam.status.toUpperCase()}]
                </option>
              ))}
            </select>
          </div>

          {examDetails && (
            <div className="flex flex-wrap gap-2 text-xs">
              <span className="px-3 py-1.5 rounded-lg bg-muted text-foreground font-semibold">
                Branches: {examDetails.branches?.join(', ')}
              </span>
              <span className="px-3 py-1.5 rounded-lg bg-muted text-foreground font-semibold">
                Cohorts: {examDetails.years?.join(', ')}
              </span>
              <span className="px-3 py-1.5 rounded-lg bg-emerald-500/10 text-emerald-600 font-bold uppercase">
                {examDetails.status}
              </span>
            </div>
          )}
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap gap-2 border-b border-border pb-3">
          {[
            { id: 'exam-timetables', label: 'Examination Timetable', icon: Calendar },
            { id: 'hall-seating', label: 'Halls & Seating Plan', icon: Building },
            { id: 'hall-tickets', label: 'Official Hall Ticket', icon: QrCode },
            { id: 'invigilators', label: 'Invigilator Assignments', icon: UserCheck },
            { id: 'incidents', label: 'Malpractice & Incidents', icon: AlertTriangle },
          ]
            .filter((tab) => {
              if (isStudentOrParent) return ['exam-timetables', 'hall-tickets', 'hall-seating'].includes(tab.id);
              if (isFaculty) return ['exam-timetables', 'hall-seating', 'invigilators', 'incidents'].includes(tab.id);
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

        {/* TAB 1: EXAMINATION TIMETABLE */}
        {activeTab === 'exam-timetables' && (
          <div className="space-y-6">
            {scheduleAudit?.hasConflicts && (
              <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-700 dark:text-rose-300 text-xs">
                <p className="font-bold mb-1 flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4" />
                  Schedule Conflicts Detected:
                </p>
                <ul className="list-disc list-inside space-y-0.5">
                  {scheduleAudit.conflicts.map((c, i) => (
                    <li key={i}>{c.message}</li>
                  ))}
                </ul>
              </div>
            )}

            <div className="bg-card border border-border rounded-xl p-5 shadow-xs">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h4 className="font-bold text-base text-foreground">Scheduled Examination Subject Slots</h4>
                  <p className="text-xs text-muted-foreground">Subject timetable independent of regular college weekly slots</p>
                </div>
                <Button size="sm" onClick={() => setIsSubjectModalOpen(true)}>
                  <Plus className="w-4 h-4 mr-1" />
                  Schedule Subject Slot
                </Button>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm border-collapse">
                  <thead>
                    <tr className="bg-muted/40 border-b border-border text-xs font-semibold text-muted-foreground uppercase">
                      <th className="py-2.5 px-4">Subject</th>
                      <th className="py-2.5 px-4">Branch & Cohort</th>
                      <th className="py-2.5 px-4">Exam Date</th>
                      <th className="py-2.5 px-4">Timings</th>
                      <th className="py-2.5 px-4">Duration</th>
                      <th className="py-2.5 px-4">Max Marks</th>
                      <th className="py-2.5 px-4">Mode</th>
                      <th className="py-2.5 px-4">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {examDetails?.subjects?.map((sub) => (
                      <tr key={sub.id} className="hover:bg-muted/20">
                        <td className="py-3 px-4 font-bold text-foreground">{sub.subject_name}</td>
                        <td className="py-3 px-4 text-xs">
                          {sub.stream} ({sub.academic_year}, Sec {sub.section})
                        </td>
                        <td className="py-3 px-4 font-mono text-xs">{sub.exam_date}</td>
                        <td className="py-3 px-4 font-mono text-xs text-primary font-bold">
                          {sub.start_time} - {sub.end_time}
                        </td>
                        <td className="py-3 px-4 text-xs text-muted-foreground">{sub.duration_minutes} Mins</td>
                        <td className="py-3 px-4 text-xs font-bold">{sub.maximum_marks}</td>
                        <td className="py-3 px-4 uppercase text-xs font-semibold">{sub.examination_mode}</td>
                        <td className="py-3 px-4">
                          <span className="px-2 py-0.5 text-xs font-bold rounded bg-emerald-500/10 text-emerald-600">
                            {sub.status}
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

        {/* TAB 2: HALLS & SEATING PLAN */}
        {activeTab === 'hall-seating' && (
          <div className="space-y-6">
            {/* Subject Selector & Seating Config Bar */}
            <div className="bg-card border border-border rounded-xl p-5 shadow-xs flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
              <div className="w-full md:w-1/3">
                <label className="block text-xs font-semibold text-muted-foreground uppercase mb-1">
                  Subject Examination Slot
                </label>
                <select
                  value={selectedSubjectExamId}
                  onChange={(e) => setSelectedSubjectExamId(Number(e.target.value))}
                  className="w-full px-3 py-2 text-sm bg-background border border-border rounded-lg text-foreground focus:outline-none"
                >
                  {examDetails?.subjects?.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.subject_name} ({s.stream} {s.academic_year}) • {s.exam_date}
                    </option>
                  ))}
                </select>
              </div>

              <div className="w-full md:w-1/3">
                <label className="block text-xs font-semibold text-muted-foreground uppercase mb-1">
                  Seating Pattern
                </label>
                <select
                  value={seatingMethod}
                  onChange={(e) => setSeatingMethod(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-background border border-border rounded-lg text-foreground focus:outline-none"
                >
                  <option value="sequential">Sequential Roll Numbers</option>
                  <option value="alternating_branches">Alternating Branch Groups</option>
                  <option value="randomized">Randomized Anti-Collusion</option>
                </select>
              </div>

              <Button
                onClick={handleGenerateSeating}
                loading={allocating}
                className="w-full md:w-auto mt-2 md:mt-5 bg-primary text-primary-foreground font-semibold"
              >
                <Sparkles className="w-4 h-4 mr-2" />
                Generate Automated Seating
              </Button>
            </div>

            {/* Seating Plan Matrix */}
            <div className="bg-card border border-border rounded-xl p-5 shadow-xs">
              <div className="flex items-center justify-between mb-4">
                <h4 className="font-bold text-base text-foreground">Candidate Hall Seating Matrix</h4>
                <span className="text-xs text-muted-foreground">
                  Total Allocated: <strong>{seatingPlan.length}</strong> candidates
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm border-collapse">
                  <thead>
                    <tr className="bg-muted/40 border-b border-border text-xs font-semibold text-muted-foreground uppercase">
                      <th className="py-2.5 px-4">Hall & Room</th>
                      <th className="py-2.5 px-4">Row</th>
                      <th className="py-2.5 px-4">Seat</th>
                      <th className="py-2.5 px-4">Roll Number</th>
                      <th className="py-2.5 px-4">Student Name</th>
                      <th className="py-2.5 px-4">Stream</th>
                      <th className="py-2.5 px-4">Allocation Method</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {seatingPlan.map((seat) => (
                      <tr key={seat.id} className="hover:bg-muted/20">
                        <td className="py-3 px-4 font-semibold text-foreground">
                          {seat.hall_name} (Room {seat.room_number})
                        </td>
                        <td className="py-3 px-4 font-mono font-bold text-xs">Row {seat.row_number}</td>
                        <td className="py-3 px-4 font-mono font-bold text-xs text-primary">
                          Seat {seat.seat_number}
                        </td>
                        <td className="py-3 px-4 font-mono font-bold text-xs">{seat.roll_number}</td>
                        <td className="py-3 px-4 font-medium text-foreground">{seat.student_name}</td>
                        <td className="py-3 px-4 text-xs">{seat.stream}</td>
                        <td className="py-3 px-4 capitalize text-xs text-muted-foreground">
                          {seat.allocation_method.replace('_', ' ')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: OFFICIAL HALL TICKET */}
        {activeTab === 'hall-tickets' && (
          <div className="space-y-6">
            {/* Student Selector & Verification Tester */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="bg-card border border-border rounded-xl p-4 shadow-xs">
                <label className="block text-xs font-semibold text-muted-foreground uppercase mb-1">
                  Inspect Student Hall Ticket
                </label>
                <select
                  value={selectedTicketStudentId}
                  onChange={(e) => setSelectedTicketStudentId(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-background border border-border rounded-lg text-foreground focus:outline-none"
                >
                  <option value="stu-101">260101 - Aarav Sharma (MPC 1st Year)</option>
                  <option value="stu-102">260102 - Bhavna Reddy (MPC 1st Year)</option>
                  <option value="stu-103">260103 - Chaitanya Varma (MPC 1st Year)</option>
                  <option value="stu-104">260104 - Divya Nair (MPC 1st Year)</option>
                </select>
              </div>

              <div className="bg-card border border-border rounded-xl p-4 shadow-xs">
                <label className="block text-xs font-semibold text-muted-foreground uppercase mb-1">
                  Instant QR Verification Scanner Simulator
                </label>
                <form onSubmit={handleVerifyToken} className="flex gap-2">
                  <input
                    type="text"
                    placeholder="Enter QR token hash..."
                    value={verifyTokenInput}
                    onChange={(e) => setVerifyTokenInput(e.target.value)}
                    className="flex-1 px-3 py-1.5 text-xs bg-background border border-border rounded-lg text-foreground focus:outline-none"
                  />
                  <Button type="submit" size="sm" variant="outline">
                    Verify
                  </Button>
                </form>

                {verificationResult && (
                  <div className="mt-2 p-2 bg-emerald-500/10 border border-emerald-500/20 rounded text-xs text-emerald-700 dark:text-emerald-300">
                    ✓ Verified Candidate: <strong>{verificationResult.student_roll}</strong> ({verificationResult.examination_name})
                  </div>
                )}
              </div>
            </div>

            {/* Official Hall Ticket Document */}
            {hallTicket && (
              <div className="bg-card border-2 border-primary/20 rounded-2xl p-8 shadow-sm space-y-6 max-w-4xl mx-auto">
                <div className="text-center pb-6 border-b-2 border-border space-y-1">
                  <div className="flex items-center justify-center gap-2 mb-2">
                    <GraduationCap className="w-8 h-8 text-primary" />
                    <h2 className="text-2xl font-extrabold text-foreground tracking-tight">
                      {hallTicket.institution.name}
                    </h2>
                  </div>
                  <p className="text-xs font-semibold text-muted-foreground uppercase tracking-widest">
                    {hallTicket.institution.affiliation}
                  </p>
                  <div className="pt-2">
                    <span className="px-3 py-1 rounded bg-primary/10 text-primary text-xs font-bold uppercase tracking-wider">
                      OFFICIAL EXAMINATION HALL TICKET / ADMIT CARD
                    </span>
                  </div>
                </div>

                {/* Candidate Particulars & Verification QR */}
                <div className="flex flex-col sm:flex-row items-center justify-between gap-6 p-4 bg-muted/20 rounded-xl">
                  <div className="grid grid-cols-2 gap-4 text-xs flex-1">
                    <div>
                      <span className="text-muted-foreground block font-medium">Candidate Name:</span>
                      <strong className="text-foreground text-sm">{hallTicket.student.name}</strong>
                    </div>
                    <div>
                      <span className="text-muted-foreground block font-medium">Roll Number:</span>
                      <strong className="text-foreground text-sm font-mono">{hallTicket.student.roll_number}</strong>
                    </div>
                    <div>
                      <span className="text-muted-foreground block font-medium">Branch / Stream:</span>
                      <strong className="text-foreground text-sm">{hallTicket.student.stream}</strong>
                    </div>
                    <div>
                      <span className="text-muted-foreground block font-medium">Cohort / Section:</span>
                      <strong className="text-foreground text-sm">{hallTicket.student.academic_year} (Sec {hallTicket.student.section})</strong>
                    </div>
                  </div>

                  <div className="text-center p-3 bg-background border border-border rounded-xl">
                    <QrCode className="w-20 h-20 text-primary mx-auto" />
                    <span className="text-[10px] font-mono text-muted-foreground block mt-1">
                      {hallTicket.verification_token.substring(0, 16)}...
                    </span>
                  </div>
                </div>

                {/* Scheduled Subject Timetable & Seating Allocation */}
                <div className="border border-border rounded-xl overflow-hidden">
                  <table className="w-full text-left text-sm border-collapse">
                    <thead>
                      <tr className="bg-muted/60 text-xs font-bold text-foreground uppercase border-b border-border">
                        <th className="py-2.5 px-4">Subject</th>
                        <th className="py-2.5 px-4">Date</th>
                        <th className="py-2.5 px-4">Timings</th>
                        <th className="py-2.5 px-4">Allocated Hall</th>
                        <th className="py-2.5 px-4">Seat Allocation</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {hallTicket.schedule.map((slot, i) => (
                        <tr key={i} className="hover:bg-muted/10">
                          <td className="py-2.5 px-4 font-semibold text-foreground">{slot.subject_name}</td>
                          <td className="py-2.5 px-4 font-mono text-xs">{slot.exam_date}</td>
                          <td className="py-2.5 px-4 font-mono text-xs text-primary font-bold">{slot.timings}</td>
                          <td className="py-2.5 px-4 text-xs font-medium text-foreground">{slot.hall_name}</td>
                          <td className="py-2.5 px-4 font-mono text-xs font-bold text-emerald-600">{slot.seat_number}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Instructions & Signatures */}
                <div className="p-4 bg-muted/20 rounded-xl text-xs space-y-2">
                  <p className="font-bold text-foreground">Essential Examination Rules:</p>
                  <p className="text-muted-foreground leading-relaxed">{hallTicket.examination.instructions}</p>
                </div>

                <div className="flex items-center justify-between pt-8 border-t border-border text-center text-xs">
                  <div>
                    <div className="border-b border-foreground/40 w-36 mx-auto mb-1"></div>
                    <p className="font-bold text-foreground">{hallTicket.signatures.controller_of_examinations}</p>
                    <p className="text-muted-foreground text-[10px]">Controller of Examinations</p>
                  </div>
                  <div>
                    <div className="border-b border-foreground/40 w-36 mx-auto mb-1"></div>
                    <p className="font-bold text-foreground">{hallTicket.signatures.principal}</p>
                    <p className="text-muted-foreground text-[10px]">College Principal</p>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 4: INVIGILATOR ASSIGNMENTS */}
        {activeTab === 'invigilators' && (
          <div className="space-y-6">
            <div className="bg-card border border-border rounded-xl p-5 shadow-xs">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h4 className="font-bold text-base text-foreground">Faculty Invigilation Duty Allocations</h4>
                  <p className="text-xs text-muted-foreground">Automated conflict checking prevents double-booking faculty across overlapping examination slots</p>
                </div>
                <Button size="sm" onClick={() => setIsInvigilatorModalOpen(true)}>
                  <Plus className="w-4 h-4 mr-1" />
                  Assign Invigilator
                </Button>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm border-collapse">
                  <thead>
                    <tr className="bg-muted/40 border-b border-border text-xs font-semibold text-muted-foreground uppercase">
                      <th className="py-2.5 px-4">Faculty Member</th>
                      <th className="py-2.5 px-4">Subject & Session</th>
                      <th className="py-2.5 px-4">Assigned Hall</th>
                      <th className="py-2.5 px-4">Duty Role</th>
                      <th className="py-2.5 px-4">Reporting Time</th>
                      <th className="py-2.5 px-4">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {invigilatorDuties.map((duty) => (
                      <tr key={duty.id} className="hover:bg-muted/20">
                        <td className="py-3 px-4 font-bold text-foreground">{duty.faculty_name}</td>
                        <td className="py-3 px-4">
                          <div className="font-medium text-foreground">{duty.subject_name}</div>
                          <span className="text-xs text-muted-foreground">{duty.exam_date} ({duty.timings})</span>
                        </td>
                        <td className="py-3 px-4 font-medium text-foreground">
                          {duty.hall_name} (Room {duty.room_number})
                        </td>
                        <td className="py-3 px-4 capitalize text-xs font-semibold text-primary">
                          {duty.duty_role.replace('_', ' ')}
                        </td>
                        <td className="py-3 px-4 font-mono text-xs">{duty.reporting_time}</td>
                        <td className="py-3 px-4">
                          <span className="px-2 py-0.5 text-xs font-bold rounded bg-emerald-500/10 text-emerald-600">
                            {duty.assignment_status}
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

        {/* TAB 5: MALPRACTICE & INCIDENTS */}
        {activeTab === 'incidents' && (
          <div className="space-y-6">
            <div className="bg-card border border-border rounded-xl p-5 shadow-xs">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h4 className="font-bold text-base text-foreground">Examination Incident & Malpractice Register</h4>
                  <p className="text-xs text-muted-foreground">Formal incident tracking, evidence recording, and administrative adjudication</p>
                </div>
                <Button size="sm" variant="outline" onClick={() => setIsIncidentModalOpen(true)}>
                  <Plus className="w-4 h-4 mr-1" />
                  Log Incident
                </Button>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm border-collapse">
                  <thead>
                    <tr className="bg-muted/40 border-b border-border text-xs font-semibold text-muted-foreground uppercase">
                      <th className="py-2.5 px-4">Student</th>
                      <th className="py-2.5 px-4">Category</th>
                      <th className="py-2.5 px-4">Description</th>
                      <th className="py-2.5 px-4">Review Status</th>
                      <th className="py-2.5 px-4">Adjudication</th>
                      <th className="py-2.5 px-4">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {incidents.map((inc) => (
                      <tr key={inc.id} className="hover:bg-muted/20">
                        <td className="py-3 px-4 font-bold text-foreground">
                          {inc.student_name} ({inc.roll_number})
                        </td>
                        <td className="py-3 px-4 capitalize text-xs text-rose-600 font-semibold">
                          {inc.incident_type.replace('_', ' ')}
                        </td>
                        <td className="py-3 px-4 text-xs text-muted-foreground max-w-xs truncate">{inc.description}</td>
                        <td className="py-3 px-4">
                          <span className="px-2 py-0.5 text-xs font-bold rounded uppercase bg-amber-500/10 text-amber-600">
                            {inc.review_status}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-xs">{inc.resolution || 'Pending review'}</td>
                        <td className="py-3 px-4">
                          {inc.review_status === 'pending_review' && (
                            <div className="flex gap-1.5">
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => handleReviewIncident(inc.id, 'penalized')}
                                className="text-xs text-rose-600 border-rose-500/30"
                              >
                                Penalize
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => handleReviewIncident(inc.id, 'exonerated')}
                                className="text-xs text-emerald-600 border-emerald-500/30"
                              >
                                Exonerate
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

        {/* MODAL: SCHEDULE SUBJECT SLOT */}
        <Modal
          isOpen={isSubjectModalOpen}
          onClose={() => setIsSubjectModalOpen(false)}
          title="Schedule Subject Examination Slot"
        >
          <form onSubmit={handleAddSubject} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-muted-foreground uppercase mb-1">
                Subject Name
              </label>
              <input
                type="text"
                value={subjectForm.subject_name}
                onChange={(e) => setSubjectForm({ ...subjectForm, subject_name: e.target.value })}
                className="w-full px-3 py-2 text-sm bg-background border border-border rounded-lg text-foreground focus:outline-none"
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-muted-foreground uppercase mb-1">
                  Examination Date
                </label>
                <input
                  type="date"
                  value={subjectForm.exam_date}
                  onChange={(e) => setSubjectForm({ ...subjectForm, exam_date: e.target.value })}
                  className="w-full px-3 py-2 text-sm bg-background border border-border rounded-lg text-foreground focus:outline-none"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-muted-foreground uppercase mb-1">
                  Examination Mode
                </label>
                <select
                  value={subjectForm.examination_mode}
                  onChange={(e) => setSubjectForm({ ...subjectForm, examination_mode: e.target.value })}
                  className="w-full px-3 py-2 text-sm bg-background border border-border rounded-lg text-foreground focus:outline-none"
                >
                  <option value="theory">Theory Examination</option>
                  <option value="practical">Laboratory Practical</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-muted-foreground uppercase mb-1">
                  Start Time
                </label>
                <input
                  type="time"
                  value={subjectForm.start_time}
                  onChange={(e) => setSubjectForm({ ...subjectForm, start_time: e.target.value })}
                  className="w-full px-3 py-2 text-sm bg-background border border-border rounded-lg text-foreground focus:outline-none"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-muted-foreground uppercase mb-1">
                  End Time
                </label>
                <input
                  type="time"
                  value={subjectForm.end_time}
                  onChange={(e) => setSubjectForm({ ...subjectForm, end_time: e.target.value })}
                  className="w-full px-3 py-2 text-sm bg-background border border-border rounded-lg text-foreground focus:outline-none"
                  required
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-4 border-t border-border">
              <Button type="button" variant="outline" onClick={() => setIsSubjectModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit">Schedule Slot</Button>
            </div>
          </form>
        </Modal>

        {/* MODAL: ASSIGN INVIGILATOR */}
        <Modal
          isOpen={isInvigilatorModalOpen}
          onClose={() => setIsInvigilatorModalOpen(false)}
          title="Assign Faculty Invigilator"
        >
          <form onSubmit={handleAssignInvigilator} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-muted-foreground uppercase mb-1">
                Subject Examination Slot
              </label>
              <select
                value={invigilatorForm.examination_subject_id}
                onChange={(e) => setInvigilatorForm({ ...invigilatorForm, examination_subject_id: Number(e.target.value) })}
                className="w-full px-3 py-2 text-sm bg-background border border-border rounded-lg text-foreground focus:outline-none"
              >
                {examDetails?.subjects?.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.subject_name} ({s.exam_date} from {s.start_time} to {s.end_time})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-muted-foreground uppercase mb-1">
                Duty Role
              </label>
              <select
                value={invigilatorForm.duty_role}
                onChange={(e) => setInvigilatorForm({ ...invigilatorForm, duty_role: e.target.value })}
                className="w-full px-3 py-2 text-sm bg-background border border-border rounded-lg text-foreground focus:outline-none"
              >
                <option value="hall_invigilator">Hall Invigilator</option>
                <option value="assistant_invigilator">Assistant Invigilator</option>
                <option value="chief_superintendent">Chief Superintendent</option>
                <option value="practical_examiner">Practical Examiner</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-muted-foreground uppercase mb-1">
                Reporting Time
              </label>
              <input
                type="time"
                value={invigilatorForm.reporting_time}
                onChange={(e) => setInvigilatorForm({ ...invigilatorForm, reporting_time: e.target.value })}
                className="w-full px-3 py-2 text-sm bg-background border border-border rounded-lg text-foreground focus:outline-none"
                required
              />
            </div>

            <div className="flex justify-end gap-2 pt-4 border-t border-border">
              <Button type="button" variant="outline" onClick={() => setIsInvigilatorModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit">Allocate Invigilation Duty</Button>
            </div>
          </form>
        </Modal>

        {/* MODAL: REPORT INCIDENT */}
        <Modal
          isOpen={isIncidentModalOpen}
          onClose={() => setIsIncidentModalOpen(false)}
          title="Log Malpractice / Examination Incident"
        >
          <form onSubmit={handleReportIncident} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-muted-foreground uppercase mb-1">
                Incident Category
              </label>
              <select
                value={incidentForm.incident_type}
                onChange={(e) => setIncidentForm({ ...incidentForm, incident_type: e.target.value })}
                className="w-full px-3 py-2 text-sm bg-background border border-border rounded-lg text-foreground focus:outline-none"
              >
                <option value="unauthorized_materials">Unauthorized Materials / Notes</option>
                <option value="suspected_malpractice">Suspected Copying / Communication</option>
                <option value="misconduct">Candidate Misconduct / Disruption</option>
                <option value="identity_mismatch">Identity Card / Photo Mismatch</option>
                <option value="emergency">Medical Emergency / Evacuation</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-muted-foreground uppercase mb-1">
                Description & Circumstances
              </label>
              <textarea
                rows={3}
                placeholder="Describe the incident, confiscated materials, or hall disruption..."
                value={incidentForm.description}
                onChange={(e) => setIncidentForm({ ...incidentForm, description: e.target.value })}
                className="w-full px-3 py-2 text-sm bg-background border border-border rounded-lg text-foreground focus:outline-none"
                required
              />
            </div>

            <div className="flex justify-end gap-2 pt-4 border-t border-border">
              <Button type="button" variant="outline" onClick={() => setIsIncidentModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit">Log Incident</Button>
            </div>
          </form>
        </Modal>
      </div>
    </PageTransition>
  );
}
