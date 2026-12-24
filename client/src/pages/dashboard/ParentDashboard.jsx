import React, { useState, useEffect, useCallback } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  CalendarCheck, Award, CreditCard, Bell, ArrowRight,
  MessageSquare, Users, FileText, Clock, AlertTriangle,
  GraduationCap, BookMarked, Bus, FolderOpen
} from 'lucide-react';
import apiClient from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { ProgressBar } from '../../components/ui/Feedback/ProgressBar';
import { formatINR } from '../../components/fees/feeUtils';

export const ParentDashboard = () => {
  const { user } = useAuth();
  const { studentId: routeStudentId } = useParams();
  const [payload, setPayload] = useState(null);
  const [selectedStudentId, setSelectedStudentId] = useState(routeStudentId || '');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadDashboard = useCallback((stuId = '') => {
    setLoading(true);
    setError('');
    apiClient
      .get('/portal/parent/dashboard', { params: stuId ? { studentId: stuId } : {} })
      .then((res) => {
        const d = res.data?.data || null;
        setPayload(d);
        if (d?.activeStudentId) setSelectedStudentId(d.activeStudentId);
      })
      .catch((err) => setError(err?.response?.data?.message || 'Unable to load Parent Portal dashboard'))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    loadDashboard(routeStudentId || '');
  }, [loadDashboard, routeStudentId]);

  if (loading && !payload) {
    return <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-sm text-slate-500">Loading verified parent dashboard...</div>;
  }

  if (error) {
    return (
      <div className="bg-white border border-rose-200 rounded-2xl p-6 text-sm text-rose-700">
        {error}
      </div>
    );
  }

  const children = payload?.children || [];
  const dash = payload?.activeDashboard || {};
  const stu = dash.student || {};
  const att = dash.attendance || {};
  const fees = dash.fees || {};
  const assign = dash.assignments || {};
  const exams = dash.examinations || {};
  const notifs = payload?.parentNotifications || [];

  return (
    <div className="space-y-6">
      {/* 1. Multi-Child Verified Selector */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-2xs space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-blue-600 text-white flex items-center justify-center text-xl font-bold flex-shrink-0">
              {(stu.fullName || 'C').charAt(0).toUpperCase()}
            </div>
            <div>
              <span className="text-[11px] font-semibold uppercase tracking-wider text-blue-600">
                Parent Portal • Welcome, {user?.name || payload?.parentProfile?.father_name || 'Parent'}
              </span>
              <h1 className="text-xl sm:text-2xl font-bold text-slate-900 mt-0.5">{stu.fullName || 'Linked Child'}</h1>
              <p className="text-xs text-slate-500 mt-0.5">
                Adm No: <strong className="font-mono text-slate-800">{stu.admissionNumber}</strong> •{' '}
                {stu.branchName || stu.branchCode || 'Branch'} ({stu.yearName || 'Year'} • {stu.sectionCode || stu.sectionName || 'Section'})
              </p>
            </div>
          </div>
          <Link to="/dashboard/parent/fees" className="inline-flex items-center justify-center px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold">
            {fees.balanceDue > 0 ? 'Pay Fees Online' : 'View Fee Receipts'}
          </Link>
        </div>

        {children.length > 0 && (
          <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100">
            <span className="text-[11px] font-bold uppercase text-slate-400 self-center mr-1 flex items-center gap-1"><Users className="w-3.5 h-3.5" /> Verified Children:</span>
            {children.map((c) => {
              const active = String(c.id) === String(selectedStudentId);
              return (
                <button
                  key={c.id}
                  onClick={() => {
                    setSelectedStudentId(c.id);
                    loadDashboard(c.id);
                  }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all ${
                    active ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {c.fullName} ({c.branchCode || 'Stream'} • {c.sectionCode || 'Sec'})
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Attendance Shortage Alert */}
      {att.percentage != null && att.percentage < 75 && (
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 flex items-center justify-between gap-3 text-xs text-amber-900">
          <div className="flex items-center gap-2 font-semibold">
            <AlertTriangle className="w-4 h-4 text-amber-600" />
            Attendance Shortage Alert: {stu.fullName}'s verified attendance is {att.percentage}% (below institutional 75% threshold).
          </div>
          <Link to="/dashboard/parent/attendance" className="font-bold text-amber-900 underline whitespace-nowrap">Review Dates</Link>
        </div>
      )}

      {/* 2. Child Key Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Child Attendance</span>
            <CalendarCheck className="w-4 h-4 text-emerald-600" />
          </div>
          {att.percentage != null ? (
            <>
              <div className="text-2xl font-bold text-slate-900 mt-2">{att.percentage}%</div>
              <ProgressBar value={att.percentage} variant={att.percentage >= 75 ? 'success' : 'danger'} showPercentage={false} size="sm" className="mt-2" />
              <div className="text-[11px] text-slate-500 mt-1">{att.presentCount} Present • {att.absentCount} Absent • {att.approvedLeavesCount} Approved Leave</div>
            </>
          ) : (
            <div className="text-sm font-medium text-slate-400 mt-3">No attendance sessions recorded</div>
          )}
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Latest Published Result</span>
            <Award className="w-4 h-4 text-indigo-600" />
          </div>
          {exams.recentPublishedResults?.[0] ? (
            <>
              <div className="text-2xl font-bold text-slate-900 mt-2">{Number(exams.recentPublishedResults[0].percentage || 0).toFixed(1)}%</div>
              <div className="text-[11px] text-slate-500 mt-1">{exams.recentPublishedResults[0].examination_title} (Grade {exams.recentPublishedResults[0].grade})</div>
            </>
          ) : (
            <div className="text-sm font-medium text-slate-400 mt-3">No published exam results yet</div>
          )}
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Outstanding Fees</span>
            <CreditCard className="w-4 h-4 text-rose-600" />
          </div>
          {fees.balanceDue != null ? (
            <>
              <div className="text-2xl font-bold text-slate-900 mt-2">{formatINR(fees.balanceDue)}</div>
              <div className="text-[11px] text-slate-500 mt-1">Paid: {formatINR(fees.totalPaid)}</div>
            </>
          ) : (
            <div className="text-sm font-medium text-slate-400 mt-3">Fee ledger not configured</div>
          )}
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Pending Assignments</span>
            <FileText className="w-4 h-4 text-amber-600" />
          </div>
          <div className="text-2xl font-bold text-slate-900 mt-2">{assign.pendingCount ?? 0}</div>
          <div className="text-[11px] text-slate-500 mt-1">Out of {assign.totalCount ?? 0} tasks • {exams.upcoming?.length || 0} Upcoming Exam(s)</div>
        </div>
      </div>

      {/* 3. Timetable, Assignments & Notifications */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2"><Clock className="w-4 h-4 text-blue-600" /> Today's Child Classes (Published)</h2>
            <Link to="/dashboard/parent/timetable" className="text-xs font-semibold text-blue-600 flex items-center gap-1">Weekly View <ArrowRight className="w-3 h-3" /></Link>
          </div>
          {(dash.timetable?.todayClasses || []).length > 0 ? dash.timetable.todayClasses.map((c) => (
            <div key={c.id} className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex justify-between text-xs">
              <div>
                <div className="font-bold text-slate-900">{c.subject_name}</div>
                <div className="text-slate-500">{c.substitute_faculty_name ? `Sub: ${c.substitute_faculty_name}` : c.faculty_name} • Room {c.room_number || c.lab_name || 'TBA'}</div>
              </div>
              <span className="font-mono font-semibold text-slate-700">{String(c.start_time || '').slice(0, 5)}–{String(c.end_time || '').slice(0, 5)}</span>
            </div>
          )) : <p className="text-xs text-slate-400 py-4 text-center">No published classes today.</p>}
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2"><Bell className="w-4 h-4 text-indigo-600" /> Recent College Notifications</h2>
            <Link to="/dashboard/parent/notifications" className="text-xs font-semibold text-blue-600 flex items-center gap-1">Inbox <ArrowRight className="w-3 h-3" /></Link>
          </div>
          {notifs.slice(0, 5).map((n) => (
            <div key={n.id} className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs">
              <div className="font-bold text-slate-900">{n.title}</div>
              <div className="text-slate-600 mt-0.5">{n.message}</div>
            </div>
          ))}
          {!notifs.length && <p className="text-xs text-slate-400 py-4 text-center">No notifications received yet.</p>}
        </div>
      </div>

      {/* 4. Exams, Assignments & Campus Services Monitoring */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2"><GraduationCap className="w-4 h-4 text-indigo-600" /> Exams &amp; Results</h2>
            <Link to="/dashboard/parent/marks" className="text-xs font-semibold text-blue-600">All Results</Link>
          </div>
          {(exams.recentPublishedResults || []).slice(0, 3).map((r) => (
            <div key={r.id} className="p-2.5 rounded-xl bg-emerald-50/50 border border-emerald-200 text-xs">
              <div className="font-bold text-slate-900">{r.examination_title}</div>
              <div className="text-emerald-800">{Number(r.percentage || 0).toFixed(1)}% • Grade {r.grade} • {r.result_status}</div>
            </div>
          ))}
          {(exams.upcoming || []).slice(0, 2).map((ex) => (
            <div key={ex.id} className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs">
              <div className="font-semibold text-slate-900">Upcoming: {ex.title}</div>
              <div className="text-slate-500">{String(ex.start_date || '').slice(0, 10)} → {String(ex.end_date || '').slice(0, 10)}</div>
            </div>
          ))}
          {!(exams.recentPublishedResults || []).length && !(exams.upcoming || []).length && (
            <p className="text-xs text-slate-400">No upcoming exams or published results yet.</p>
          )}
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2"><FileText className="w-4 h-4 text-amber-600" /> Child Assignments</h2>
            <Link to="/dashboard/parent/learning" className="text-xs font-semibold text-blue-600">Monitor</Link>
          </div>
          {(assign.upcomingDeadlines || []).slice(0, 4).map((a) => (
            <div key={a.id} className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between text-xs gap-2">
              <div className="min-w-0">
                <div className="font-bold text-slate-900 truncate">{a.title}</div>
                <div className="text-slate-500">{a.subject_name || 'Subject'} • {a.submission_status}</div>
              </div>
              <span className="font-semibold text-amber-700 whitespace-nowrap">Due {a.due_at ? String(a.due_at).slice(0, 10) : 'Open'}</span>
            </div>
          ))}
          {!(assign.upcomingDeadlines || []).length && <p className="text-xs text-slate-400">No pending assignment deadlines.</p>}
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-3 text-xs">
          <h2 className="text-sm font-bold text-slate-900">Campus Services</h2>
          <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between">
            <span className="flex items-center gap-2 font-semibold"><BookMarked className="w-4 h-4 text-blue-600" /> Library Loans</span>
            <span>
              {dash.library?.active_issued_count || 0} Issued
              {Number(dash.library?.overdue_count || 0) > 0 && <strong className="text-rose-700 ml-1">({dash.library.overdue_count} Overdue)</strong>}
              {' '}• Fines ₹{dash.library?.unpaid_fines || 0}
            </span>
          </div>
          <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
            <div className="flex items-center justify-between font-semibold">
              <span className="flex items-center gap-2"><Bus className="w-4 h-4 text-indigo-600" /> Transport Route</span>
              <span>{dash.transport?.assigned ? dash.transport.route_code || dash.transport.route_name : 'Not Enrolled'}</span>
            </div>
            {dash.transport?.assigned && (
              <div className="text-[11px] text-slate-500 mt-1">Stop: {dash.transport.stop_name || 'Assigned'} • Vehicle {dash.transport.vehicle_number || 'TBA'}</div>
            )}
          </div>
          <Link to="/dashboard/parent/documents" className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between hover:border-blue-300">
            <span className="flex items-center gap-2 font-semibold"><FolderOpen className="w-4 h-4 text-sky-600" /> Child Documents</span>
            <span>{dash.documentsCount ?? 0} File(s)</span>
          </Link>
        </div>
      </div>

      {/* 5. Quick Portal Navigation */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs flex flex-wrap gap-2.5 text-xs font-semibold">
        <Link to="/dashboard/parent/leaves" className="px-3.5 py-2 rounded-xl border border-slate-200 hover:bg-slate-50">Apply for Child Leave</Link>
        <Link to="/dashboard/parent/communication" className="px-3.5 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 flex items-center gap-1.5"><MessageSquare className="w-3.5 h-3.5 text-blue-600" /> Message Class Teacher</Link>
        <Link to="/dashboard/parent/appointments" className="px-3.5 py-2 rounded-xl border border-slate-200 hover:bg-slate-50">Request PTM Appointment</Link>
        <Link to="/dashboard/parent/learning" className="px-3.5 py-2 rounded-xl border border-slate-200 hover:bg-slate-50">Monitor Homework &amp; Assignments</Link>
        <Link to="/dashboard/parent/calendar" className="px-3.5 py-2 rounded-xl border border-slate-200 hover:bg-slate-50">Academic Calendar</Link>
      </div>
    </div>
  );
};

export default ParentDashboard;
