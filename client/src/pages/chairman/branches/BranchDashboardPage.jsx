import React, { useEffect, useState, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Layers,
  Plus,
  Users,
  BookOpen,
  Building,
  CheckCircle2,
  Archive,
  RotateCcw,
  Search,
  BarChart3,
  Eye,
  Sliders,
  Ban,
  PlayCircle,
  Trophy,
} from 'lucide-react';
import { apiClient } from '../../../api/client';
import {
  ChairmanHeader,
  ToastBanner,
  StatTile,
  ExportCsvButton,
  PrintPageButton,
} from '../ChairmanShared';
import {
  BranchStatusBadge,
  UtilizationBar,
  ReasonActionModal,
  AcademicYearSelect,
} from './BranchShared';

export default function BranchDashboardPage({ mode = 'dashboard' }) {
  const navigate = useNavigate();
  const [notice, setNotice] = useState(null);
  const [loading, setLoading] = useState(true);
  const [years, setYears] = useState([]);
  const [academicYearId, setAcademicYearId] = useState('');

  // Dashboard state
  const [dashData, setDashData] = useState(null);

  // List & Archived state
  const [branches, setBranches] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [admissionFilter, setAdmissionFilter] = useState('');
  const [sortBy, setSortBy] = useState('display_order');
  const [sortOrder, setSortOrder] = useState('ASC');
  const [page, setPage] = useState(1);

  const [lifecycleModal, setLifecycleModal] = useState(null);

  const loadRefs = useCallback(async () => {
    try {
      const res = await apiClient.get('/branches/reference-options');
      setYears(res.data?.data?.academicYears || []);
    } catch {
      // handled cleanly by parent loads
    }
  }, []);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      if (mode === 'dashboard') {
        const res = await apiClient.get('/branches/dashboard', {
          params: academicYearId ? { academicYearId } : undefined,
        });
        setDashData(res.data?.data || null);
      } else if (mode === 'archived') {
        const res = await apiClient.get('/branches/archives');
        setBranches(res.data?.data || []);
      } else {
        const res = await apiClient.get('/branches/manage', {
          params: {
            academicYearId: academicYearId || undefined,
            search: search || undefined,
            status: statusFilter !== 'ALL' ? statusFilter : undefined,
            admissionOpen: admissionFilter || undefined,
            sortBy,
            sortOrder,
            page,
            limit: 15,
          },
        });
        const payload = res.data?.data || {};
        setBranches(payload.branches || []);
        setPagination(payload.pagination || { page: 1, totalPages: 1, total: 0 });
      }
    } catch (err) {
      setNotice({
        type: 'error',
        message: err.response?.data?.message || 'Unable to load branch data',
      });
    } finally {
      setLoading(false);
    }
  }, [mode, academicYearId, search, statusFilter, admissionFilter, sortBy, sortOrder, page]);

  useEffect(() => {
    loadRefs();
  }, [loadRefs]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleLifecycleConfirm = async ({ reason }) => {
    if (!lifecycleModal) return;
    const { branch, action } = lifecycleModal;
    try {
      const res = await apiClient.post(`/branches/${branch.id}/${action}`, { reason });
      setNotice({
        type: 'success',
        message: res.data?.message || `Branch ${action} completed successfully`,
      });
      setLifecycleModal(null);
      loadData();
    } catch (err) {
      setNotice({
        type: 'error',
        message: err.response?.data?.message || `Failed to ${action} branch`,
      });
    }
  };

  const titleMap = {
    dashboard: 'Branch Management Dashboard',
    all: 'All Academic Branches',
    archived: 'Archived Branches Repository',
  };

  const subtitleMap = {
    dashboard:
      'Oversee all intermediate streams, seat capacities, coordinator assignments, sections, subjects, and enrollment utilization across academic years.',
    all: 'Search, filter, sort, configure, activate, deactivate, or archive academic branches without losing historical records.',
    archived:
      'Historical branches preserved read-only with complete student enrollments, sections, and examination records intact.',
  };

  const exportRows = (mode === 'dashboard' ? dashData?.branches || [] : branches).map((b) => ({
    Code: b.code,
    Name: b.name,
    Status: b.status,
    Coordinator: b.coordinator_name || 'Unassigned',
    TotalCapacity: b.total_capacity ?? b.seat_capacity,
    Enrolled: b.enrolled_count ?? b.historical_enrollments ?? 0,
    Sections: b.section_count ?? b.historical_sections ?? 0,
    Subjects: b.subject_count ?? b.historical_subjects ?? 0,
    Faculty: b.faculty_count ?? 0,
  }));

  return (
    <div className="space-y-6">
      <ChairmanHeader
        eyebrow="Branch Management Control Centre"
        title={titleMap[mode]}
        subtitle={subtitleMap[mode]}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {mode !== 'archived' && (
              <AcademicYearSelect
                years={years}
                value={academicYearId}
                onChange={(val) => {
                  setAcademicYearId(val);
                  setPage(1);
                }}
              />
            )}
            <ExportCsvButton rows={exportRows} filename={`branches-${mode}`} label="Export CSV" />
            <PrintPageButton label="Print" />
            <Link
              to="/dashboard/chairman/branches/create"
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 text-xs font-semibold shadow-xs transition"
            >
              <Plus className="w-3.5 h-3.5" />
              Create New Branch
            </Link>
          </div>
        }
      />

      <ToastBanner notice={notice} onClear={() => setNotice(null)} />

      {loading && !dashData && branches.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-sm text-slate-500">
          Loading Branch Management workspace...
        </div>
      ) : null}

      {/* MODE 1: DASHBOARD */}
      {mode === 'dashboard' && dashData && (
        <>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <StatTile label="Total Branches" value={dashData.kpis.totalBranches} sub={`${dashData.kpis.archivedBranches} archived`} icon={Layers} tone="blue" />
            <StatTile label="Active Branches" value={dashData.kpis.activeBranches} sub={dashData.academicYear?.name || 'All Years'} icon={CheckCircle2} tone="emerald" />
            <StatTile label="Enrolled Students" value={dashData.kpis.totalEnrolledStudents} sub={`${dashData.kpis.seatUtilizationPct}% seat fill rate`} icon={Users} tone="indigo" />
            <StatTile label="Total Seat Capacity" value={dashData.kpis.totalSeatCapacity} sub={`${dashData.kpis.availableSeats} seats available`} icon={BarChart3} tone="amber" />
            <StatTile label="Total Sections" value={dashData.kpis.totalSections} icon={Building} tone="slate" />
            <StatTile label="Mapped Subjects" value={dashData.kpis.totalSubjects} icon={BookOpen} tone="blue" />
            <StatTile label="Assigned Faculty" value={dashData.kpis.totalFaculty} icon={Users} tone="emerald" />
            <StatTile label="Archived Branches" value={dashData.kpis.archivedBranches} icon={Archive} tone="rose" />
          </div>

          {/* Quick Navigation Actions Bar */}
          <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Quick Actions
            </span>
            <div className="flex flex-wrap gap-2">
              <Link to="/dashboard/chairman/branches/all" className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50">
                Manage All Branches
              </Link>
              <Link to="/dashboard/chairman/branches/capacity" className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50">
                Capacity Allocation
              </Link>
              <Link to="/dashboard/chairman/branches/coordinators" className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50">
                Assign Coordinators
              </Link>
              <Link to="/dashboard/chairman/branches/admissions" className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50">
                Admission Availability
              </Link>
              <Link to="/dashboard/chairman/branches/comparison" className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800">
                <Trophy className="w-3.5 h-3.5" />
                Compare Branches
              </Link>
            </div>
          </div>

          {/* Branch Overview Cards Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {dashData.branches.map((b) => (
              <div
                key={b.id}
                className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs flex flex-col justify-between gap-4 hover:border-blue-300 transition"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="inline-block text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 border border-blue-100">
                        {b.code}
                      </span>
                      <h3 className="text-base font-bold text-slate-900 mt-1.5">{b.name}</h3>
                    </div>
                    <BranchStatusBadge status={b.status} />
                  </div>
                  <p className="text-xs text-slate-500 line-clamp-2 min-h-[32px]">
                    {b.description || 'Academic stream configured under institution branch registry.'}
                  </p>
                  <div className="text-xs text-slate-600 flex items-center justify-between pt-1">
                    <span>Coordinator:</span>
                    <span className="font-semibold text-slate-800">{b.coordinator_name || 'Unassigned'}</span>
                  </div>
                  <UtilizationBar enrolled={b.enrolled_count} capacity={b.total_capacity} />
                  <div className="grid grid-cols-3 gap-2 pt-1 text-center">
                    <div className="rounded-xl bg-slate-50 p-2">
                      <div className="text-sm font-bold text-slate-900 tabular-nums">{b.section_count}</div>
                      <div className="text-[10px] text-slate-500 font-medium">Sections</div>
                    </div>
                    <div className="rounded-xl bg-slate-50 p-2">
                      <div className="text-sm font-bold text-slate-900 tabular-nums">{b.subject_count}</div>
                      <div className="text-[10px] text-slate-500 font-medium">Subjects</div>
                    </div>
                    <div className="rounded-xl bg-slate-50 p-2">
                      <div className="text-sm font-bold text-slate-900 tabular-nums">{b.faculty_count}</div>
                      <div className="text-[10px] text-slate-500 font-medium">Faculty</div>
                    </div>
                  </div>
                </div>
                <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-100">
                  <span
                    className={`text-[11px] font-semibold ${
                      b.is_admission_open ? 'text-emerald-700' : 'text-slate-500'
                    }`}
                  >
                    {b.is_admission_open ? 'Admissions Open' : 'Admissions Closed'}
                  </span>
                  <button
                    type="button"
                    onClick={() => navigate(`/dashboard/chairman/branches/${b.id}`)}
                    className="inline-flex items-center gap-1 rounded-xl bg-slate-900 hover:bg-blue-600 text-white px-3 py-1.5 text-xs font-semibold transition"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    Open Control View
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Recent Activity Audit Stream */}
          {dashData.recentActivity?.length > 0 && (
            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
              <h3 className="text-sm font-bold text-slate-900">Recent Branch Governance Activity</h3>
              <div className="divide-y divide-slate-100">
                {dashData.recentActivity.map((act) => (
                  <div key={act.id} className="py-2.5 flex items-center justify-between text-xs">
                    <div>
                      <span className="font-bold text-slate-800">{act.action.replace(/_/g, ' ')}</span>
                      <span className="text-slate-500 ml-2">
                        Branch #{act.entity_id} • {act.actor_role}
                      </span>
                    </div>
                    <span className="text-slate-400 tabular-nums">
                      {new Date(act.created_at).toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}

      {/* MODE 2: ALL BRANCHES TABLE */}
      {mode === 'all' && (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-2xs">
          <div className="p-4 border-b border-slate-100 grid grid-cols-1 md:grid-cols-5 gap-3">
            <div className="md:col-span-2 relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search branch name or code..."
                className="w-full rounded-xl border border-slate-200 pl-9 pr-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700"
            >
              <option value="ALL">All Statuses</option>
              <option value="ACTIVE">Active</option>
              <option value="INACTIVE">Inactive</option>
              <option value="UNDER_REVIEW">Under Review</option>
            </select>
            <select
              value={admissionFilter}
              onChange={(e) => {
                setAdmissionFilter(e.target.value);
                setPage(1);
              }}
              className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700"
            >
              <option value="">All Admission States</option>
              <option value="true">Admissions Open</option>
              <option value="false">Admissions Closed</option>
            </select>
            <div className="flex gap-2">
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="flex-1 rounded-xl border border-slate-200 px-2.5 py-2 text-xs font-semibold text-slate-700"
              >
                <option value="display_order">Sort: Default</option>
                <option value="name">Sort: Name</option>
                <option value="code">Sort: Code</option>
                <option value="capacity">Sort: Capacity</option>
                <option value="enrolled">Sort: Students</option>
              </select>
              <button
                type="button"
                onClick={() => setSortOrder((o) => (o === 'ASC' ? 'DESC' : 'ASC'))}
                className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50"
              >
                {sortOrder}
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="py-3 px-4">Branch</th>
                  <th className="py-3 px-4">Coordinator</th>
                  <th className="py-3 px-4">Capacity & Fill</th>
                  <th className="py-3 px-4">Academic Setup</th>
                  <th className="py-3 px-4">Admissions</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {branches.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-slate-400">
                      No matching branches found.
                    </td>
                  </tr>
                ) : (
                  branches.map((b) => (
                    <tr key={b.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4">
                        <div className="font-bold text-slate-900">{b.name}</div>
                        <div className="text-[11px] text-slate-500">
                          Code: <span className="font-semibold text-blue-700">{b.code}</span> • {b.duration_years} Yrs
                        </div>
                      </td>
                      <td className="py-3 px-4 text-slate-700">
                        {b.coordinator_name || <span className="text-slate-400 italic">Not assigned</span>}
                      </td>
                      <td className="py-3 px-4 min-w-[180px]">
                        <UtilizationBar enrolled={b.enrolled_count} capacity={b.total_capacity} />
                      </td>
                      <td className="py-3 px-4 text-slate-600 tabular-nums">
                        {b.section_count} sec • {b.subject_count} sub • {b.faculty_count} fac
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`px-2 py-0.5 rounded-md text-[11px] font-semibold ${
                            b.is_admission_open
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-slate-100 text-slate-500'
                          }`}
                        >
                          {b.is_admission_open ? 'Open' : 'Closed'}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <BranchStatusBadge status={b.status} />
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => navigate(`/dashboard/chairman/branches/${b.id}`)}
                            title="View 16-tab details"
                            className="p-1.5 rounded-lg border border-slate-200 text-slate-700 hover:bg-blue-50 hover:text-blue-700"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => navigate(`/dashboard/chairman/branches/configuration?branchId=${b.id}`)}
                            title="Configure branch"
                            className="p-1.5 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100"
                          >
                            <Sliders className="w-3.5 h-3.5" />
                          </button>
                          {b.is_active ? (
                            <button
                              type="button"
                              onClick={() =>
                                setLifecycleModal({
                                  branch: b,
                                  action: 'deactivate',
                                  title: `Deactivate ${b.code}?`,
                                  description:
                                    'Deactivating stops new admissions and hides the branch from active selection while preserving all enrolled students and historical records.',
                                  tone: 'danger',
                                })
                              }
                              title="Deactivate"
                              className="p-1.5 rounded-lg border border-amber-200 text-amber-700 hover:bg-amber-50"
                            >
                              <Ban className="w-3.5 h-3.5" />
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() =>
                                setLifecycleModal({
                                  branch: b,
                                  action: 'activate',
                                  title: `Activate ${b.code}?`,
                                  description: 'Reactivate this branch for academic operations.',
                                  tone: 'emerald',
                                })
                              }
                              title="Activate"
                              className="p-1.5 rounded-lg border border-emerald-200 text-emerald-700 hover:bg-emerald-50"
                            >
                              <PlayCircle className="w-3.5 h-3.5" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() =>
                              setLifecycleModal({
                                branch: b,
                                action: 'archive',
                                title: `Archive ${b.code}?`,
                                description:
                                  'Archiving moves the branch out of active operational lists. Enrolled student, attendance, examination, and fee records remain 100% intact.',
                                tone: 'danger',
                              })
                            }
                            title="Archive Branch"
                            className="p-1.5 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50"
                          >
                            <Archive className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className="p-4 border-t border-slate-100 flex items-center justify-between text-xs text-slate-600">
            <span>
              Showing page {pagination.page} of {pagination.totalPages} ({pagination.total} total branches)
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="px-3 py-1.5 rounded-lg border border-slate-200 disabled:opacity-40 font-semibold"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={page >= pagination.totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="px-3 py-1.5 rounded-lg border border-slate-200 disabled:opacity-40 font-semibold"
              >
                Next
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODE 3: ARCHIVED BRANCHES */}
      {mode === 'archived' && (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-2xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="py-3 px-4">Archived Branch</th>
                  <th className="py-3 px-4">Archived At</th>
                  <th className="py-3 px-4">Preserved Students</th>
                  <th className="py-3 px-4">Sections</th>
                  <th className="py-3 px-4">Subjects</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {branches.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-slate-400">
                      No archived branches. All branches are currently maintained in active operations.
                    </td>
                  </tr>
                ) : (
                  branches.map((b) => (
                    <tr key={b.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4">
                        <div className="font-bold text-slate-900">{b.name}</div>
                        <div className="text-[11px] text-slate-500">Code: {b.code}</div>
                      </td>
                      <td className="py-3 px-4 text-slate-600 tabular-nums">
                        {b.archived_at ? new Date(b.archived_at).toLocaleDateString() : '—'}
                      </td>
                      <td className="py-3 px-4 font-semibold text-slate-800 tabular-nums">
                        {b.historical_enrollments}
                      </td>
                      <td className="py-3 px-4 tabular-nums">{b.historical_sections}</td>
                      <td className="py-3 px-4 tabular-nums">{b.historical_subjects}</td>
                      <td className="py-3 px-4 text-right">
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => navigate(`/dashboard/chairman/branches/${b.id}`)}
                            className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                          >
                            Inspect History
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setLifecycleModal({
                                branch: b,
                                action: 'restore',
                                title: `Restore ${b.code}?`,
                                description: 'Restores this branch back into active academic listings.',
                                tone: 'emerald',
                              })
                            }
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            Restore
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <ReasonActionModal
        open={Boolean(lifecycleModal)}
        title={lifecycleModal?.title}
        description={lifecycleModal?.description}
        confirmTone={lifecycleModal?.tone}
        confirmLabel={lifecycleModal?.action ? `Confirm ${lifecycleModal.action}` : 'Confirm'}
        onClose={() => setLifecycleModal(null)}
        onConfirm={handleLifecycleConfirm}
      />
    </div>
  );
}
