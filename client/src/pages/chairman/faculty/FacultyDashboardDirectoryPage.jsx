import React, { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Users, UserCheck, UserX, UserPlus, Clock, Lock, Building, BookOpen, Calendar, FileCheck, Search, RefreshCw, Eye
} from 'lucide-react';
import apiClient from '../../../api/client';
import { ChairmanHeader, ToastBanner, ExportCsvButton } from '../ChairmanShared';

export const FacultyDashboardDirectoryPage = ({ mode = 'overview' }) => {
  const navigate = useNavigate();
  const [notice, setNotice] = useState(null);
  const [loading, setLoading] = useState(true);
  const [overview, setOverview] = useState(null);
  const [refs, setRefs] = useState({ academicYears: [], departments: [], branches: [], subjects: [] });
  const [directory, setDirectory] = useState([]);
  const [pagination, setPagination] = useState({ total: 0, page: 1, pages: 1 });

  const [filters, setFilters] = useState({
    search: '',
    departmentId: '',
    branchId: '',
    subjectId: '',
    designation: '',
    employmentStatus: '',
    academicYearId: '',
    accountStatus: '',
    page: 1,
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      Object.entries(filters).forEach(([k, v]) => {
        if (v !== '' && v !== null) qs.set(k, v);
      });
      qs.set('limit', '20');

      const [refsRes, ovRes, listRes] = await Promise.all([
        apiClient.get('/faculty/reference-options'),
        mode === 'overview' ? apiClient.get(`/faculty/overview?${qs.toString()}`) : Promise.resolve(null),
        apiClient.get(`/faculty?${qs.toString()}`),
      ]);
      setRefs(refsRes?.data || {});
      if (ovRes?.data) setOverview(ovRes.data);
      setDirectory(listRes?.data?.faculty || []);
      setPagination(listRes?.data?.pagination || { total: 0, page: 1, pages: 1 });
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Unable to load faculty data from server' });
    } finally {
      setLoading(false);
    }
  }, [filters, mode]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const cards = overview?.cards || {};
  const charts = overview?.charts || {};

  const kpiCards = [
    { label: 'Total Faculty', value: cards.total_faculty ?? 0, icon: Users, onClick: () => setFilters({ ...filters, employmentStatus: '', accountStatus: '' }) },
    { label: 'Active Faculty', value: cards.active_faculty ?? 0, icon: UserCheck, onClick: () => setFilters({ ...filters, employmentStatus: 'Active' }) },
    { label: 'Inactive / Resigned', value: cards.inactive_faculty ?? 0, icon: UserX, onClick: () => setFilters({ ...filters, employmentStatus: 'Inactive' }) },
    { label: 'Newly Joined', value: cards.newly_joined ?? 0, icon: UserPlus, onClick: () => navigate('/dashboard/chairman/faculty') },
    { label: 'On Leave Today', value: cards.on_leave ?? 0, icon: Calendar, onClick: () => navigate('/dashboard/chairman/faculty/leaves') },
    { label: 'Without Login Account', value: cards.without_login_accounts ?? 0, icon: Lock, onClick: () => setFilters({ ...filters, accountStatus: 'unlinked' }) },
    { label: 'Assigned to Branches', value: cards.assigned_to_branches ?? 0, icon: Building, onClick: () => navigate('/dashboard/chairman/faculty/branches') },
    { label: 'Without Subjects', value: cards.without_subject_assignments ?? 0, icon: BookOpen, onClick: () => navigate('/dashboard/chairman/faculty/subjects') },
    { label: 'Without Timetable', value: cards.without_timetable_assignments ?? 0, icon: Clock, onClick: () => navigate('/dashboard/chairman/faculty/workload') },
    { label: 'Pending Doc Verification', value: cards.pending_doc_verification ?? 0, icon: FileCheck, onClick: () => navigate('/dashboard/chairman/faculty/documents') },
  ];

  return (
    <div className="space-y-6">
      <ChairmanHeader
        eyebrow="Faculty Management • Live Directory & Analytics"
        title={mode === 'overview' ? 'Faculty Overview Dashboard' : 'All Faculty & Lecturers Directory'}
        subtitle="Centralized faculty governance connected to Departments, Branches, Sections, Subjects, Timetables, Attendance, Leaves and Accounting."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <ExportCsvButton
              filename="faculty-directory.csv"
              columns={[
                { key: 'employee_code', label: 'Faculty ID' },
                { key: 'full_name', label: 'Name' },
                { key: 'designation', label: 'Designation' },
                { key: 'department_name', label: 'Department' },
                { key: 'assigned_branches', label: 'Branches' },
                { key: 'official_email', label: 'Official Email' },
                { key: 'contact_phone', label: 'Mobile' },
                { key: 'employment_status', label: 'Status' },
              ]}
              rows={directory}
            />
            <button type="button" onClick={loadData} className="px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-semibold inline-flex items-center gap-1">
              <RefreshCw className="w-3.5 h-3.5" /> Refresh
            </button>
            <button
              type="button"
              onClick={() => navigate('/dashboard/chairman/faculty/add')}
              className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <UserPlus className="w-4 h-4" /> Add New Faculty
            </button>
          </div>
        }
      />

      <ToastBanner notice={notice} onClear={() => setNotice(null)} />

      {mode === 'overview' && (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
            {kpiCards.map((k) => {
              const Icon = k.icon;
              return (
                <button
                  key={k.label}
                  type="button"
                  onClick={k.onClick}
                  className="bg-white rounded-2xl border border-slate-200 p-4 text-left hover:border-blue-300 transition shadow-xs flex items-center justify-between gap-2"
                >
                  <div>
                    <p className="text-[10px] font-bold uppercase text-slate-500">{k.label}</p>
                    <p className="text-2xl font-bold text-slate-900 mt-1">{loading ? '—' : k.value}</p>
                  </div>
                  <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center">
                    <Icon className="w-4 h-4" />
                  </div>
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 text-xs">
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-2.5">
              <h3 className="text-sm font-bold text-slate-900">Faculty by Department</h3>
              {(charts.byDepartment || []).map((d) => (
                <div key={d.department_name} className="flex justify-between py-1.5 border-b border-slate-100">
                  <span className="font-semibold text-slate-700">{d.department_name}</span>
                  <strong className="text-blue-700">{d.count}</strong>
                </div>
              ))}
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-2.5">
              <h3 className="text-sm font-bold text-slate-900">Faculty by Branch & Status</h3>
              {(charts.byBranch || []).map((b) => (
                <div key={b.branch_code} className="flex justify-between py-1.5 border-b border-slate-100">
                  <span className="font-semibold text-slate-700">{b.branch_code} — {b.branch_name}</span>
                  <strong className="text-emerald-700">{b.count} assigned</strong>
                </div>
              ))}
              <div className="pt-2 flex flex-wrap gap-2">
                {(charts.byStatus || []).map((s) => (
                  <span key={s.status} className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 font-semibold">
                    {s.status}: {s.count}
                  </span>
                ))}
              </div>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-2.5">
              <h3 className="text-sm font-bold text-slate-900">Teaching Workload Snapshot</h3>
              {(charts.workloadDistribution || []).slice(0, 5).map((w) => (
                <div key={w.id} className="space-y-1">
                  <div className="flex justify-between font-semibold">
                    <span>{w.faculty_name}</span>
                    <span>{w.weekly_periods}/{w.max_weekly_periods} periods</span>
                  </div>
                  <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-blue-600 rounded-full"
                      style={{ width: `${Math.min(100, Math.round((w.weekly_periods / Math.max(1, w.max_weekly_periods)) * 100))}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </>
      )}

      {/* Search & Filter Bar */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 text-xs">
        <div className="lg:col-span-2 relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            value={filters.search}
            onChange={(e) => setFilters({ ...filters, search: e.target.value, page: 1 })}
            placeholder="Search Faculty Name, ID, Email, Phone or Department..."
            className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-200"
          />
        </div>
        <select value={filters.departmentId} onChange={(e) => setFilters({ ...filters, departmentId: e.target.value, page: 1 })} className="px-2.5 py-2 rounded-lg border border-slate-200 bg-white">
          <option value="">All Departments</option>
          {(refs.departments || []).map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
        </select>
        <select value={filters.branchId} onChange={(e) => setFilters({ ...filters, branchId: e.target.value, page: 1 })} className="px-2.5 py-2 rounded-lg border border-slate-200 bg-white">
          <option value="">All Branches</option>
          {(refs.branches || []).map((b) => <option key={b.id} value={b.id}>{b.code}</option>)}
        </select>
        <select value={filters.employmentStatus} onChange={(e) => setFilters({ ...filters, employmentStatus: e.target.value, page: 1 })} className="px-2.5 py-2 rounded-lg border border-slate-200 bg-white">
          <option value="">All Statuses</option>
          {['Active', 'Inactive', 'On Leave', 'Resigned', 'Retired', 'Suspended'].map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
        <select value={filters.accountStatus} onChange={(e) => setFilters({ ...filters, accountStatus: e.target.value, page: 1 })} className="px-2.5 py-2 rounded-lg border border-slate-200 bg-white">
          <option value="">All Account States</option>
          <option value="linked">Login Active</option>
          <option value="unlinked">No Login Account</option>
          <option value="inactive">Deactivated Login</option>
        </select>
      </div>

      {/* Faculty Directory Table */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs text-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead className="bg-slate-50 text-slate-500 uppercase text-[10px]">
              <tr>
                <th className="px-4 py-3">Faculty ID</th>
                <th className="px-4 py-3">Name & Designation</th>
                <th className="px-4 py-3">Department</th>
                <th className="px-4 py-3">Branches & Subjects</th>
                <th className="px-4 py-3">Contact</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Login</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {directory.map((f) => (
                <tr key={f.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3 font-mono font-bold text-blue-700">{f.employee_code}</td>
                  <td className="px-4 py-3">
                    <p className="font-bold text-slate-900">{f.full_name}</p>
                    <p className="text-[11px] text-slate-500">{f.designation} · {f.employment_type || 'Permanent'}</p>
                  </td>
                  <td className="px-4 py-3">{f.department_name || '—'}</td>
                  <td className="px-4 py-3">
                    <p className="font-semibold">{f.assigned_branches || 'No Branch'}</p>
                    <p className="text-[11px] text-slate-500 truncate max-w-[200px]">{f.assigned_subjects || 'No Subject Assigned'}</p>
                  </td>
                  <td className="px-4 py-3">
                    <p>{f.contact_phone}</p>
                    <p className="text-[11px] text-slate-500">{f.official_email || '—'}</p>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      f.employment_status === 'Active' ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-700'
                    }`}>{f.employment_status || 'Active'}</span>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      f.user_id ? (f.login_active ? 'bg-blue-50 text-blue-700' : 'bg-rose-50 text-rose-700') : 'bg-amber-50 text-amber-700'
                    }`}>
                      {f.user_id ? (f.login_active ? 'Active' : 'Disabled') : 'Not Created'}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Link
                      to={`/dashboard/chairman/faculty/${f.id}`}
                      className="px-2.5 py-1 rounded bg-blue-600 hover:bg-blue-700 text-white font-semibold inline-flex items-center gap-1"
                    >
                      <Eye className="w-3 h-3" /> Profile
                    </Link>
                  </td>
                </tr>
              ))}
              {!directory.length && !loading && (
                <tr><td colSpan={8} className="px-4 py-8 text-center text-slate-400">No faculty records found.</td></tr>
              )}
            </tbody>
          </table>
        </div>
        <div className="px-4 py-3 border-t border-slate-100 flex items-center justify-between text-slate-600">
          <span>Page {pagination.page} of {pagination.pages} ({pagination.total} faculty)</span>
          <div className="flex gap-2">
            <button type="button" disabled={filters.page <= 1} onClick={() => setFilters({ ...filters, page: filters.page - 1 })} className="px-3 py-1 rounded border border-slate-200 disabled:opacity-40">Prev</button>
            <button type="button" disabled={filters.page >= pagination.pages} onClick={() => setFilters({ ...filters, page: filters.page + 1 })} className="px-3 py-1 rounded border border-slate-200 disabled:opacity-40">Next</button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default FacultyDashboardDirectoryPage;
