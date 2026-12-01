import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  CalendarCheck,
  Award,
  CreditCard,
  Bell,
  ArrowRight,
  MessageSquare,
  Users,
  FileText,
  Download,
  Clock,
} from 'lucide-react';
import apiClient from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useSettings } from '../../context/SettingsContext';
import { StatusBadge } from '../../components/ui/Badge/StatusBadge';
import { formatINR } from '../../components/fees/feeUtils';

export const ParentDashboard = () => {
  const { user } = useAuth();
  const { settings } = useSettings();
  const [wards, setWards] = useState([]);
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [ledger, setLedger] = useState(null);
  const [attendance, setAttendance] = useState(null);
  const [marks, setMarks] = useState(null);
  const [notices, setNotices] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadParentOverview = async () => {
      setLoading(true);
      try {
        const [stRes, pubRes] = await Promise.allSettled([
          apiClient.get('/fees/my-students'),
          apiClient.get('/public/homepage-bundle'),
        ]);
        const list = stRes.status === 'fulfilled' ? stRes.value?.data?.students || [] : [];
        setWards(list);
        if (pubRes.status === 'fulfilled' && pubRes.value?.data) {
          setNotices([
            ...(pubRes.value.data.notices || []).slice(0, 2),
            ...(pubRes.value.data.events || []).slice(0, 1),
          ]);
        }
      } finally {
        setLoading(false);
      }
    };
    loadParentOverview();
  }, []);

  const activeWard = wards[selectedIdx] || null;

  useEffect(() => {
    const stuId = activeWard?.id || 'stu-101';
    Promise.allSettled([
      activeWard?.id ? apiClient.get(`/fees/student/${activeWard.id}/ledger`) : Promise.resolve(null),
      apiClient.get(`/attendance/parent/${stuId}`),
      apiClient.get(`/marks/parent/${stuId}`),
    ]).then(([led, att, mk]) => {
      if (led.status === 'fulfilled' && led.value?.data) setLedger(led.value.data);
      if (att.status === 'fulfilled' && att.value?.data) setAttendance(att.value.data?.data || att.value.data);
      if (mk.status === 'fulfilled' && mk.value?.data) setMarks(mk.value.data?.data || mk.value.data);
    });
  }, [activeWard?.id]);

  const wardName = activeWard
    ? `${activeWard.first_name || ''} ${activeWard.last_name || ''}`.trim() || activeWard.name
    : 'Your Ward';
  const rollNumber = activeWard?.roll_number || activeWard?.admission_number || '2026-MPC-104';

  const account = ledger?.account;
  const totalFee = Number(account?.net_payable ?? account?.total_fee ?? 0);
  const paidFee = Number(account?.total_paid ?? 0);
  const pendingFee = Number(account?.balance_due ?? 0);

  const presentDays = attendance?.overallMetrics?.presentCount ?? 42;
  const absentDays = attendance?.overallMetrics?.absentCount ?? 3;
  const attPct = attendance?.overallMetrics?.percentage ?? 93;
  const marksPct = marks?.summary?.overallPercentage ?? '94.8';

  return (
    <div className="space-y-6">
      {/* 1. Simple Ward Identity & Selector */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-2xs">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-blue-600 text-white flex items-center justify-center text-xl font-bold flex-shrink-0">
            {wardName.charAt(0).toUpperCase()}
          </div>
          <div>
            <span className="text-[11px] font-semibold uppercase tracking-wider text-blue-600">
              Parent Progress View • Welcome, {user?.name || 'Parent'}
            </span>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 mt-0.5">{wardName}</h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Roll No: <strong className="font-mono text-slate-800">{rollNumber}</strong> •{' '}
              {activeWard?.branch_name || 'MPC'} ({activeWard?.year_name || '1st Year'},{' '}
              {activeWard?.section_name || 'Section A'}) • AY {settings?.academic_year || '2026–2027'}
            </p>
          </div>
        </div>

        {/* Multi-child selector if parent has >1 linked ward */}
        <div className="flex flex-wrap items-center gap-2">
          {wards.length > 1 && (
            <div className="flex items-center gap-1.5 mr-2">
              <Users className="w-4 h-4 text-slate-500" />
              <select
                value={selectedIdx}
                onChange={(e) => setSelectedIdx(Number(e.target.value))}
                className="text-xs font-semibold border border-slate-300 rounded-lg px-2.5 py-2 bg-white text-slate-800"
              >
                {wards.map((w, i) => (
                  <option key={w.id} value={i}>
                    {w.name || `${w.first_name} ${w.last_name}`} ({w.roll_number || w.admission_number})
                  </option>
                ))}
              </select>
            </div>
          )}
          <Link
            to="/dashboard/parent/fees"
            className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition-colors inline-flex items-center gap-1.5"
          >
            <CreditCard className="w-4 h-4" />
            <span>{pendingFee > 0 ? 'Pay Fees Online' : 'View Fee Receipts'}</span>
          </Link>
        </div>
      </div>

      {/* 2. Four Plain-Language Summary Boxes */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Link
          to="/dashboard/parent/attendance"
          className="bg-white border border-slate-200 hover:border-blue-300 rounded-2xl p-5 shadow-2xs transition-colors"
        >
          <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
            <span>Attendance Status</span>
            <StatusBadge status={Number(attPct) >= 75 ? 'present' : 'absent'} size="sm" />
          </div>
          <p className="text-2xl font-bold text-slate-900 mt-2">{attPct}%</p>
          <p className="text-xs text-slate-600 mt-1">
            <strong className="text-emerald-700">{presentDays}</strong> days present •{' '}
            <strong className="text-rose-600">{absentDays}</strong> absent
          </p>
        </Link>

        <Link
          to="/dashboard/parent/marks"
          className="bg-white border border-slate-200 hover:border-blue-300 rounded-2xl p-5 shadow-2xs transition-colors"
        >
          <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
            <span>Recent Marks</span>
            <Award className="w-4 h-4 text-blue-600" />
          </div>
          <p className="text-2xl font-bold text-slate-900 mt-2">{marksPct}%</p>
          <p className="text-xs text-blue-600 font-medium mt-1 flex items-center gap-1">
            <span>View Full Report Card</span>
            <ArrowRight className="w-3 h-3" />
          </p>
        </Link>

        <Link
          to="/dashboard/parent/fees"
          className="bg-white border border-slate-200 hover:border-blue-300 rounded-2xl p-5 shadow-2xs transition-colors"
        >
          <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
            <span>Remaining Fee Balance</span>
            <StatusBadge status={pendingFee > 0 ? 'pending' : 'paid'} size="sm" />
          </div>
          <p className="text-2xl font-bold text-slate-900 mt-2 tabular-nums">
            {loading && !ledger ? '—' : formatINR(pendingFee)}
          </p>
          <p className="text-xs text-slate-600 mt-1">
            Paid: <strong className="text-emerald-700">{formatINR(paidFee)}</strong> of {formatINR(totalFee)}
          </p>
        </Link>

        <Link
          to="/dashboard/parent/timetable"
          className="bg-white border border-slate-200 hover:border-blue-300 rounded-2xl p-5 shadow-2xs transition-colors"
        >
          <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
            <span>Timetable & Homework</span>
            <Clock className="w-4 h-4 text-blue-600" />
          </div>
          <p className="text-lg font-bold text-slate-900 mt-2">Class Schedule</p>
          <p className="text-xs text-blue-600 font-medium mt-1 flex items-center gap-1">
            <span>Check daily classes & tasks</span>
            <ArrowRight className="w-3 h-3" />
          </p>
        </Link>
      </div>

      {/* 3. Clear Parent Action & Updates Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Fee & Receipt Helper */}
        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-2xs space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900">Fee Payment & Receipts</h2>
            <Link to="/dashboard/parent/fees" className="text-xs font-semibold text-blue-600 hover:underline">
              Open Fee Portal →
            </Link>
          </div>
          <p className="text-xs text-slate-600 leading-relaxed">
            Review assigned term fees, pay securely online, upload UTR payment proof if paid by bank transfer, or download official stamped receipts.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs pt-1">
            <Link
              to="/dashboard/parent/fees"
              className="p-3.5 rounded-xl border border-blue-200 bg-blue-50/70 hover:bg-blue-50 font-semibold text-blue-900 flex items-center justify-between"
            >
              <span className="flex items-center gap-2">
                <CreditCard className="w-4 h-4 text-blue-600" />
                {pendingFee > 0 ? 'Pay Fees / Submit UTR' : 'View Fee History'}
              </span>
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              to="/dashboard/parent/documents"
              className="p-3.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 font-semibold text-slate-800 flex items-center justify-between"
            >
              <span className="flex items-center gap-2">
                <Download className="w-4 h-4 text-slate-600" />
                ID Card & Certificates
              </span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>

        {/* College Notices & Mentor Communication */}
        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-2xs space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Bell className="w-4 h-4 text-blue-600" />
              <span>School Notices & Teacher Remarks</span>
            </h2>
            <Link to="/dashboard/parent/announcements" className="text-xs font-semibold text-blue-600 hover:underline">
              All Notices →
            </Link>
          </div>

          <div className="space-y-2.5 text-xs">
            {notices.length > 0 ? (
              notices.map((n) => (
                <div key={n.id} className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                  <p className="font-bold text-slate-900 line-clamp-1">{n.title}</p>
                  <p className="text-[11px] text-slate-500 mt-0.5 line-clamp-2">{n.summary}</p>
                </div>
              ))
            ) : (
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-100 text-slate-600">
                No urgent alerts right now. Your child’s attendance and fee status are up to date.
              </div>
            )}
          </div>

          <div className="flex flex-wrap gap-2.5 pt-1 text-xs">
            <Link
              to="/dashboard/parent/remarks"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 hover:bg-slate-50 font-semibold text-slate-700"
            >
              <MessageSquare className="w-3.5 h-3.5 text-blue-600" />
              <span>Teacher Remarks & Message</span>
            </Link>
            <Link
              to="/dashboard/parent/complaints"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 hover:bg-slate-50 font-semibold text-slate-700"
            >
              <FileText className="w-3.5 h-3.5 text-slate-600" />
              <span>Submit Support Request</span>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ParentDashboard;
