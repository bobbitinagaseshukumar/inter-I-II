import React, { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Calendar,
  Plus,
  BarChart3,
  ArrowRightLeft,
  CheckCircle2,
  Clock,
  Archive,
  Users,
  Building2,
  Layers,
  Megaphone,
  ClipboardCheck,
  Search,
  Eye,
  Edit3,
  Settings,
  AlertTriangle,
} from 'lucide-react';
import apiClient from '../../../api/client';
import { ChairmanHeader, ToastBanner, StatTile } from '../ChairmanShared';
import { formatDate } from '../../../components/fees/feeUtils';

const TIMELINE_MILESTONES = [
  { key: 'start', label: 'Academic Year Start' },
  { key: 'admissions', label: 'Admission Period' },
  { key: 'term1', label: 'First Term' },
  { key: 'unit1', label: 'Unit Tests' },
  { key: 'quarterly', label: 'Quarterly Examinations' },
  { key: 'half', label: 'Half-Yearly Examinations' },
  { key: 'term2', label: 'Second Term' },
  { key: 'finals', label: 'Final & Board Exams' },
  { key: 'end', label: 'Academic Year End' },
];

export const AcademicYearDashboardPage = ({ mode = 'dashboard' }) => {
  const navigate = useNavigate();
  const [notice, setNotice] = useState(null);
  const [loading, setLoading] = useState(true);
  const [dash, setDash] = useState(null);
  const [listData, setListData] = useState({ items: [], pagination: { page: 1, totalPages: 1, total: 0 } });

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [sortBy, setSortBy] = useState('start_date');
  const [sortOrder, setSortOrder] = useState('DESC');
  const [page, setPage] = useState(1);

  const [confirmAction, setConfirmAction] = useState(null); // { type: 'activate' | 'archive', year }

  const loadDashboardAndList = useCallback(async () => {
    setLoading(true);
    try {
      const [dRes, lRes] = await Promise.allSettled([
        apiClient.get('/academic-years/dashboard'),
        apiClient.get('/academic-years', {
          params: { search, status: statusFilter, sortBy, sortOrder, page, limit: 10 },
        }),
      ]);
      if (dRes.status === 'fulfilled' && dRes.value?.data) setDash(dRes.value.data);
      if (lRes.status === 'fulfilled' && lRes.value?.data) setListData(lRes.value.data);
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, sortBy, sortOrder, page]);

  useEffect(() => {
    loadDashboardAndList();
  }, [loadDashboardAndList]);

  const executeConfirm = async () => {
    if (!confirmAction) return;
    const { type, year } = confirmAction;
    try {
      if (type === 'activate') {
        await apiClient.post(`/academic-years/${year.id}/activate`, { confirm_switch: true });
        setNotice({ type: 'success', message: `Academic Year "${year.name}" is now ACTIVE system-wide.` });
      } else if (type === 'archive') {
        await apiClient.post(`/academic-years/${year.id}/archive`);
        setNotice({ type: 'success', message: `Academic Year "${year.name}" archived cleanly while preserving all records.` });
      }
      setConfirmAction(null);
      await loadDashboardAndList();
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Operation failed.' });
      setConfirmAction(null);
    }
  };

  const cards = dash?.cards || {};
  const cur = dash?.currentYear;
  const ov = dash?.overview || {};

  const statusTone = (st, isCur) => {
    const s = String(st || '').toUpperCase();
    if (isCur || s === 'ACTIVE') return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    if (s === 'UPCOMING') return 'bg-blue-50 text-blue-700 border-blue-200';
    if (s === 'DRAFT') return 'bg-amber-50 text-amber-700 border-amber-200';
    if (s === 'ARCHIVED') return 'bg-slate-100 text-slate-600 border-slate-200';
    return 'bg-slate-100 text-slate-700 border-slate-200';
  };

  return (
    <div className="space-y-6">
      <ChairmanHeader
        eyebrow="Academic Institution Setup"
        title={mode === 'all' ? 'All Academic Years Directory' : 'Academic Year Management'}
        subtitle="Manage academic sessions, calendars, yearly configurations, and institutional transitions."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link
              to="/dashboard/chairman/academic-years/calendar"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700"
            >
              <Calendar className="w-3.5 h-3.5 text-blue-600" /> Configure Calendar
            </Link>
            <Link
              to="/dashboard/chairman/academic-years/comparison"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700"
            >
              <BarChart3 className="w-3.5 h-3.5 text-blue-600" /> Compare Years
            </Link>
            <Link
              to="/dashboard/chairman/academic-years/transition"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700"
            >
              <ArrowRightLeft className="w-3.5 h-3.5 text-blue-600" /> Start Year Transition
            </Link>
            <Link
              to="/dashboard/chairman/academic-years/create"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-2xs"
            >
              <Plus className="w-4 h-4" /> Create Academic Year
            </Link>
          </div>
        }
      />

      <ToastBanner notice={notice} onClear={() => setNotice(null)} />

      {mode === 'dashboard' && (
        <>
          {/* 8 Executive Summary Cards */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
            <StatTile label="Current Academic Year" value={loading ? '—' : cards.currentAcademicYear || 'None'} sub={cur?.status || 'ACTIVE'} icon={CheckCircle2} tone="emerald" />
            <StatTile label="Total Academic Years" value={loading ? '—' : cards.totalAcademicYears ?? 0} sub="Configured sessions" icon={Calendar} tone="blue" />
            <StatTile label="Upcoming Academic Years" value={loading ? '—' : cards.upcomingAcademicYears ?? 0} sub="Prepared for rollout" icon={Clock} tone="indigo" />
            <StatTile label="Archived Academic Years" value={loading ? '—' : cards.archivedAcademicYears ?? 0} sub="Historical read-only" icon={Archive} tone="slate" />
            <StatTile label="Active Admission Campaigns" value={loading ? '—' : cards.activeAdmissionCampaigns ?? 0} sub="Publicly live windows" icon={Megaphone} tone="blue" />
            <StatTile label="Upcoming Examinations" value={loading ? '—' : cards.upcomingExaminations ?? 0} sub="Scheduled evaluation cycles" icon={ClipboardCheck} tone="amber" />
            <StatTile label="Configured Branches" value={loading ? '—' : cards.configuredBranches ?? 0} sub="Active master streams" icon={Building2} tone="emerald" />
            <StatTile label="Pending Transition Tasks" value={loading ? '—' : cards.pendingTransitionTasks ?? 0} sub="Tracked rollover tasks" icon={ArrowRightLeft} tone="rose" />
          </div>

          {/* Current Academic Year Overview + Timeline */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-blue-600">Current Academic Year Overview</span>
                  <h2 className="text-lg font-bold text-slate-900 mt-0.5">{cur?.name || 'Not Configured'}</h2>
                </div>
                <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase border ${statusTone(cur?.status, cur?.is_current)}`}>
                  {cur?.status || 'ACTIVE'}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200"><div className="text-slate-500">Start Date</div><div className="font-bold text-slate-900 mt-0.5">{cur?.start_date ? formatDate(cur.start_date) : '—'}</div></div>
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200"><div className="text-slate-500">End Date</div><div className="font-bold text-slate-900 mt-0.5">{cur?.end_date ? formatDate(cur.end_date) : '—'}</div></div>
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200"><div className="text-slate-500">Enrolled Students</div><div className="font-bold text-slate-900 mt-0.5 flex items-center gap-1"><Users className="w-3.5 h-3.5 text-blue-600" />{ov.enrolledStudents ?? 0}</div></div>
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200"><div className="text-slate-500">Branches / Sections</div><div className="font-bold text-slate-900 mt-0.5 flex items-center gap-1"><Layers className="w-3.5 h-3.5 text-indigo-600" />{ov.activeBranches ?? 0} / {ov.activeSections ?? 0}</div></div>
              </div>

              <div className="space-y-1.5 pt-2 border-t border-slate-100 text-xs text-slate-600">
                <div className="flex justify-between"><span>Admission Status:</span><strong className="text-slate-900">{ov.admissionStatus}</strong></div>
                <div className="flex justify-between"><span>Examination Plan:</span><strong className="text-slate-900">{ov.examinationStatus}</strong></div>
                <div className="flex justify-between"><span>Fee Collection Calendar:</span><strong className="text-slate-900">{ov.feeCollectionStatus}</strong></div>
              </div>

              {cur && (
                <div className="pt-2 flex justify-end">
                  <Link
                    to={`/dashboard/chairman/academic-years/configuration?yearId=${cur.id}`}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold"
                  >
                    <Settings className="w-3.5 h-3.5" /> Configure Current Year
                  </Link>
                </div>
              )}
            </div>

            {/* Visual Academic Year Timeline */}
            <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-blue-600">Milestone Progression</span>
                  <h2 className="text-sm font-bold text-slate-900 mt-0.5">Academic Year Visual Timeline</h2>
                </div>
                <Link to="/dashboard/chairman/academic-years/calendar" className="text-xs font-semibold text-blue-600 hover:underline">Open Full Calendar →</Link>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                {TIMELINE_MILESTONES.map((m, idx) => {
                  const matchingEvent = (dash?.timelineEvents || []).find((ev) =>
                    String(ev.event_title || '').toLowerCase().includes(m.key) ||
                    (m.key === 'admissions' && ev.event_type === 'ADMISSION') ||
                    (m.key === 'finals' && ev.event_type === 'EXAMINATION')
                  );
                  const isPast = matchingEvent && new Date(matchingEvent.end_date) < new Date();
                  return (
                    <div key={m.key} className={`p-3 rounded-xl border ${isPast ? 'bg-emerald-50/60 border-emerald-200' : 'bg-slate-50 border-slate-200'}`}>
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-[10px] font-bold text-slate-400">PHASE {idx + 1}</span>
                        <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold uppercase ${isPast ? 'bg-emerald-100 text-emerald-800' : 'bg-blue-50 text-blue-700'}`}>
                          {isPast ? 'Completed' : 'Scheduled'}
                        </span>
                      </div>
                      <div className="font-bold text-slate-900 mt-1">{m.label}</div>
                      <div className="text-[11px] text-slate-500 mt-0.5 truncate">
                        {matchingEvent ? `${formatDate(matchingEvent.start_date)} • ${matchingEvent.event_title}` : 'Configured in Year Calendar'}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </>
      )}

      {/* Searchable, Filterable, Sortable, Paginated Academic Year List Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
          <div className="relative flex-1 max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              placeholder="Search academic year name or code..."
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-200"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={statusFilter}
              onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
              className="px-3 py-2 rounded-lg border border-slate-200 bg-white font-semibold text-slate-700"
            >
              <option value="all">All Statuses</option>
              <option value="ACTIVE">ACTIVE</option>
              <option value="UPCOMING">UPCOMING</option>
              <option value="DRAFT">DRAFT</option>
              <option value="COMPLETED">COMPLETED</option>
              <option value="ARCHIVED">ARCHIVED</option>
            </select>
            <select
              value={`${sortBy}:${sortOrder}`}
              onChange={(e) => {
                const [col, dir] = e.target.value.split(':');
                setSortBy(col);
                setSortOrder(dir);
              }}
              className="px-3 py-2 rounded-lg border border-slate-200 bg-white font-semibold text-slate-700"
            >
              <option value="start_date:DESC">Newest Start Date</option>
              <option value="start_date:ASC">Oldest Start Date</option>
              <option value="name:ASC">Name (A–Z)</option>
              <option value="updated_at:DESC">Recently Updated</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[11px]">
              <tr>
                <th className="px-4 py-3">Academic Year</th>
                <th className="px-4 py-3">Start Date</th>
                <th className="px-4 py-3">End Date</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-center">Students</th>
                <th className="px-4 py-3 text-center">Branches</th>
                <th className="px-4 py-3 text-center">Sections</th>
                <th className="px-4 py-3">Created By / Updated</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr><td colSpan={9} className="px-4 py-8 text-center text-slate-500">Loading academic year records...</td></tr>
              ) : (listData.items || []).length === 0 ? (
                <tr><td colSpan={9} className="px-4 py-8 text-center text-slate-500">No academic years matched your filters.</td></tr>
              ) : (listData.items || []).map((yr) => (
                <tr key={yr.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3">
                    <div className="font-bold text-slate-900">{yr.name}</div>
                    <div className="font-mono text-[10px] text-slate-400">{yr.code || `AY-${yr.id}`}</div>
                  </td>
                  <td className="px-4 py-3 text-slate-600">{formatDate(yr.start_date)}</td>
                  <td className="px-4 py-3 text-slate-600">{formatDate(yr.end_date)}</td>
                  <td className="px-4 py-3">
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase border ${statusTone(yr.status, yr.is_current)}`}>
                      {yr.is_current ? 'ACTIVE (CURRENT)' : yr.status || 'CONFIGURED'}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-center font-bold text-slate-800">{yr.student_count ?? 0}</td>
                  <td className="px-4 py-3 text-center font-semibold text-slate-700">{yr.branch_count ?? 0}</td>
                  <td className="px-4 py-3 text-center font-semibold text-slate-700">{yr.section_count ?? 0}</td>
                  <td className="px-4 py-3 text-slate-500">
                    <div>{yr.created_by_email || 'Chairman Office'}</div>
                    <div className="text-[10px] text-slate-400">{formatDate(yr.updated_at)}</div>
                  </td>
                  <td className="px-4 py-3 text-right whitespace-nowrap space-x-1">
                    <button type="button" onClick={() => navigate(`/dashboard/chairman/academic-years/configuration?yearId=${yr.id}`)} className="px-2 py-1 rounded border border-slate-200 hover:bg-slate-50 text-slate-700 font-semibold inline-flex items-center gap-1" title="View & Configure">
                      <Eye className="w-3 h-3" /> View
                    </button>
                    <button type="button" onClick={() => navigate(`/dashboard/chairman/academic-years/configuration?yearId=${yr.id}`)} className="px-2 py-1 rounded border border-slate-200 hover:bg-slate-50 text-slate-700 font-semibold inline-flex items-center gap-1">
                      <Edit3 className="w-3 h-3" /> Edit
                    </button>
                    {!yr.is_current && !yr.is_archived && (
                      <button type="button" onClick={() => setConfirmAction({ type: 'activate', year: yr })} className="px-2 py-1 rounded bg-emerald-600 hover:bg-emerald-700 text-white font-semibold">
                        Activate
                      </button>
                    )}
                    <button type="button" onClick={() => navigate(`/dashboard/chairman/academic-years/comparison?ids=${yr.id}`)} className="px-2 py-1 rounded border border-blue-200 text-blue-700 hover:bg-blue-50 font-semibold">
                      Compare
                    </button>
                    {!yr.is_current && !yr.is_archived && (
                      <button type="button" onClick={() => setConfirmAction({ type: 'archive', year: yr })} className="px-2 py-1 rounded border border-amber-200 text-amber-800 hover:bg-amber-50 font-semibold">
                        Archive
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="px-4 py-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
          <span>Showing {(listData.items || []).length} of {listData.pagination?.total ?? 0} academic years</span>
          <div className="flex items-center gap-2">
            <button disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="px-2.5 py-1 rounded border border-slate-200 disabled:opacity-40">Prev</button>
            <span>Page {page} of {listData.pagination?.totalPages || 1}</span>
            <button disabled={page >= (listData.pagination?.totalPages || 1)} onClick={() => setPage((p) => p + 1)} className="px-2.5 py-1 rounded border border-slate-200 disabled:opacity-40">Next</button>
          </div>
        </div>
      </div>

      {/* Confirmation Dialog for Destructive / High-Impact Operations */}
      {confirmAction && (
        <div className="fixed inset-0 z-[1500] bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-full bg-amber-50 border border-amber-200 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5 text-amber-600" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  {confirmAction.type === 'activate' ? `Activate ${confirmAction.year.name}?` : `Archive ${confirmAction.year.name}?`}
                </h3>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  {confirmAction.type === 'activate'
                    ? `Switching active year sets "${confirmAction.year.name}" as the system-wide active academic session. Previous active years transition cleanly to COMPLETED without losing any historical data.`
                    : `Archiving "${confirmAction.year.name}" places the session in read-only archival state. All student marks, fees, and attendance records remain intact.`}
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setConfirmAction(null)} className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700">
                Cancel
              </button>
              <button type="button" onClick={executeConfirm} className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold">
                Confirm & Execute
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AcademicYearDashboardPage;
