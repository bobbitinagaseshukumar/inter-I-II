import React, { useState, useEffect } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Users, CalendarCheck, Award, CreditCard, Clock, BookOpen, ShieldCheck } from 'lucide-react';
import apiClient from '../../api/client';
import { PageTransition } from '../../components/common/PageTransition';

export default function PortalChildrenOverviewPage() {
  const { studentId } = useParams();
  const [children, setChildren] = useState([]);
  const [detail, setDetail] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    setError('');
    apiClient
      .get('/portal/parent/children')
      .then((res) => setChildren(res.data?.data || []))
      .catch(() => setChildren([]))
      .finally(() => {
        if (!studentId) setLoading(false);
      });

    if (studentId) {
      apiClient
        .get(`/portal/parent/children/${studentId}/dashboard`)
        .then((res) => setDetail(res.data?.data || null))
        .catch((err) => setError(err?.response?.data?.message || 'Access denied for requested student'))
        .finally(() => setLoading(false));
    }
  }, [studentId]);

  return (
    <PageTransition>
      <div className="space-y-6">
        <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-2xs">
          <span className="text-[11px] font-bold uppercase tracking-wider text-blue-600">Verified Parent-Student Links</span>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 mt-0.5 flex items-center gap-2">
            <Users className="w-5 h-5 text-blue-600" /> My Linked Children ({children.length})
          </h1>
          <p className="text-xs text-slate-500 mt-1">Only officially verified parent-guardian student links authorized by College Administration are accessible.</p>
        </div>

        {error && (
          <div className="bg-rose-50 border border-rose-200 rounded-2xl p-4 text-xs font-semibold text-rose-800">{error}</div>
        )}

        {loading && <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-xs text-slate-500">Loading verified children...</div>}

        {!loading && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {children.map((c) => (
              <div key={c.id} className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-3">
                <div className="flex items-start justify-between">
                  <div>
                    <div className="text-base font-bold text-slate-900">{c.first_name} {c.last_name}</div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      Adm No: <span className="font-mono font-semibold text-slate-800">{c.admission_number}</span> • {c.branch_code || 'Branch'} ({c.year_name || 'Year'} • Sec {c.section_code || '—'})
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-bold">
                    <ShieldCheck className="w-3 h-3" /> {c.relationship_type || 'Parent'}
                  </span>
                </div>
                <div className="flex flex-wrap gap-2 pt-2">
                  <Link to={`/parent/children/${c.id}`} className="px-3 py-1.5 rounded-xl bg-blue-600 text-white text-xs font-semibold">Child Overview</Link>
                  <Link to="/dashboard/parent/attendance" className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"><CalendarCheck className="w-3 h-3 inline mr-1" />Attendance</Link>
                  <Link to="/dashboard/parent/marks" className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"><Award className="w-3 h-3 inline mr-1" />Results</Link>
                  <Link to="/dashboard/parent/fees" className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"><CreditCard className="w-3 h-3 inline mr-1" />Fees</Link>
                  <Link to="/dashboard/parent/timetable" className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"><Clock className="w-3 h-3 inline mr-1" />Timetable</Link>
                </div>
              </div>
            ))}
          </div>
        )}

        {detail && !error && (
          <div className="bg-white border border-blue-200 rounded-2xl p-5 shadow-2xs space-y-3">
            <h2 className="text-sm font-bold text-slate-900">Live Snapshot — {detail.student?.fullName}</h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-slate-50">
                <div className="text-slate-500">Attendance</div>
                <div className="text-lg font-bold text-slate-900 mt-0.5">{detail.attendance?.percentage != null ? `${detail.attendance.percentage}%` : 'No data'}</div>
              </div>
              <div className="p-3 rounded-xl bg-slate-50">
                <div className="text-slate-500">Fee Balance Due</div>
                <div className="text-lg font-bold text-slate-900 mt-0.5">{detail.fees?.balanceDue != null ? `₹${Number(detail.fees.balanceDue).toLocaleString('en-IN')}` : 'Not configured'}</div>
              </div>
              <div className="p-3 rounded-xl bg-slate-50">
                <div className="text-slate-500">Pending Assignments</div>
                <div className="text-lg font-bold text-slate-900 mt-0.5">{detail.assignments?.pendingCount ?? 0}</div>
              </div>
              <div className="p-3 rounded-xl bg-slate-50">
                <div className="text-slate-500">Upcoming Exams</div>
                <div className="text-lg font-bold text-slate-900 mt-0.5">{detail.examinations?.upcoming?.length ?? 0}</div>
              </div>
            </div>
          </div>
        )}
      </div>
    </PageTransition>
  );
}
