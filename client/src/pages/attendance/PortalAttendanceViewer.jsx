import React, { useState, useEffect, useCallback } from 'react';
import { QrCode, CalendarCheck, AlertTriangle, Plus } from 'lucide-react';
import apiClient from '../../api/client';
import { PageTransition } from '../../components/common/PageTransition';
import { useToast } from '../../hooks';

export default function PortalAttendanceViewer({ roleMode = 'student' }) {
  const toast = useToast();
  const [data, setData] = useState(null);
  const [children, setChildren] = useState([]);
  const [selectedChildId, setSelectedChildId] = useState('');
  const [qrInput, setQrInput] = useState('');
  const [leaveForm, setLeaveForm] = useState({ leaveType: 'Medical', startDate: '', endDate: '', reason: '' });
  const [corrForm, setCorrForm] = useState({ sessionId: '', requestedStatus: 'Present', reason: '' });

  const loadProfile = useCallback(async (targetChildId = '') => {
    try {
      let targetId = targetChildId || selectedChildId || 'me';
      if (roleMode === 'parent' && !children.length) {
        const chRes = await apiClient.get('/attendance/v2/parent/children').catch(() => ({ data: { data: [] } }));
        const wards = chRes.data?.data || [];
        setChildren(wards);
        if (wards[0]?.student_id && !targetChildId) {
          targetId = wards[0].student_id;
          setSelectedChildId(wards[0].student_id);
        }
      }
      const res = await apiClient.get(`/attendance/v2/students/${targetId || 'me'}`);
      setData(res.data?.data || res.data || null);
    } catch {
      setData(null);
    }
  }, [roleMode, selectedChildId, children.length]);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  const submitQr = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/attendance/v2/qr/scan', { tokenCode: qrInput.trim() });
      toast.success('QR attendance marked Present!');
      setQrInput('');
      loadProfile();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Invalid or expired QR token');
    }
  };

  const submitLeave = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post(
        '/attendance/v2/leaves',
        { studentId: data?.student?.id, ...leaveForm },
        { headers: { 'Idempotency-Key': `slv-${Date.now()}` } }
      );
      toast.success('Leave application submitted (Pending Principal/Faculty review)');
      setLeaveForm({ leaveType: 'Medical', startDate: '', endDate: '', reason: '' });
      loadProfile();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not submit leave request');
    }
  };

  const submitCorrection = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post(
        '/attendance/v2/corrections',
        { studentId: data?.student?.id, ...corrForm },
        { headers: { 'Idempotency-Key': `scorr-${Date.now()}` } }
      );
      toast.success('Correction request queued for authorized approval');
      setCorrForm({ sessionId: '', requestedStatus: 'Present', reason: '' });
      loadProfile();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Correction request rejected');
    }
  };

  const metrics = data?.metrics || {};
  return (
    <PageTransition>
      <div className="space-y-6">
        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-blue-600">
              {roleMode === 'parent' ? "Linked Child's Attendance" : 'My Personal Attendance'}
            </span>
            <h1 className="text-xl font-bold text-slate-900 mt-0.5">
              {data?.student ? `${data.student.first_name} ${data.student.last_name || ''} (${data.student.admission_number})` : 'Attendance Summary'}
            </h1>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {roleMode === 'parent' && children.length > 1 && (
              <select
                value={selectedChildId}
                onChange={(e) => {
                  setSelectedChildId(e.target.value);
                  loadProfile(e.target.value);
                }}
                className="px-3 py-1.5 text-xs border border-slate-200 rounded-xl bg-white font-semibold"
              >
                {children.map((c) => (
                  <option key={c.student_id} value={c.student_id}>
                    {c.full_name} ({c.branch_code || ''} {c.section_code || ''})
                  </option>
                ))}
              </select>
            )}
            <div className={`px-3.5 py-2 rounded-xl text-xs font-bold ${metrics.shortageCategory === 'Safe' ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-800'}`}>
              {metrics.percentage ?? 100}% • {metrics.shortageCategory || 'Safe'}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
          <div className="bg-white border border-slate-200 rounded-2xl p-4"><div className="text-xs text-slate-500">Present Days</div><div className="text-2xl font-bold text-emerald-700 mt-1">{metrics.presentDays ?? 0}</div></div>
          <div className="bg-white border border-slate-200 rounded-2xl p-4"><div className="text-xs text-slate-500">Absent Days</div><div className="text-2xl font-bold text-rose-700 mt-1">{metrics.absentDays ?? 0}</div></div>
          <div className="bg-white border border-slate-200 rounded-2xl p-4"><div className="text-xs text-slate-500">Approved Leave</div><div className="text-2xl font-bold text-blue-700 mt-1">{metrics.approvedLeaveDays ?? 0}</div></div>
          <div className="bg-white border border-slate-200 rounded-2xl p-4"><div className="text-xs text-slate-500">Eligible Classes</div><div className="text-2xl font-bold text-slate-900 mt-1">{metrics.totalEligibleClasses ?? 0}</div></div>
        </div>

        {metrics.formulaExplanation && (
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-xs text-slate-700">
            <strong>Calculation Policy:</strong> {metrics.formulaExplanation}
          </div>
        )}

        {Boolean(data?.subjectBreakdown?.length) && (
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-3">
            <h2 className="text-sm font-bold text-slate-900">Subject-Wise Attendance Percentage</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
              {data.subjectBreakdown.map((sb) => (
                <div key={sb.subject_id || sb.subject_code} className="p-3 rounded-xl border border-slate-200 flex items-center justify-between">
                  <div>
                    <div className="font-bold text-slate-900">{sb.subject_name}</div>
                    <div className="text-[11px] text-slate-500">{sb.attendedClasses} / {sb.totalEligibleClasses} classes held</div>
                  </div>
                  <span className={`px-2 py-0.5 rounded-full font-bold ${sb.percentage >= sb.requiredPercentage ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'}`}>
                    {sb.percentage}%
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {roleMode === 'student' && (
            <form onSubmit={submitQr} className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-3 text-xs">
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5"><QrCode className="w-4 h-4 text-blue-600" /> Mark Self Attendance via Class QR Token</h2>
              <div className="flex gap-2">
                <input value={qrInput} onChange={(e) => setQrInput(e.target.value)} placeholder="Enter QR Token from faculty..." className="flex-1 px-3 py-2 border border-slate-200 rounded-xl" required />
                <button type="submit" className="px-4 py-2 rounded-xl bg-blue-600 text-white font-semibold">Verify & Mark</button>
              </div>
            </form>
          )}

          <form onSubmit={submitLeave} className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-3 text-xs">
            <h2 className="text-sm font-bold text-slate-900">Submit Leave Application</h2>
            <div className="grid grid-cols-3 gap-2">
              <select value={leaveForm.leaveType} onChange={(e) => setLeaveForm((p) => ({ ...p, leaveType: e.target.value }))} className="px-2.5 py-2 border border-slate-200 rounded-xl">
                <option value="Medical">Medical</option><option value="Personal">Personal</option><option value="Family Emergency">Family Emergency</option><option value="Other">Other</option>
              </select>
              <input type="date" value={leaveForm.startDate} onChange={(e) => setLeaveForm((p) => ({ ...p, startDate: e.target.value }))} className="px-2.5 py-2 border border-slate-200 rounded-xl" required />
              <input type="date" value={leaveForm.endDate} onChange={(e) => setLeaveForm((p) => ({ ...p, endDate: e.target.value }))} className="px-2.5 py-2 border border-slate-200 rounded-xl" required />
            </div>
            <div className="flex gap-2">
              <input value={leaveForm.reason} onChange={(e) => setLeaveForm((p) => ({ ...p, reason: e.target.value }))} placeholder="Reason for leave..." className="flex-1 px-3 py-2 border border-slate-200 rounded-xl" required />
              <button type="submit" className="px-4 py-2 rounded-xl bg-slate-900 text-white font-semibold">Submit Leave</button>
            </div>
          </form>
        </div>

        {/* Correction Request + History */}
        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-4">
          <h2 className="text-sm font-bold text-slate-900">Attendance History & Corrections</h2>
          <div className="space-y-2 max-h-72 overflow-y-auto">
            {(data?.history || []).map((h) => (
              <div key={h.id} className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl border border-slate-200 text-xs">
                <div>
                  <div className="font-bold text-slate-900">{String(h.session_date || '').slice(0, 10)} {h.session_period ? `• Period ${h.session_period}` : '• Daily'}</div>
                  <div className="text-slate-500">{h.subject_name || 'General'}</div>
                </div>
                <div className="flex items-center gap-2">
                  <span className={`px-2 py-0.5 rounded-full font-bold ${h.status === 'Present' ? 'bg-emerald-50 text-emerald-700' : h.status === 'Absent' ? 'bg-rose-50 text-rose-700' : 'bg-blue-50 text-blue-700'}`}>{h.status}</span>
                  {h.status === 'Absent' && (
                    <button onClick={() => setCorrForm({ sessionId: h.session_id, requestedStatus: 'Present', reason: '' })} className="px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 font-semibold">
                      Request Correction
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          {corrForm.sessionId && (
            <form onSubmit={submitCorrection} className="p-4 rounded-xl bg-amber-50 border border-amber-200 flex flex-col sm:flex-row gap-2 text-xs">
              <input value={corrForm.reason} onChange={(e) => setCorrForm((p) => ({ ...p, reason: e.target.value }))} placeholder="Explain why attendance correction is requested..." className="flex-1 px-3 py-2 bg-white border border-amber-300 rounded-xl" required />
              <button type="submit" className="px-4 py-2 rounded-xl bg-amber-700 text-white font-semibold">Submit Correction Request</button>
            </form>
          )}
        </div>
      </div>
    </PageTransition>
  );
}
