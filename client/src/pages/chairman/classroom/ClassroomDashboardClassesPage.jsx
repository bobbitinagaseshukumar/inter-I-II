import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { BookOpen, Users, Layers, CheckCircle2, Clock, Award, MessageSquare } from 'lucide-react';
import apiClient from '../../../api/client';
import { PageTransition } from '../../../components/common/PageTransition';
import { useToast } from '../../../hooks';

export default function ClassroomDashboardClassesPage({ mode = 'overview' }) {
  const navigate = useNavigate();
  const toast = useToast();
  const [refs, setRefs] = useState({ myClasses: [], branches: [], subjects: [] });
  const [overview, setOverview] = useState(null);
  const [perfRows, setPerfRows] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [rRes, ovRes] = await Promise.all([
        apiClient.get('/classroom/v2/reference-options'),
        apiClient.get('/classroom/v2/overview'),
      ]);
      setRefs(rRes.data?.data || { myClasses: [] });
      setOverview(ovRes.data?.data || null);

      if (mode === 'performance') {
        const subRes = await apiClient.get('/classroom/v2/reports?type=assignment_marks');
        setPerfRows(subRes.data?.data || []);
      }
    } catch {
      toast.error('Failed to load digital classroom dashboard');
    } finally {
      setLoading(false);
    }
  }, [mode]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const c = overview?.cards || {};
  const kpiCards = [
    { label: 'Active Homework', value: c.active_homework ?? 0, to: '/dashboard/chairman/classroom/homework' },
    { label: 'Active Assignments', value: c.active_assignments ?? 0, to: '/dashboard/chairman/classroom/assignments' },
    { label: 'Practicals / Labs', value: c.active_practicals ?? 0, to: '/dashboard/chairman/classroom/practicals' },
    { label: 'Upcoming Deadlines', value: c.upcoming_deadlines ?? 0, to: '/dashboard/chairman/classroom/all-homework' },
    { label: 'Total Submissions', value: c.total_submissions ?? 0, to: '/dashboard/chairman/classroom/submissions' },
    { label: 'Pending Evaluation', value: c.pending_evaluations ?? 0, to: '/dashboard/chairman/classroom/pending-submissions' },
    { label: 'Late Submissions', value: c.late_submissions ?? 0, to: '/dashboard/chairman/classroom/late-submissions' },
    { label: 'Evaluated Count', value: c.evaluated_count ?? 0, to: '/dashboard/chairman/classroom/evaluated' },
    { label: 'Study Materials', value: c.study_materials ?? 0, to: '/dashboard/chairman/classroom/materials' },
    { label: 'Open Doubts', value: c.open_doubts ?? 0, to: '/dashboard/chairman/classroom/doubts' },
  ];

  const titles = {
    overview: 'Digital Classroom Command & Activity Overview',
    'my-classes': 'Assigned Classes, Sections & Subject Mapping',
    performance: 'Student Homework & Assignment Marks Performance',
  };

  return (
    <PageTransition>
      <div className="space-y-6">
        <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-blue-600">Digital Classroom Hub</span>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 mt-0.5">{titles[mode]}</h1>
          </div>
          <div className="flex flex-wrap gap-2">
            <button onClick={() => navigate('/dashboard/chairman/classroom/create-homework')} className="px-3.5 py-2 text-xs font-semibold rounded-xl border border-slate-200 bg-white hover:bg-slate-50">
              + Create Homework
            </button>
            <button onClick={() => navigate('/dashboard/chairman/classroom/create-assignment')} className="px-4 py-2 text-xs font-semibold rounded-xl bg-blue-600 hover:bg-blue-700 text-white">
              + Create Assignment
            </button>
          </div>
        </div>

        {loading && <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center text-xs text-slate-400">Loading digital classroom analytics...</div>}

        {!loading && mode === 'overview' && (
          <>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
              {kpiCards.map((k) => (
                <button key={k.label} onClick={() => navigate(k.to)} className="text-left bg-white border border-slate-200 hover:border-blue-400 rounded-2xl p-4 shadow-2xs">
                  <div className="text-[11px] font-semibold text-slate-500">{k.label}</div>
                  <div className="text-2xl font-bold text-slate-900 mt-1.5">{k.value}</div>
                </button>
              ))}
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-3 text-xs">
              <h2 className="text-sm font-bold text-slate-900">Branch-Wise Published Tasks</h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {(overview?.branchActivity || []).map((b) => (
                  <div key={b.branch_code} className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex justify-between items-center">
                    <span className="font-semibold text-slate-700">{b.branch_code} — {b.branch_name}</span>
                    <span className="px-2.5 py-0.5 rounded-full bg-blue-100 text-blue-800 font-bold">{b.work_count}</span>
                  </div>
                ))}
              </div>
            </div>
          </>
        )}

        {!loading && mode === 'my-classes' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
            {(refs.myClasses || []).map((cls, i) => (
              <div key={i} className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-2">
                <div className="flex justify-between items-start">
                  <div>
                    <div className="font-bold text-sm text-slate-900">{cls.subject_code} — {cls.subject_name}</div>
                    <div className="text-slate-500 mt-0.5">{cls.branch_code} • {cls.section_code} ({cls.academic_year_name})</div>
                  </div>
                  <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-bold">{cls.student_count} Students</span>
                </div>
                <div className="pt-2 flex gap-2">
                  <button onClick={() => navigate('/dashboard/chairman/classroom/create-homework')} className="px-2.5 py-1 rounded-lg bg-blue-50 text-blue-700 font-semibold">Assign Homework</button>
                  <button onClick={() => navigate('/dashboard/chairman/classroom/upload-materials')} className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 font-semibold">Upload Notes</button>
                </div>
              </div>
            ))}
            {!refs.myClasses?.length && <div className="col-span-full bg-white border border-slate-200 rounded-2xl p-8 text-center text-xs text-slate-400">No active class/subject mappings found.</div>}
          </div>
        )}

        {!loading && mode === 'performance' && (
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] text-slate-500 uppercase">
                  <th className="py-2 pr-3">Student</th>
                  <th className="py-2 pr-3">Task / Subject</th>
                  <th className="py-2 pr-3">Marks</th>
                  <th className="py-2">Feedback</th>
                </tr>
              </thead>
              <tbody>
                {perfRows.map((p) => (
                  <tr key={p.id} className="border-b border-slate-100">
                    <td className="py-2.5 pr-3 font-semibold">{p.student_name} ({p.student_admission_no})</td>
                    <td className="py-2.5 pr-3">{p.homework_title} • {p.subject_name}</td>
                    <td className="py-2.5 pr-3 font-bold text-blue-700">{p.marks_obtained !== null ? `${p.marks_obtained} / ${p.maximum_marks || '-'}` : 'Pending Evaluation'}</td>
                    <td className="py-2.5 text-slate-600">{p.feedback || '—'}</td>
                  </tr>
                ))}
                {!perfRows.length && <tr><td colSpan={4} className="py-6 text-center text-slate-400">No evaluated student submissions yet.</td></tr>}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </PageTransition>
  );
}
