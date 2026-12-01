import React from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import {
  CalendarCheck,
  Award,
  CreditCard,
  Phone,
  ShieldCheck,
  ArrowRight,
  MessageSquare,
  Bell,
} from 'lucide-react';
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

      {/* Clickable Child Performance Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
        <Link to="/dashboard/parent/attendance" className="block group">
          <Card className="border-l-4 border-l-emerald-500 hover:shadow-md transition-shadow h-full">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-slate-500 font-semibold uppercase">Ward Attendance</p>
                <h3 className="text-3xl font-extrabold text-emerald-600 mt-1">92.4%</h3>
                <p className="text-xs text-emerald-700 font-medium mt-1 flex items-center gap-1">
                  <span>Open Attendance History</span>
                  <ArrowRight className="w-3 h-3" />
                </p>
              </div>
              <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                <CalendarCheck className="w-5 h-5" />
              </div>
            </div>
          </Card>
        </Link>

        <Link to="/dashboard/parent/marks" className="block group">
          <Card className="border-l-4 border-l-indigo-500 hover:shadow-md transition-shadow h-full">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-slate-500 font-semibold uppercase">Midterm Exam Score</p>
                <h3 className="text-3xl font-extrabold text-indigo-600 mt-1">474 / 500</h3>
                <p className="text-xs text-indigo-700 font-medium mt-1 flex items-center gap-1">
                  <span>View Full Performance Report</span>
                  <ArrowRight className="w-3 h-3" />
                </p>
              </div>
              <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                <Award className="w-5 h-5" />
              </div>
            </div>
          </Card>
        </Link>

        <Link to="/dashboard/parent/fees" className="block group">
          <Card className="border-l-4 border-l-amber-500 hover:shadow-md transition-shadow h-full">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-slate-500 font-semibold uppercase">Online Fee Ledger</p>
                <h3 className="text-3xl font-extrabold text-slate-900 mt-1">Pay / Dues</h3>
                <p className="text-xs text-amber-700 font-medium mt-1 flex items-center gap-1">
                  <span>Manage Payments & Receipts</span>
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

      {/* Direct Contact & Parent Sections */}
      <Card title="Communication & Institutional Updates" subtitle="Direct channels for parent inquiries, teacher remarks & campus circulars">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <Link
            to="/dashboard/parent/remarks"
            className="p-4 bg-slate-50 hover:bg-blue-50/40 rounded-xl border border-slate-200 hover:border-blue-300 transition-colors block"
          >
            <div className="flex items-center justify-between">
              <p className="font-bold text-slate-800 text-sm flex items-center gap-1.5">
                <MessageSquare className="w-4 h-4 text-indigo-600" />
                Teacher & Counselor Remarks
              </p>
              <ArrowRight className="w-4 h-4 text-slate-400" />
            </div>
            <p className="text-slate-500 mt-1">Prof. K. Satyanarayana • Senior Lecturer in Mathematics</p>
            <p className="text-indigo-600 font-medium mt-2 flex items-center">
              <Phone className="w-3.5 h-3.5 mr-1" />
              <span>View feedback & PTM schedule</span>
            </p>
          </Link>

          <Link
            to="/dashboard/parent/announcements"
            className="p-4 bg-slate-50 hover:bg-emerald-50/40 rounded-xl border border-slate-200 hover:border-emerald-300 transition-colors block"
          >
            <div className="flex items-center justify-between">
              <p className="font-bold text-slate-800 text-sm flex items-center gap-1.5">
                <Bell className="w-4 h-4 text-emerald-600" />
                Official College Announcements
              </p>
              <ArrowRight className="w-4 h-4 text-slate-400" />
            </div>
            <p className="text-slate-500 mt-1">Live examination circulars, holidays & parent notices</p>
            <p className="text-emerald-600 font-medium mt-2 flex items-center">
              <ShieldCheck className="w-3.5 h-3.5 mr-1" />
              <span>Browse latest circulars</span>
            </p>
          </Link>
        </div>
      </Card>
    </div>
  );
};

export default ParentDashboard;
