import React from 'react';
import { useAuth } from '../../context/AuthContext';
import { Users, CalendarCheck, Award, CreditCard, CheckCircle2, Phone, ShieldCheck } from 'lucide-react';
import Card from '../../components/common/Card';
import Badge from '../../components/common/Badge';

export const ParentDashboard = () => {
  const { user } = useAuth();

  return (
    <div className="space-y-8">
      {/* Parent Welcome Banner */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <span className="text-xs font-semibold text-indigo-600 uppercase tracking-wider">
            Parent & Guardian Portal
          </span>
          <h2 className="text-2xl font-bold text-slate-900 mt-1">{user?.name || 'Suresh Varma'}</h2>
          <p className="text-xs text-slate-500 mt-1">
            Linked Ward:{' '}
            <span className="font-semibold text-indigo-600">Rahul Varma (Roll: 2026-MPC-104)</span> • Intermediate 1st Year (MPC)
          </p>
        </div>
        <div>
          <Badge variant="primary" className="text-xs px-3 py-1">
            Multi-Child Monitoring Enabled
          </Badge>
        </div>
      </div>

      {/* Child Performance Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
        <Card className="border-l-4 border-l-emerald-500">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs text-slate-500 font-semibold uppercase">Ward Attendance</p>
              <h3 className="text-3xl font-extrabold text-emerald-600 mt-1">92.4%</h3>
              <p className="text-xs text-emerald-700 font-medium mt-1">Present Today • Verified</p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <CalendarCheck className="w-5 h-5" />
            </div>
          </div>
        </Card>

        <Card className="border-l-4 border-l-indigo-500">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs text-slate-500 font-semibold uppercase">Midterm Exam Score</p>
              <h3 className="text-3xl font-extrabold text-indigo-600 mt-1">474 / 500</h3>
              <p className="text-xs text-slate-500 mt-1">Class Rank: 3rd in Section A</p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <Award className="w-5 h-5" />
            </div>
          </div>
        </Card>

        <Card className="border-l-4 border-l-amber-500">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs text-slate-500 font-semibold uppercase">Annual Fee Ledger</p>
              <h3 className="text-3xl font-extrabold text-slate-900 mt-1">Cleared</h3>
              <p className="text-xs text-emerald-600 font-medium mt-1">Receipt #RCP-2026-8821 Generated</p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
              <CreditCard className="w-5 h-5" />
            </div>
          </div>
        </Card>
      </div>

      {/* Direct Contact with Principal & Class Teacher */}
      <Card title="Institutional Direct Support" subtitle="Official channels for parent inquiries">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div className="p-4 bg-slate-50 rounded-xl border border-slate-200">
            <p className="font-bold text-slate-800 text-sm">Class Teacher: Prof. K. Satyanarayana</p>
            <p className="text-slate-500 mt-1">Senior Lecturer in Mathematics</p>
            <p className="text-indigo-600 font-medium mt-2 flex items-center">
              <Phone className="w-3.5 h-3.5 mr-1" />
              <span>Office Hours: 04:30 PM - 05:30 PM Weekdays</span>
            </p>
          </div>
          <div className="p-4 bg-slate-50 rounded-xl border border-slate-200">
            <p className="font-bold text-slate-800 text-sm">Principal's Grievance Cell</p>
            <p className="text-slate-500 mt-1">Direct escalation of academic or facility issues</p>
            <p className="text-emerald-600 font-medium mt-2 flex items-center">
              <ShieldCheck className="w-3.5 h-3.5 mr-1" />
              <span>Direct confidential ticket response within 24 hours</span>
            </p>
          </div>
        </div>
      </Card>
    </div>
  );
};

export default ParentDashboard;
