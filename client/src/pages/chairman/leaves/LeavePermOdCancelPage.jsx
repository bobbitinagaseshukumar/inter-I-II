import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Clock, Award, RotateCcw } from 'lucide-react';
import apiClient from '../../../api/client';
import { PageTransition } from '../../../components/common/PageTransition';
import { useToast } from '../../../hooks';

export default function LeavePermOdCancelPage({ mode = 'permissions-students' }) {
  const toast = useToast();
  const [permissions, setPermissions] = useState([]);
  const [odList, setOdList] = useState([]);
  const [cxlExt, setCxlExt] = useState({ cancellations: [], extensions: [] });
  const [subImpact, setSubImpact] = useState([]);

  const loadData = useCallback(async () => {
    try {
      if (mode.startsWith('permissions')) {
        const res = await apiClient.get('/leaves/v2/permissions', { params: { personType: mode === 'permissions-faculty' ? 'faculty' : 'student' } });
        setPermissions(res.data?.data || []);
      } else if (mode.startsWith('od')) {
        const res = await apiClient.get('/leaves/v2/on-duty', {
          params: { personType: mode === 'od-students' ? 'student' : mode === 'od-faculty' ? 'faculty' : undefined },
        });
        setOdList(res.data?.data || []);
      } else if (mode === 'substitutions') {
        const res = await apiClient.get('/attendance/v2/faculty-leave-impact');
        setSubImpact(res.data?.data || []);
      } else {
        const res = await apiClient.get('/leaves/v2/cancellations-extensions');
        setCxlExt(res.data?.data || { cancellations: [], extensions: [] });
      }
    } catch {
      toast.error('Failed to load operational workflow records');
    }
  }, [mode]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const decidePerm = async (id, decision) => {
    try {
      await apiClient.post(`/leaves/v2/permissions/${id}/decision`, { decision, remarks: `${decision} by administration` });
      toast.success(`Permission ${decision.toLowerCase()}`);
      loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Permission review failed');
    }
  };

  const decideOd = async (id, decision) => {
    try {
      await apiClient.post(`/leaves/v2/on-duty/${id}/decision`, { decision, remarks: `${decision} by authority` });
      toast.success(`On-Duty request ${decision.toLowerCase()}`);
      loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'OD review failed');
    }
  };

  const decideCxlOrExt = async (type, id, decision) => {
    try {
      await apiClient.post(`/leaves/v2/${type}/${id}/decision`, { decision, remarks: `${decision} cleanly` });
      toast.success(`Request ${decision.toLowerCase()}`);
      loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Decision failed');
    }
  };

  const titles = {
    'permissions-students': 'Student Short-Duration Permission Requests',
    'permissions-faculty': 'Faculty & Staff Permission Requests',
    'od-all': 'Institutional On-Duty (OD) Management',
    'od-students': 'Student On-Duty (OD) Events & Competitions',
    'od-faculty': 'Faculty Official Duty & Examination OD Requests',
    cancellations: 'Leave Cancellation Requests (With Balance Restoration)',
    extensions: 'Leave Extension Requests',
    substitutions: 'Approved Leave Timetable Substitution Review',
  };

  return (
    <PageTransition>
      <div className="space-y-6">
        <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-2xs flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-blue-600">Leave, Permission & OD Operations</span>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 mt-0.5">{titles[mode]}</h1>
          </div>
          {mode === 'substitutions' && (
            <Link to="/dashboard/chairman/timetables/substitutions" className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-xl bg-blue-600 text-white">
              Assign Timetable Substitute <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          )}
        </div>

        {mode.startsWith('permissions') && (
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] text-slate-500 uppercase">
                  <th className="py-2 pr-3">Req # / Person</th>
                  <th className="py-2 pr-3">Date & Window</th>
                  <th className="py-2 pr-3">Category / Reason</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2">Decision</th>
                </tr>
              </thead>
              <tbody>
                {permissions.map((p) => (
                  <tr key={p.id} className="border-b border-slate-100">
                    <td className="py-2.5 pr-3 font-semibold">{p.request_number} • {p.person_name}</td>
                    <td className="py-2.5 pr-3">{String(p.permission_date).slice(0, 10)} ({String(p.from_time).slice(0, 5)} – {String(p.to_time).slice(0, 5)})</td>
                    <td className="py-2.5 pr-3">{p.permission_category} — {p.reason}</td>
                    <td className="py-2.5 pr-3 font-bold">{p.status}</td>
                    <td className="py-2.5 flex gap-1.5">
                      {p.status === 'PENDING' && (
                        <>
                          <button onClick={() => decidePerm(p.id, 'APPROVED')} className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-semibold">Approve</button>
                          <button onClick={() => decidePerm(p.id, 'REJECTED')} className="px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 font-semibold">Reject</button>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
                {!permissions.length && <tr><td colSpan={5} className="py-6 text-center text-slate-400">No permission requests queued.</td></tr>}
              </tbody>
            </table>
          </div>
        )}

        {mode.startsWith('od') && (
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] text-slate-500 uppercase">
                  <th className="py-2 pr-3">Req # / Person</th>
                  <th className="py-2 pr-3">Event & Dates</th>
                  <th className="py-2 pr-3">Type / Location</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2">Decision</th>
                </tr>
              </thead>
              <tbody>
                {odList.map((od) => (
                  <tr key={od.id} className="border-b border-slate-100">
                    <td className="py-2.5 pr-3 font-semibold">{od.request_number} • {od.person_name} ({od.person_type})</td>
                    <td className="py-2.5 pr-3"><strong>{od.event_name}</strong> ({String(od.start_date).slice(0, 10)} → {String(od.end_date).slice(0, 10)})</td>
                    <td className="py-2.5 pr-3">{od.od_type} • {od.location || 'Campus/External'}</td>
                    <td className="py-2.5 pr-3 font-bold">{od.status}</td>
                    <td className="py-2.5 flex gap-1.5">
                      {['PENDING', 'DEPT_REVIEW'].includes(od.status) && (
                        <>
                          <button onClick={() => decideOd(od.id, 'APPROVED')} className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-semibold">Approve OD</button>
                          <button onClick={() => decideOd(od.id, 'REJECTED')} className="px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 font-semibold">Reject</button>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
                {!odList.length && <tr><td colSpan={5} className="py-6 text-center text-slate-400">No On-Duty requests submitted.</td></tr>}
              </tbody>
            </table>
          </div>
        )}

        {mode === 'cancellations' && (
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead><tr className="border-b border-slate-200 text-[11px] text-slate-500 uppercase"><th className="py-2 pr-3">Cancellation #</th><th className="py-2 pr-3">Original Leave</th><th className="py-2 pr-3">Reason</th><th className="py-2 pr-3">Status</th><th className="py-2">Decision</th></tr></thead>
              <tbody>
                {(cxlExt.cancellations || []).map((c) => (
                  <tr key={c.id} className="border-b border-slate-100">
                    <td className="py-2.5 pr-3 font-semibold">{c.request_number}</td>
                    <td className="py-2.5 pr-3">{c.leave_request_number || c.leave_request_id} ({c.person_type})</td>
                    <td className="py-2.5 pr-3">{c.reason}</td>
                    <td className="py-2.5 pr-3 font-bold">{c.status}</td>
                    <td className="py-2.5 flex gap-1.5">
                      {c.status === 'PENDING' && (
                        <>
                          <button onClick={() => decideCxlOrExt('cancellations', c.id, 'APPROVED')} className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-semibold">Approve & Restore Bal</button>
                          <button onClick={() => decideCxlOrExt('cancellations', c.id, 'REJECTED')} className="px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 font-semibold">Reject</button>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
                {!cxlExt.cancellations?.length && <tr><td colSpan={5} className="py-6 text-center text-slate-400">No leave cancellation requests queued.</td></tr>}
              </tbody>
            </table>
          </div>
        )}

        {mode === 'extensions' && (
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead><tr className="border-b border-slate-200 text-[11px] text-slate-500 uppercase"><th className="py-2 pr-3">Extension #</th><th className="py-2 pr-3">Original Leave / Extra Days</th><th className="py-2 pr-3">Reason</th><th className="py-2 pr-3">Status</th><th className="py-2">Decision</th></tr></thead>
              <tbody>
                {(cxlExt.extensions || []).map((ex) => (
                  <tr key={ex.id} className="border-b border-slate-100">
                    <td className="py-2.5 pr-3 font-semibold">{ex.request_number}</td>
                    <td className="py-2.5 pr-3">{ex.leave_request_number} • Until {String(ex.requested_new_end_date).slice(0, 10)} (+{ex.extra_days}d)</td>
                    <td className="py-2.5 pr-3">{ex.reason}</td>
                    <td className="py-2.5 pr-3 font-bold">{ex.status}</td>
                    <td className="py-2.5 flex gap-1.5">
                      {ex.status === 'PENDING' && (
                        <>
                          <button onClick={() => decideCxlOrExt('extensions', ex.id, 'APPROVED')} className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-semibold">Approve Extension</button>
                          <button onClick={() => decideCxlOrExt('extensions', ex.id, 'REJECTED')} className="px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 font-semibold">Reject</button>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
                {!cxlExt.extensions?.length && <tr><td colSpan={5} className="py-6 text-center text-slate-400">No leave extension requests queued.</td></tr>}
              </tbody>
            </table>
          </div>
        )}

        {mode === 'substitutions' && (
          <div className="space-y-3">
            {subImpact.map((fl) => (
              <div key={fl.id} className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs text-xs space-y-2">
                <div className="font-bold text-sm text-slate-900">{fl.faculty_name} ({fl.employee_code}) • {fl.leave_type_code} ({fl.status})</div>
                <div className="flex flex-wrap gap-2">
                  {(fl.affectedPeriods || []).map((p) => (
                    <span key={p.schedule_entry_id} className={`px-2.5 py-1 rounded-lg border ${p.has_substitution ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-amber-50 border-amber-200 text-amber-900'}`}>
                      Day {p.day_of_week} • {p.period_name} • {p.section_code} ({p.subject_name}) {p.has_substitution ? '✓ Substituted' : '• Needs Sub'}
                    </span>
                  ))}
                  {!fl.affectedPeriods?.length && <span className="text-slate-400">No timetable classes scheduled for this leave window.</span>}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </PageTransition>
  );
}
