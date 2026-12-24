import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, Calendar, Award } from 'lucide-react';
import apiClient from '../../api/client';
import { PageTransition } from '../../components/common/PageTransition';
import { ProgressBar } from '../../components/ui/Feedback/ProgressBar';

export default function PortalAcademicOverviewPage({ roleMode = 'student', initialTab = 'academics' }) {
  const [data, setData] = useState(null);
  const [children, setChildren] = useState([]);
  const [selectedChildId, setSelectedChildId] = useState('');
  const [tab, setTab] = useState(initialTab);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    if (roleMode !== 'parent') return;
    let active = true;
    apiClient
      .get('/portal/parent/children')
      .then((ch) => {
        if (!active) return;
        const list = ch.data?.data || [];
        setChildren(list);
        if (list[0]?.id) {
          setSelectedChildId((prev) => prev || list[0].id);
        }
      })
      .catch(() => {
        if (active) setChildren([]);
      });
    return () => {
      active = false;
    };
  }, [roleMode]);

  const loadData = useCallback(async (childId = '') => {
    if (roleMode === 'parent' && !childId) return;
    setLoading(true);
    try {
      const res = await apiClient.get('/portal/academics', {
        params: childId ? { studentId: childId } : {},
      });
      setData(res.data?.data || null);
    } catch {
      setData(null);
    } finally {
      setLoading(false);
    }
  }, [roleMode]);

  useEffect(() => {
    if (roleMode === 'parent') {
      if (selectedChildId) loadData(selectedChildId);
    } else {
      loadData('');
    }
  }, [roleMode, selectedChildId, loadData]);

  const stu = data?.student;

  return (
    <PageTransition>
      <div className="space-y-6">
        <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-2xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-blue-600">
              {roleMode === 'parent' ? 'Child Academic Profile & Subjects' : 'My Academic Profile & Subjects'}
            </span>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 mt-0.5">
              {stu ? `${stu.fullName} — ${stu.branchName || stu.branchCode || 'Academic Stream'}` : 'Academic Information'}
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              {stu ? `Academic Year: ${stu.academicYearName || 'Current'} • Year: ${stu.yearName || '—'} • Section: ${stu.sectionCode || stu.sectionName || '—'}` : 'Synchronized with Branch, Section, Subject & Faculty Management'}
            </p>
          </div>
          {roleMode === 'parent' && children.length > 0 && (
            <select
              value={selectedChildId}
              onChange={(e) => setSelectedChildId(e.target.value)}
              className="px-3 py-2 text-xs border border-slate-200 rounded-xl bg-white"
            >
              {children.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.first_name} {c.last_name} ({c.branch_code} • Sec {c.section_code})
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          {[
            { id: 'academics', label: 'Academic Overview' },
            { id: 'subjects', label: 'Subjects & Faculty' },
            { id: 'progress', label: 'Academic Progress' },
            { id: 'calendar', label: 'Academic Calendar' },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold ${tab === t.id ? 'bg-blue-600 text-white' : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'}`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {loading && <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-xs text-slate-500">Loading academic data...</div>}

        {!loading && !data && (
          <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-xs text-slate-500">
            Academic enrollment record is currently unavailable or not configured yet.
          </div>
        )}

        {!loading && data && (tab === 'academics' || tab === 'subjects') && (
          <div className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-2xs">
                <div className="text-[11px] font-semibold text-slate-500 uppercase">Branch / Stream</div>
                <div className="text-lg font-bold text-slate-900 mt-1">{stu?.branchName || 'Not Assigned'}</div>
              </div>
              <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-2xs">
                <div className="text-[11px] font-semibold text-slate-500 uppercase">Year & Section</div>
                <div className="text-lg font-bold text-slate-900 mt-1">{stu?.yearName || '—'} • {stu?.sectionCode || stu?.sectionName || '—'}</div>
              </div>
              <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-2xs">
                <div className="text-[11px] font-semibold text-slate-500 uppercase">Roll / Admission No</div>
                <div className="text-lg font-bold text-slate-900 mt-1 font-mono">{stu?.rollNumber || stu?.admissionNumber || '—'}</div>
              </div>
              <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-2xs">
                <div className="text-[11px] font-semibold text-slate-500 uppercase">Class Teacher</div>
                <div className="text-base font-bold text-slate-900 mt-1">{data.classTeacher?.full_name || 'Unassigned'}</div>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs overflow-x-auto">
              <h2 className="text-sm font-bold text-slate-900 mb-3 flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-blue-600" /> Enrolled Subjects & Assigned Subject Faculty
              </h2>
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] text-slate-500 uppercase">
                    <th className="py-2 pr-3">Code</th>
                    <th className="py-2 pr-3">Subject Name</th>
                    <th className="py-2 pr-3">Type</th>
                    <th className="py-2 pr-3">Weekly Hours</th>
                    <th className="py-2">Assigned Faculty</th>
                  </tr>
                </thead>
                <tbody>
                  {(data.subjects || []).map((s) => (
                    <tr key={s.id} className="border-b border-slate-100">
                      <td className="py-2.5 pr-3 font-mono font-bold text-slate-800">{s.code}</td>
                      <td className="py-2.5 pr-3 font-semibold text-slate-900">{s.name}</td>
                      <td className="py-2.5 pr-3">{s.is_practical ? 'Theory + Practical' : 'Theory'}</td>
                      <td className="py-2.5 pr-3">{s.weekly_hours || '—'}</td>
                      <td className="py-2.5 text-slate-700">{s.assigned_teachers || 'To be scheduled'}</td>
                    </tr>
                  ))}
                  {!(data.subjects || []).length && (
                    <tr><td colSpan={5} className="py-6 text-center text-slate-400">No subjects configured for this branch yet.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {!loading && data && tab === 'progress' && (
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2"><Award className="w-4 h-4 text-indigo-600" /> Verified Academic Progress (Published Results)</h2>
              <Link to={roleMode === 'parent' ? '/dashboard/parent/marks' : '/dashboard/student/marks'} className="text-xs font-semibold text-blue-600 hover:underline">
                View Full Report Cards
              </Link>
            </div>
            {data.attendance?.percentage != null && (
              <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 space-y-1.5">
                <div className="flex justify-between text-xs font-semibold text-slate-700">
                  <span>Overall Verified Attendance</span>
                  <span>{data.attendance.percentage}% ({data.attendance.presentCount}/{data.attendance.totalConducted} sessions)</span>
                </div>
                <ProgressBar value={data.attendance.percentage} variant={data.attendance.percentage >= 75 ? 'success' : 'danger'} showPercentage={false} size="sm" />
              </div>
            )}
            {(data.recentPublishedResults || []).length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {data.recentPublishedResults.map((r) => (
                  <div key={r.id} className="p-4 rounded-xl border border-slate-200 bg-slate-50/70">
                    <div className="font-bold text-slate-900 text-sm">{r.examination_title}</div>
                    <div className="text-xs text-slate-600 mt-1">
                      Score: <strong>{r.total_marks_obtained} / {r.total_max_marks}</strong> ({Number(r.percentage || 0).toFixed(1)}%) • Grade: <strong>{r.grade || '—'}</strong> • Result: <span className="font-bold text-emerald-700">{r.result_status}</span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="py-6 text-center text-xs text-slate-400">No examination results have been officially published yet. Draft marks remain hidden.</div>
            )}
          </div>
        )}

        {!loading && data && tab === 'calendar' && (
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs overflow-x-auto">
            <h2 className="text-sm font-bold text-slate-900 mb-3 flex items-center gap-2"><Calendar className="w-4 h-4 text-amber-600" /> Institutional Academic Calendar & Holidays</h2>
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] text-slate-500 uppercase">
                  <th className="py-2 pr-3">Event / Holiday</th>
                  <th className="py-2 pr-3">Start Date</th>
                  <th className="py-2 pr-3">End Date</th>
                  <th className="py-2 pr-3">Category</th>
                  <th className="py-2">Classes</th>
                </tr>
              </thead>
              <tbody>
                {(data.calendarEvents || []).map((ev) => (
                  <tr key={ev.id} className="border-b border-slate-100">
                    <td className="py-2.5 pr-3 font-semibold text-slate-900">{ev.holiday_name}</td>
                    <td className="py-2.5 pr-3">{String(ev.start_date || '').slice(0, 10)}</td>
                    <td className="py-2.5 pr-3">{String(ev.end_date || '').slice(0, 10)}</td>
                    <td className="py-2.5 pr-3">{ev.day_category || 'Holiday'}</td>
                    <td className="py-2.5">{ev.suspend_normal_timetable ? 'Suspended' : 'Regular Schedule'}</td>
                  </tr>
                ))}
                {!(data.calendarEvents || []).length && (
                  <tr><td colSpan={5} className="py-6 text-center text-slate-400">No upcoming calendar events published.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </PageTransition>
  );
}
