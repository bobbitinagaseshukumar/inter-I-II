import React from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import {
  CalendarCheck,
  Award,
  CreditCard,
  BookOpen,
  Clock,
  ArrowRight,
  FileText,
  BookMarked,
  MessageSquare,
} from 'lucide-react';
import Card from '../../components/common/Card';
import Badge from '../../components/common/Badge';

export const StudentDashboard = () => {
  const { user } = useAuth();

  return (
    <div className="space-y-8">
      {/* Student Welcome Header */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <span className="text-xs font-semibold text-indigo-600 uppercase tracking-wider">
            Student Academic Profile
          </span>
          <h2 className="text-2xl font-bold text-slate-900 mt-1">{user?.name || 'Rahul Varma'}</h2>
          <p className="text-xs text-slate-500 mt-1">
            Roll No: <span className="font-semibold text-slate-700">{user?.student_id || '2026-MPC-104'}</span> • Branch:{' '}
            <span className="font-semibold text-indigo-600">MPC (Mathematics, Physics, Chemistry)</span> • Year:{' '}
            <span className="font-semibold text-slate-700">1st Year (Section A)</span>
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="success" className="text-xs px-3 py-1">
            Enrolled & Good Standing
          </Badge>
        </div>
      </div>

      {/* Clickable Student Academic Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
        <Link to="/dashboard/student/attendance" className="block group">
          <Card className="border-l-4 border-l-emerald-500 hover:shadow-md transition-shadow h-full">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-slate-500 font-semibold uppercase">Overall Attendance</p>
                <h3 className="text-3xl font-extrabold text-emerald-600 mt-1">92.4%</h3>
                <p className="text-xs text-slate-500 mt-1 group-hover:text-emerald-700 flex items-center gap-1">
                  <span>View Daily Attendance Register</span>
                  <ArrowRight className="w-3 h-3" />
                </p>
              </div>
              <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                <CalendarCheck className="w-5 h-5" />
              </div>
            </div>
          </Card>
        </Link>

        <Link to="/dashboard/student/marks" className="block group">
          <Card className="border-l-4 border-l-indigo-500 hover:shadow-md transition-shadow h-full">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-slate-500 font-semibold uppercase">Latest Midterm Marks</p>
                <h3 className="text-3xl font-extrabold text-indigo-600 mt-1">94.8%</h3>
                <p className="text-xs text-slate-500 mt-1 group-hover:text-indigo-700 flex items-center gap-1">
                  <span>Open Marks & Report Card</span>
                  <ArrowRight className="w-3 h-3" />
                </p>
              </div>
              <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                <Award className="w-5 h-5" />
              </div>
            </div>
          </Card>
        </Link>

        <Link to="/dashboard/student/fees" className="block group">
          <Card className="border-l-4 border-l-amber-500 hover:shadow-md transition-shadow h-full">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-slate-500 font-semibold uppercase">Fee Status & Dues</p>
                <h3 className="text-3xl font-extrabold text-slate-900 mt-1">Fee Ledger</h3>
                <p className="text-xs text-amber-700 font-medium mt-1 flex items-center gap-1">
                  <span>Pay Fees & Download Receipts</span>
                  <ArrowRight className="w-3 h-3" />
                </p>
              </div>
              <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
                <CreditCard className="w-5 h-5" />
              </div>
            </div>
          </Card>
        </Link>
      </div>

      {/* Quick Portal Sections */}
      <Card title="Student Services & Learning Portals" subtitle="Direct access to classes, homework, study resources, library & support">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
          {[
            { label: 'Class Timetable', desc: 'Weekly period schedule', to: '/dashboard/student/timetable', icon: Clock, color: 'text-blue-600 bg-blue-50' },
            { label: 'Homework Tasks', desc: 'Submissions & deadlines', to: '/dashboard/student/homework', icon: FileText, color: 'text-indigo-600 bg-indigo-50' },
            { label: 'Study Materials', desc: 'Lecture notes & PDFs', to: '/dashboard/student/materials', icon: BookOpen, color: 'text-emerald-600 bg-emerald-50' },
            { label: 'Library Self-Service', desc: 'Browse catalogue & issues', to: '/dashboard/student/library', icon: BookMarked, color: 'text-amber-600 bg-amber-50' },
            { label: 'File Grievance', desc: 'Submit academic support ticket', to: '/dashboard/student/complaints', icon: MessageSquare, color: 'text-rose-600 bg-rose-50' },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.to}
                to={item.to}
                className="p-4 rounded-xl border border-slate-200 bg-white hover:border-blue-400 hover:shadow-xs transition-all flex flex-col justify-between gap-2"
              >
                <div className={`w-8 h-8 rounded-lg ${item.color} flex items-center justify-center`}>
                  <Icon className="w-4 h-4" />
                </div>
                <div>
                  <p className="font-bold text-slate-900">{item.label}</p>
                  <p className="text-[11px] text-slate-500 mt-0.5">{item.desc}</p>
                </div>
              </Link>
            );
          })}
        </div>
      </Card>

      {/* Enrolled Subjects & Faculty Contacts */}
      <Card title="Enrolled Subjects (1st Year MPC)" subtitle="Core curriculum and lab components">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          {[
            { subject: 'Mathematics (1A & 1B)', faculty: 'Prof. K. Satyanarayana', time: '09:00 AM - 10:30 AM' },
            { subject: 'Physics (Theory & Lab)', faculty: 'Dr. V. Prasad Rao', time: '10:45 AM - 12:15 PM' },
            { subject: 'Chemistry (Theory & Lab)', faculty: 'Dr. S. Rajyalakshmi', time: '01:00 PM - 02:30 PM' },
            { subject: 'English Communication', faculty: 'Prof. Anitha Roy', time: '02:45 PM - 03:45 PM' },
            { subject: 'Sanskrit / Telugu', faculty: 'Pt. Rama Sastry', time: '03:45 PM - 04:30 PM' },
          ].map((s) => (
            <Link
              key={s.subject}
              to="/dashboard/student/timetable"
              className="p-4 bg-slate-50 hover:bg-blue-50/40 rounded-xl border border-slate-200 hover:border-blue-300 transition-colors space-y-1 block"
            >
              <p className="font-bold text-slate-800 text-sm">{s.subject}</p>
              <p className="text-indigo-600 font-medium">{s.faculty}</p>
              <p className="text-slate-500 flex items-center pt-1">
                <Clock className="w-3.5 h-3.5 mr-1" />
                <span>{s.time}</span>
              </p>
            </Link>
          ))}
        </div>
      </Card>
    </div>
  );
};

export default StudentDashboard;
