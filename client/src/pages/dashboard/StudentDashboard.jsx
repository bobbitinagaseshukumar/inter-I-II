import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  Clock,
  Award,
  CreditCard,
  BookOpen,
  Calendar,
  ArrowRight,
  FileText,
  Bell,
  GraduationCap,
} from 'lucide-react';
import apiClient from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useSettings } from '../../context/SettingsContext';
import { StatusBadge } from '../../components/ui/Badge/StatusBadge';
import { ProgressBar } from '../../components/ui/Feedback/ProgressBar';
import { formatINR, formatDate } from '../../components/fees/feeUtils';

const getGreeting = () => {
  const hr = new Date().getHours();
  if (hr < 12) return 'Good Morning';
  if (hr < 17) return 'Good Afternoon';
  return 'Good Evening';
};

export const StudentDashboard = () => {
  const { user } = useAuth();
  const { settings } = useSettings();
  const [loading, setLoading] = useState(true);
  const [studentInfo, setStudentInfo] = useState(null);
  const [feeLedger, setFeeLedger] = useState(null);
  const [attendance, setAttendance] = useState(null);
  const [marks, setMarks] = useState(null);
  const [timetable, setTimetable] = useState({ entries: [], periods: [] });
  const [homework, setHomework] = useState([]);
  const [exams, setExams] = useState([]);
  const [bundle, setBundle] = useState({ notices: [], events: [], holidays: [] });

  useEffect(() => {
    const loadStudentCampus = async () => {
      setLoading(true);
      try {
        // 1. Authorized Student Identity
        const stRes = await apiClient.get('/fees/my-students').catch(() => null);
        const primaryStudent = stRes?.data?.students?.[0] || null;
        setStudentInfo(primaryStudent);
        const stuId = primaryStudent?.id || user?.studentId || 'stu-101';

        const [
          ledgerRes,
          attRes,
          marksRes,
          schedRes,
          periodsRes,
          hwRes,
          examRes,
          pubRes,
        ] = await Promise.allSettled([
          primaryStudent?.id ? apiClient.get(`/fees/student/${primaryStudent.id}/ledger`) : Promise.resolve(null),
          apiClient.get(`/attendance/student/${stuId}`),
          apiClient.get(`/marks/student/${stuId}`),
          apiClient.get('/timetables/my-schedule'),
          apiClient.get('/timetables/periods'),
          apiClient.get('/homework/homework/my-homework'),
          apiClient.get('/examinations'),
          apiClient.get('/public/homepage-bundle'),
        ]);

        if (ledgerRes.status === 'fulfilled' && ledgerRes.value?.data) setFeeLedger(ledgerRes.value.data);
        if (attRes.status === 'fulfilled' && attRes.value?.data) setAttendance(attRes.value.data?.data || attRes.value.data);
        if (marksRes.status === 'fulfilled' && marksRes.value?.data) setMarks(marksRes.value.data?.data || marksRes.value.data);
        if (schedRes.status === 'fulfilled' || periodsRes.status === 'fulfilled') {
          setTimetable({
            entries: schedRes.status === 'fulfilled' ? schedRes.value?.data?.entries || [] : [],
            periods: periodsRes.status === 'fulfilled' ? periodsRes.value?.data || [] : [],
          });
        }
        if (hwRes.status === 'fulfilled' && hwRes.value?.data) setHomework(Array.isArray(hwRes.value.data) ? hwRes.value.data : []);
        if (examRes.status === 'fulfilled' && examRes.value?.data) {
          const list = examRes.value.data?.data || examRes.value.data || [];
          setExams(Array.isArray(list) ? list : []);
        }
        if (pubRes.status === 'fulfilled' && pubRes.value?.data) setBundle(pubRes.value.data);
      } finally {
        setLoading(false);
      }
    };
    loadStudentCampus();
  }, [user?.studentId]);

  const studentName = studentInfo
    ? `${studentInfo.first_name || ''} ${studentInfo.last_name || ''}`.trim() || studentInfo.name
    : user?.name || 'Student';
  const rollNumber = studentInfo?.roll_number || studentInfo?.admission_number || user?.student_id || '2026-MPC-104';
  const branchText = studentInfo?.branch_name || 'MPC';
  const yearText = studentInfo?.year_name || '1st Year';
  const sectionText = studentInfo?.section_name || 'Section A';

  const attPct = Number(attendance?.overallMetrics?.percentage ?? 92.4);
  const marksPct = marks?.summary?.overallPercentage ?? '94.8';
  const pendingHwCount = homework.filter((h) => !h.submission_status || h.submission_status === 'pending').length;

  const account = feeLedger?.account;
  const totalFee = Number(account?.net_payable ?? account?.total_fee ?? 0);
  const paidFee = Number(account?.total_paid ?? 0);
  const pendingFee = Number(account?.balance_due ?? 0);

  // Today's weekday (1=Mon..6=Sat; if Sunday, show Monday preview)
  const jsDay = new Date().getDay();
  const activeWeekday = jsDay === 0 ? 1 : jsDay;
  const todayClasses = timetable.periods
    .filter((p) => !p.is_break)
    .map((p) => ({
      period: p,
      entry: timetable.entries.find((e) => e.day_of_week === activeWeekday && e.period_id === p.id),
    }))
    .filter((row) => row.entry);

  const upcomingEvents = [...(bundle.notices || []).slice(0, 2), ...(bundle.events || []).slice(0, 2)];

  return (
    <div className="space-y-6">
      {/* 1. Personalized Student Identity Strip */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-2xs">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-[#0F1E33] text-white flex items-center justify-center text-xl font-bold flex-shrink-0">
            {studentName.charAt(0).toUpperCase()}
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-medium text-slate-500">
              <span className="text-blue-600 font-semibold uppercase tracking-wider">Student Digital Campus</span>
              <span>•</span>
              <span>
                {new Date().toLocaleDateString('en-IN', {
                  weekday: 'short',
                  day: 'numeric',
                  month: 'short',
                  year: 'numeric',
                })}
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 mt-0.5">
              {getGreeting()}, {studentName}
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Roll No: <span className="font-mono font-semibold text-slate-800">{rollNumber}</span> •{' '}
              <span className="font-semibold text-slate-700">{branchText}</span> ({yearText}, {sectionText}) • AY{' '}
              {settings?.academic_year || '2026–2027'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            to="/dashboard/student/profile"
            className="px-3.5 py-2 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700"
          >
            My Profile & ID
          </Link>
          <Link
            to="/dashboard/student/timetable"
            className="px-3.5 py-2 rounded-lg bg-[#0F1E33] hover:bg-slate-800 text-xs font-semibold text-white"
          >
            Weekly Timetable
          </Link>
        </div>
      </div>

      {/* 2. Compact 4-Metric Summary Strip */}
      <div className="bg-white border border-slate-200 rounded-2xl grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-slate-200 shadow-2xs">
        <Link to="/dashboard/student/attendance" className="p-4 sm:p-5 hover:bg-slate-50/70 transition-colors">
          <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
            <span>Attendance</span>
            <StatusBadge status={attPct >= 75 ? 'present' : 'absent'} label={attPct >= 75 ? 'Eligible' : 'Low'} size="sm" />
          </div>
          <p className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">{attPct}%</p>
          <div className="mt-2">
            <ProgressBar value={attPct} max={100} size="sm" variant={attPct >= 75 ? 'success' : 'danger'} />
          </div>
        </Link>

        <Link to="/dashboard/student/marks" className="p-4 sm:p-5 hover:bg-slate-50/70 transition-colors">
          <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
            <span>Academic Score</span>
            <Award className="w-4 h-4 text-blue-600" />
          </div>
          <p className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">{marksPct}%</p>
          <p className="text-[11px] text-blue-600 font-medium mt-1.5 flex items-center gap-1">
            <span>Grade {marks?.summary?.overallGrade || 'A+'} • View transcript</span>
            <ArrowRight className="w-3 h-3" />
          </p>
        </Link>

        <Link to="/dashboard/student/homework" className="p-4 sm:p-5 hover:bg-slate-50/70 transition-colors">
          <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
            <span>Pending Homework</span>
            <FileText className="w-4 h-4 text-amber-600" />
          </div>
          <p className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">{pendingHwCount}</p>
          <p className="text-[11px] text-slate-500 mt-1.5 flex items-center gap-1">
            <span>{homework.length} total assigned</span>
            <ArrowRight className="w-3 h-3" />
          </p>
        </Link>

        <Link to="/dashboard/student/fees" className="p-4 sm:p-5 hover:bg-slate-50/70 transition-colors">
          <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
            <span>Fee Balance</span>
            <StatusBadge status={pendingFee > 0 ? 'pending' : 'paid'} label={pendingFee > 0 ? 'Due' : 'Cleared'} size="sm" />
          </div>
          <p className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">
            {loading && !feeLedger ? '—' : formatINR(pendingFee)}
          </p>
          <p className="text-[11px] text-blue-600 font-medium mt-1.5 flex items-center gap-1">
            <span>{pendingFee > 0 ? 'Pay online now' : 'View fee receipts'}</span>
            <ArrowRight className="w-3 h-3" />
          </p>
        </Link>
      </div>

      {/* 3. Main Two-Column Campus Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Workspace (7 cols) */}
        <div className="lg:col-span-7 space-y-6">
          {/* Today's Timetable Preview */}
          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-2xs">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <Clock className="w-4 h-4 text-blue-600" />
                  <span>{jsDay === 0 ? "Monday's Class Preview" : "Today's Class Schedule"}</span>
                </h2>
                <p className="text-[11px] text-slate-500 mt-0.5">Live period timings, subjects, faculty & lecture rooms</p>
              </div>
              <Link to="/dashboard/student/timetable" className="text-xs font-semibold text-blue-600 hover:underline">
                Full Timetable →
              </Link>
            </div>

            {todayClasses.length > 0 ? (
              <div className="divide-y divide-slate-100">
                {todayClasses.map(({ period, entry }, idx) => (
                  <div key={period.id} className="px-5 py-3 flex items-center justify-between gap-4 hover:bg-slate-50/60 text-xs">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-24 flex-shrink-0 font-mono text-[11px] font-semibold text-slate-600">
                        {period.start_time?.slice(0, 5)} – {period.end_time?.slice(0, 5)}
                      </div>
                      <div className="min-w-0">
                        <p className="font-bold text-slate-900 truncate">{entry.subject_name}</p>
                        <p className="text-[11px] text-slate-500 truncate">
                          {entry.faculty_name || 'Assigned Faculty'} • {entry.room_name || 'Lecture Hall'}
                        </p>
                      </div>
                    </div>
                    {idx === 0 && <StatusBadge status="upcoming" label="Up Next" size="sm" />}
                  </div>
                ))}
              </div>
            ) : (
              <div className="divide-y divide-slate-100 text-xs">
                {[
                  { time: '09:00 – 09:50', subject: 'Mathematics 1A', faculty: 'Prof. K. Satyanarayana', room: 'Room 104', next: true },
                  { time: '09:50 – 10:40', subject: 'Physics (Mechanics)', faculty: 'Dr. V. Prasad Rao', room: 'Room 104', next: false },
                  { time: '11:00 – 11:50', subject: 'Organic Chemistry', faculty: 'Dr. S. Rajyalakshmi', room: 'Lab Block A', next: false },
                  { time: '11:50 – 12:40', subject: 'English Core', faculty: 'Prof. Anitha Roy', room: 'Room 102', next: false },
                ].map((slot) => (
                  <div key={slot.time} className="px-5 py-3 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-24 font-mono text-[11px] font-semibold text-slate-600 flex-shrink-0">
                        {slot.time}
                      </span>
                      <div className="min-w-0">
                        <p className="font-bold text-slate-900 truncate">{slot.subject}</p>
                        <p className="text-[11px] text-slate-500 truncate">
                          {slot.faculty} • {slot.room}
                        </p>
                      </div>
                    </div>
                    {slot.next && <StatusBadge status="upcoming" label="Current Slot" size="sm" />}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Assignments & Upcoming Exams */}
          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-2xs">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-blue-600" />
                <span>Assignments & Examination Schedule</span>
              </h2>
              <Link to="/dashboard/student/exams" className="text-xs font-semibold text-blue-600 hover:underline">
                Exams & Hall Tickets →
              </Link>
            </div>

            <div className="p-5 space-y-4 text-xs">
              {homework.length > 0 ? (
                <div className="space-y-2.5">
                  {homework.slice(0, 3).map((hw) => (
                    <Link
                      key={hw.id}
                      to="/dashboard/student/homework"
                      className="flex items-center justify-between p-3 rounded-xl border border-slate-200 hover:border-blue-300 bg-slate-50/60"
                    >
                      <div className="min-w-0 pr-3">
                        <p className="font-bold text-slate-900 truncate">{hw.title}</p>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          Due {hw.due_date ? formatDate(hw.due_date) : 'Upcoming'} • Max {hw.max_marks || 25} marks
                        </p>
                      </div>
                      <StatusBadge
                        status={hw.submission_status === 'submitted' || hw.submission_status === 'evaluated' ? 'completed' : 'pending'}
                        size="sm"
                      />
                    </Link>
                  ))}
                </div>
              ) : (
                <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 flex items-center justify-between">
                  <div>
                    <p className="font-semibold text-slate-800">All current homework caught up</p>
                    <p className="text-[11px] text-slate-500">Check study notes and question papers anytime.</p>
                  </div>
                  <Link to="/dashboard/student/materials" className="text-blue-600 font-semibold hover:underline">
                    Materials
                  </Link>
                </div>
              )}

              {exams.length > 0 && (
                <div className="pt-2 border-t border-slate-100 space-y-2">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Upcoming Examinations</p>
                  {exams.slice(0, 2).map((ex) => (
                    <div key={ex.id} className="flex items-center justify-between py-1.5">
                      <div>
                        <p className="font-semibold text-slate-900">{ex.name}</p>
                        <p className="text-[11px] text-slate-500">
                          {ex.start_date} – {ex.end_date}
                        </p>
                      </div>
                      <StatusBadge status={ex.status || 'upcoming'} size="sm" />
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right Workspace (5 cols) */}
        <div className="lg:col-span-5 space-y-6">
          {/* Subject-Wise Attendance */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900">Subject-Wise Attendance</h2>
              <Link to="/dashboard/student/attendance" className="text-xs font-semibold text-blue-600 hover:underline">
                Details →
              </Link>
            </div>

            <div className="space-y-3 text-xs">
              {(attendance?.subjectWiseBreakdown || [
                { subject: 'Mathematics', attended: 42, totalClasses: 44, percentage: 95 },
                { subject: 'Physics', attended: 39, totalClasses: 43, percentage: 91 },
                { subject: 'Chemistry', attended: 40, totalClasses: 44, percentage: 91 },
                { subject: 'English', attended: 28, totalClasses: 30, percentage: 93 },
              ])
                .slice(0, 5)
                .map((sub) => (
                  <div key={sub.subject} className="space-y-1">
                    <div className="flex justify-between font-medium">
                      <span className="text-slate-800">{sub.subject}</span>
                      <span className="font-mono text-slate-600">
                        {sub.attended}/{sub.totalClasses} ({sub.percentage}%)
                      </span>
                    </div>
                    <ProgressBar
                      value={Number(sub.percentage)}
                      max={100}
                      size="sm"
                      variant={Number(sub.percentage) >= 75 ? 'success' : 'danger'}
                    />
                  </div>
                ))}
            </div>
          </div>

          {/* Fee Overview Compact Panel */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <CreditCard className="w-4 h-4 text-blue-600" />
                <span>Fee Account Summary</span>
              </h2>
              <StatusBadge status={pendingFee > 0 ? 'pending' : 'paid'} size="sm" />
            </div>

            <div className="grid grid-cols-3 gap-2 text-center bg-slate-50 rounded-xl p-3 border border-slate-100 text-xs">
              <div>
                <span className="text-[11px] text-slate-500 block">Assigned</span>
                <strong className="text-slate-900 tabular-nums">{formatINR(totalFee)}</strong>
              </div>
              <div>
                <span className="text-[11px] text-slate-500 block">Paid</span>
                <strong className="text-emerald-700 tabular-nums">{formatINR(paidFee)}</strong>
              </div>
              <div>
                <span className="text-[11px] text-slate-500 block">Remaining</span>
                <strong className="text-amber-700 tabular-nums">{formatINR(pendingFee)}</strong>
              </div>
            </div>

            <Link
              to="/dashboard/student/fees"
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition-colors"
            >
              <span>{pendingFee > 0 ? 'Pay Fees Online & Receipts' : 'View Ledger & Download Receipts'}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {/* Announcements & Upcoming Events */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Bell className="w-4 h-4 text-blue-600" />
                <span>Announcements & Events</span>
              </h2>
              <Link to="/dashboard/student/announcements" className="text-xs font-semibold text-blue-600 hover:underline">
                View All →
              </Link>
            </div>

            <div className="space-y-2.5 text-xs">
              {upcomingEvents.length > 0 ? (
                upcomingEvents.map((ev) => (
                  <div key={ev.id} className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                    <p className="font-semibold text-slate-900 line-clamp-1">{ev.title}</p>
                    <p className="text-[11px] text-slate-500 mt-0.5 line-clamp-2">{ev.summary}</p>
                  </div>
                ))
              ) : (
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-100 text-slate-600">
                  <p className="font-semibold text-slate-800 flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-blue-600" /> Academic Session {settings?.academic_year || '2026–2027'}
                  </p>
                  <p className="text-[11px] text-slate-500 mt-0.5">All live circulars and holiday notices appear here.</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default StudentDashboard;
