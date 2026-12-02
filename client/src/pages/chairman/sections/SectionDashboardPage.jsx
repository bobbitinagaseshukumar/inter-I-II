import React, { useEffect, useState, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Building,
  Plus,
  Users,
  UserCheck,
  AlertTriangle,
  Archive,
  RotateCcw,
  Search,
  Eye,
  BookMarked,
  CheckCircle2,
  UserPlus,
} from 'lucide-react';
import { apiClient } from '../../../api/client';
import { ChairmanHeader, ToastBanner, StatTile, ExportCsvButton } from '../ChairmanShared';
import { BranchStatusBadge, UtilizationBar, ReasonActionModal, AcademicYearSelect } from '../branches/BranchShared';

export default function SectionDashboardPage({ mode = 'dashboard' }) {
  const navigate = useNavigate();
  const [notice, setNotice] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refs, setRefs] = useState({ academicYears: [], branches: [], faculty: [] });
  const [academicYearId, setAcademicYearId] = useState('');
  const [branchFilter, setBranchFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [capacityFilter, setCapacityFilter] = useState('');
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState('display_order');
  const [sortOrder, setSortOrder] = useState('ASC');
  const [page, setPage] = useState(1);

  const [dashData, setDashData] = useState(null);
  const [sections, setSections] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [lifecycleModal, setLifecycleModal] = useState(null);

  useEffect(() => {
    apiClient
      .get('/sections/reference-options')
      .then((res) => {
        const d = res.data?.data || {};
        setRefs({ academicYears: d.academicYears || [], branches: d.branches || [], faculty: d.faculty || [] });
      })
      .catch(() => {});
  }, []);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      if (mode === 'dashboard') {
        const res = await apiClient.get('/sections/dashboard', {
          params: { academicYearId: academicYearId || undefined, branchId: branchFilter || undefined },
        });
        setDashData(res.data?.data || null);
      } else if (mode === 'archived') {
        const res = await apiClient.get('/sections/archives');
        setSections(res.data?.data || []);
      } else {
        const res = await apiClient.get('/sections', {
          params: {
            academicYearId: academicYearId || undefined,
            branchId: branchFilter || undefined,
            status: statusFilter !== 'ALL' ? statusFilter : undefined,
            capacityFilter: capacityFilter || undefined,
            search: search || undefined,
            sortBy,
            sortOrder,
            page,
            limit: 15,
          },
        });
        const d = res.data?.data || {};
        setSections(d.sections || []);
        setPagination(d.pagination || { page: 1, totalPages: 1, total: 0 });
      }
    } catch (err) {
      setNotice({ type: 'error', message: err.response?.data?.message || 'Failed to load section records' });
    } finally {
      setLoading(false);
    }
  }, [mode, academicYearId, branchFilter, statusFilter, capacityFilter, search, sortBy, sortOrder, page]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleLifecycleConfirm = async ({ reason }) => {
    if (!lifecycleModal) return;
    try {
      await apiClient.post(`/sections/${lifecycleModal.section.id}/${lifecycleModal.action}`, { reason });
      setNotice({ type: 'success', message: `Section ${lifecycleModal.action} completed cleanly` });
      setLifecycleModal(null);
      loadData();
    } catch (err) {
      setNotice({ type: 'error', message: err.response?.data?.message || 'Lifecycle update failed' });
    }
  };

  // Group sections by branch code for Dashboard cards
  const grouped = (dashData?.sections || []).reduce((acc, s) => {
    const k = s.branch_code || 'Other';
    if (!acc[k]) acc[k] = { branchName: s.branch_name, items: [] };
    acc[k].items.push(s);
    return acc;
  }, {});

  const titles = {
    dashboard: 'Section Management',
    all: 'All Classroom Sections',
    archived: 'Archived Sections Repository',
  };

  return (
    <div className="space-y-6">
      <ChairmanHeader
        eyebrow="Section Management Control Centre"
        title={titles[mode]}
        subtitle="Create, organize and manage classroom sections, student allocations, faculty assignments and academic operations."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {mode !== 'archived' && (
              <>
                <select
                  value={branchFilter}
                  onChange={(e) => {
                    setBranchFilter(e.target.value);
                    setPage(1);
                  }}
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold"
                >
                  <option value="">All Branches</option>
                  {refs.branches.map((b) => (
                    <option key={b.id} value={b.id}>{b.code} — {b.name}</option>
                  ))}
                </select>
                <AcademicYearSelect years={refs.academicYears} value={academicYearId} onChange={(v) => { setAcademicYearId(v); setPage(1); }} />
              </>
            )}
            <ExportCsvButton rows={mode === 'dashboard' ? dashData?.sections || [] : sections} filename={`sections-${mode}`} label="Export Report" />
            <Link
              to="/dashboard/chairman/sections/create"
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 text-xs font-semibold shadow-xs"
            >
              <Plus className="w-3.5 h-3.5" /> Create Section
            </Link>
          </div>
        }
      />

      <ToastBanner notice={notice} onClear={() => setNotice(null)} />

      {loading && !dashData && sections.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-xs text-slate-400">
          Loading Section Management workspace...
        </div>
      ) : null}

      {/* MODE 1: DASHBOARD */}
      {mode === 'dashboard' && dashData && (
        <>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <StatTile label="Total Sections" value={dashData.kpis.total_sections || 0} icon={Building} tone="blue" />
            <StatTile label="Active Sections" value={dashData.kpis.active_sections || 0} icon={CheckCircle2} tone="emerald" />
            <StatTile label="Allocated Students" value={dashData.kpis.total_allocated_students || 0} icon={Users} tone="indigo" />
            <StatTile label="Available Seats" value={dashData.kpis.available_seats || 0} icon={BookMarked} tone="amber" />
            <StatTile label="Unallocated Students" value={dashData.kpis.unallocated_enrolled_count || 0} icon={UserPlus} tone="rose" />
            <StatTile label="Assigned Class Teachers" value={dashData.kpis.assigned_class_teachers || 0} icon={UserCheck} tone="emerald" />
            <StatTile label="Requiring Attention" value={dashData.kpis.sections_requiring_attention || 0} sub="High fill or no teacher" icon={AlertTriangle} tone="amber" />
            <StatTile label="Current Year Sections" value={dashData.kpis.current_year_sections || 0} sub={dashData.academicYear?.name} icon={Building} tone="slate" />
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Section Quick Actions</span>
            <div className="flex flex-wrap gap-2">
              <Link to="/dashboard/chairman/sections/allocation" className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold hover:bg-slate-50">Allocate Students</Link>
              <Link to="/dashboard/chairman/sections/teachers" className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold hover:bg-slate-50">Assign Class Teacher</Link>
              <Link to="/dashboard/chairman/sections/roll-numbers" className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold hover:bg-slate-50">Manage Roll Numbers</Link>
              <Link to="/dashboard/chairman/sections/classrooms" className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold hover:bg-slate-50">Classrooms</Link>
              <Link to="/dashboard/chairman/sections/comparison" className="px-3 py-1.5 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800">Compare Sections</Link>
            </div>
          </div>

          {Object.entries(grouped).map(([branchCode, group]) => (
            <div key={branchCode} className="space-y-3">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <span className="px-2 py-0.5 rounded-lg bg-blue-50 text-blue-700 text-xs border border-blue-100">{branchCode}</span>
                <span>{group.branchName}</span>
                <span className="text-xs font-normal text-slate-400">({group.items.length} sections)</span>
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {group.items.map((sec) => (
                  <div key={sec.id} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-[11px] font-mono font-bold text-blue-700">{sec.code}</div>
                        <h4 className="text-base font-bold text-slate-900">{sec.name}</h4>
                        <div className="text-[11px] text-slate-500">{sec.study_year_name || `Level ${sec.year_id}`} • {sec.academic_year_name}</div>
                      </div>
                      <BranchStatusBadge status={sec.status} />
                    </div>
                    <div className="text-xs text-slate-600 space-y-1">
                      <div className="flex justify-between">
                        <span>Class Teacher:</span>
                        <span className="font-semibold text-slate-800">{sec.class_teacher_name || 'Unassigned'}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Classroom:</span>
                        <span className="font-semibold text-slate-800">{sec.room_number || 'Unassigned'}</span>
                      </div>
                    </div>
                    <UtilizationBar enrolled={sec.student_count} capacity={sec.maximum_capacity} />
                    <div className="flex flex-wrap gap-1.5 pt-2 border-t border-slate-100">
                      <button
                        type="button"
                        onClick={() => navigate(`/dashboard/chairman/sections/${sec.id}`)}
                        className="flex-1 inline-flex items-center justify-center gap-1 rounded-xl bg-slate-900 hover:bg-blue-600 text-white px-3 py-1.5 text-xs font-semibold"
                      >
                        <Eye className="w-3.5 h-3.5" /> Open Workspace
                      </button>
                      <button
                        type="button"
                        onClick={() => setLifecycleModal({ section: sec, action: 'archive', title: `Archive ${sec.code}?` })}
                        className="p-2 rounded-xl border border-rose-200 text-rose-600 hover:bg-rose-50"
                        title="Archive Section"
                      >
                        <Archive className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </>
      )}

      {/* MODE 2: ALL SECTIONS TABLE */}
      {mode === 'all' && (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-2xs">
          <div className="p-4 border-b border-slate-100 grid grid-cols-1 md:grid-cols-5 gap-3">
            <div className="md:col-span-2 relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                value={search}
                onChange={(e) => { setSearch(e.target.value); setPage(1); }}
                placeholder="Search section code, name, or branch..."
                className="w-full rounded-xl border border-slate-200 pl-9 pr-3 py-2 text-xs"
              />
            </div>
            <select value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }} className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold">
              <option value="ALL">All Statuses</option>
              <option value="ACTIVE">Active</option>
              <option value="INACTIVE">Inactive</option>
              <option value="DRAFT">Draft</option>
            </select>
            <select value={capacityFilter} onChange={(e) => { setCapacityFilter(e.target.value); setPage(1); }} className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold">
              <option value="">All Capacities</option>
              <option value="available">Has Open Seats</option>
              <option value="near_full">Near Threshold (≥90%)</option>
              <option value="full">Full Sections</option>
            </select>
            <div className="flex gap-2">
              <select value={sortBy} onChange={(e) => setSortBy(e.target.value)} className="flex-1 rounded-xl border border-slate-200 px-2.5 py-2 text-xs font-semibold">
                <option value="display_order">Default Order</option>
                <option value="code">Code</option>
                <option value="name">Name</option>
                <option value="students">Student Count</option>
                <option value="capacity">Capacity</option>
              </select>
              <button type="button" onClick={() => setSortOrder((o) => (o === 'ASC' ? 'DESC' : 'ASC'))} className="px-3 rounded-xl border border-slate-200 text-xs font-bold">
                {sortOrder}
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase text-slate-500">
                  <th className="py-3 px-4">Code & Section</th>
                  <th className="py-3 px-4">Branch / Year</th>
                  <th className="py-3 px-4">Class Teacher</th>
                  <th className="py-3 px-4">Occupancy</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {sections.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50">
                    <td className="py-3 px-4">
                      <div className="font-bold text-blue-700 font-mono">{s.code}</div>
                      <div className="font-semibold text-slate-900">{s.name} ({s.room_number || 'No Room'})</div>
                    </td>
                    <td className="py-3 px-4">{s.branch_code} • {s.academic_year_name}</td>
                    <td className="py-3 px-4">{s.class_teacher_name || <span className="text-slate-400 italic">Unassigned</span>}</td>
                    <td className="py-3 px-4 w-56"><UtilizationBar enrolled={s.student_count} capacity={s.maximum_capacity} /></td>
                    <td className="py-3 px-4"><BranchStatusBadge status={s.status} /></td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex gap-1.5">
                        <button type="button" onClick={() => navigate(`/dashboard/chairman/sections/${s.id}`)} className="px-2.5 py-1.5 rounded-lg bg-slate-900 text-white font-semibold">View</button>
                        <button type="button" onClick={() => setLifecycleModal({ section: s, action: 'archive', title: `Archive ${s.code}?` })} className="p-1.5 rounded-lg border border-rose-200 text-rose-600"><Archive className="w-3.5 h-3.5" /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="p-4 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
            <span>Page {pagination.page} of {pagination.totalPages} ({pagination.total} sections)</span>
            <div className="flex gap-2">
              <button type="button" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="px-3 py-1.5 rounded-lg border border-slate-200 disabled:opacity-40 font-semibold">Prev</button>
              <button type="button" disabled={page >= pagination.totalPages} onClick={() => setPage((p) => p + 1)} className="px-3 py-1.5 rounded-lg border border-slate-200 disabled:opacity-40 font-semibold">Next</button>
            </div>
          </div>
        </div>
      )}

      {/* MODE 3: ARCHIVED */}
      {mode === 'archived' && (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase text-slate-500">
                <th className="py-3 px-4">Archived Section</th>
                <th className="py-3 px-4">Branch / Year</th>
                <th className="py-3 px-4">Historical Students</th>
                <th className="py-3 px-4">Attendance Sessions</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {sections.length === 0 ? (
                <tr><td colSpan={5} className="py-10 text-center text-slate-400">No archived sections.</td></tr>
              ) : (
                sections.map((s) => (
                  <tr key={s.id}>
                    <td className="py-3 px-4 font-bold">{s.code} — {s.name}</td>
                    <td className="py-3 px-4">{s.branch_code} • {s.academic_year_name}</td>
                    <td className="py-3 px-4">{s.historical_students}</td>
                    <td className="py-3 px-4">{s.historical_attendance_sessions}</td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => setLifecycleModal({ section: s, action: 'restore', title: `Restore ${s.code}?` })}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-600 text-white font-semibold"
                      >
                        <RotateCcw className="w-3.5 h-3.5" /> Restore
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      <ReasonActionModal
        open={Boolean(lifecycleModal)}
        title={lifecycleModal?.title}
        description="Preserves all historical attendance, marks, and student allocation records safely."
        confirmTone={lifecycleModal?.action === 'restore' ? 'emerald' : 'danger'}
        onClose={() => setLifecycleModal(null)}
        onConfirm={handleLifecycleConfirm}
      />
    </div>
  );
}
