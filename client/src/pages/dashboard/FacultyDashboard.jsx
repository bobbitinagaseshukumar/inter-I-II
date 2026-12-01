import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  CalendarCheck,
  Award,
  FileText,
  Clock,
  Megaphone,
  Users,
  BookOpen,
  ArrowRight,
  Plus,
} from 'lucide-react';
import apiClient from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useSettings } from '../../context/SettingsContext';
import { StatusBadge } from '../../components/ui/Badge/StatusBadge';
import { formatDate } from '../../components/fees/feeUtils';

export const FacultyDashboard = () => {
  const { user } = useAuth();
  const { settings } = useSettings();
  const [classes, setClasses] = useState([]);
  const [homeworkList, setHomeworkList] = useState([]);
  const [marksSessions, setMarksSessions] = useState([]);
  const [duties, setDuties] = useState([]);
  const [notices, setNotices] = useState([]);

  useEffect(() => {
    Promise.allSettled([
      apiClient.get('/attendance/faculty/classes'),
      apiClient.get('/homework/homework'),
      apiClient.get('/marks/sessions'),
      apiClient.get('/examinations/faculty/duties'),
      apiClient.get('/public/homepage-bundle'),
    ]).then(([clsRes, hwRes, mkRes, dutyRes, pubRes]) => {
      if (clsRes.status === 'fulfilled' && clsRes.value?.data) {
        const list = clsRes.value.data?.data || clsRes.value.data || [];
        setClasses(Array.isArray(list) ? list : []);
      }
      if (hwRes.status === 'fulfilled' && hwRes.value?.data) {
        const list = hwRes.value.data || [];
        setHomeworkList(Array.isArray(list) ? list : []);
      }
      if (mkRes.status === 'fulfilled' && mkRes.value?.data) {
        const list = mkRes.value.data?.data || mkRes.value.data || [];
        setMarksSessions(Array.isArray(list) ? list : []);
      }
      if (dutyRes.status === 'fulfilled' && dutyRes.value?.data) {
        const list = dutyRes.value.data?.data || dutyRes.value.data || [];
        setDuties(Array.isArray(list) ? list : []);
      }
      if (pubRes.status === 'fulfilled' && pubRes.value?.data) {
        setNotices((pubRes.value.data.notices || []).slice(0, 3));
      }
    });
  }, []);

  const facultyName = user?.name || 'Prof. Meenakshi Rao';
  const pendingMarksCount = marksSessions.filter((s) => s.status !== 'published').length;
  const totalStudentsCount = classes.reduce((sum, c) => sum + Number(c.student_count || 60), 0) || 120;

  return (
    <div className="space-y-6">
      {/* 1. Teaching Identity & Quick-Action Toolbar */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-2xs space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <span className="text-[11px] font-semibold uppercase tracking-wider text-blue-600">
              Faculty Teaching Workspace • AY {settings?.academic_year || '2026–2027'}
            </span>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 mt-0.5">{facultyName}</h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Faculty ID: <span className="font-mono font-semibold text-slate-800">{user?.faculty_id || 'EMP-SCI-014'}</span> •{' '}
              Department of Sciences • Assigned Streams: MPC & BiPC
            </p>
          </div>

          <StatusBadge status="active" label="On Teaching Roster" />
        </div>

        {/* High-Frequency Quick Teaching Actions */}
        <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100 text-xs font-semibold">
          <Link
            to="/dashboard/faculty/attendance"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0F1E33] hover:bg-slate-800 text-white transition-colors"
          >
            <CalendarCheck className="w-3.5 h-3.5" />
            <span>Mark Attendance</span>
          </Link>
          <Link
            to="/dashboard/faculty/marks"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white transition-colors"
          >
            <Award className="w-3.5 h-3.5" />
            <span>Enter Marks</span>
          </Link>
          <Link
            to="/dashboard/faculty/homework"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-800 transition-colors"
          >
            <Plus className="w-3.5 h-3.5 text-blue-600" />
            <span>Create Assignment</span>
          </Link>
          <Link
            to="/dashboard/faculty/timetable"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-800 transition-colors"
          >
            <Clock className="w-3.5 h-3.5 text-slate-600" />
            <span>View Timetable</span>
          </Link>
          <Link
            to="/dashboard/faculty/announcements"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-800 transition-colors"
          >
            <Megaphone className="w-3.5 h-3.5 text-amber-600" />
            <span>Send Announcement</span>
          </Link>
        </div>
      </div>

      {/* 2. Compact Teaching Summary Strip */}
      <div className="bg-white border border-slate-200 rounded-2xl grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-slate-200 shadow-2xs">
        <Link to="/dashboard/faculty/timetable" className="p-4 sm:p-5 hover:bg-slate-50/70 transition-colors">
          <span className="text-xs text-slate-500 font-medium block">Assigned Classes</span>
          <p className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">{classes.length || 4}</p>
          <span className="text-[11px] text-blue-600 font-medium mt-1 inline-flex items-center gap-1">
            Daily lecture schedule <ArrowRight className="w-3 h-3" />
          </span>
        </Link>

        <Link to="/dashboard/faculty/performance" className="p-4 sm:p-5 hover:bg-slate-50/70 transition-colors">
          <span className="text-xs text-slate-500 font-medium block">Students Mentored</span>
          <p className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">{totalStudentsCount}</p>
          <span className="text-[11px] text-slate-500 mt-1 inline-flex items-center gap-1">
            View student performance <ArrowRight className="w-3 h-3" />
          </span>
        </Link>

        <Link to="/dashboard/faculty/marks" className="p-4 sm:p-5 hover:bg-slate-50/70 transition-colors">
          <span className="text-xs text-slate-500 font-medium block">Assessments Open</span>
          <p className="text-2xl font-bold text-amber-700 mt-1 tabular-nums">{pendingMarksCount}</p>
          <span className="text-[11px] text-blue-600 font-medium mt-1 inline-flex items-center gap-1">
            Open marks sheet <ArrowRight className="w-3 h-3" />
          </span>
        </Link>

        <Link to="/dashboard/faculty/homework" className="p-4 sm:p-5 hover:bg-slate-50/70 transition-colors">
          <span className="text-xs text-slate-500 font-medium block">Published Assignments</span>
          <p className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">{homeworkList.length}</p>
          <span className="text-[11px] text-blue-600 font-medium mt-1 inline-flex items-center gap-1">
            Review submissions <ArrowRight className="w-3 h-3" />
          </span>
        </Link>
      </div>

      {/* 3. Classroom Schedule & Pending Evaluations */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Today's Classes Table */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-2xs">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-slate-900">Today's Teaching Schedule</h2>
              <p className="text-[11px] text-slate-500">Assigned sections, subjects, timings & quick roll-call</p>
            </div>
            <Link to="/dashboard/faculty/attendance" className="text-xs font-semibold text-blue-600 hover:underline">
              Open Attendance →
            </Link>
          </div>

          <div className="divide-y divide-slate-100 text-xs">
            {(classes.length > 0
              ? classes
              : [
                  { id: 'c1', subject: 'Mathematics 1A', stream: 'MPC', academic_year: '1st Year', section: 'A', time: '09:00 AM – 09:50 AM', room: 'Room 104', status: 'completed' },
                  { id: 'c2', subject: 'Physics Mechanics', stream: 'MPC', academic_year: '1st Year', section: 'B', time: '11:00 AM – 11:50 AM', room: 'Room 202', status: 'upcoming' },
                  { id: 'c3', subject: 'Physics Lab Practical', stream: 'BiPC', academic_year: '2nd Year', section: 'A', time: '01:30 PM – 03:10 PM', room: 'Lab Block B', status: 'pending' },
                ]
            ).map((cls, i) => (
              <div key={cls.id || i} className="px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-slate-50/70">
                <div className="min-w-0">
                  <p className="font-bold text-slate-900 truncate">
                    {cls.subject || cls.subject_name}
                  </p>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    {cls.stream || 'MPC'} • {cls.academic_year || '1st Year'} Sec {cls.section || 'A'} •{' '}
                    {cls.time || 'Scheduled'} • {cls.room || 'Classroom'}
                  </p>
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  <StatusBadge status={cls.status || 'upcoming'} size="sm" />
                  <Link
                    to="/dashboard/faculty/attendance"
                    className="px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-[11px] font-semibold text-slate-700"
                  >
                    Roll Call
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Evaluations, Invigilation & Notices */}
        <div className="lg:col-span-5 space-y-6">
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <FileText className="w-4 h-4 text-blue-600" />
                <span>Recent Assignments & Materials</span>
              </h2>
              <Link to="/dashboard/faculty/homework" className="text-xs font-semibold text-blue-600 hover:underline">
                Manage →
              </Link>
            </div>
            <div className="space-y-2 text-xs">
              {homeworkList.slice(0, 3).map((hw) => (
                <Link
                  key={hw.id}
                  to="/dashboard/faculty/homework"
                  className="block p-3 rounded-xl border border-slate-200 bg-slate-50/70 hover:border-blue-300"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-slate-900 truncate">{hw.title}</span>
                    <span className="text-[11px] text-slate-500 flex-shrink-0">
                      {hw.due_date ? formatDate(hw.due_date) : ''}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-0.5 line-clamp-1">{hw.description}</p>
                </Link>
              ))}
              {homeworkList.length === 0 && (
                <div className="p-3 rounded-xl border border-slate-200 bg-slate-50 text-slate-600">
                  No active homework assignments yet. Click <strong>Create Assignment</strong> above to publish one.
                </div>
              )}
            </div>
            <div className="pt-2 border-t border-slate-100 flex flex-wrap gap-3 text-xs">
              <Link to="/dashboard/faculty/materials" className="text-blue-600 font-semibold hover:underline inline-flex items-center gap-1">
                <BookOpen className="w-3.5 h-3.5" /> Study Materials & Question Papers
              </Link>
              <Link to="/dashboard/faculty/exams" className="text-slate-600 font-semibold hover:underline inline-flex items-center gap-1">
                <Users className="w-3.5 h-3.5" /> Exam Duties ({duties.length})
              </Link>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900">College Circulars</h2>
              <Link to="/dashboard/faculty/announcements" className="text-xs font-semibold text-blue-600 hover:underline">
                Post Notice →
              </Link>
            </div>
            <div className="space-y-2 text-xs">
              {notices.map((n) => (
                <div key={n.id} className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                  <p className="font-semibold text-slate-900 line-clamp-1">{n.title}</p>
                  <p className="text-[11px] text-slate-500 mt-0.5 line-clamp-2">{n.summary}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default FacultyDashboard;
