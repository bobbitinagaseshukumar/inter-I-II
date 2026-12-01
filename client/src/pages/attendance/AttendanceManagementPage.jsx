import React, { useState, useEffect, useMemo } from 'react';
import {
  Calendar,
  CheckCircle2,
  XCircle,
  Clock,
  AlertTriangle,
  UserCheck,
  UserX,
  FileText,
  Filter,
  Search,
  Download,
  Upload,
  BarChart3,
  Users,
  ShieldAlert,
  ArrowRight,
  RefreshCw,
  Plus,
  Eye,
  Check,
  ChevronRight,
  FileCheck2,
} from 'lucide-react';

import { PageTransition } from '../../components/common/PageTransition';
import { Button } from '../../components/ui/Button';
import { Input, Select } from '../../components/ui/Input';
import { StatusBadge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import { useToast } from '../../hooks';
import apiClient from '../../api/client';

export default function AttendanceManagementPage({ defaultTab = 'faculty-entry', portalMode = 'admin' }) {
  const toast = useToast();
  const isStudentOrParent = portalMode === 'student' || portalMode === 'parent';
  const isFaculty = portalMode === 'faculty';

  // Navigation Tabs: 'faculty-entry' | 'daily-overview' | 'student-portal' | 'shortage' | 'leaves-corrections' | 'excel'
  const [activeTab, setActiveTab] = useState(defaultTab);
  const [authorizedWards, setAuthorizedWards] = useState([]);

  useEffect(() => {
    if (defaultTab) setActiveTab(defaultTab);
  }, [defaultTab]);

  // Scope state
  const [selectedStream, setSelectedStream] = useState('MPC');
  const [selectedYear, setSelectedYear] = useState('1st Year');
  const [selectedSection, setSelectedSection] = useState('A');
  const [selectedDate, setSelectedDate] = useState('2026-11-28');
  const [selectedPeriod, setSelectedPeriod] = useState(1);
  const [selectedSubject, setSelectedSubject] = useState('Mathematics 1A');

  // Data states
  const [students, setStudents] = useState([]);
  const [attendanceRecords, setAttendanceRecords] = useState({});
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Daily Overview State
  const [dailyOverview, setDailyOverview] = useState(null);

  // Student Profile State
  const [selectedStudentId, setSelectedStudentId] = useState('stu-101');
  const [studentProfile, setStudentProfile] = useState(null);

  // Shortage Report State
  const [shortageData, setShortageData] = useState(null);

  // Leaves & Corrections
  const [leaveRequests, setLeaveRequests] = useState([]);
  const [correctionRequests, setCorrectionRequests] = useState([]);
  const [isLeaveModalOpen, setIsLeaveModalOpen] = useState(false);
  const [isCorrectionModalOpen, setIsCorrectionModalOpen] = useState(false);

  // Leave Form
  const [leaveForm, setLeaveForm] = useState({
    student_id: 'stu-101',
    leave_type: 'medical',
    start_date: '2026-11-30',
    end_date: '2026-12-01',
    reason: 'Fever and medical rest',
    description: 'Physician advised 2 days recuperation',
    emergency_contact: '+91 98765 43210',
  });

  // Correction Form
  const [correctionForm, setCorrectionForm] = useState({
    session_id: 'ses-1001',
    student_id: 'stu-105',
    requested_status: 'present',
    reason: 'Was present in class, roll call inadvertently missed',
  });

  // Search & Filter
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  // Excel simulation state
  const [excelPreview, setExcelPreview] = useState(null);

  // Load Enrolled Students for Faculty/Admin OR authorized wards for Student/Parent
  useEffect(() => {
    if (isStudentOrParent) {
      apiClient
        .get('/fees/my-students')
        .then((res) => {
          const list = res?.data?.students || [];
          setAuthorizedWards(list);
          if (list.length > 0) {
            setSelectedStudentId(list[0].id);
          }
        })
        .catch(() => {});
    } else {
      fetchEnrolledStudents();
    }
  }, [isStudentOrParent, selectedStream, selectedYear, selectedSection]);

  // Load Daily Overview when tab changes
  useEffect(() => {
    if (activeTab === 'daily-overview') {
      fetchDailyOverview();
    } else if (activeTab === 'student-portal') {
      fetchStudentProfile(selectedStudentId);
    } else if (activeTab === 'shortage') {
      fetchShortageReport();
    } else if (activeTab === 'leaves-corrections') {
      fetchLeavesAndCorrections();
    }
  }, [activeTab, selectedStream, selectedYear, selectedSection, selectedDate, selectedStudentId]);

  const fetchEnrolledStudents = async () => {
    setLoading(true);
    try {
      const res = await apiClient.get('/attendance/students/enrolled', {
        params: { stream: selectedStream, academic_year: selectedYear, section: selectedSection },
      });
      const list = res.data?.data || res.data || [];
      setStudents(list);

      // Initialize default attendance records as 'present'
      const initialMap = {};
      list.forEach((s) => {
        initialMap[s.id] = {
          status: 'present',
          arrival_time: '09:00',
          remarks: '',
        };
      });
      setAttendanceRecords(initialMap);
    } catch (err) {
      toast.error('Failed to load students roster: ' + (err.message || 'Error'));
    } finally {
      setLoading(false);
    }
  };

  const fetchDailyOverview = async () => {
    setLoading(true);
    try {
      const res = await apiClient.get('/attendance/daily-overview', {
        params: {
          date: selectedDate,
          stream: selectedStream,
          academic_year: selectedYear,
          section: selectedSection,
        },
      });
      setDailyOverview(res.data?.data || res.data);
    } catch (err) {
      toast.error('Failed to load daily overview');
    } finally {
      setLoading(false);
    }
  };

  const fetchStudentProfile = async (stuId) => {
    setLoading(true);
    try {
      const res = await apiClient.get(`/attendance/student/${stuId}`);
      setStudentProfile(res.data?.data || res.data);
    } catch (err) {
      toast.error('Failed to load student attendance profile');
    } finally {
      setLoading(false);
    }
  };

  const fetchShortageReport = async () => {
    setLoading(true);
    try {
      const res = await apiClient.get('/attendance/reports/shortage', {
        params: { stream: selectedStream, academic_year: selectedYear, section: selectedSection },
      });
      setShortageData(res.data?.data || res.data);
    } catch (err) {
      toast.error('Failed to load shortage report');
    } finally {
      setLoading(false);
    }
  };

  const fetchLeavesAndCorrections = async () => {
    setLoading(true);
    try {
      const [leavesRes, corrRes] = await Promise.all([
        apiClient.get('/attendance/leaves'),
        apiClient.get('/attendance/corrections'),
      ]);
      setLeaveRequests(leavesRes.data?.data || leavesRes.data || []);
      setCorrectionRequests(corrRes.data?.data || corrRes.data || []);
    } catch (err) {
      toast.error('Failed to load workflow items');
    } finally {
      setLoading(false);
    }
  };

  // Status updates in Faculty Entry
  const handleStatusChange = (studentId, status) => {
    setAttendanceRecords((prev) => ({
      ...prev,
      [studentId]: {
        ...prev[studentId],
        status,
        arrival_time: status === 'late' ? '09:15' : status === 'present' ? '09:00' : null,
      },
    }));
  };

  const handleRemarkChange = (studentId, remarks) => {
    setAttendanceRecords((prev) => ({
      ...prev,
      [studentId]: {
        ...prev[studentId],
        remarks,
      },
    }));
  };

  const handleBulkAction = (bulkStatus) => {
    setAttendanceRecords((prev) => {
      const next = { ...prev };
      Object.keys(next).forEach((id) => {
        next[id] = {
          ...next[id],
          status: bulkStatus,
          arrival_time: bulkStatus === 'present' ? '09:00' : null,
        };
      });
      return next;
    });
    toast.success(`Marked all students as '${bulkStatus.toUpperCase()}'`);
  };

  // Submit Session Attendance
  const handleSubmitAttendance = async () => {
    setSubmitting(true);
    try {
      const studentRecords = Object.entries(attendanceRecords).map(([studentId, data]) => ({
        student_id: studentId,
        status: data.status,
        arrival_time: data.arrival_time,
        remarks: data.remarks,
      }));

      const payload = {
        sessionData: {
          stream: selectedStream,
          academic_year: selectedYear,
          section: selectedSection,
          subject_name: selectedSubject,
          session_date: selectedDate,
          session_period: Number(selectedPeriod),
          start_time: '09:00',
          end_time: '09:50',
          session_type: 'regular',
          notes: 'Regular scheduled class lecture',
        },
        studentRecords,
      };

      await apiClient.post('/attendance/sessions', payload);
      toast.success(`Attendance successfully recorded and committed for Period ${selectedPeriod}!`);
    } catch (err) {
      toast.error('Submission failed: ' + (err.message || 'Server error'));
    } finally {
      setSubmitting(false);
    }
  };

  // Leave Review Action
  const handleReviewLeave = async (leaveId, status) => {
    try {
      await apiClient.patch(`/attendance/leaves/${leaveId}/review`, {
        status,
        reviewRemarks: `Reviewed and ${status} by administrator`,
      });
      toast.success(`Leave request marked as ${status}`);
      fetchLeavesAndCorrections();
    } catch (err) {
      toast.error('Failed to review leave: ' + err.message);
    }
  };

  // Correction Review Action
  const handleReviewCorrection = async (corrId, status) => {
    try {
      await apiClient.patch(`/attendance/corrections/${corrId}/review`, {
        status,
        reviewRemarks: `Review complete: ${status}`,
      });
      toast.success(`Correction request marked as ${status}`);
      fetchLeavesAndCorrections();
    } catch (err) {
      toast.error('Failed to review correction: ' + err.message);
    }
  };

  // Submit Leave Form
  const handleCreateLeave = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/attendance/leaves', leaveForm);
      toast.success('Leave request submitted successfully');
      setIsLeaveModalOpen(false);
      fetchLeavesAndCorrections();
    } catch (err) {
      toast.error(err.response?.data?.message || err.message || 'Submission failed');
    }
  };

  // Submit Correction Form
  const handleCreateCorrection = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/attendance/corrections', correctionForm);
      toast.success('Correction request filed successfully');
      setIsCorrectionModalOpen(false);
      fetchLeavesAndCorrections();
    } catch (err) {
      toast.error(err.response?.data?.message || err.message || 'Submission failed');
    }
  };

  // Simulate Excel Validation
  const handleValidateExcel = async () => {
    const mockRows = [
      { 'Roll Number': '260101', 'Student Name': 'Aarav Sharma', 'Attendance Status': 'Present', 'Arrival Time': '09:00', Remarks: '' },
      { 'Roll Number': '260102', 'Student Name': 'Bhavna Reddy', 'Attendance Status': 'Absent', 'Arrival Time': '', Remarks: 'Medical' },
      { 'Roll Number': '260103', 'Student Name': 'Chaitanya Varma', 'Attendance Status': 'Late', 'Arrival Time': '09:18', Remarks: 'Traffic' },
      { 'Roll Number': '999999', 'Student Name': 'Non-Existent Student', 'Attendance Status': 'Present', 'Arrival Time': '09:00', Remarks: 'Invalid' },
    ];

    try {
      const res = await apiClient.post('/attendance/excel/validate', { rows: mockRows });
      setExcelPreview(res.data?.data || res.data);
      toast.info('Excel import preview generated with row validation');
    } catch (err) {
      toast.error('Excel validation failed');
    }
  };

  // Live Summary Calculation for Faculty Entry
  const summaryStats = useMemo(() => {
    const counts = { present: 0, absent: 0, late: 0, on_leave: 0, od: 0, half_day: 0 };
    Object.values(attendanceRecords).forEach((rec) => {
      counts[rec.status] = (counts[rec.status] || 0) + 1;
    });
    return {
      total: students.length,
      ...counts,
    };
  }, [attendanceRecords, students]);

  // Filtered students for faculty entry
  const filteredStudents = useMemo(() => {
    return students.filter((s) => {
      const matchesSearch =
        s.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        s.roll_number.includes(searchQuery);
      const record = attendanceRecords[s.id] || {};
      const matchesStatus = statusFilter === 'all' || record.status === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [students, searchQuery, statusFilter, attendanceRecords]);

  return (
    <PageTransition>
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Module Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-slate-200">
          <div>
            <span className="text-[11px] font-semibold uppercase tracking-wider text-blue-600 block mb-1">
              {isStudentOrParent
                ? portalMode === 'parent'
                  ? 'Parent Monitoring • Attendance'
                  : 'Student Digital Campus • Attendance'
                : 'Academic Operations • Attendance'}
            </span>
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
              {isStudentOrParent
                ? portalMode === 'parent'
                  ? 'Ward Attendance & Presence Record'
                  : 'My Attendance & Leave History'
                : 'Attendance Management'}
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-1">
              {isStudentOrParent
                ? 'Subject-wise presence breakdown, eligible sessions & approved leave records'
                : 'Real-time faculty entry, period-wise tracking, shortage monitoring, leave & correction workflows'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsLeaveModalOpen(true)}
              className="gap-1.5"
            >
              <FileCheck2 className="w-4 h-4 text-primary" />
              Apply Leave
            </Button>
            {!isStudentOrParent && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setIsCorrectionModalOpen(true)}
                className="gap-1.5"
              >
                <RefreshCw className="w-4 h-4 text-warning" />
                Request Correction
              </Button>
            )}
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap gap-2 border-b border-border pb-3">
          {[
            { id: 'faculty-entry', label: 'Faculty Attendance Entry', icon: UserCheck },
            { id: 'daily-overview', label: 'Daily & Period Overview', icon: Calendar },
            { id: 'student-portal', label: isStudentOrParent ? 'Attendance Overview' : 'Student & Parent Profile', icon: Eye },
            { id: 'shortage', label: 'Shortage Monitoring', icon: ShieldAlert },
            { id: 'leaves-corrections', label: 'Leaves & Corrections', icon: FileText },
            { id: 'excel', label: 'Excel Import / Export', icon: Upload },
          ]
            .filter((tab) => {
              if (isStudentOrParent) return ['student-portal', 'leaves-corrections'].includes(tab.id);
              if (isFaculty) return ['faculty-entry', 'daily-overview', 'student-portal', 'leaves-corrections'].includes(tab.id);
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

        {/* Global Scope Filters (Faculty / Admin Only) */}
        {!isStudentOrParent && (
        <div className="bg-card border border-border rounded-xl p-4 shadow-sm">
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-3">
            <div>
              <label className="block text-xs font-semibold text-muted-foreground uppercase mb-1">
                Stream / Branch
              </label>
              <select
                value={selectedStream}
                onChange={(e) => setSelectedStream(e.target.value)}
                className="w-full px-3 py-1.5 text-sm bg-background border border-border rounded-lg text-foreground focus:ring-2 focus:ring-primary focus:outline-none"
              >
                <option value="MPC">MPC (Maths, Physics, Chem)</option>
                <option value="BiPC">BiPC (Biology, Physics, Chem)</option>
                <option value="CEC">CEC (Commerce, Econ, Civics)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-muted-foreground uppercase mb-1">
                Academic Year
              </label>
              <select
                value={selectedYear}
                onChange={(e) => setSelectedYear(e.target.value)}
                className="w-full px-3 py-1.5 text-sm bg-background border border-border rounded-lg text-foreground focus:ring-2 focus:ring-primary focus:outline-none"
              >
                <option value="1st Year">1st Year Intermediate</option>
                <option value="2nd Year">2nd Year Intermediate</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-muted-foreground uppercase mb-1">
                Section
              </label>
              <select
                value={selectedSection}
                onChange={(e) => setSelectedSection(e.target.value)}
                className="w-full px-3 py-1.5 text-sm bg-background border border-border rounded-lg text-foreground focus:ring-2 focus:ring-primary focus:outline-none"
              >
                <option value="A">Section A</option>
                <option value="B">Section B</option>
                <option value="C">Section C</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-muted-foreground uppercase mb-1">
                Date
              </label>
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="w-full px-3 py-1.5 text-sm bg-background border border-border rounded-lg text-foreground focus:ring-2 focus:ring-primary focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-muted-foreground uppercase mb-1">
                Period Slot
              </label>
              <select
                value={selectedPeriod}
                onChange={(e) => setSelectedPeriod(Number(e.target.value))}
                className="w-full px-3 py-1.5 text-sm bg-background border border-border rounded-lg text-foreground focus:ring-2 focus:ring-primary focus:outline-none"
              >
                <option value={1}>Period 1 (09:00 - 09:50)</option>
                <option value={2}>Period 2 (09:50 - 10:40)</option>
                <option value={3}>Period 3 (11:00 - 11:50)</option>
                <option value={4}>Period 4 (11:50 - 12:40)</option>
                <option value={5}>Period 5 (01:30 - 02:20)</option>
                <option value={6}>Period 6 (02:20 - 03:10)</option>
                <option value={7}>Period 7 (03:10 - 04:00)</option>
              </select>
            </div>
          </div>
        </div>
        )}

        {/* TAB 1: FACULTY ATTENDANCE ENTRY */}
        {activeTab === 'faculty-entry' && (
          <div className="space-y-6">
            {/* Summary Statistics Card */}
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3">
              <div className="bg-card border border-border rounded-xl p-3.5 text-center shadow-xs">
                <span className="text-xs text-muted-foreground font-medium">Total Enrolled</span>
                <p className="text-2xl font-bold text-foreground mt-0.5">{summaryStats.total}</p>
              </div>
              <div className="bg-emerald-500/10 border border-emerald-500/20 rounded-xl p-3.5 text-center shadow-xs">
                <span className="text-xs text-emerald-600 dark:text-emerald-400 font-medium">Present</span>
                <p className="text-2xl font-bold text-emerald-700 dark:text-emerald-300 mt-0.5">
                  {summaryStats.present}
                </p>
              </div>
              <div className="bg-rose-500/10 border border-rose-500/20 rounded-xl p-3.5 text-center shadow-xs">
                <span className="text-xs text-rose-600 dark:text-rose-400 font-medium">Absent</span>
                <p className="text-2xl font-bold text-rose-700 dark:text-rose-300 mt-0.5">
                  {summaryStats.absent}
                </p>
              </div>
              <div className="bg-amber-500/10 border border-amber-500/20 rounded-xl p-3.5 text-center shadow-xs">
                <span className="text-xs text-amber-600 dark:text-amber-400 font-medium">Late</span>
                <p className="text-2xl font-bold text-amber-700 dark:text-amber-300 mt-0.5">
                  {summaryStats.late}
                </p>
              </div>
              <div className="bg-blue-500/10 border border-blue-500/20 rounded-xl p-3.5 text-center shadow-xs">
                <span className="text-xs text-blue-600 dark:text-blue-400 font-medium">On Leave</span>
                <p className="text-2xl font-bold text-blue-700 dark:text-blue-300 mt-0.5">
                  {summaryStats.on_leave}
                </p>
              </div>
              <div className="bg-purple-500/10 border border-purple-500/20 rounded-xl p-3.5 text-center shadow-xs">
                <span className="text-xs text-purple-600 dark:text-purple-400 font-medium">OD / Duty</span>
                <p className="text-2xl font-bold text-purple-700 dark:text-purple-300 mt-0.5">
                  {summaryStats.od}
                </p>
              </div>
            </div>

            {/* Quick Actions & Filters Bar */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-card border border-border rounded-xl p-3.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold text-muted-foreground mr-1">Bulk Actions:</span>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => handleBulkAction('present')}
                  className="text-xs border-emerald-500/30 hover:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                >
                  <Check className="w-3.5 h-3.5 mr-1" />
                  Mark All Present
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => handleBulkAction('absent')}
                  className="text-xs border-rose-500/30 hover:bg-rose-500/10 text-rose-600 dark:text-rose-400"
                >
                  <XCircle className="w-3.5 h-3.5 mr-1" />
                  Mark All Absent
                </Button>
              </div>

              <div className="flex items-center gap-2">
                <div className="relative flex-1 sm:w-48">
                  <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
                  <input
                    type="text"
                    placeholder="Search roll or name..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full pl-8 pr-3 py-1.5 text-xs bg-background border border-border rounded-lg text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                  />
                </div>

                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="px-2.5 py-1.5 text-xs bg-background border border-border rounded-lg text-foreground focus:outline-none"
                >
                  <option value="all">Filter: All</option>
                  <option value="present">Present Only</option>
                  <option value="absent">Absent Only</option>
                  <option value="late">Late Only</option>
                  <option value="on_leave">On Leave Only</option>
                </select>
              </div>
            </div>

            {/* Attendance Table */}
            <div className="bg-card border border-border rounded-xl overflow-hidden shadow-xs">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm border-collapse">
                  <thead>
                    <tr className="bg-muted/50 border-b border-border text-xs font-semibold text-muted-foreground uppercase">
                      <th className="py-3 px-4">Roll Number</th>
                      <th className="py-3 px-4">Student Name</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4">Arrival Time</th>
                      <th className="py-3 px-4">Remarks</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {filteredStudents.map((student) => {
                      const record = attendanceRecords[student.id] || { status: 'present', arrival_time: '09:00', remarks: '' };
                      return (
                        <tr key={student.id} className="hover:bg-muted/30 transition-colors">
                          <td className="py-3 px-4 font-mono text-xs font-bold text-foreground">
                            {student.roll_number}
                          </td>
                          <td className="py-3 px-4">
                            <div className="font-medium text-foreground">{student.name}</div>
                            <span className="text-xs text-muted-foreground">
                              {student.stream} • Section {student.section}
                            </span>
                          </td>
                          <td className="py-3 px-4">
                            <div className="flex flex-wrap gap-1.5">
                              {[
                                { key: 'present', label: 'Present', color: 'emerald' },
                                { key: 'absent', label: 'Absent', color: 'rose' },
                                { key: 'late', label: 'Late', color: 'amber' },
                                { key: 'on_leave', label: 'Leave', color: 'blue' },
                                { key: 'od', label: 'OD', color: 'purple' },
                              ].map((opt) => {
                                const isSelected = record.status === opt.key;
                                return (
                                  <button
                                    key={opt.key}
                                    type="button"
                                    onClick={() => handleStatusChange(student.id, opt.key)}
                                    className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-all ${
                                      isSelected
                                        ? opt.key === 'present'
                                          ? 'bg-emerald-600 text-white shadow-xs'
                                          : opt.key === 'absent'
                                          ? 'bg-rose-600 text-white shadow-xs'
                                          : opt.key === 'late'
                                          ? 'bg-amber-600 text-white shadow-xs'
                                          : opt.key === 'on_leave'
                                          ? 'bg-blue-600 text-white shadow-xs'
                                          : 'bg-purple-600 text-white shadow-xs'
                                        : 'bg-muted text-muted-foreground hover:bg-muted/80'
                                    }`}
                                  >
                                    {opt.label}
                                  </button>
                                );
                              })}
                            </div>
                          </td>
                          <td className="py-3 px-4">
                            {record.status === 'late' ? (
                              <input
                                type="time"
                                value={record.arrival_time || '09:15'}
                                onChange={(e) =>
                                  setAttendanceRecords((prev) => ({
                                    ...prev,
                                    [student.id]: { ...prev[student.id], arrival_time: e.target.value },
                                  }))
                                }
                                className="px-2 py-1 text-xs bg-background border border-amber-500/40 rounded text-foreground focus:outline-none"
                              />
                            ) : (
                              <span className="text-xs text-muted-foreground">-</span>
                            )}
                          </td>
                          <td className="py-3 px-4">
                            <input
                              type="text"
                              placeholder="Add remark..."
                              value={record.remarks || ''}
                              onChange={(e) => handleRemarkChange(student.id, e.target.value)}
                              className="w-full px-2.5 py-1 text-xs bg-background border border-border rounded text-foreground placeholder:text-muted-foreground/60 focus:outline-none focus:ring-1 focus:ring-primary"
                            />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Table Footer / Submit Section */}
              <div className="bg-muted/20 border-t border-border p-4 flex flex-col sm:flex-row items-center justify-between gap-3">
                <div className="text-xs text-muted-foreground">
                  Displaying {filteredStudents.length} of {students.length} students enrolled in {selectedStream} {selectedYear} Section {selectedSection}
                </div>
                <Button
                  onClick={handleSubmitAttendance}
                  loading={submitting}
                  className="w-full sm:w-auto px-6 py-2.5 bg-primary text-primary-foreground font-semibold rounded-lg shadow-sm hover:opacity-95"
                >
                  <CheckCircle2 className="w-4 h-4 mr-2" />
                  Submit Period {selectedPeriod} Attendance
                </Button>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: DAILY & PERIOD-WISE OVERVIEW */}
        {activeTab === 'daily-overview' && (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-lg font-bold text-foreground">
                  Daily Period Schedule: {selectedStream} {selectedYear} - Section {selectedSection}
                </h3>
                <p className="text-xs text-muted-foreground">Date: {selectedDate}</p>
              </div>
              <Button size="sm" variant="outline" onClick={fetchDailyOverview}>
                <RefreshCw className="w-3.5 h-3.5 mr-1" />
                Refresh
              </Button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {dailyOverview?.periods?.map((slot) => {
                const isCompleted = slot.status === 'completed';
                return (
                  <div
                    key={slot.period}
                    className={`border rounded-xl p-4 transition-all ${
                      isCompleted
                        ? 'bg-card border-border shadow-xs'
                        : 'bg-amber-500/5 border-amber-500/20'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs font-bold px-2 py-0.5 rounded bg-primary/10 text-primary">
                        Period {slot.period}
                      </span>
                      <span
                        className={`text-xs font-semibold px-2 py-0.5 rounded ${
                          isCompleted
                            ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                            : 'bg-amber-500/10 text-amber-600 dark:text-amber-400'
                        }`}
                      >
                        {isCompleted ? 'Attendance Completed' : 'Attendance Pending'}
                      </span>
                    </div>

                    <h4 className="font-bold text-base text-foreground">{slot.subject}</h4>
                    <p className="text-xs text-muted-foreground mt-0.5">Faculty: {slot.faculty}</p>
                    <p className="text-xs text-muted-foreground">{slot.time}</p>

                    {isCompleted ? (
                      <div className="mt-4 pt-3 border-t border-border grid grid-cols-4 gap-2 text-center text-xs">
                        <div>
                          <span className="text-muted-foreground block">Enrolled</span>
                          <span className="font-bold text-foreground">{slot.totalEnrolled}</span>
                        </div>
                        <div>
                          <span className="text-emerald-600 block">Present</span>
                          <span className="font-bold text-emerald-600">{slot.present}</span>
                        </div>
                        <div>
                          <span className="text-rose-600 block">Absent</span>
                          <span className="font-bold text-rose-600">{slot.absent}</span>
                        </div>
                        <div>
                          <span className="text-foreground block">%</span>
                          <span className="font-bold text-foreground">{slot.percentage}%</span>
                        </div>
                      </div>
                    ) : (
                      <div className="mt-4 pt-3 border-t border-border/50 text-xs text-amber-600 dark:text-amber-400 flex items-center gap-1.5">
                        <AlertTriangle className="w-3.5 h-3.5" />
                        Awaiting faculty attendance submission
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 3: STUDENT & PARENT ATTENDANCE PROFILE */}
        {activeTab === 'student-portal' && (
          <div className="space-y-6">
            {/* Student Selector */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-card border border-border rounded-xl p-4">
              <div>
                <span className="text-xs font-bold text-muted-foreground uppercase">Viewing Student Profile</span>
                <p className="text-sm font-semibold text-foreground">
                  Select student to inspect academic attendance metrics, subject breakdown & leave history
                </p>
              </div>
              <select
                value={selectedStudentId}
                onChange={(e) => setSelectedStudentId(e.target.value)}
                className="px-3 py-1.5 text-sm bg-background border border-border rounded-lg text-foreground focus:ring-2 focus:ring-primary focus:outline-none"
              >
                {(isStudentOrParent ? authorizedWards : students).map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.roll_number || s.admission_number || 'ID'} - {s.name || `${s.first_name || ''} ${s.last_name || ''}`.trim()}
                  </option>
                ))}
              </select>
            </div>

            {studentProfile && (
              <div className="space-y-6">
                {/* Metric Overview Card */}
                <div className="bg-card border border-border rounded-2xl p-6 shadow-xs">
                  <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 pb-6 border-b border-border">
                    <div>
                      <h3 className="text-xl font-bold text-foreground">{studentProfile.student.name}</h3>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        Roll: <span className="font-mono font-bold text-foreground">{studentProfile.student.roll_number}</span> • Stream: {studentProfile.student.stream} ({studentProfile.student.academic_year}, Section {studentProfile.student.section})
                      </p>
                    </div>

                    <div className="flex items-center gap-3">
                      <div className="text-right">
                        <span className="text-xs text-muted-foreground font-medium">Overall Attendance</span>
                        <div className="text-3xl font-extrabold text-foreground">
                          {studentProfile.overallMetrics.percentage}%
                        </div>
                      </div>
                      <span
                        className={`px-3 py-1 text-xs font-bold rounded-full ${
                          studentProfile.overallMetrics.shortageStatus === 'NORMAL'
                            ? 'bg-emerald-500/10 text-emerald-600 border border-emerald-500/30'
                            : studentProfile.overallMetrics.shortageStatus === 'WARNING_SHORTAGE'
                            ? 'bg-amber-500/10 text-amber-600 border border-amber-500/30'
                            : 'bg-rose-500/10 text-rose-600 border border-rose-500/30'
                        }`}
                      >
                        {studentProfile.overallMetrics.shortageStatus.replace('_', ' ')}
                      </span>
                    </div>
                  </div>

                  {/* Summary Breakdown Grid */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-3 mt-6 text-center">
                    <div className="p-3 bg-muted/30 rounded-xl">
                      <span className="text-xs text-muted-foreground">Eligible Sessions</span>
                      <p className="text-xl font-bold text-foreground mt-0.5">{studentProfile.overallMetrics.eligibleSessions}</p>
                    </div>
                    <div className="p-3 bg-emerald-500/10 rounded-xl">
                      <span className="text-xs text-emerald-600">Present</span>
                      <p className="text-xl font-bold text-emerald-700 dark:text-emerald-300 mt-0.5">{studentProfile.overallMetrics.presentCount}</p>
                    </div>
                    <div className="p-3 bg-rose-500/10 rounded-xl">
                      <span className="text-xs text-rose-600">Absent</span>
                      <p className="text-xl font-bold text-rose-700 dark:text-rose-300 mt-0.5">{studentProfile.overallMetrics.absentCount}</p>
                    </div>
                    <div className="p-3 bg-amber-500/10 rounded-xl">
                      <span className="text-xs text-amber-600">Late</span>
                      <p className="text-xl font-bold text-amber-700 dark:text-amber-300 mt-0.5">{studentProfile.overallMetrics.lateCount}</p>
                    </div>
                    <div className="p-3 bg-blue-500/10 rounded-xl">
                      <span className="text-xs text-blue-600">Approved Leaves</span>
                      <p className="text-xl font-bold text-blue-700 dark:text-blue-300 mt-0.5">{studentProfile.overallMetrics.leaveCount}</p>
                    </div>
                    <div className="p-3 bg-purple-500/10 rounded-xl">
                      <span className="text-xs text-purple-600">Official Duty (OD)</span>
                      <p className="text-xl font-bold text-purple-700 dark:text-purple-300 mt-0.5">{studentProfile.overallMetrics.odCount}</p>
                    </div>
                  </div>
                </div>

                {/* Subject-Wise Breakdown */}
                <div className="bg-card border border-border rounded-xl p-5 shadow-xs">
                  <h4 className="font-bold text-base text-foreground mb-4">Subject-Wise Attendance Breakdown</h4>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm border-collapse">
                      <thead>
                        <tr className="bg-muted/40 border-b border-border text-xs font-semibold text-muted-foreground uppercase">
                          <th className="py-2.5 px-4">Subject</th>
                          <th className="py-2.5 px-4">Classes Held</th>
                          <th className="py-2.5 px-4">Classes Attended</th>
                          <th className="py-2.5 px-4">Percentage</th>
                          <th className="py-2.5 px-4">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {studentProfile.subjectWiseBreakdown.map((sub) => (
                          <tr key={sub.subject} className="hover:bg-muted/20">
                            <td className="py-3 px-4 font-semibold text-foreground">{sub.subject}</td>
                            <td className="py-3 px-4 text-muted-foreground">{sub.totalClasses}</td>
                            <td className="py-3 px-4 text-foreground font-medium">{sub.attended}</td>
                            <td className="py-3 px-4 font-mono font-bold text-foreground">{sub.percentage}%</td>
                            <td className="py-3 px-4">
                              <span
                                className={`px-2 py-0.5 text-xs font-bold rounded ${
                                  sub.percentage >= 75
                                    ? 'bg-emerald-500/10 text-emerald-600'
                                    : 'bg-rose-500/10 text-rose-600'
                                }`}
                              >
                                {sub.percentage >= 75 ? 'Satisfactory' : 'Shortage'}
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

        {/* TAB 4: SHORTAGE MONITORING */}
        {activeTab === 'shortage' && (
          <div className="space-y-6">
            {/* Threshold KPI Banner */}
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
              <div className="bg-card border border-border rounded-xl p-4 shadow-xs">
                <span className="text-xs text-muted-foreground font-medium">Total Cohort</span>
                <p className="text-3xl font-extrabold text-foreground mt-1">{shortageData?.totalStudents || 0}</p>
              </div>
              <div className="bg-emerald-500/10 border border-emerald-500/20 rounded-xl p-4 shadow-xs">
                <span className="text-xs text-emerald-600 dark:text-emerald-400 font-medium">Normal Attendance (≥80%)</span>
                <p className="text-3xl font-extrabold text-emerald-700 dark:text-emerald-300 mt-1">{shortageData?.normalCount || 0}</p>
              </div>
              <div className="bg-amber-500/10 border border-amber-500/20 rounded-xl p-4 shadow-xs">
                <span className="text-xs text-amber-600 dark:text-amber-400 font-medium">Warning Shortage (65–80%)</span>
                <p className="text-3xl font-extrabold text-amber-700 dark:text-amber-300 mt-1">{shortageData?.warningCount || 0}</p>
              </div>
              <div className="bg-rose-500/10 border border-rose-500/20 rounded-xl p-4 shadow-xs">
                <span className="text-xs text-rose-600 dark:text-rose-400 font-medium">Critical Shortage (&lt;65%)</span>
                <p className="text-3xl font-extrabold text-rose-700 dark:text-rose-300 mt-1">{shortageData?.criticalCount || 0}</p>
              </div>
            </div>

            {/* Shortage Students Table */}
            <div className="bg-card border border-border rounded-xl p-5 shadow-xs">
              <h4 className="font-bold text-base text-foreground mb-4">Cohort Attendance Status & Shortage Flags</h4>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm border-collapse">
                  <thead>
                    <tr className="bg-muted/40 border-b border-border text-xs font-semibold text-muted-foreground uppercase">
                      <th className="py-2.5 px-4">Roll Number</th>
                      <th className="py-2.5 px-4">Student Name</th>
                      <th className="py-2.5 px-4">Attended / Eligible</th>
                      <th className="py-2.5 px-4">Percentage</th>
                      <th className="py-2.5 px-4">Shortage Status</th>
                      <th className="py-2.5 px-4">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {shortageData?.students?.map((s) => (
                      <tr key={s.student_id} className="hover:bg-muted/20">
                        <td className="py-3 px-4 font-mono font-bold text-xs text-foreground">{s.roll_number}</td>
                        <td className="py-3 px-4 font-medium text-foreground">{s.name}</td>
                        <td className="py-3 px-4 text-muted-foreground">{s.attended} / {s.totalEligible}</td>
                        <td className="py-3 px-4 font-mono font-bold text-foreground">{s.percentage}%</td>
                        <td className="py-3 px-4">
                          <span
                            className={`px-2.5 py-1 text-xs font-bold rounded-full ${
                              s.shortageStatus === 'NORMAL'
                                ? 'bg-emerald-500/10 text-emerald-600'
                                : s.shortageStatus === 'WARNING_SHORTAGE'
                                ? 'bg-amber-500/10 text-amber-600'
                                : 'bg-rose-500/10 text-rose-600'
                            }`}
                          >
                            {s.shortageStatus.replace('_', ' ')}
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => {
                              setSelectedStudentId(s.student_id);
                              setActiveTab('student-portal');
                            }}
                            className="text-xs text-primary"
                          >
                            Inspect Profile
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* TAB 5: LEAVES & CORRECTIONS WORKFLOW */}
        {activeTab === 'leaves-corrections' && (
          <div className="space-y-6">
            {/* Leave Requests Sub-Section */}
            <div className="bg-card border border-border rounded-xl p-5 shadow-xs">
              <div className="flex items-center justify-between mb-4">
                <h4 className="font-bold text-base text-foreground">Student Leave Requests</h4>
                <Button size="sm" onClick={() => setIsLeaveModalOpen(true)}>
                  <Plus className="w-3.5 h-3.5 mr-1" />
                  Submit Leave Request
                </Button>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm border-collapse">
                  <thead>
                    <tr className="bg-muted/40 border-b border-border text-xs font-semibold text-muted-foreground uppercase">
                      <th className="py-2.5 px-4">Student</th>
                      <th className="py-2.5 px-4">Type</th>
                      <th className="py-2.5 px-4">Dates</th>
                      <th className="py-2.5 px-4">Reason</th>
                      <th className="py-2.5 px-4">Status</th>
                      <th className="py-2.5 px-4">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {leaveRequests.map((l) => (
                      <tr key={l.id} className="hover:bg-muted/20">
                        <td className="py-3 px-4 font-medium text-foreground">{l.student_name}</td>
                        <td className="py-3 px-4 capitalize text-xs text-muted-foreground">{l.leave_type}</td>
                        <td className="py-3 px-4 text-xs font-mono">{l.start_date} to {l.end_date}</td>
                        <td className="py-3 px-4 text-xs text-muted-foreground max-w-xs truncate">{l.reason}</td>
                        <td className="py-3 px-4">
                          <span
                            className={`px-2 py-0.5 text-xs font-bold rounded ${
                              l.status === 'approved'
                                ? 'bg-emerald-500/10 text-emerald-600'
                                : l.status === 'rejected'
                                ? 'bg-rose-500/10 text-rose-600'
                                : 'bg-amber-500/10 text-amber-600'
                            }`}
                          >
                            {l.status}
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          {l.status === 'pending' && (
                            <div className="flex gap-1.5">
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => handleReviewLeave(l.id, 'approved')}
                                className="text-xs text-emerald-600 border-emerald-500/30"
                              >
                                Approve
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => handleReviewLeave(l.id, 'rejected')}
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

            {/* Attendance Corrections Sub-Section */}
            <div className="bg-card border border-border rounded-xl p-5 shadow-xs">
              <div className="flex items-center justify-between mb-4">
                <h4 className="font-bold text-base text-foreground">Attendance Correction Inquiries</h4>
                <Button size="sm" variant="outline" onClick={() => setIsCorrectionModalOpen(true)}>
                  <Plus className="w-3.5 h-3.5 mr-1" />
                  Report Discrepancy
                </Button>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm border-collapse">
                  <thead>
                    <tr className="bg-muted/40 border-b border-border text-xs font-semibold text-muted-foreground uppercase">
                      <th className="py-2.5 px-4">Student</th>
                      <th className="py-2.5 px-4">Subject</th>
                      <th className="py-2.5 px-4">Discrepancy</th>
                      <th className="py-2.5 px-4">Reason</th>
                      <th className="py-2.5 px-4">Status</th>
                      <th className="py-2.5 px-4">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {correctionRequests.map((c) => (
                      <tr key={c.id} className="hover:bg-muted/20">
                        <td className="py-3 px-4 font-medium text-foreground">{c.student_name}</td>
                        <td className="py-3 px-4 text-xs text-muted-foreground">{c.subject_name}</td>
                        <td className="py-3 px-4 text-xs">
                          <span className="line-through text-rose-500 font-bold">{c.previous_status}</span>
                          <span className="mx-1 text-muted-foreground">→</span>
                          <span className="text-emerald-500 font-bold">{c.requested_status}</span>
                        </td>
                        <td className="py-3 px-4 text-xs text-muted-foreground max-w-xs truncate">{c.reason}</td>
                        <td className="py-3 px-4">
                          <span
                            className={`px-2 py-0.5 text-xs font-bold rounded ${
                              c.status === 'approved'
                                ? 'bg-emerald-500/10 text-emerald-600'
                                : c.status === 'rejected'
                                ? 'bg-rose-500/10 text-rose-600'
                                : 'bg-amber-500/10 text-amber-600'
                            }`}
                          >
                            {c.status}
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          {c.status === 'pending' && (
                            <div className="flex gap-1.5">
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => handleReviewCorrection(c.id, 'approved')}
                                className="text-xs text-emerald-600 border-emerald-500/30"
                              >
                                Approve
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => handleReviewCorrection(c.id, 'rejected')}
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

        {/* TAB 6: EXCEL IMPORT / EXPORT */}
        {activeTab === 'excel' && (
          <div className="space-y-6">
            <div className="bg-card border border-border rounded-xl p-6 shadow-xs">
              <h4 className="font-bold text-lg text-foreground mb-2">Excel Attendance Import & Export Utility</h4>
              <p className="text-sm text-muted-foreground mb-6">
                Bulk upload class attendance spreadsheets with automatic header validation, student roll verification, and error reporting.
              </p>

              <div className="flex flex-wrap gap-4 mb-8">
                <Button variant="outline" onClick={() => toast.success('Standard template downloaded')}>
                  <Download className="w-4 h-4 mr-2" />
                  Download Excel Template (.xlsx)
                </Button>
                <Button onClick={handleValidateExcel}>
                  <Upload className="w-4 h-4 mr-2" />
                  Run Simulated Excel Validation
                </Button>
              </div>

              {excelPreview && (
                <div className="border border-border rounded-xl p-5 bg-muted/20">
                  <div className="flex items-center justify-between mb-4">
                    <h5 className="font-bold text-sm text-foreground">Spreadsheet Validation Summary</h5>
                    <div className="flex gap-3 text-xs">
                      <span className="text-foreground">Total Rows: <strong>{excelPreview.totalRows}</strong></span>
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
                          <th className="py-2 px-3">Student Name</th>
                          <th className="py-2 px-3">Status</th>
                          <th className="py-2 px-3">Arrival Time</th>
                          <th className="py-2 px-3">Remarks</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {excelPreview.validRecords.map((r, i) => (
                          <tr key={i} className="hover:bg-muted/30">
                            <td className="py-2 px-3 font-mono font-bold text-foreground">{r.roll_number}</td>
                            <td className="py-2 px-3 font-medium text-foreground">{r.name}</td>
                            <td className="py-2 px-3 font-semibold uppercase text-emerald-600">{r.status}</td>
                            <td className="py-2 px-3 text-muted-foreground">{r.arrival_time || '-'}</td>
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

        {/* MODAL: SUBMIT LEAVE REQUEST */}
        <Modal
          isOpen={isLeaveModalOpen}
          onClose={() => setIsLeaveModalOpen(false)}
          title="Submit Student Leave Request"
        >
          <form onSubmit={handleCreateLeave} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-muted-foreground uppercase mb-1">
                Student
              </label>
              <select
                value={leaveForm.student_id}
                onChange={(e) => setLeaveForm({ ...leaveForm, student_id: e.target.value })}
                className="w-full px-3 py-2 text-sm bg-background border border-border rounded-lg text-foreground focus:outline-none"
              >
                {students.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.roll_number} - {s.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-muted-foreground uppercase mb-1">
                Leave Type
              </label>
              <select
                value={leaveForm.leave_type}
                onChange={(e) => setLeaveForm({ ...leaveForm, leave_type: e.target.value })}
                className="w-full px-3 py-2 text-sm bg-background border border-border rounded-lg text-foreground focus:outline-none"
              >
                <option value="medical">Medical Leave</option>
                <option value="personal">Personal Leave</option>
                <option value="family_emergency">Family Emergency</option>
                <option value="official_duty">Official College Duty (OD)</option>
                <option value="other">Other</option>
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-muted-foreground uppercase mb-1">
                  Start Date
                </label>
                <input
                  type="date"
                  value={leaveForm.start_date}
                  onChange={(e) => setLeaveForm({ ...leaveForm, start_date: e.target.value })}
                  className="w-full px-3 py-2 text-sm bg-background border border-border rounded-lg text-foreground focus:outline-none"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-muted-foreground uppercase mb-1">
                  End Date
                </label>
                <input
                  type="date"
                  value={leaveForm.end_date}
                  onChange={(e) => setLeaveForm({ ...leaveForm, end_date: e.target.value })}
                  className="w-full px-3 py-2 text-sm bg-background border border-border rounded-lg text-foreground focus:outline-none"
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-muted-foreground uppercase mb-1">
                Reason
              </label>
              <input
                type="text"
                placeholder="Brief reason for absence..."
                value={leaveForm.reason}
                onChange={(e) => setLeaveForm({ ...leaveForm, reason: e.target.value })}
                className="w-full px-3 py-2 text-sm bg-background border border-border rounded-lg text-foreground focus:outline-none"
                required
              />
            </div>

            <div className="flex justify-end gap-2 pt-4 border-t border-border">
              <Button type="button" variant="outline" onClick={() => setIsLeaveModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit">Submit Request</Button>
            </div>
          </form>
        </Modal>

        {/* MODAL: SUBMIT CORRECTION REQUEST */}
        <Modal
          isOpen={isCorrectionModalOpen}
          onClose={() => setIsCorrectionModalOpen(false)}
          title="Submit Attendance Correction Inquiry"
        >
          <form onSubmit={handleCreateCorrection} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-muted-foreground uppercase mb-1">
                Student
              </label>
              <select
                value={correctionForm.student_id}
                onChange={(e) => setCorrectionForm({ ...correctionForm, student_id: e.target.value })}
                className="w-full px-3 py-2 text-sm bg-background border border-border rounded-lg text-foreground focus:outline-none"
              >
                {students.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.roll_number} - {s.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-muted-foreground uppercase mb-1">
                Requested Status
              </label>
              <select
                value={correctionForm.requested_status}
                onChange={(e) => setCorrectionForm({ ...correctionForm, requested_status: e.target.value })}
                className="w-full px-3 py-2 text-sm bg-background border border-border rounded-lg text-foreground focus:outline-none"
              >
                <option value="present">Present</option>
                <option value="late">Late</option>
                <option value="on_leave">On Leave</option>
                <option value="od">Official Duty</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-muted-foreground uppercase mb-1">
                Reason & Evidence
              </label>
              <textarea
                rows={3}
                placeholder="Explain the attendance discrepancy in detail..."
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
              <Button type="submit">File Correction</Button>
            </div>
          </form>
        </Modal>
      </div>
    </PageTransition>
  );
}
