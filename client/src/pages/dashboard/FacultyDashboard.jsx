import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import {
  Award,
  CheckCircle2,
  FileText,
  Clock,
  FolderOpen,
  BookMarked,
  CalendarCheck,
} from 'lucide-react';
import Card from '../../components/common/Card';
import Badge from '../../components/common/Badge';
import Button from '../../components/common/Button';

export const FacultyDashboard = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  return (
    <div className="space-y-8">
      {/* Faculty Profile Banner */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <span className="text-xs font-semibold text-indigo-600 uppercase tracking-wider">
            Faculty Teaching Workspace
          </span>
          <h2 className="text-2xl font-bold text-slate-900 mt-1">{user?.name || 'Prof. Meenakshi Rao'}</h2>
          <p className="text-xs text-slate-500 mt-1">
            Department: <span className="font-semibold text-slate-700">Department of Sciences</span> • Code:{' '}
            <span className="font-semibold text-slate-700">{user?.faculty_id || 'EMP-SCI-014'}</span> • Assigned Branches:{' '}
            <span className="font-semibold text-indigo-600">MPC 1st Year, BiPC 2nd Year</span>
          </p>
        </div>
        <div className="flex space-x-2">
          <Badge variant="success">Active Faculty Member</Badge>
        </div>
      </div>

      {/* Quick Action Teaching Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
        <Card title="Today's Assigned Classes" subtitle="Intermediate Lecture Schedule">
          <div className="space-y-3 text-xs">
            <Link
              to="/dashboard/faculty/timetable"
              className="block p-3 bg-indigo-50 hover:bg-indigo-100/80 border border-indigo-100 rounded-lg transition-colors"
            >
              <div className="flex justify-between font-bold text-indigo-950">
                <span>Physics 1A</span>
                <span>09:00 AM - 10:30 AM</span>
              </div>
              <p className="text-indigo-700 mt-0.5">MPC 1st Year • Section A (Room 204)</p>
            </Link>
            <Link
              to="/dashboard/faculty/timetable"
              className="block p-3 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors"
            >
              <div className="flex justify-between font-bold text-slate-800">
                <span>Physics Practical Lab</span>
                <span>01:30 PM - 03:30 PM</span>
              </div>
              <p className="text-slate-600 mt-0.5">BiPC 2nd Year • Physics Lab (Block B)</p>
            </Link>
          </div>
        </Card>

        <Card title="Attendance Desk" subtitle="Daily presence registry">
          <div className="space-y-4 text-xs">
            <p className="text-slate-600 leading-relaxed">
              Attendance must be submitted within 30 minutes of session commencement.
            </p>
            <div className="flex items-center space-x-2 text-emerald-600 font-medium">
              <CheckCircle2 className="w-4 h-4" />
              <span>Morning Session Attendance Submitted (100%)</span>
            </div>
            <Button
              size="sm"
              variant="primary"
              className="w-full"
              onClick={() => navigate('/dashboard/faculty/attendance')}
            >
              Open Attendance Roster
            </Button>
          </div>
        </Card>

        <Card title="Examinations & Marks" subtitle="Quarterly & Unit Assessments">
          <div className="space-y-4 text-xs">
            <p className="text-slate-600 leading-relaxed">
              Unit Test 2 Marks entry open until 5:00 PM Friday.
            </p>
            <div className="flex items-center space-x-2 text-indigo-600 font-medium">
              <Award className="w-4 h-4" />
              <span>MPC 1st Year Physics: 58/60 Marks Entered</span>
            </div>
            <Button
              size="sm"
              variant="secondary"
              className="w-full"
              onClick={() => navigate('/dashboard/faculty/marks')}
            >
              Review & Finalize Marks Sheet
            </Button>
          </div>
        </Card>
      </div>

      {/* Additional Coursework & Faculty Modules */}
      <Card title="Coursework, Resources & Library" subtitle="Direct access to faculty tools">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          {[
            { label: 'Mark Attendance', desc: 'Period-wise student roll call', to: '/dashboard/faculty/attendance', icon: CalendarCheck, color: 'text-emerald-600 bg-emerald-50' },
            { label: 'Class Timetable', desc: 'Teaching schedule & swaps', to: '/dashboard/faculty/timetable', icon: Clock, color: 'text-blue-600 bg-blue-50' },
            { label: 'Homework Assignments', desc: 'Publish & grade submissions', to: '/dashboard/faculty/homework', icon: FileText, color: 'text-indigo-600 bg-indigo-50' },
            { label: 'Study Resources', desc: 'Upload notes & question papers', to: '/dashboard/faculty/materials', icon: FolderOpen, color: 'text-amber-600 bg-amber-50' },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.to}
                to={item.to}
                className="p-4 rounded-xl border border-slate-200 bg-white hover:border-blue-400 hover:shadow-xs transition-all flex items-start gap-3"
              >
                <div className={`w-9 h-9 rounded-lg ${item.color} flex items-center justify-center flex-shrink-0`}>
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
        <div className="mt-3 pt-3 border-t border-slate-100 flex justify-end">
          <Link
            to="/dashboard/faculty/library"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 hover:underline"
          >
            <BookMarked className="w-4 h-4" />
            Open Faculty Library & E-Resources →
          </Link>
        </div>
      </Card>
    </div>
  );
};

export default FacultyDashboard;
