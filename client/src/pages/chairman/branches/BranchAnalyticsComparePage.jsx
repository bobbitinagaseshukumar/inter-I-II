import React, { useEffect, useState, useCallback } from 'react';
import {
  GraduationCap,
  Clock,
  Award,
  Wallet,
  Trophy,
  FileCheck,
  Settings,
  Plus,
} from 'lucide-react';
import { apiClient } from '../../../api/client';
import {
  ChairmanHeader,
  ToastBanner,
  StatTile,
  ExportCsvButton,
  PrintPageButton,
} from '../ChairmanShared';
import { AcademicYearSelect, UtilizationBar } from './BranchShared';

export default function BranchAnalyticsComparePage({ mode = 'comparison' }) {
  const [notice, setNotice] = useState(null);
  const [loading, setLoading] = useState(true);
  const [years, setYears] = useState([]);
  const [branches, setBranches] = useState([]);
  const [academicYearId, setAcademicYearId] = useState('');
  const [selectedBranchId, setSelectedBranchId] = useState('');
  const [compareIds, setCompareIds] = useState([]);
  const [reportType, setReportType] = useState('comparison');

  const [data, setData] = useState(null);

  // Custom fields builder state
  const [fieldForm, setFieldForm] = useState({
    fieldKey: '',
    fieldLabel: '',
    fieldType: 'text',
    placeholder: '',
    helpText: '',
    isRequired: false,
  });

  useEffect(() => {
    Promise.all([
      apiClient.get('/branches/reference-options'),
      apiClient.get('/branches/manage', { params: { limit: 100 } }),
    ])
      .then(([rRes, bRes]) => {
        const yList = rRes.data?.data?.academicYears || [];
        const bList = bRes.data?.data?.branches || [];
        setYears(yList);
        setBranches(bList);
        setCompareIds(bList.map((b) => b.id));
      })
      .catch(() => setNotice({ type: 'error', message: 'Failed to load branch analytics filters' }));
  }, []);

  const loadData = useCallback(async () => {
    setLoading(true);
    const params = {
      ...(academicYearId ? { academicYearId } : {}),
      ...(selectedBranchId ? { branchId: selectedBranchId } : {}),
    };
    try {
      let res;
      if (mode === 'students') {
        res = await apiClient.get('/branches/students', { params });
      } else if (mode === 'attendance') {
        res = await apiClient.get('/branches/attendance', { params });
      } else if (mode === 'examinations') {
        res = await apiClient.get('/branches/examinations', { params });
      } else if (mode === 'fees') {
        res = await apiClient.get('/branches/fees', { params });
      } else if (mode === 'comparison' || mode === 'reports') {
        res = await apiClient.get('/branches/compare', {
          params: {
            ...(academicYearId ? { academicYearId } : {}),
            ...(compareIds.length ? { branchIds: compareIds.join(',') } : {}),
          },
        });
      } else if (mode === 'custom-fields') {
        res = await apiClient.get('/branches/custom-fields');
      }
      setData(res.data?.data || null);
    } catch (err) {
      setNotice({ type: 'error', message: err.response?.data?.message || 'Unable to load analytics' });
    } finally {
      setLoading(false);
    }
  }, [mode, academicYearId, selectedBranchId, compareIds]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCreateCustomField = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/branches/custom-fields', fieldForm);
      setNotice({ type: 'success', message: 'Custom branch field added safely' });
      setFieldForm({ fieldKey: '', fieldLabel: '', fieldType: 'text', placeholder: '', helpText: '', isRequired: false });
      loadData();
    } catch (err) {
      setNotice({ type: 'error', message: err.response?.data?.message || 'Failed to create custom field' });
    }
  };

  const toggleCompareBranch = (id) => {
    setCompareIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const headers = {
    students: { title: 'Branch-wise Students', sub: 'Enrollment counts, gender distribution, and student directory segmented by branch.', icon: GraduationCap },
    attendance: { title: 'Branch-wise Attendance', sub: 'Live attendance percentages, session volumes, monthly trends, and below-75% compliance count.', icon: Clock },
    examinations: { title: 'Branch-wise Examination Performance', sub: 'Examination pass rates, average scores, and evaluation counts per branch.', icon: Award },
    fees: { title: 'Branch-wise Fee Overview', sub: 'Expected vs verified collected revenue and pending dues (unverified UTR queue excluded).', icon: Wallet },
    comparison: { title: 'Multi-Branch Comparison', sub: 'Side-by-side capacity, attendance, examination, faculty, and verified financial benchmarking.', icon: Trophy },
    reports: { title: 'Branch Reports Generator', sub: 'Generate, inspect, print, and export official institution branch datasets.', icon: FileCheck },
    'custom-fields': { title: 'Custom Branch Fields', sub: 'Define custom institutional attributes per branch without modifying core database columns.', icon: Settings },
  };
  const hMeta = headers[mode] || headers.comparison;

  const exportableRows = (() => {
    if (mode === 'students') return data?.students || [];
    if (mode === 'attendance' || mode === 'examinations' || mode === 'fees') return data?.branches || [];
    if (mode === 'comparison' || mode === 'reports') return data?.comparison || [];
    return Array.isArray(data) ? data : [];
  })();

  return (
    <div className="space-y-6">
      <ChairmanHeader
        eyebrow="Branch Intelligence & Extensions"
        title={hMeta.title}
        subtitle={hMeta.sub}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {['students', 'attendance', 'examinations', 'fees'].includes(mode) && (
              <select
                value={selectedBranchId}
                onChange={(e) => setSelectedBranchId(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold"
              >
                <option value="">All Branches</option>
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>{b.code} — {b.name}</option>
                ))}
              </select>
            )}
            {mode !== 'custom-fields' && (
              <AcademicYearSelect years={years} value={academicYearId} onChange={setAcademicYearId} />
            )}
            <ExportCsvButton rows={exportableRows} filename={`branch-${mode}-report`} label="Export CSV" />
            <PrintPageButton label="Print Report" />
          </div>
        }
      />

      <ToastBanner notice={notice} onClear={() => setNotice(null)} />

      {loading && !data && (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-xs text-slate-400">
          Loading branch analytics...
        </div>
      )}

      {/* STUDENTS */}
      {mode === 'students' && data && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <StatTile label="Total Students" value={data.summary?.total_students || 0} tone="blue" />
            <StatTile label="Active Enrollments" value={data.summary?.active_count || 0} tone="emerald" />
            <StatTile label="Male Students" value={data.summary?.male_count || 0} tone="indigo" />
            <StatTile label="Female Students" value={data.summary?.female_count || 0} tone="amber" />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {(data.byBranch || []).map((b) => (
              <div key={b.branch_id} className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2">
                <div className="flex justify-between text-xs font-bold">
                  <span>{b.code} — {b.name}</span>
                  <span className="text-slate-500">{b.sections_used} sections</span>
                </div>
                <UtilizationBar enrolled={b.enrolled_count} capacity={b.capacity} />
              </div>
            ))}
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase text-slate-500">
                  <th className="py-3 px-4">Admission #</th>
                  <th className="py-3 px-4">Student Name</th>
                  <th className="py-3 px-4">Branch</th>
                  <th className="py-3 px-4">Section</th>
                  <th className="py-3 px-4">Gender</th>
                  <th className="py-3 px-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(data.students || []).map((s) => (
                  <tr key={s.enrollment_id}>
                    <td className="py-2.5 px-4 font-mono">{s.admission_number || s.roll_number || '—'}</td>
                    <td className="py-2.5 px-4 font-semibold">{s.first_name} {s.last_name}</td>
                    <td className="py-2.5 px-4 font-bold text-blue-700">{s.branch_code}</td>
                    <td className="py-2.5 px-4">{s.section_name || 'Unassigned'}</td>
                    <td className="py-2.5 px-4">{s.gender || '—'}</td>
                    <td className="py-2.5 px-4 uppercase font-bold text-[10px]">{s.enrollment_status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ATTENDANCE */}
      {mode === 'attendance' && data && (
        <div className="space-y-6">
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase text-slate-500">
                  <th className="py-3 px-4">Branch</th>
                  <th className="py-3 px-4">Sessions Marked</th>
                  <th className="py-3 px-4">Present / Total Marks</th>
                  <th className="py-3 px-4">Attendance %</th>
                  <th className="py-3 px-4">Below 75% Alert</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(data.branches || []).map((b) => (
                  <tr key={b.branch_id}>
                    <td className="py-3 px-4 font-bold text-slate-900">{b.code} — {b.name}</td>
                    <td className="py-3 px-4 tabular-nums">{b.total_sessions}</td>
                    <td className="py-3 px-4 tabular-nums">{b.present_marks} / {b.total_marks}</td>
                    <td className="py-3 px-4 font-bold text-emerald-700 tabular-nums">{b.attendance_pct}%</td>
                    <td className="py-3 px-4 font-bold text-rose-600 tabular-nums">{b.below_75_count} students</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* EXAMINATIONS */}
      {mode === 'examinations' && data && (
        <div className="space-y-6">
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase text-slate-500">
                  <th className="py-3 px-4">Branch</th>
                  <th className="py-3 px-4">Examinations</th>
                  <th className="py-3 px-4">Evaluated Marks</th>
                  <th className="py-3 px-4">Avg Score %</th>
                  <th className="py-3 px-4">Pass Rate %</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(data.branches || []).map((b) => (
                  <tr key={b.branch_id}>
                    <td className="py-3 px-4 font-bold text-slate-900">{b.code} — {b.name}</td>
                    <td className="py-3 px-4 tabular-nums">{b.exams_count}</td>
                    <td className="py-3 px-4 tabular-nums">{b.entries_count}</td>
                    <td className="py-3 px-4 font-bold text-indigo-700 tabular-nums">{b.avg_percentage}%</td>
                    <td className="py-3 px-4 font-bold text-emerald-700 tabular-nums">{b.pass_rate_pct}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* FEES (VERIFIED ONLY) */}
      {mode === 'fees' && data && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <StatTile label="Total Expected" value={`₹${(data.totals?.totalExpected || 0).toLocaleString()}`} tone="slate" />
            <StatTile label="Verified Collected" value={`₹${(data.totals?.totalCollected || 0).toLocaleString()}`} tone="emerald" />
            <StatTile label="Pending Dues" value={`₹${(data.totals?.totalPending || 0).toLocaleString()}`} tone="rose" />
            <StatTile label="Unverified UTR Queue" value={`₹${(data.totals?.unverifiedUtrPending || 0).toLocaleString()}`} sub="Not counted in revenue" tone="amber" />
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase text-slate-500">
                  <th className="py-3 px-4">Branch</th>
                  <th className="py-3 px-4">Students</th>
                  <th className="py-3 px-4">Expected Fees</th>
                  <th className="py-3 px-4">Verified Collected</th>
                  <th className="py-3 px-4">Pending Dues</th>
                  <th className="py-3 px-4">Collection %</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(data.branches || []).map((b) => (
                  <tr key={b.branch_id}>
                    <td className="py-3 px-4 font-bold text-slate-900">{b.code} — {b.name}</td>
                    <td className="py-3 px-4 tabular-nums">{b.enrolled_students}</td>
                    <td className="py-3 px-4 tabular-nums">₹{b.total_expected_fee.toLocaleString()}</td>
                    <td className="py-3 px-4 font-bold text-emerald-700 tabular-nums">₹{b.total_verified_collected.toLocaleString()}</td>
                    <td className="py-3 px-4 font-semibold text-rose-600 tabular-nums">₹{b.total_pending_dues.toLocaleString()}</td>
                    <td className="py-3 px-4 font-bold tabular-nums">{b.collection_pct}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* COMPARISON & REPORTS */}
      {(mode === 'comparison' || mode === 'reports') && data?.comparison && (
        <div className="space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold text-slate-500 uppercase">Compare Branches:</span>
              {branches.map((b) => {
                const active = compareIds.includes(b.id);
                return (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => toggleCompareBranch(b.id)}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold border ${
                      active ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-slate-600 border-slate-200'
                    }`}
                  >
                    {b.code}
                  </button>
                );
              })}
            </div>
            {mode === 'reports' && (
              <select
                value={reportType}
                onChange={(e) => setReportType(e.target.value)}
                className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold"
              >
                <option value="comparison">Full Executive Comparison Report</option>
                <option value="capacity">Capacity Utilization Summary</option>
                <option value="academic">Academic & Exam Readiness Report</option>
                <option value="financial">Verified Financial Collection Report</option>
              </select>
            )}
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase text-slate-500">
                  <th className="py-3 px-4">Branch</th>
                  <th className="py-3 px-4">Coordinator</th>
                  <th className="py-3 px-4">Students / Cap</th>
                  <th className="py-3 px-4">Fill %</th>
                  <th className="py-3 px-4">Sections / Sub / Fac</th>
                  <th className="py-3 px-4">Attendance %</th>
                  <th className="py-3 px-4">Exam Pass %</th>
                  <th className="py-3 px-4">Verified Fees %</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.comparison.map((c) => (
                  <tr key={c.branch_id} className="hover:bg-slate-50">
                    <td className="py-3 px-4 font-bold text-slate-900">{c.code} — {c.name}</td>
                    <td className="py-3 px-4">{c.coordinator_name || 'Unassigned'}</td>
                    <td className="py-3 px-4 tabular-nums">{c.enrolled_students} / {c.total_capacity}</td>
                    <td className="py-3 px-4 font-bold tabular-nums">{c.seat_utilization_pct}%</td>
                    <td className="py-3 px-4 tabular-nums">{c.section_count} / {c.subject_count} / {c.faculty_count}</td>
                    <td className="py-3 px-4 font-semibold text-emerald-700 tabular-nums">{c.attendance_pct}%</td>
                    <td className="py-3 px-4 font-semibold text-indigo-700 tabular-nums">{c.exam_pass_rate_pct}%</td>
                    <td className="py-3 px-4 font-semibold text-blue-700 tabular-nums">{c.fee_collection_pct}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* CUSTOM BRANCH FIELDS */}
      {mode === 'custom-fields' && (
        <div className="space-y-6">
          <form onSubmit={handleCreateCustomField} className="bg-white rounded-2xl border border-slate-200 p-5 grid grid-cols-1 md:grid-cols-5 gap-3">
            <input
              required
              value={fieldForm.fieldKey}
              onChange={(e) => setFieldForm({ ...fieldForm, fieldKey: e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, '_') })}
              placeholder="field_key (e.g. lab_count)"
              className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-mono"
            />
            <input
              required
              value={fieldForm.fieldLabel}
              onChange={(e) => setFieldForm({ ...fieldForm, fieldLabel: e.target.value })}
              placeholder="Display Label (e.g. Dedicated Labs)"
              className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
            />
            <select value={fieldForm.fieldType} onChange={(e) => setFieldForm({ ...fieldForm, fieldType: e.target.value })} className="rounded-xl border border-slate-200 px-3 py-2 text-xs">
              <option value="text">Text</option>
              <option value="number">Number</option>
              <option value="date">Date</option>
              <option value="boolean">Yes / No</option>
              <option value="textarea">Long Text</option>
            </select>
            <input
              value={fieldForm.placeholder}
              onChange={(e) => setFieldForm({ ...fieldForm, placeholder: e.target.value })}
              placeholder="Placeholder / Helper"
              className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
            />
            <button type="submit" className="rounded-xl bg-blue-600 text-white text-xs font-semibold py-2">
              <Plus className="w-3.5 h-3.5 inline mr-1" /> Add Custom Field
            </button>
          </form>

          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase text-slate-500">
                  <th className="py-3 px-4">Field Key</th>
                  <th className="py-3 px-4">Label</th>
                  <th className="py-3 px-4">Type</th>
                  <th className="py-3 px-4">Required</th>
                  <th className="py-3 px-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(Array.isArray(data) ? data : []).map((cf) => (
                  <tr key={cf.id}>
                    <td className="py-3 px-4 font-mono text-blue-700">{cf.field_key}</td>
                    <td className="py-3 px-4 font-semibold text-slate-900">{cf.field_label}</td>
                    <td className="py-3 px-4 uppercase text-[10px]">{cf.field_type}</td>
                    <td className="py-3 px-4">{cf.is_required ? 'Required' : 'Optional'}</td>
                    <td className="py-3 px-4 font-bold text-emerald-700">{cf.is_active ? 'Active' : 'Inactive'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
