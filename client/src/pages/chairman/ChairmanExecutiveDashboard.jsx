import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  Shield,
  Users,
  UserPlus,
  Building2,
  Layers,
  Wallet,
  CalendarCheck,
  FileSpreadsheet,
  MessageSquare,
  Megaphone,
  Award,
  Globe,
  ClipboardCheck,
  Briefcase,
  ArrowRight,
  RefreshCw,
  Clock,
  Activity,
} from 'lucide-react';
import apiClient from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useSettings } from '../../context/SettingsContext';
import { formatINR, formatDate } from '../../components/fees/feeUtils';
import { ChairmanHeader, StatTile } from './ChairmanShared';

const QUICK_ACTIONS = [
  { label: 'New Academic Year', sub: 'Create & activate term', to: '/dashboard/chairman/academic-years', icon: CalendarCheck, tone: 'bg-blue-50 text-blue-700 border-blue-200' },
  { label: 'Add Branch / Course', sub: 'Streams & capacity', to: '/dashboard/chairman/branches', icon: Building2, tone: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
  { label: 'Add Section', sub: 'Classrooms & mentors', to: '/dashboard/chairman/sections', icon: Layers, tone: 'bg-violet-50 text-violet-700 border-violet-200' },
  { label: 'Enroll Student', sub: 'Profile + Parent + Fee', to: '/dashboard/chairman/students/add', icon: UserPlus, tone: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  { label: 'Add Faculty', sub: 'Lecturers & roles', to: '/dashboard/chairman/faculty/add', icon: Users, tone: 'bg-teal-50 text-teal-700 border-teal-200' },
  { label: 'Create Exam', sub: 'Schedule & papers', to: '/dashboard/chairman/examinations/create', icon: ClipboardCheck, tone: 'bg-amber-50 text-amber-700 border-amber-200' },
  { label: 'Assign Fee Structure', sub: 'Categories & dues', to: '/dashboard/chairman/fees/assign', icon: Wallet, tone: 'bg-sky-50 text-sky-700 border-sky-200' },
  { label: 'Publish Topper / News', sub: 'Homepage updates', to: '/dashboard/chairman/publications/toppers', icon: Award, tone: 'bg-rose-50 text-rose-700 border-rose-200' },
  { label: 'Edit Website Content', sub: 'Banner, footer, media', to: '/dashboard/chairman/website/homepage', icon: Globe, tone: 'bg-slate-100 text-slate-800 border-slate-200' },
  { label: 'Send Official Email', sub: 'Circulars & dispatch', to: '/dashboard/chairman/communication/email', icon: Megaphone, tone: 'bg-cyan-50 text-cyan-700 border-cyan-200' },
];

export const ChairmanExecutiveDashboard = ({ mode = 'overview' }) => {
  const { user } = useAuth();
  const { settings } = useSettings();
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState(null);
  const [switchingYear, setSwitchingYear] = useState(false);

  const loadOverview = async () => {
    setLoading(true);
    try {
      const res = await apiClient.get('/chairman-control/overview');
      if (res?.success && res.data) setData(res.data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOverview();
  }, []);

  const handleActivateYear = async (yearId) => {
    if (!yearId) return;
    setSwitchingYear(true);
    try {
      await apiClient.post(`/academics/years/${yearId}/activate`);
      await loadOverview();
    } finally {
      setSwitchingYear(false);
    }
  };

  const timelineRows = (data?.recentTimeline || []).map((ev, idx) => ({
    id: ev.id || idx,
    category: ev.category || ev.entity_type || 'AUDIT',
    title: ev.title || ev.action || 'Activity',
    subtitle: ev.subtitle || ev.reason || ev.actor_name || 'System Action',
    occurred_at: ev.occurred_at || ev.created_at,
  }));

  if (mode === 'activity') {
    const timeline = timelineRows;
    return (
      <div className="space-y-6">
        <ChairmanHeader
          eyebrow="Executive Overview • Activity Log"
          title="Live Institutional Activity Timeline"
          subtitle="Real-time ledger of official admissions, verified fee collections, faculty changes, and administrative audit actions."
          actions={
            <button
              type="button"
              onClick={loadOverview}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh Feed</span>
            </button>
          }
        />

        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
          <div className="p-4 border-b border-slate-100 flex items-center justify-between">
            <span className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Activity className="w-4 h-4 text-blue-600" />
              Chronological Institutional Feed ({timeline.length} events)
            </span>
          </div>
          {loading ? (
            <div className="p-8 text-center text-xs text-slate-500">Loading timeline from database...</div>
          ) : timeline.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">No recent operational events recorded yet.</div>
          ) : (
            <div className="divide-y divide-slate-100">
              {timelineRows.map((item, idx) => (
                <div key={`${item.category}-${item.id}-${idx}`} className="p-4 flex items-start justify-between gap-4 hover:bg-slate-50/70">
                  <div className="flex items-start gap-3">
                    <span className="mt-0.5 px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider bg-blue-50 text-blue-700 border border-blue-200">
                      {item.category}
                    </span>
                    <div>
                      <p className="text-xs font-bold text-slate-900">{item.title}</p>
                      <p className="text-[11px] text-slate-500 mt-0.5">{item.subtitle || 'System Action'}</p>
                    </div>
                  </div>
                  <span className="text-[11px] text-slate-400 whitespace-nowrap flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    {formatDate(item.occurred_at)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  const totalAssigned = Number(data?.totalAssignedFees || 0);
  const totalCollected = Number(data?.totalRevenueCollected || 0);
  const totalDues = Number(data?.totalOutstandingDues || 0);
  const recoveryPct = totalAssigned > 0 ? Math.min(100, Math.round((totalCollected / totalAssigned) * 100)) : 0;
  const attPct = typeof data?.overallAttendance === 'object' ? (data.overallAttendance?.percentage ?? 100) : (data?.overallAttendance ?? 100);
  const upcomingExamsCount = Array.isArray(data?.upcomingExaminations) ? data.upcomingExaminations.length : (data?.upcomingExaminations ?? 0);

  return (
    <div className="space-y-6">
      {/* 1. Executive Header + Active Academic Year Switcher */}
      <div className="bg-[#0F1E33] text-white rounded-2xl p-5 sm:p-7 border border-slate-800 shadow-sm flex flex-col xl:flex-row xl:items-center justify-between gap-5">
        <div>
          <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-amber-300">
            <Shield className="w-3.5 h-3.5" />
            <span>{settings?.short_name || settings?.college_name || 'College Control Centre'}</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-bold mt-1 tracking-tight">
            Chairman Complete Management Control Centre
          </h1>
          <p className="text-xs text-slate-300 mt-1 max-w-2xl">
            Signed in as <strong className="text-white">{user?.name || 'Chairman'}</strong>. Live oversight over academic structure, admissions, treasury, campus communications, public website & governance.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {data?.academicYears?.length > 0 && (
            <div className="bg-slate-900/90 border border-slate-700 rounded-xl px-3 py-1.5 flex items-center gap-2 text-xs">
              <span className="text-slate-400">Active Term:</span>
              <select
                disabled={switchingYear}
                value={data?.currentAcademicYear?.id || ''}
                onChange={(e) => handleActivateYear(e.target.value)}
                className="bg-transparent text-white font-semibold focus:outline-none cursor-pointer"
              >
                {data.academicYears.map((ay) => (
                  <option key={ay.id} value={ay.id} className="bg-slate-900 text-white">
                    {ay.name} {ay.is_current ? '(Active)' : ''}
                  </option>
                ))}
              </select>
            </div>
          )}

          <button
            type="button"
            onClick={loadOverview}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-white border border-slate-700"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Sync</span>
          </button>

          <Link
            to="/dashboard/chairman/reports"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-xs font-semibold text-white"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>Executive Reports</span>
          </Link>
        </div>
      </div>

      {/* 2. Institutional KPI Matrix (All requested metrics, live Neon DB) */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-3.5">
        <StatTile label="Total Students" value={loading ? '—' : data?.totalStudents ?? 0} sub={`${data?.newAdmissionsThisYear ?? 0} new this term`} icon={Users} tone="blue" />
        <StatTile label="Faculty & Staff" value={loading ? '—' : data?.totalFaculty ?? 0} sub={`${data?.totalAccountants ?? 0} accountants active`} icon={Briefcase} tone="indigo" />
        <StatTile label="Branches & Sections" value={loading ? '—' : `${data?.totalBranches ?? 0} / ${data?.totalSections ?? 0}`} sub="Active streams & classes" icon={Building2} tone="slate" />
        <StatTile label="Fees Collected" value={loading ? '—' : formatINR(totalCollected)} sub={`${recoveryPct}% of ${formatINR(totalAssigned)}`} icon={Wallet} tone="emerald" />
        <StatTile label="Pending Dues" value={loading ? '—' : formatINR(totalDues)} sub="Verified remaining balance" icon={Wallet} tone="rose" />
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <StatTile label="Overall Attendance" value={loading ? '—' : `${attPct}%`} sub={typeof data?.overallAttendance === 'object' ? `${data?.overallAttendance?.present ?? 0}/${data?.overallAttendance?.total ?? 0} marked` : 'Session average'} icon={CalendarCheck} tone="emerald" />
        <StatTile label="Upcoming Exams" value={loading ? '—' : upcomingExamsCount} sub="Scheduled cycles" icon={ClipboardCheck} tone="blue" />
        <StatTile label="Pending Admissions" value={loading ? '—' : data?.pendingAdmissions ?? 0} sub="Awaiting approval decision" icon={UserPlus} tone="amber" />
        <StatTile label="Open Complaints" value={loading ? '—' : data?.pendingComplaints ?? 0} sub="Grievances to resolve" icon={MessageSquare} tone="rose" />
      </div>

      {/* 3. Ten Direct Quick Actions */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-sm font-bold text-slate-900">Direct Chairman Command Actions</h2>
            <p className="text-xs text-slate-500">Jump straight into any creation, approval, publishing, or configuration module.</p>
          </div>
          <Link to="/dashboard/chairman/activity" className="text-xs font-semibold text-blue-600 hover:underline flex items-center gap-1">
            <span>Full Timeline</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {QUICK_ACTIONS.map((act) => {
            const Icon = act.icon;
            return (
              <Link
                key={act.to}
                to={act.to}
                className="group p-3.5 rounded-xl border border-slate-200 hover:border-blue-400 hover:shadow-xs bg-white transition-all flex items-start gap-3"
              >
                <div className={`w-8 h-8 rounded-lg border flex items-center justify-center shrink-0 ${act.tone}`}>
                  <Icon className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-bold text-slate-900 group-hover:text-blue-600 truncate">{act.label}</div>
                  <div className="text-[11px] text-slate-500 truncate mt-0.5">{act.sub}</div>
                </div>
              </Link>
            );
          })}
        </div>
      </div>

      {/* 4. Recent Activity Timeline Preview */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-900">Recent Institutional Activity</h2>
          <Link to="/dashboard/chairman/audit" className="text-xs font-semibold text-blue-600 hover:underline">
            View Security & Audit Logs →
          </Link>
        </div>
        <div className="divide-y divide-slate-100">
          {timelineRows.slice(0, 8).map((ev, i) => (
            <div key={ev.id || i} className="px-5 py-3 flex items-center justify-between gap-4 text-xs">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-semibold text-[10px] uppercase shrink-0">
                  {ev.category}
                </span>
                <span className="font-semibold text-slate-900 truncate">{ev.title}</span>
                <span className="text-slate-500 truncate hidden sm:inline">— {ev.subtitle}</span>
              </div>
              <span className="text-[11px] text-slate-400 shrink-0">{formatDate(ev.occurred_at)}</span>
            </div>
          ))}
          {!loading && timelineRows.length === 0 && (
            <div className="p-6 text-center text-xs text-slate-500">No recent transactions or admissions recorded yet.</div>
          )}
        </div>
      </div>
    </div>
  );
};

export default ChairmanExecutiveDashboard;
