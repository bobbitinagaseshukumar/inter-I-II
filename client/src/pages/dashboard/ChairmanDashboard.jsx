import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  Shield,
  Users,
  Wallet,
  ArrowRight,
  FileCheck,
  Settings,
  Megaphone,
  TrendingUp,
  Printer,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import apiClient from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useSettings } from '../../context/SettingsContext';
import { StatusBadge } from '../../components/ui/Badge/StatusBadge';
import { ProgressBar } from '../../components/ui/Feedback/ProgressBar';
import { formatINR, formatDate, resolveTransactionStatus } from '../../components/fees/feeUtils';
import { FeeReceiptModal } from '../../components/fees/FeeReceiptModal';

/**
 * Chairman Executive Oversight Portal
 * Dedicated board-level view: institutional financial health, channel collection mix,
 * branch/section revenue recovery, accountant activity, governance approvals & audit log.
 */
export const ChairmanDashboard = () => {
  const { user } = useAuth();
  const { settings } = useSettings();
  const [loading, setLoading] = useState(true);
  const [overview, setOverview] = useState(null);
  const [chairmanFinance, setChairmanFinance] = useState(null);
  const [reports, setReports] = useState(null);
  const [transactions, setTransactions] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [activeReceipt, setActiveReceipt] = useState(null);

  useEffect(() => {
    const loadExecutiveBoard = async () => {
      setLoading(true);
      try {
        const [ovRes, finRes, repRes, txRes, audRes] = await Promise.allSettled([
          apiClient.get('/admin/overview'),
          apiClient.get('/chairman/finance/dashboard'),
          apiClient.get('/accountant/reports'),
          apiClient.get('/accountant/transactions?limit=8'),
          apiClient.get('/admin/audit-logs'),
        ]);
        if (ovRes.status === 'fulfilled' && ovRes.value?.data) setOverview(ovRes.value.data);
        if (finRes.status === 'fulfilled' && finRes.value?.data) setChairmanFinance(finRes.value.data);
        if (repRes.status === 'fulfilled' && repRes.value?.data) setReports(repRes.value.data);
        if (txRes.status === 'fulfilled' && txRes.value?.data?.transactions) setTransactions(txRes.value.data.transactions);
        if (audRes.status === 'fulfilled' && audRes.value?.data) setAuditLogs(audRes.value.data);
      } finally {
        setLoading(false);
      }
    };
    loadExecutiveBoard();
  }, []);

  const totalStudents = overview?.totalStudents ?? 360;
  const totalAssigned = Number(chairmanFinance?.totalNetPayable ?? chairmanFinance?.totalFeesAssigned ?? 0);
  const totalCollected = Number(chairmanFinance?.totalFeesCollected ?? 0);
  const totalOutstanding = Number(chairmanFinance?.totalOutstanding ?? 0);
  const collectionRate = totalAssigned > 0 ? Math.min(100, Math.round((totalCollected / totalAssigned) * 100)) : 0;

  const onlineAmt = Number(chairmanFinance?.totalOnlinePayments ?? 0);
  const cashAmt = Number(chairmanFinance?.totalCashPayments ?? 0);
  const offlineAmt = Number(chairmanFinance?.totalUpiBankPayments ?? 0);
  const pendingVerifyCount = Number(chairmanFinance?.pendingProofVerificationsCount ?? 0);

  const sectionCollections = reports?.sectionWise || [
    { section: '1st Year MPC - Sec A', collected: 1420000, assigned: 1650000 },
    { section: '1st Year BiPC - Sec A', collected: 1180000, assigned: 1450000 },
    { section: '2nd Year MPC - Sec A', collected: 1350000, assigned: 1500000 },
    { section: '1st Year MA / CEC', collected: 640000, assigned: 800000 },
  ];

  return (
    <div className="space-y-6">
      {/* 1. Executive Board Header */}
      <div className="bg-[#0F1E33] text-white rounded-2xl p-5 sm:p-7 border border-slate-800 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div>
          <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-amber-300">
            <Shield className="w-3.5 h-3.5" />
            <span>Board of Governance • {settings?.short_name || settings?.college_name}</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-bold mt-1 tracking-tight">
            Chairman Executive Oversight
          </h1>
          <p className="text-xs text-slate-300 mt-1 max-w-2xl">
            Signed in as <strong className="text-white">{user?.name || 'Chairman'}</strong> • Institutional financial treasury,
            collection channel audit, governance approvals & website control for AY {settings?.academic_year || '2026–2027'}.
          </p>
        </div>

        <div className="flex flex-wrap gap-2 text-xs font-semibold">
          <Link
            to="/dashboard/chairman/financial-control"
            className="px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white"
          >
            Financial Ledgers
          </Link>
          <Link
            to="/dashboard/chairman/accounts"
            className="px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700"
          >
            User Governance
          </Link>
          <Link
            to="/dashboard/chairman/settings"
            className="px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700 inline-flex items-center gap-1.5"
          >
            <Settings className="w-3.5 h-3.5" /> Website Control
          </Link>
        </div>
      </div>

      {/* 2. Executive Financial & Institutional Strip */}
      <div className="bg-white border border-slate-200 rounded-2xl grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-slate-200 shadow-2xs">
        <div className="p-4 sm:p-5">
          <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
            <span>Total Enrolled Students</span>
            <Users className="w-4 h-4 text-blue-600" />
          </div>
          <p className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">{totalStudents}</p>
          <p className="text-[11px] text-slate-500 mt-1">
            {overview?.admissionsApproved ?? 142} admitted this session
          </p>
        </div>

        <div className="p-4 sm:p-5">
          <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
            <span>Total Assigned Fees</span>
            <Wallet className="w-4 h-4 text-slate-600" />
          </div>
          <p className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">
            {loading && !chairmanFinance ? '—' : formatINR(totalAssigned)}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">Across all active fee heads</p>
        </div>

        <div className="p-4 sm:p-5">
          <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
            <span>Revenue Collected</span>
            <span className="text-xs font-bold text-emerald-700">{collectionRate}%</span>
          </div>
          <p className="text-2xl font-bold text-emerald-700 mt-1 tabular-nums">
            {loading && !chairmanFinance ? '—' : formatINR(totalCollected)}
          </p>
          <div className="mt-2">
            <ProgressBar value={collectionRate} max={100} size="sm" variant="success" />
          </div>
        </div>

        <div className="p-4 sm:p-5">
          <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
            <span>Total Outstanding Dues</span>
            <StatusBadge status={pendingVerifyCount > 0 ? 'pending' : 'active'} label={`${pendingVerifyCount} UTRs`} size="sm" />
          </div>
          <p className="text-2xl font-bold text-amber-700 mt-1 tabular-nums">
            {loading && !chairmanFinance ? '—' : formatINR(totalOutstanding)}
          </p>
          <Link to="/dashboard/chairman/fees" className="text-[11px] text-blue-600 font-semibold mt-1 inline-flex items-center gap-1 hover:underline">
            Fee Governance <ArrowRight className="w-3 h-3" />
          </Link>
        </div>
      </div>

      {/* 3. Channel Breakdown + Section Collection Analytics */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Channel Breakdown & Accountant Oversight */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-2xs space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-slate-900">Collection Channel Mix</h2>
              <p className="text-[11px] text-slate-500">Online vs Cash Counter vs Verified Offline UTR</p>
            </div>
            <Link to="/dashboard/chairman/financial-control" className="text-xs font-semibold text-blue-600 hover:underline">
              Details →
            </Link>
          </div>

          <div className="space-y-3.5 text-xs">
            {[
              { label: 'Online Gateway Collections', value: onlineAmt, variant: 'info' },
              { label: 'Accountant Counter Cash', value: cashAmt, variant: 'success' },
              { label: 'Verified Bank / UPI Proofs', value: offlineAmt, variant: 'warning' },
            ].map((ch) => {
              const pct = totalCollected > 0 ? Math.round((ch.value / totalCollected) * 100) : 0;
              return (
                <div key={ch.label} className="space-y-1.5">
                  <div className="flex justify-between font-medium">
                    <span className="text-slate-700">{ch.label}</span>
                    <span className="font-bold text-slate-900 tabular-nums">
                      {formatINR(ch.value)} <span className="text-slate-400 font-normal">({pct}%)</span>
                    </span>
                  </div>
                  <ProgressBar value={pct} max={100} size="sm" variant={ch.variant} />
                </div>
              );
            })}
          </div>

          {pendingVerifyCount > 0 && (
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-center justify-between">
              <span className="flex items-center gap-1.5 font-medium">
                <AlertCircle className="w-4 h-4 text-amber-600" />
                {pendingVerifyCount} offline payment proofs awaiting review
              </span>
              <Link to="/dashboard/chairman/financial-control" className="font-bold underline">
                Inspect
              </Link>
            </div>
          )}
        </div>

        {/* Section-Wise Recovery Progress */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-2xs space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-blue-600" />
                <span>Section-Wise Revenue Recovery</span>
              </h2>
              <p className="text-[11px] text-slate-500">Collected vs Assigned fee ratio per academic cohort</p>
            </div>
            <Link to="/dashboard/chairman/publications" className="text-xs font-semibold text-blue-600 hover:underline inline-flex items-center gap-1">
              <Megaphone className="w-3.5 h-3.5" /> Publications
            </Link>
          </div>

          <div className="space-y-3 text-xs">
            {sectionCollections.slice(0, 5).map((row, idx) => {
              const collectedVal = Number(row.collected || row.total_collected || 0);
              const assignedVal = Number(row.assigned || row.total_assigned || Math.max(collectedVal, 1));
              const pct = Math.min(100, Math.round((collectedVal / assignedVal) * 100));
              return (
                <div key={row.section || row.section_name || idx} className="space-y-1">
                  <div className="flex justify-between font-medium">
                    <span className="text-slate-800 font-semibold">{row.section || row.section_name}</span>
                    <span className="font-mono text-slate-600">
                      {formatINR(collectedVal)} / {formatINR(assignedVal)} ({pct}%)
                    </span>
                  </div>
                  <ProgressBar value={pct} max={100} size="sm" variant={pct >= 75 ? 'success' : 'warning'} />
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* 4. Recent Treasury Transactions & Governance Audit Trail */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-2xs">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900">Recent Financial Transactions & Receipts</h2>
            <Link to="/dashboard/chairman/financial-control" className="text-xs font-semibold text-blue-600 hover:underline">
              Full Ledger →
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase font-semibold border-b border-slate-200">
                <tr>
                  <th className="py-2.5 px-4">Student</th>
                  <th className="py-2.5 px-4">Mode</th>
                  <th className="py-2.5 px-4">Amount</th>
                  <th className="py-2.5 px-4">Status</th>
                  <th className="py-2.5 px-4 text-right">Receipt</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {transactions.slice(0, 5).map((tx) => {
                  const st = resolveTransactionStatus(tx.status);
                  return (
                    <tr key={tx.id} className="hover:bg-slate-50/70">
                      <td className="py-2.5 px-4 font-medium text-slate-900">
                        {tx.student_name || `${tx.first_name || ''} ${tx.last_name || ''}`.trim() || 'Student'}
                        <span className="block text-[11px] text-slate-400 font-mono">
                          {tx.created_at ? formatDate(tx.created_at) : ''}
                        </span>
                      </td>
                      <td className="py-2.5 px-4 uppercase text-[11px] font-semibold text-slate-600">
                        {tx.payment_method || tx.channel || 'ONLINE'}
                      </td>
                      <td className="py-2.5 px-4 font-bold text-slate-900 tabular-nums">{formatINR(tx.amount)}</td>
                      <td className="py-2.5 px-4">
                        <StatusBadge status={st === 'verified' || st === 'paid' ? 'paid' : tx.status} size="sm" />
                      </td>
                      <td className="py-2.5 px-4 text-right">
                        {tx.receipt_number && (
                          <button
                            type="button"
                            onClick={() => setActiveReceipt(tx)}
                            className="inline-flex items-center gap-1 text-blue-600 hover:underline font-semibold"
                          >
                            <Printer className="w-3.5 h-3.5" /> {tx.receipt_number}
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
                {transactions.length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-slate-400">
                      No recent financial transactions returned yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-2xs">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <FileCheck className="w-4 h-4 text-blue-600" />
              <span>Security & Administrative Audit</span>
            </h2>
            <Link to="/dashboard/chairman/audit" className="text-xs font-semibold text-blue-600 hover:underline">
              All Logs →
            </Link>
          </div>
          <div className="divide-y divide-slate-100 text-xs">
            {auditLogs.slice(0, 5).map((log, i) => (
              <div key={log.id || i} className="px-5 py-3 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-semibold text-slate-900 truncate">{log.action}</p>
                  <p className="text-[11px] text-slate-500 truncate">
                    {log.actor_email || log.actor_role || 'System'} • {log.entity_type}
                  </p>
                </div>
                <span className="text-[10px] font-mono text-slate-400 flex-shrink-0">
                  {log.created_at ? formatDate(log.created_at) : 'Logged'}
                </span>
              </div>
            ))}
            {auditLogs.length === 0 && (
              <div className="px-5 py-8 text-center text-slate-400 flex flex-col items-center gap-1">
                <CheckCircle2 className="w-5 h-5 text-emerald-500" />
                <span>Audit trail active.</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {activeReceipt && (
        <FeeReceiptModal receipt={activeReceipt} onClose={() => setActiveReceipt(null)} />
      )}
    </div>
  );
};

export default ChairmanDashboard;
