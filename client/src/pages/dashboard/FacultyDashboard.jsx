import React from 'react';
import { useAuth } from '../../context/AuthContext';
import { BookOpen, CalendarCheck, Award, Users, CheckCircle2, FileText } from 'lucide-react';
import Card from '../../components/common/Card';
import Badge from '../../components/common/Badge';
import Button from '../../components/common/Button';

export const FacultyDashboard = () => {
  const { user } = useAuth();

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
            <span className="font-semibold text-slate-700">EMP-SCI-014</span> • Assigned Branches:{' '}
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
            <div className="p-3 bg-indigo-50 border border-indigo-100 rounded-lg">
              <div className="flex justify-between font-bold text-indigo-950">
                <span>Physics 1A</span>
                <span>09:00 AM - 10:30 AM</span>
              </div>
              <p className="text-indigo-700 mt-0.5">MPC 1st Year • Section A (Room 204)</p>
            </div>
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg">
              <div className="flex justify-between font-bold text-slate-800">
                <span>Physics Practical Lab</span>
                <span>01:30 PM - 03:30 PM</span>
              </div>
              <p className="text-slate-600 mt-0.5">BiPC 2nd Year • Physics Lab (Block B)</p>
            </div>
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
            <Button size="sm" variant="primary" className="w-full">
              Open Afternoon Attendance Roster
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
            <Button size="sm" variant="secondary" className="w-full">
              Review & Finalize Marks Sheet
            </Button>
          </div>
        </Card>
      </div>
    </div>
  );
};

export default FacultyDashboard;
