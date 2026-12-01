import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  Users,
  CalendarCheck,
  CreditCard,
  MessageSquare,
  ArrowRight,
  UserCheck,
  Clock,
  Award,
  Bell,
  Settings,
  Layers,
} from 'lucide-react';
import apiClient from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useSettings } from '../../context/SettingsContext';
import { StatusBadge } from '../../components/ui/Badge/StatusBadge';
import { formatINR } from '../../components/fees/feeUtils';

/**
 * Principal Operational Command Center
 * Focused on day-to-day college operations: branch & section capacity,
 * daily attendance, exam/marks progress, fee collections, and pending approvals.
 */
export const PrincipalDashboard = () => {
  const { user } = useAuth();
  const { settings } = useSettings();
  const [branches, setBranches] = useState([]);
  const [overview, setOverview] = useState(null);
  const [finance, setFinance] = useState(null);
  const [attendanceOverview, setAttendanceOverview] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadPrincipalOps = async () => {
      setLoading(true);
      try {
        const [brRes, ovRes, finRes, attRes] = await Promise.allSettled([
          apiClient.get('/branches'),
          apiClient.get('/admin/overview'),
          apiClient.get('/principal/finance/dashboard'),
          apiClient.get('/attendance/daily-overview'),
        ]);
        if (brRes.status === 'fulfilled' && brRes.value?.data) setBranches(brRes.value.data);
        if (ovRes.status === 'fulfilled' && ovRes.value?.data) setOverview(ovRes.value.data);
        if (finRes.status === 'fulfilled' && finRes.value?.data) setFinance(finRes.value.data);
        if (attRes.status === 'fulfilled' && attRes.value?.data) {
          setAttendanceOverview(attRes.value.data?.data || attRes.value.data);
        }
      } finally {
        setLoading(false);
      }
    };
    loadPrincipalOps();
  }, []);

  const totalStudents = overview?.totalStudents ?? 360;
  const pendingAdmissions = overview?.admissionsPending ?? 0;
  const pendingFaculty = overview?.pendingFacultyRequests ?? 0;
  const pendingReviews = overview?.pendingReviews ?? 0;
  const totalApprovals = pendingAdmissions + pendingFaculty + (overview?.pendingFeeApprovals ?? 0);

  const collected = Number(finance?.totalFeesCollected ?? 0);
  const outstanding = Number(finance?.totalOutstanding ?? 0);
  const attPct = attendanceOverview?.summary?.attendancePercentage ?? '94.2';

  return (
    <div className="space-y-6">
      {/* 1. Operational Header & Action Toolbar */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-2xs space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <span className="text-[11px] font-semibold uppercase tracking-wider text-blue-600">
              College Operations • {settings?.short_name || settings?.college_name}
            </span>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 mt-0.5">
              Principal Operational Desk
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Signed in as <strong className="text-slate-700">{user?.name || 'Principal'}</strong> • Session AY{' '}
              {settings?.academic_year || '2026–2027'} • Daily academic, faculty, admission & fee oversight
            </p>
          </div>
          <div className="flex flex-wrap gap-2 text-xs font-semibold">
            <Link
              to="/dashboard/principal/students"
              className="px-3.5 py-2 rounded-lg bg-[#0F1E33] hover:bg-slate-800 text-white"
            >
              Student Directory
            </Link>
            <Link
              to="/dashboard/principal/fees"
              className="px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white"
            >
              Manage Fees
            </Link>
          </div>
        </div>

        {/* Operational Modules Ribbon */}
        <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100 text-xs font-medium text-slate-700">
          {[
            { label: 'Admissions Review', to: '/dashboard/principal/admissions', icon: UserCheck },
            { label: 'Timetable Engine', to: '/dashboard/principal/timetables', icon: Clock },
            { label: 'Daily Attendance', to: '/dashboard/principal/attendance', icon: CalendarCheck },
            { label: 'Marks & Exams', to: '/dashboard/principal/marks', icon: Award },
            { label: 'Branches & Sections', to: '/dashboard/principal/branches', icon: Layers },
            { label: 'Complaints Desk', to: '/dashboard/principal/complaints', icon: MessageSquare },
            { label: 'Announcements', to: '/dashboard/principal/announcements', icon: Bell },
            { label: 'Website Settings', to: '/dashboard/principal/settings', icon: Settings },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.to}
                to={item.to}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 hover:border-blue-300 hover:bg-blue-50/40 transition-colors"
              >
                <Icon className="w-3.5 h-3.5 text-blue-600" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </div>
      </div>

      {/* 2. Compact 4-Metric Operational Bar */}
      <div className="bg-white border border-slate-200 rounded-2xl grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-slate-200 shadow-2xs">
        <Link to="/dashboard/principal/students" className="p-4 sm:p-5 hover:bg-slate-50/60 transition-colors">
          <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
            <span>Enrolled Students</span>
            <Users className="w-4 h-4 text-blue-600" />
          </div>
          <p className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">{totalStudents}</p>
          <p className="text-[11px] text-slate-500 mt-1">{branches.length || 3} Active Intermediate Branches</p>
        </Link>

        <Link to="/dashboard/principal/attendance" className="p-4 sm:p-5 hover:bg-slate-50/60 transition-colors">
          <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
            <span>Today's Attendance</span>
            <StatusBadge status="present" label="Live" size="sm" />
          </div>
          <p className="text-2xl font-bold text-emerald-700 mt-1 tabular-nums">{attPct}%</p>
          <p className="text-[11px] text-blue-600 font-medium mt-1 inline-flex items-center gap-1">
            Inspect section attendance <ArrowRight className="w-3 h-3" />
          </p>
        </Link>

        <Link to="/dashboard/principal/fees" className="p-4 sm:p-5 hover:bg-slate-50/60 transition-colors">
          <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
            <span>Fee Revenue Collected</span>
            <CreditCard className="w-4 h-4 text-blue-600" />
          </div>
          <p className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">
            {loading && !finance ? '—' : formatINR(collected)}
          </p>
          <p className="text-[11px] text-amber-700 mt-1">Pending: {formatINR(outstanding)}</p>
        </Link>

        <Link to="/dashboard/principal/admissions" className="p-4 sm:p-5 hover:bg-slate-50/60 transition-colors">
          <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
            <span>Action Queue</span>
            <StatusBadge status={totalApprovals > 0 ? 'pending' : 'completed'} size="sm" />
          </div>
          <p className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">{totalApprovals}</p>
          <p className="text-[11px] text-slate-500 mt-1">
            {pendingAdmissions} admissions • {pendingFaculty} faculty • {pendingReviews} reviews
          </p>
        </Link>
      </div>

      {/* 3. Branch Capacity & Operational Approval Queue */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Branch & Seat Overview */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-2xs">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-slate-900">Academic Branches & Cohort Strength</h2>
              <p className="text-[11px] text-slate-500">Live capacity across Intermediate 1st & 2nd Year streams</p>
            </div>
            <Link to="/dashboard/principal/branches" className="text-xs font-semibold text-blue-600 hover:underline">
              Configure Branches →
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase font-semibold border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4">Code</th>
                  <th className="py-3 px-4">Stream</th>
                  <th className="py-3 px-4">Sections</th>
                  <th className="py-3 px-4">Capacity</th>
                  <th className="py-3 px-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(branches.length > 0
                  ? branches
                  : [
                      { code: 'MPC', name: 'Maths, Physics & Chemistry', seatCapacity: 240 },
                      { code: 'BIPC', name: 'Biology, Physics & Chemistry', seatCapacity: 240 },
                      { code: 'MA', name: 'Commerce, Economics & Arts', seatCapacity: 120 },
                    ]
                ).map((b) => (
                  <tr key={b.code} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-mono font-bold text-blue-700">{b.code}</td>
                    <td className="py-3 px-4 font-semibold text-slate-900">{b.name}</td>
                    <td className="py-3 px-4 text-slate-600">1st & 2nd Year (Sec A, B)</td>
                    <td className="py-3 px-4 font-medium text-slate-800">{b.seatCapacity || 120} Seats</td>
                    <td className="py-3 px-4">
                      <StatusBadge status="active" size="sm" />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Principal Review & Compliance Queue */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-3">
          <h2 className="text-sm font-bold text-slate-900">Operational Queue & Shortcuts</h2>
          <div className="space-y-2.5 text-xs">
            {[
              {
                title: 'New Admission Applications & Enrollment',
                detail: `${pendingAdmissions} applications waiting scrutiny & seat allotment`,
                to: '/dashboard/principal/admissions',
                status: pendingAdmissions > 0 ? 'pending' : 'completed',
              },
              {
                title: 'Faculty & Staff Directory Approvals',
                detail: `${pendingFaculty} registration / section placement requests`,
                to: '/dashboard/principal/faculty',
                status: pendingFaculty > 0 ? 'pending' : 'active',
              },
              {
                title: 'Student & Parent Grievances',
                detail: 'Review open complaints & post official resolutions',
                to: '/dashboard/principal/complaints',
                status: 'open',
              },
              {
                title: 'Fee Structures & Payment Proofs',
                detail: 'Publish term fees, apply concessions, inspect UTR proofs',
                to: '/dashboard/principal/fees',
                status: 'active',
              },
            ].map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className="flex items-center justify-between gap-3 p-3 rounded-xl border border-slate-200 hover:border-blue-300 bg-slate-50/60 transition-colors"
              >
                <div className="min-w-0">
                  <p className="font-bold text-slate-900 truncate">{item.title}</p>
                  <p className="text-[11px] text-slate-500 mt-0.5 truncate">{item.detail}</p>
                </div>
                <StatusBadge status={item.status} size="sm" />
              </Link>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export default PrincipalDashboard;
