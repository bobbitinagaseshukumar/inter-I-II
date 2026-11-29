import React from 'react';
import { useAuth } from '../../context/AuthContext';
import { CalendarCheck, Award, CreditCard, BookOpen, AlertCircle, Clock } from 'lucide-react';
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
            Roll No: <span className="font-semibold text-slate-700">2026-MPC-104</span> • Branch:{' '}
            <span className="font-semibold text-indigo-600">MPC (Mathematics, Physics, Chemistry)</span> • Year:{' '}
            <span className="font-semibold text-slate-700">1st Year (Section A)</span>
          </p>
        </div>
        <div>
          <Badge variant="success" className="text-xs px-3 py-1">
            Enrolled & Good Standing
          </Badge>
        </div>
      </div>

      {/* Student Academic Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
        <Card className="border-l-4 border-l-emerald-500">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs text-slate-500 font-semibold uppercase">Overall Attendance</p>
              <h3 className="text-3xl font-extrabold text-emerald-600 mt-1">92.4%</h3>
              <p className="text-xs text-slate-500 mt-1">Eligible for Board Exams (Min 75%)</p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <CalendarCheck className="w-5 h-5" />
            </div>
          </div>
        </Card>

        <Card className="border-l-4 border-l-indigo-500">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs text-slate-500 font-semibold uppercase">Latest Midterm Marks</p>
              <h3 className="text-3xl font-extrabold text-indigo-600 mt-1">94.8%</h3>
              <p className="text-xs text-slate-500 mt-1">Grade: A+ • Rank: 3 in Section</p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <Award className="w-5 h-5" />
            </div>
          </div>
        </Card>

        <Card className="border-l-4 border-l-amber-500">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs text-slate-500 font-semibold uppercase">Fee Status</p>
              <h3 className="text-3xl font-extrabold text-slate-900 mt-1">₹ 0 Dues</h3>
              <p className="text-xs text-emerald-600 font-medium mt-1">Term 1 & 2 Paid via Razorpay</p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
              <CreditCard className="w-5 h-5" />
            </div>
          </div>
        </Card>
      </div>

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
            <div key={s.subject} className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-1">
              <p className="font-bold text-slate-800 text-sm">{s.subject}</p>
              <p className="text-indigo-600 font-medium">{s.faculty}</p>
              <p className="text-slate-500 flex items-center pt-1">
                <Clock className="w-3.5 h-3.5 mr-1" />
                <span>{s.time}</span>
              </p>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
};

export default StudentDashboard;
