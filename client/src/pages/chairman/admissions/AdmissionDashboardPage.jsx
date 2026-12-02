import React, { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Megaphone,
  Plus,
  Globe,
  PauseCircle,
  CheckCircle2,
  FileText,
  Clock,
  UserCheck,
  XCircle,
  Users,
  Award,
  Archive,
  ExternalLink,
  RefreshCw,
} from 'lucide-react';
import apiClient from '../../../api/client';
import { ChairmanHeader, ToastBanner, ExportCsvButton } from '../ChairmanShared';

export const AdmissionDashboardPage = ({ mode = 'dashboard' }) => {
  const navigate = useNavigate();
  const [notice, setNotice] = useState(null);
  const [loading, setLoading] = useState(true);
  const [academicYears, setAcademicYears] = useState([]);
  const [ayFilter, setAyFilter] = useState('');
  const [dash, setDash] = useState(null);
  const [campaigns, setCampaigns] = useState([]);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [refsRes, dashRes, campRes] = await Promise.all([
        apiClient.get('/admissions/reference-options'),
        apiClient.get(`/admissions/dashboard${ayFilter ? `?academicYearId=${ayFilter}` : ''}`),
        apiClient.get(`/admissions/campaigns?includeArchived=${mode === 'archived' ? 'true' : 'false'}`),
      ]);
      setAcademicYears(refsRes?.data?.academicYears || []);
      setDash(dashRes?.data || null);
      const list = campRes?.data || [];
      setCampaigns(
        mode === 'active'
          ? list.filter((c) => ['PUBLISHED', 'PAUSED', 'SCHEDULED'].includes(String(c.status).toUpperCase()))
          : mode === 'archived'
          ? list.filter((c) => String(c.status).toUpperCase() === 'ARCHIVED' || c.archived_at)
          : list
      );
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Failed to load admission analytics from database' });
    } finally {
      setLoading(false);
    }
  }, [ayFilter, mode]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCampaignAction = async (camp, action) => {
    try {
      await apiClient.post(`/admissions/campaigns/${camp.id}/${action}`);
      setNotice({ type: 'success', message: `Campaign "${camp.title}" updated (${action}).` });
      loadData();
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || `Unable to ${action} campaign` });
    }
  };

  const cards = dash?.cards || {};
  const charts = dash?.charts || {};

  const kpiItems = [
    { label: 'Total Applications', value: cards.totalApplications ?? 0, icon: FileText, tone: 'text-blue-700 bg-blue-50 border-blue-200' },
    { label: 'New Applications', value: cards.newApplications ?? 0, icon: Users, tone: 'text-indigo-700 bg-indigo-50 border-indigo-200' },
    { label: 'Pending Verification', value: cards.pendingVerification ?? 0, icon: Clock, tone: 'text-amber-700 bg-amber-50 border-amber-200' },
    { label: 'Docs Awaiting Review', value: cards.documentsAwaitingReview ?? 0, icon: FileText, tone: 'text-orange-700 bg-orange-50 border-orange-200' },
    { label: 'Shortlisted Applicants', value: cards.shortlistedApplicants ?? 0, icon: UserCheck, tone: 'text-cyan-700 bg-cyan-50 border-cyan-200' },
    { label: 'Approved Admissions', value: cards.approvedAdmissions ?? 0, icon: CheckCircle2, tone: 'text-emerald-700 bg-emerald-50 border-emerald-200' },
    { label: 'Rejected Applications', value: cards.rejectedApplications ?? 0, icon: XCircle, tone: 'text-rose-700 bg-rose-50 border-rose-200' },
    { label: 'Remaining Seats', value: cards.remainingSeats ?? 0, icon: Award, tone: 'text-slate-700 bg-slate-50 border-slate-200' },
  ];

  const titles = {
    dashboard: {
      title: 'Admission Management',
      sub: 'Manage admission campaigns, applications, document verification, approvals and student enrollment.',
    },
    campaigns: {
      title: 'Admission Campaigns',
      sub: 'Create, schedule, publish, pause, close and archive public admission intake windows.',
    },
    active: {
      title: 'Active Admissions',
      sub: 'Monitor live published admission windows, remaining seats, and active intake throughput.',
    },
    archived: {
      title: 'Archived Admissions',
      sub: 'Read-only historical record of closed and archived admission campaigns.',
    },
  };
  const hdr = titles[mode] || titles.dashboard;

  return (
    <div className="space-y-6">
      <ChairmanHeader
        eyebrow="Admission Management • Control Centre"
        title={hdr.title}
        subtitle={hdr.sub}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={ayFilter}
              onChange={(e) => setAyFilter(e.target.value)}
              className="px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700"
            >
              <option value="">All Academic Years</option>
              {academicYears.map((y) => (
                <option key={y.id} value={y.id}>
                  {y.name} {y.is_current ? '(Current)' : ''}
                </option>
              ))}
            </select>
            <Link
              to="/admissions"
              target="_blank"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700"
            >
              <ExternalLink className="w-3.5 h-3.5" /> Public Portal
            </Link>
            <Link
              to="/dashboard/chairman/admissions/document-verification"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700"
            >
              Verify Documents
            </Link>
            <Link
              to="/dashboard/chairman/admissions/applications"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700"
            >
              View Applications
            </Link>
            <ExportCsvButton
              filename="admission-overview.csv"
              columns={[
                { key: 'application_number', label: 'Application No' },
                { key: 'applicant_name', label: 'Student' },
                { key: 'branch_code', label: 'Branch' },
                { key: 'status', label: 'Status' },
                { key: 'verification_status', label: 'Docs' },
              ]}
              rows={dash?.recentApplications || []}
            />
            <button
              type="button"
              onClick={() => navigate('/dashboard/chairman/admissions/publish')}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-xs"
            >
              <Plus className="w-4 h-4" /> Publish New Admission
            </button>
          </div>
        }
      />

      <ToastBanner notice={notice} onClear={() => setNotice(null)} />

      {mode === 'dashboard' && (
        <>
          {/* 8 Live KPI Summary Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {kpiItems.map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.label} className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs flex items-center justify-between gap-3">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">{item.label}</p>
                    <p className="text-2xl font-bold text-slate-900 mt-1">{loading ? '—' : item.value}</p>
                  </div>
                  <div className={`w-10 h-10 rounded-xl border flex items-center justify-center ${item.tone}`}>
                    <Icon className="w-5 h-5" />
                  </div>
                </div>
              );
            })}
          </div>

          {/* 7 Real Analytics Panels */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900">Branch-wise Seat Utilization</h3>
                <span className="text-[11px] font-semibold text-blue-600">Conversion: {charts.conversionRate ?? 0}%</span>
              </div>
              <div className="space-y-3">
                {(charts.branchSeatUtilization || []).map((b) => (
                  <div key={b.branch_code} className="space-y-1 text-xs">
                    <div className="flex justify-between font-semibold text-slate-700">
                      <span>{b.branch_code} — {b.branch_name}</span>
                      <span>{b.filled_seats}/{b.total_seats} ({b.utilization_pct}%)</span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
                      <div className="h-full bg-blue-600 rounded-full transition-all" style={{ width: `${Math.min(100, b.utilization_pct)}%` }} />
                    </div>
                  </div>
                ))}
                {!charts.branchSeatUtilization?.length && <p className="text-xs text-slate-400">No branch seat configurations yet.</p>}
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3">
              <h3 className="text-sm font-bold text-slate-900">Applications Breakdown & Outcomes</h3>
              <div className="grid grid-cols-2 gap-2.5 text-xs">
                {(charts.approvedVsRejected || []).map((row) => (
                  <div key={row.label} className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                    <p className="text-slate-500 font-medium">{row.label}</p>
                    <p className="text-lg font-bold text-slate-900 mt-0.5">{row.count}</p>
                  </div>
                ))}
              </div>
              <div className="pt-2 border-t border-slate-100 text-xs flex justify-between text-slate-600">
                <span>Verified Fee Collection:</span>
                <strong className="text-emerald-700">₹{Number(charts.paymentCollection?.verified_collected || 0).toLocaleString('en-IN')}</strong>
              </div>
              <div className="text-xs flex justify-between text-slate-600">
                <span>Pending Payment Verification:</span>
                <strong className="text-amber-700">₹{Number(charts.paymentCollection?.pending_verification_amount || 0).toLocaleString('en-IN')}</strong>
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3">
              <h3 className="text-sm font-bold text-slate-900">Academic Year & Daily Trend</h3>
              <div className="space-y-2 text-xs">
                {(charts.applicationsByAcademicYear || []).map((ay) => (
                  <div key={ay.academic_year_id} className="flex items-center justify-between py-1.5 border-b border-slate-100">
                    <span className="font-semibold text-slate-700">{ay.academic_year_name}</span>
                    <span className="text-slate-600">{ay.total} applied · <strong className="text-emerald-700">{ay.enrolled} enrolled</strong></span>
                  </div>
                ))}
              </div>
              <div className="pt-1">
                <p className="text-[11px] font-semibold text-slate-500 uppercase mb-2">Recent Daily Submissions</p>
                <div className="flex items-end gap-1 h-16">
                  {(charts.dailySubmissions || []).slice(-14).map((d) => {
                    const max = Math.max(1, ...(charts.dailySubmissions || []).map((x) => x.submissions));
                    return (
                      <div key={d.day} title={`${d.day}: ${d.submissions}`} className="flex-1 bg-blue-500/80 hover:bg-blue-600 rounded-t" style={{ height: `${Math.max(12, Math.round((d.submissions / max) * 100))}%` }} />
                    );
                  })}
                  {!charts.dailySubmissions?.length && <p className="text-xs text-slate-400">No submissions in last 30 days.</p>}
                </div>
              </div>
            </div>
          </div>
        </>
      )}

      {/* Campaigns Grid */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-900">Admission Campaigns ({campaigns.length})</h3>
          <button type="button" onClick={loadData} className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 hover:text-slate-900">
            <RefreshCw className="w-3.5 h-3.5" /> Refresh
          </button>
        </div>

        {loading ? (
          <p className="text-xs text-slate-500 py-6 text-center">Loading campaigns...</p>
        ) : campaigns.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-500">
            No campaigns found for this view. Click <strong>Publish New Admission</strong> to configure and launch a campaign.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {campaigns.map((camp) => (
              <div key={camp.id} className="rounded-xl border border-slate-200 p-4 flex flex-col justify-between gap-3 hover:border-blue-300 transition">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-blue-700">
                      <Megaphone className="w-3.5 h-3.5" /> {camp.academic_year_name} ({camp.code})
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                        camp.status === 'PUBLISHED'
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : camp.status === 'PAUSED'
                          ? 'bg-amber-50 text-amber-700 border border-amber-200'
                          : camp.status === 'ARCHIVED'
                          ? 'bg-slate-200 text-slate-700'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {camp.status}
                    </span>
                  </div>
                  <h4 className="text-sm font-bold text-slate-900 mt-1.5">{camp.title}</h4>
                  <p className="text-xs text-slate-500 mt-0.5 line-clamp-2">{camp.description || camp.instructions || 'Official admission intake campaign.'}</p>
                  <div className="grid grid-cols-3 gap-2 mt-3 text-[11px] bg-slate-50 p-2.5 rounded-lg">
                    <div><span className="text-slate-400 block">Window</span><strong>{String(camp.start_date).slice(0, 10)} → {String(camp.end_date).slice(0, 10)}</strong></div>
                    <div><span className="text-slate-400 block">Seats Configured</span><strong>{camp.configured_seats || 0} seats</strong></div>
                    <div><span className="text-slate-400 block">Applications</span><strong>{camp.applications_count || 0} ({camp.enrolled_count || 0} enrolled)</strong></div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100 text-[11px] font-semibold">
                  <button
                    type="button"
                    onClick={() => navigate(`/dashboard/chairman/admissions/publish?campaignId=${camp.id}`)}
                    className="px-2.5 py-1 rounded border border-slate-200 hover:bg-slate-50 text-slate-700"
                  >
                    Configure / Edit
                  </button>
                  {camp.status !== 'PUBLISHED' && camp.status !== 'ARCHIVED' && (
                    <button
                      type="button"
                      onClick={() => handleCampaignAction(camp, 'publish')}
                      className="px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-700 text-white inline-flex items-center gap-1"
                    >
                      <Globe className="w-3 h-3" /> Publish
                    </button>
                  )}
                  {camp.status === 'PUBLISHED' && (
                    <button
                      type="button"
                      onClick={() => handleCampaignAction(camp, 'pause')}
                      className="px-2.5 py-1 rounded border border-amber-200 text-amber-700 hover:bg-amber-50 inline-flex items-center gap-1"
                    >
                      <PauseCircle className="w-3 h-3" /> Pause
                    </button>
                  )}
                  {camp.status !== 'CLOSED' && camp.status !== 'ARCHIVED' && (
                    <button
                      type="button"
                      onClick={() => handleCampaignAction(camp, 'close')}
                      className="px-2.5 py-1 rounded border border-slate-200 text-slate-700 hover:bg-slate-100"
                    >
                      Close
                    </button>
                  )}
                  {camp.status !== 'ARCHIVED' && (
                    <button
                      type="button"
                      onClick={() => handleCampaignAction(camp, 'archive')}
                      className="px-2.5 py-1 rounded border border-slate-200 text-slate-600 hover:bg-slate-100 inline-flex items-center gap-1"
                    >
                      <Archive className="w-3 h-3" /> Archive
                    </button>
                  )}
                  <Link
                    to={`/dashboard/chairman/admissions/applications?campaignId=${camp.id}`}
                    className="ml-auto text-blue-600 hover:underline"
                  >
                    Open Queue →
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Recent Applications Quick Table */}
      {mode === 'dashboard' && (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900">Recent Online Applications</h3>
            <Link to="/dashboard/chairman/admissions/applications" className="text-xs font-semibold text-blue-600 hover:underline">
              View All Applications →
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600 uppercase text-[10px]">
                <tr>
                  <th className="px-4 py-3">Application No</th>
                  <th className="px-4 py-3">Student Name</th>
                  <th className="px-4 py-3">Parent / Phone</th>
                  <th className="px-4 py-3">Branch</th>
                  <th className="px-4 py-3">Academic Year</th>
                  <th className="px-4 py-3">Verification</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(dash?.recentApplications || []).map((a) => (
                  <tr key={a.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-mono font-semibold text-blue-700">{a.application_number}</td>
                    <td className="px-4 py-3 font-semibold text-slate-900">{a.applicant_name}</td>
                    <td className="px-4 py-3 text-slate-600">{a.father_name} ({a.father_phone})</td>
                    <td className="px-4 py-3">{a.branch_code}</td>
                    <td className="px-4 py-3">{a.academic_year_name}</td>
                    <td className="px-4 py-3">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        a.verification_status === 'VERIFIED' ? 'bg-emerald-50 text-emerald-700' :
                        a.verification_status === 'ACTION_REQUIRED' ? 'bg-rose-50 text-rose-700' : 'bg-amber-50 text-amber-700'
                      }`}>{a.verification_status || 'PENDING'}</span>
                    </td>
                    <td className="px-4 py-3">
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700">{a.status}</span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => navigate(`/dashboard/chairman/admissions/review/${a.id}`)}
                        className="px-2.5 py-1 rounded bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-semibold"
                      >
                        Review
                      </button>
                    </td>
                  </tr>
                ))}
                {!dash?.recentApplications?.length && (
                  <tr>
                    <td colSpan={8} className="px-4 py-8 text-center text-slate-400">No admission applications submitted yet.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdmissionDashboardPage;
