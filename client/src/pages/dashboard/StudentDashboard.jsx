import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  Clock, Award, CreditCard, BookOpen, Calendar, ArrowRight,
  FileText, Bell, GraduationCap, CalendarCheck, Send, Bus, BookMarked,
  AlertTriangle, FolderOpen
} from 'lucide-react';
import apiClient from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { ProgressBar } from '../../components/ui/Feedback/ProgressBar';
import { formatINR } from '../../components/fees/feeUtils';

const getGreeting = () => {
  const hr = new Date().getHours();
  if (hr < 12) return 'Good Morning';
  if (hr < 17) return 'Good Afternoon';
  return 'Good Evening';
};

export const StudentDashboard = () => {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [dash, setDash] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    setLoading(true);
    setError('');
    apiClient
      .get('/portal/student/dashboard')
      .then((res) => setDash(res.data?.data || null))
      .catch((err) => setError(err?.response?.data?.message || 'Unable to load student portal dashboard'))
      .finally(() => setLoading(false));
  }, [user?.id]);

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-sm text-slate-500">
          Loading your live student campus dashboard...
        </div>
      </div>
    );
  }

  if (error || !dash) {
    return (
      <div className="bg-white border border-rose-200 rounded-2xl p-6 text-sm text-rose-700">
        {error || 'Student portal profile unavailable. Contact college administration.'}
      </div>
    );
  }

  const stu = dash.student || {};
  const att = dash.attendance || {};
  const fees = dash.fees || {};
  const tt = dash.timetable || {};
  const nextCls = tt.currentOrNextClass;
  const assign = dash.assignments || {};
  const exams = dash.examinations || {};
  const notifs = dash.notifications || {};

  return (
    <div className="space-y-6">
      {/* 1. Student Header Identity */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-2xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          {stu.photoUrl ? (
            <img src={stu.photoUrl} alt={stu.fullName} className="w-14 h-14 rounded-2xl object-cover border border-slate-200 flex-shrink-0" />
          ) : (
            <div className="w-14 h-14 rounded-2xl bg-blue-600 text-white flex items-center justify-center text-xl font-bold flex-shrink-0">
              {(stu.fullName || 'S').charAt(0).toUpperCase()}
            </div>
          )}
          <div>
            <span className="text-[11px] font-semibold uppercase tracking-wider text-blue-600">
              Student Campus • {getGreeting()} • {dash.todayDate}
            </span>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 mt-0.5">{stu.fullName}</h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Adm/Roll: <strong className="font-mono text-slate-800">{stu.rollNumber || stu.admissionNumber}</strong> •{' '}
              {stu.branchName || stu.branchCode || 'No Branch'} ({stu.yearName || 'Year'} • {stu.sectionCode || stu.sectionName || 'No Section'}) • Year: {stu.academicYearName || 'Current'}
            </p>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Class Teacher: <strong>{dash.classTeacher?.full_name || 'Unassigned'}</strong>
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to="/dashboard/student/timetable" className="px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50">
            View Timetable
          </Link>
          <Link to="/dashboard/student/homework" className="px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50">
            Submit Assignment
          </Link>
          <Link to="/dashboard/student/fees" className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold">
            {fees.balanceDue > 0 ? 'Pay Fees Online' : 'View Fee Ledger'}
          </Link>
        </div>
      </div>

      {/* 2. Quick Actions Row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2.5 text-xs font-semibold">
        <Link to="/dashboard/student/timetable" className="p-3 rounded-xl bg-white border border-slate-200 hover:border-blue-400 flex items-center gap-2 text-slate-800"><Clock className="w-4 h-4 text-blue-600" /> Timetable</Link>
        <Link to="/dashboard/student/attendance" className="p-3 rounded-xl bg-white border border-slate-200 hover:border-blue-400 flex items-center gap-2 text-slate-800"><CalendarCheck className="w-4 h-4 text-emerald-600" /> Attendance</Link>
        <Link to="/dashboard/student/homework" className="p-3 rounded-xl bg-white border border-slate-200 hover:border-blue-400 flex items-center gap-2 text-slate-800"><FileText className="w-4 h-4 text-indigo-600" /> Assignments</Link>
        <Link to="/dashboard/student/marks" className="p-3 rounded-xl bg-white border border-slate-200 hover:border-blue-400 flex items-center gap-2 text-slate-800"><Award className="w-4 h-4 text-amber-600" /> Results</Link>
        <Link to="/dashboard/student/fees" className="p-3 rounded-xl bg-white border border-slate-200 hover:border-blue-400 flex items-center gap-2 text-slate-800"><CreditCard className="w-4 h-4 text-rose-600" /> Pay Fees</Link>
        <Link to="/dashboard/student/documents" className="p-3 rounded-xl bg-white border border-slate-200 hover:border-blue-400 flex items-center gap-2 text-slate-800"><FolderOpen className="w-4 h-4 text-sky-600" /> Documents</Link>
        <Link to="/dashboard/student/calendar" className="p-3 rounded-xl bg-white border border-slate-200 hover:border-blue-400 flex items-center gap-2 text-slate-800"><Calendar className="w-4 h-4 text-violet-600" /> Calendar</Link>
        <Link to="/dashboard/student/communication" className="p-3 rounded-xl bg-white border border-slate-200 hover:border-blue-400 flex items-center gap-2 text-slate-800"><Send className="w-4 h-4 text-cyan-600" /> Contact Staff</Link>
      </div>

      {/* Attendance Shortage Alert */}
      {att.percentage != null && att.percentage < 75 && (
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 flex items-center justify-between gap-3 text-xs text-amber-900">
          <div className="flex items-center gap-2 font-semibold">
            <AlertTriangle className="w-4 h-4 text-amber-600 flex-shrink-0" />
            Attendance Shortage Alert: Your verified attendance is {att.percentage}% (below the 75% threshold).
          </div>
          <Link to="/dashboard/student/attendance" className="font-bold text-amber-900 underline whitespace-nowrap">Review Dates</Link>
        </div>
      )}

      {/* 3. Real KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Current / Next Class</span>
            <Clock className="w-4 h-4 text-blue-600" />
          </div>
          {nextCls ? (
            <>
              <div className="text-base font-bold text-slate-900 mt-2">{nextCls.subject_name}</div>
              <div className="text-xs text-slate-500 mt-0.5">{String(nextCls.start_time || '').slice(0, 5)}–{String(nextCls.end_time || '').slice(0, 5)} • Room {nextCls.room_number || nextCls.lab_name || 'TBA'}</div>
            </>
          ) : (
            <div className="text-sm font-medium text-slate-400 mt-3">No published classes remaining today</div>
          )}
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Attendance Percentage</span>
            <CalendarCheck className="w-4 h-4 text-emerald-600" />
          </div>
          {att.percentage != null ? (
            <>
              <div className="text-2xl font-bold text-slate-900 mt-2">{att.percentage}%</div>
              <ProgressBar value={att.percentage} variant={att.percentage >= 75 ? 'success' : 'danger'} showPercentage={false} size="sm" className="mt-2" />
              <div className="text-[11px] text-slate-500 mt-1">{att.presentCount}/{att.totalConducted} sessions</div>
            </>
          ) : (
            <div className="text-sm font-medium text-slate-400 mt-3">No sessions recorded yet</div>
          )}
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Pending Assignments</span>
            <BookOpen className="w-4 h-4 text-indigo-600" />
          </div>
          <div className="text-2xl font-bold text-slate-900 mt-2">{assign.pendingCount ?? 0}</div>
          <div className="text-[11px] text-slate-500 mt-1">Out of {assign.totalCount ?? 0} published tasks</div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Outstanding Fee Balance</span>
            <CreditCard className="w-4 h-4 text-amber-600" />
          </div>
          {fees.balanceDue != null ? (
            <>
              <div className="text-2xl font-bold text-slate-900 mt-2">{formatINR(fees.balanceDue)}</div>
              <div className="text-[11px] text-slate-500 mt-1">Paid: {formatINR(fees.totalPaid)}</div>
            </>
          ) : (
            <div className="text-sm font-medium text-slate-400 mt-3">Fee account not configured</div>
          )}
        </div>
      </div>

      {/* 4. Today's Timetable & Assignment Deadlines */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-bold text-slate-900">Today's Published Timetable</h2>
            <Link to="/dashboard/student/timetable" className="text-xs font-semibold text-blue-600 hover:underline flex items-center gap-1">Full Week <ArrowRight className="w-3 h-3" /></Link>
          </div>
          {(tt.todayClasses || []).length > 0 ? (
            <div className="space-y-2">
              {tt.todayClasses.map((c) => (
                <div key={c.id} className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between text-xs">
                  <div>
                    <div className="font-bold text-slate-900">{c.subject_name} ({c.class_type})</div>
                    <div className="text-slate-500">{c.substitute_faculty_name ? `Sub: ${c.substitute_faculty_name}` : c.faculty_name} • Room {c.room_number || c.lab_name || 'TBA'}</div>
                  </div>
                  <span className="font-mono font-semibold text-slate-700">{String(c.start_time || '').slice(0, 5)}–{String(c.end_time || '').slice(0, 5)}</span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-slate-400 py-6 text-center">No regular published classes scheduled today.</p>
          )}
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-bold text-slate-900">Upcoming Assignment Deadlines</h2>
            <Link to="/dashboard/student/homework" className="text-xs font-semibold text-blue-600 hover:underline flex items-center gap-1">Digital Classroom <ArrowRight className="w-3 h-3" /></Link>
          </div>
          {(assign.upcomingDeadlines || []).length > 0 ? (
            <div className="space-y-2">
              {assign.upcomingDeadlines.map((a) => (
                <div key={a.id} className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between text-xs">
                  <div>
                    <div className="font-bold text-slate-900">{a.title}</div>
                    <div className="text-slate-500">{a.subject_name || 'Subject'} • {a.submission_status}</div>
                  </div>
                  <span className="font-semibold text-amber-700">Due: {a.due_at ? String(a.due_at).slice(0, 10) : 'Open'}</span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-slate-400 py-6 text-center">Zero pending assignments right now.</p>
          )}
        </div>
      </div>

      {/* 5. Examinations, Results, Events, Notifications, Library & Transport */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-3">
          <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2"><GraduationCap className="w-4 h-4 text-indigo-600" /> Exams & Published Results</h2>
          {(exams.recentPublishedResults || []).length > 0 ? exams.recentPublishedResults.map((r) => (
            <div key={r.id} className="p-2.5 rounded-xl bg-emerald-50/50 border border-emerald-200 text-xs">
              <div className="font-bold text-slate-900">{r.examination_title}</div>
              <div className="text-emerald-800">{Number(r.percentage || 0).toFixed(1)}% • Grade {r.grade} • {r.result_status}</div>
            </div>
          )) : <p className="text-xs text-slate-400">No published exam results yet.</p>}
          {(exams.upcoming || []).map((ex) => (
            <div key={ex.id} className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs">
              <div className="font-semibold text-slate-900">Upcoming: {ex.title}</div>
              <div className="text-slate-500">{String(ex.start_date || '').slice(0, 10)} → {String(ex.end_date || '').slice(0, 10)}</div>
            </div>
          ))}
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2"><Bell className="w-4 h-4 text-blue-600" /> Notifications ({notifs.unreadCount || 0} unread)</h2>
            <Link to="/dashboard/student/notifications" className="text-xs font-semibold text-blue-600">View All</Link>
          </div>
          {(notifs.recent || []).slice(0, 4).map((n) => (
            <div key={n.id} className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs">
              <div className="font-bold text-slate-900">{n.title}</div>
              <div className="text-slate-600 line-clamp-2">{n.message}</div>
            </div>
          ))}
          {!(notifs.recent || []).length && <p className="text-xs text-slate-400">No notifications recorded.</p>}
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-3 text-xs">
          <h2 className="text-sm font-bold text-slate-900">Campus Services & Events</h2>
          <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between">
            <span className="flex items-center gap-2 font-semibold"><BookMarked className="w-4 h-4 text-blue-600" /> Library Loans</span>
            <span>
              {dash.library?.active_issued_count || 0} Issued
              {Number(dash.library?.overdue_count || 0) > 0 && <strong className="text-rose-700 ml-1">({dash.library.overdue_count} Overdue)</strong>}
              {' '}• Fines ₹{dash.library?.unpaid_fines || 0}
            </span>
          </div>
          <Link to="/dashboard/student/documents" className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between hover:border-blue-300">
            <span className="flex items-center gap-2 font-semibold"><FolderOpen className="w-4 h-4 text-sky-600" /> My Documents</span>
            <span>{dash.documentsCount ?? 0} File(s)</span>
          </Link>
          <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
            <div className="flex items-center justify-between font-semibold">
              <span className="flex items-center gap-2"><Bus className="w-4 h-4 text-indigo-600" /> College Transport</span>
              <span>{dash.transport?.assigned ? dash.transport.route_code || dash.transport.route_name : 'Not Enrolled'}</span>
            </div>
            <div className="text-[11px] text-slate-500 mt-1">
              {dash.transport?.assigned ? `Stop: ${dash.transport.stop_name || 'Assigned'} • Live GPS tracking unavailable` : 'Apply via Campus Services -> Transport Details'}
            </div>
          </div>
          {(dash.upcomingEvents || []).slice(0, 2).map((ev) => (
            <div key={ev.id} className="p-2.5 rounded-xl bg-blue-50/40 border border-blue-100">
              <div className="font-bold text-slate-900">{ev.title}</div>
              <div className="text-slate-500">{ev.venue} • {String(ev.start_date || '').slice(0, 10)}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default StudentDashboard;
