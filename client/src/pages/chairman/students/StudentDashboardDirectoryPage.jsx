import React, { useEffect, useState, useCallback } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Users,
  UserCheck,
  UserPlus,
  FileWarning,
  Lock,
  Calendar,
  ArrowRightLeft,
  Ban,
  Award,
  Search,
  Eye,
  CreditCard,
  GraduationCap,
} from 'lucide-react';
import { apiClient } from '../../../api/client';
import { ChairmanHeader, ToastBanner, StatTile, ExportCsvButton, PrintPageButton } from '../ChairmanShared';
import { AcademicYearSelect } from '../branches/BranchShared';

export default function StudentDashboardDirectoryPage({ mode = 'overview' }) {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [notice, setNotice] = useState(null);
  const [loading, setLoading] = useState(true);

  const [refs, setRefs] = useState({ academicYears: [], branches: [], sections: [] });
  const [academicYearId, setAcademicYearId] = useState(searchParams.get('academicYearId') || '');
  const [branchId, setBranchId] = useState(searchParams.get('branchId') || '');
  const [sectionId, setSectionId] = useState(searchParams.get('sectionId') || '');
  const [statusFilter, setStatusFilter] = useState(searchParams.get('status') || 'ALL');
  const [accountStatus, setAccountStatus] = useState(searchParams.get('accountStatus') || '');
  const [docStatus, setDocStatus] = useState(searchParams.get('docStatus') || '');
  const [genderFilter, setGenderFilter] = useState(searchParams.get('gender') || '');
  const [yearId, setYearId] = useState(searchParams.get('yearId') || '');
  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [page, setPage] = useState(1);

  const [overview, setOverview] = useState(null);
  const [directory, setDirectory] = useState({ students: [], pagination: { page: 1, totalPages: 1, total: 0 } });

  useEffect(() => {
    Promise.all([apiClient.get('/sections/reference-options'), apiClient.get('/sections', { params: { limit: 150 } })])
      .then(([rRes, sRes]) => {
        const rd = rRes.data?.data || {};
        setRefs({
          academicYears: rd.academicYears || [],
          branches: rd.branches || [],
          sections: sRes.data?.data?.sections || [],
        });
      })
      .catch(() => {});
  }, []);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      if (mode === 'overview') {
        const res = await apiClient.get('/students/overview', {
          params: {
            academicYearId: academicYearId || undefined,
            branchId: branchId || undefined,
            sectionId: sectionId || undefined,
            status: statusFilter !== 'ALL' ? statusFilter : undefined,
          },
        });
        setOverview(res.data?.data || null);
      } else {
        const res = await apiClient.get('/students', {
          params: {
            academicYearId: academicYearId || undefined,
            branchId: branchId || undefined,
            sectionId: sectionId || undefined,
            yearId: yearId || undefined,
            gender: genderFilter || undefined,
            status: statusFilter !== 'ALL' ? statusFilter : undefined,
            accountStatus: accountStatus || undefined,
            docStatus: docStatus || undefined,
            search: search || undefined,
            page,
            limit: 15,
          },
        });
        setDirectory(res.data?.data || { students: [], pagination: { page: 1, totalPages: 1, total: 0 } });
      }
    } catch (err) {
      setNotice({ type: 'error', message: err.response?.data?.message || 'Unable to load students data' });
    } finally {
      setLoading(false);
    }
  }, [mode, academicYearId, branchId, sectionId, yearId, genderFilter, statusFilter, accountStatus, docStatus, search, page]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const jumpToDirectory = (filterPatch = {}) => {
    const qs = new URLSearchParams(filterPatch).toString();
    navigate(`/dashboard/chairman/students${qs ? `?${qs}` : ''}`);
  };

  const statusTone = (st) => {
    const s = String(st || '').toLowerCase();
    if (s === 'active') return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    if (s === 'on leave') return 'bg-amber-50 text-amber-700 border-amber-200';
    if (['suspended', 'discontinued', 'withdrawn'].includes(s)) return 'bg-rose-50 text-rose-700 border-rose-200';
    return 'bg-slate-100 text-slate-700 border-slate-200';
  };

  const filteredSections = refs.sections.filter((s) => !branchId || String(s.branch_id) === String(branchId));

  return (
    <div className="space-y-6">
      <ChairmanHeader
        eyebrow="Student Management Control Centre"
        title={mode === 'overview' ? 'Student Overview & Analytics' : 'All Students Directory'}
        subtitle={
          mode === 'overview'
            ? 'Live institutional student demographics, year/branch enrollment metrics, document verification pipeline, and login coverage.'
            : 'Search, filter, inspect canonical profiles, generate ID cards, and export authorized student records.'
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <AcademicYearSelect years={refs.academicYears} value={academicYearId} onChange={(v) => { setAcademicYearId(v); setPage(1); }} />
            <ExportCsvButton rows={mode === 'overview' ? overview?.charts?.byBranch || [] : directory.students} filename={`students-${mode}`} label="Export CSV" />
            <PrintPageButton />
            <Link
              to="/dashboard/chairman/students/add"
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 text-xs font-semibold"
            >
              <UserPlus className="w-3.5 h-3.5" /> Add New Student
            </Link>
          </div>
        }
      />

      <ToastBanner notice={notice} onClear={() => setNotice(null)} />

      {/* OVERVIEW DASHBOARD */}
      {mode === 'overview' && overview && (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
            <button type="button" onClick={() => jumpToDirectory()} className="text-left hover:scale-[1.01] transition"><StatTile label="Total Students" value={overview.kpis.total_students || 0} icon={Users} tone="blue" /></button>
            <button type="button" onClick={() => jumpToDirectory({ status: 'Active' })} className="text-left hover:scale-[1.01] transition"><StatTile label="Active Students" value={overview.kpis.active_students || 0} icon={UserCheck} tone="emerald" /></button>
            <button type="button" onClick={() => jumpToDirectory({ yearId: '1' })} className="text-left hover:scale-[1.01] transition"><StatTile label="1st Year Students" value={overview.kpis.first_year_students || 0} icon={GraduationCap} tone="indigo" /></button>
            <button type="button" onClick={() => jumpToDirectory({ yearId: '2' })} className="text-left hover:scale-[1.01] transition"><StatTile label="2nd Year Students" value={overview.kpis.second_year_students || 0} icon={GraduationCap} tone="indigo" /></button>
            <button type="button" onClick={() => jumpToDirectory()} className="text-left hover:scale-[1.01] transition"><StatTile label="New Admissions (30d)" value={overview.kpis.new_admissions || 0} icon={Calendar} tone="blue" /></button>
            <button type="button" onClick={() => jumpToDirectory({ docStatus: 'pending' })} className="text-left hover:scale-[1.01] transition"><StatTile label="Pending Docs Verify" value={overview.kpis.pending_document_verification || 0} icon={FileWarning} tone="amber" /></button>
            <button type="button" onClick={() => jumpToDirectory({ accountStatus: 'no_login' })} className="text-left hover:scale-[1.01] transition"><StatTile label="Without Login" value={overview.kpis.without_login_accounts || 0} icon={Lock} tone="rose" /></button>
            <button type="button" onClick={() => jumpToDirectory({ status: 'On Leave' })} className="text-left hover:scale-[1.01] transition"><StatTile label="On Leave" value={overview.kpis.on_leave_students || 0} icon={Calendar} tone="amber" /></button>
            <button type="button" onClick={() => jumpToDirectory({ status: 'Transferred' })} className="text-left hover:scale-[1.01] transition"><StatTile label="Transferred" value={overview.kpis.transferred_students || 0} icon={ArrowRightLeft} tone="slate" /></button>
            <button type="button" onClick={() => jumpToDirectory({ status: 'Discontinued' })} className="text-left hover:scale-[1.01] transition"><StatTile label="Discontinued" value={overview.kpis.discontinued_students || 0} icon={Ban} tone="rose" /></button>
            <button type="button" onClick={() => jumpToDirectory({ status: 'Completed' })} className="text-left hover:scale-[1.01] transition"><StatTile label="Completed" value={overview.kpis.completed_students || 0} icon={Award} tone="emerald" /></button>
          </div>

          {/* Analytics Visual Panels */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">Branch Distribution</h3>
              {(overview.charts.byBranch || []).map((b) => {
                const max = Math.max(1, ...(overview.charts.byBranch || []).map((x) => x.student_count));
                return (
                  <div key={b.code} className="space-y-1 text-xs">
                    <div className="flex justify-between font-semibold"><span>{b.code} — {b.name}</span><span>{b.student_count}</span></div>
                    <div className="h-2 bg-slate-100 rounded-full overflow-hidden"><div className="h-full bg-blue-600 rounded-full" style={{ width: `${Math.round((b.student_count / max) * 100)}%` }} /></div>
                  </div>
                );
              })}
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">Gender & Active Breakdown</h3>
              <div className="space-y-2 text-xs">
                {(overview.charts.byGender || []).map((g) => (
                  <div key={g.gender} className="flex justify-between p-2 rounded-xl bg-slate-50">
                    <span className="font-semibold text-slate-700">{g.gender}</span>
                    <span className="font-bold text-slate-900">{g.count}</span>
                  </div>
                ))}
                <div className="flex justify-between p-2 rounded-xl bg-emerald-50 text-emerald-800">
                  <span className="font-semibold">Active vs Other/Inactive</span>
                  <span className="font-bold">{overview.kpis.active_students} / {overview.kpis.inactive_or_other}</span>
                </div>
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">Academic Year & Monthly Admissions</h3>
              <div className="space-y-2 text-xs">
                {(overview.charts.byAcademicYear || []).map((ay) => (
                  <div key={ay.academic_year} className="flex justify-between p-2 rounded-xl bg-slate-50">
                    <span className="font-semibold">{ay.academic_year}</span>
                    <span className="font-bold text-blue-700">{ay.student_count}</span>
                  </div>
                ))}
                {(overview.charts.monthlyAdmissions || []).slice(-4).map((m) => (
                  <div key={m.month_key} className="flex justify-between px-2 py-1 text-[11px] text-slate-600">
                    <span>Month {m.month_key}</span>
                    <span className="font-semibold">{m.count} admitted</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </>
      )}

      {/* DIRECTORY */}
      {mode === 'directory' && (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-2xs">
          <div className="p-4 border-b border-slate-100 grid grid-cols-1 md:grid-cols-6 gap-2.5">
            <div className="md:col-span-2 relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                value={search}
                onChange={(e) => { setSearch(e.target.value); setPage(1); }}
                placeholder="Search name, admission #, roll #, phone, guardian..."
                className="w-full rounded-xl border border-slate-200 pl-9 pr-3 py-2 text-xs"
              />
            </div>
            <select value={branchId} onChange={(e) => { setBranchId(e.target.value); setSectionId(''); setPage(1); }} className="rounded-xl border border-slate-200 px-2.5 py-2 text-xs font-semibold">
              <option value="">All Branches</option>
              {refs.branches.map((b) => <option key={b.id} value={b.id}>{b.code}</option>)}
            </select>
            <select value={sectionId} onChange={(e) => { setSectionId(e.target.value); setPage(1); }} className="rounded-xl border border-slate-200 px-2.5 py-2 text-xs font-semibold">
              <option value="">All Sections</option>
              {filteredSections.map((s) => <option key={s.id} value={s.id}>{s.code} ({s.name})</option>)}
            </select>
            <select value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }} className="rounded-xl border border-slate-200 px-2.5 py-2 text-xs font-semibold">
              <option value="ALL">All Statuses</option>
              <option value="Active">Active</option>
              <option value="On Leave">On Leave</option>
              <option value="Transferred">Transferred</option>
              <option value="Discontinued">Discontinued</option>
              <option value="Completed">Completed</option>
              <option value="Suspended">Suspended</option>
            </select>
            <select value={accountStatus} onChange={(e) => { setAccountStatus(e.target.value); setPage(1); }} className="rounded-xl border border-slate-200 px-2.5 py-2 text-xs font-semibold">
              <option value="">All Accounts</option>
              <option value="has_login">Has Portal Login</option>
              <option value="no_login">No Login Account</option>
            </select>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase text-slate-500">
                  <th className="py-3 px-4">Student</th>
                  <th className="py-3 px-4">Adm # / Roll #</th>
                  <th className="py-3 px-4">Branch / Section</th>
                  <th className="py-3 px-4">Parent / Contact</th>
                  <th className="py-3 px-4">Portal Account</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading && directory.students.length === 0 ? (
                  <tr><td colSpan={7} className="py-10 text-center text-slate-400">Loading students directory...</td></tr>
                ) : directory.students.length === 0 ? (
                  <tr><td colSpan={7} className="py-10 text-center text-slate-400">No student records matched your filters.</td></tr>
                ) : (
                  directory.students.map((st) => (
                    <tr key={st.id} className="hover:bg-slate-50">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-full bg-blue-100 text-blue-700 font-bold flex items-center justify-center shrink-0 text-xs">
                            {st.profile_photo_url ? <img src={st.profile_photo_url} alt="" className="w-8 h-8 rounded-full object-cover" /> : (st.first_name?.[0] || 'S')}
                          </div>
                          <div>
                            <div className="font-bold text-slate-900">{st.first_name} {st.last_name}</div>
                            <div className="text-[11px] text-slate-500">{st.primary_phone}</div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4 font-mono">
                        <div className="font-semibold text-slate-800">{st.admission_number}</div>
                        <div className="text-[11px] text-slate-500">{st.roll_number || 'No Roll #'}</div>
                      </td>
                      <td className="py-3 px-4">
                        <span className="font-bold text-blue-700">{st.branch_code || 'Unassigned'}</span> • {st.section_name || 'No Section'}
                        <div className="text-[11px] text-slate-500">{st.academic_year_name || '—'}</div>
                      </td>
                      <td className="py-3 px-4">
                        <div>{st.guardian_name || '—'}</div>
                        <div className="text-[11px] text-slate-500">{st.guardian_phone || ''}</div>
                      </td>
                      <td className="py-3 px-4">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${st.account_user_id ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>
                          {st.account_user_id ? (st.account_status || 'ACTIVE') : 'NOT CREATED'}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${statusTone(st.status)}`}>{st.status}</span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex gap-1.5">
                          <Link to={`/dashboard/chairman/students/${st.id}`} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-900 text-white font-semibold">
                            <Eye className="w-3.5 h-3.5" /> Profile
                          </Link>
                          <button
                            type="button"
                            onClick={async () => {
                              await apiClient.post('/students/id-cards/generate', { studentIds: [st.id] });
                              setNotice({ type: 'success', message: `ID Card generated for ${st.first_name}` });
                            }}
                            title="Generate ID Card"
                            className="p-1.5 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100"
                          >
                            <CreditCard className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className="p-4 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
            <span>Page {directory.pagination.page} of {directory.pagination.totalPages} ({directory.pagination.total} students)</span>
            <div className="flex gap-2">
              <button type="button" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="px-3 py-1.5 rounded-lg border border-slate-200 disabled:opacity-40 font-semibold">Prev</button>
              <button type="button" disabled={page >= directory.pagination.totalPages} onClick={() => setPage((p) => p + 1)} className="px-3 py-1.5 rounded-lg border border-slate-200 disabled:opacity-40 font-semibold">Next</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
