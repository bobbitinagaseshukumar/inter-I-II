import React, { useState, useEffect, useCallback } from 'react';
import apiClient from '../../../api/client';
import { PageTransition } from '../../../components/common/PageTransition';
import { useToast } from '../../../hooks';

export default function CommAppointmentsPtmsPage({ mode = 'appointments' }) {
  const toast = useToast();
  const [refs, setRefs] = useState({ contacts: [], branches: [], sections: [] });
  const [appointments, setAppointments] = useState([]);
  const [ptms, setPtms] = useState([]);

  const [aptForm, setAptForm] = useState({
    staffUserId: '',
    purpose: '',
    preferredDate: new Date(Date.now() + 86400000).toISOString().slice(0, 10),
    preferredTime: '11:00',
    description: '',
  });
  const [ptmForm, setPtmForm] = useState({
    title: '',
    agenda: '',
    meetingScope: 'section',
    sectionId: '',
    meetingDate: new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10),
    startTime: '10:00',
    endTime: '13:00',
    meetingMode: 'physical',
    physicalLocation: 'Academic Block Hall A',
  });

  const isPtm = mode === 'ptms' || mode === 'ptm-schedule' || mode === 'ptm-attendance';

  const loadData = useCallback(async () => {
    try {
      const rRes = await apiClient.get('/communication/v2/reference-options');
      const rData = rRes.data?.data || {};
      setRefs(rData);
      setAptForm((p) => ({ ...p, staffUserId: p.staffUserId || rData.contacts?.[0]?.id || '' }));
      setPtmForm((p) => ({ ...p, sectionId: p.sectionId || rData.sections?.[0]?.id || '' }));

      if (isPtm) {
        setPtms((await apiClient.get('/communication/v2/ptms')).data?.data || []);
      } else {
        setAppointments((await apiClient.get('/communication/v2/appointments')).data?.data || []);
      }
    } catch {
      toast.error('Failed to load appointments / PTMs');
    }
  }, [isPtm]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const submitApt = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/communication/v2/appointments', aptForm);
      toast.success('Appointment requested cleanly (awaiting staff approval)');
      setAptForm((p) => ({ ...p, purpose: '', description: '' }));
      loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Appointment failed');
    }
  };

  const actApt = async (id, action) => {
    try {
      await apiClient.post(`/communication/v2/appointments/${id}/action`, { action, remarks: `Executed ${action}` });
      toast.success(`Appointment ${action} updated cleanly`);
      loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Action failed');
    }
  };

  const submitPtm = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/communication/v2/ptms', { ...ptmForm, sectionId: ptmForm.sectionId ? Number(ptmForm.sectionId) : null });
      toast.success('Parent-Teacher Meeting scheduled & parent invitations sent');
      setPtmForm((p) => ({ ...p, title: '', agenda: '' }));
      loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'PTM creation failed');
    }
  };

  const titles = {
    appointments: 'Appointment Queue & Confirmations',
    'request-appointment': 'Request Official Staff / Principal Appointment',
    ptms: 'Parent-Teacher Meetings Management',
    'ptm-schedule': 'Schedule Parent-Teacher Meeting & Invitations',
    'ptm-attendance': 'PTM Attendance & Confidential Mentor Notes',
  };

  return (
    <PageTransition>
      <div className="space-y-6">
        <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-2xs">
          <span className="text-[11px] font-bold uppercase tracking-wider text-blue-600">Meetings & Consultations</span>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 mt-0.5">{titles[mode]}</h1>
        </div>

        {isPtm ? (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 text-xs">
            <form onSubmit={submitPtm} className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-3">
              <h2 className="text-sm font-bold text-slate-900">Schedule Parent-Teacher Meeting</h2>
              <input value={ptmForm.title} onChange={(e) => setPtmForm((p) => ({ ...p, title: e.target.value }))} placeholder="Meeting Title" className="w-full px-3 py-2 border border-slate-200 rounded-xl" required />
              <div className="grid grid-cols-2 gap-2">
                <select value={ptmForm.sectionId} onChange={(e) => setPtmForm((p) => ({ ...p, sectionId: e.target.value }))} className="px-3 py-2 border border-slate-200 rounded-xl bg-white">
                  <option value="">Institution Wide</option>
                  {refs.sections?.map((s) => <option key={s.id} value={s.id}>{s.code}</option>)}
                </select>
                <input type="date" value={ptmForm.meetingDate} onChange={(e) => setPtmForm((p) => ({ ...p, meetingDate: e.target.value }))} className="px-3 py-2 border border-slate-200 rounded-xl" required />
              </div>
              <input value={ptmForm.physicalLocation} onChange={(e) => setPtmForm((p) => ({ ...p, physicalLocation: e.target.value }))} placeholder="Location or Online Link" className="w-full px-3 py-2 border border-slate-200 rounded-xl" />
              <textarea value={ptmForm.agenda} onChange={(e) => setPtmForm((p) => ({ ...p, agenda: e.target.value }))} rows={2} placeholder="Meeting agenda..." className="w-full px-3 py-2 border border-slate-200 rounded-xl" />
              <button type="submit" className="w-full py-2.5 rounded-xl bg-blue-600 text-white font-semibold">Schedule & Invite Parents</button>
            </form>
            <div className="lg:col-span-2 bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-3">
              {ptms.map((m) => (
                <div key={m.id} className="p-3.5 rounded-xl border border-slate-200 flex justify-between items-center">
                  <div>
                    <div className="font-bold text-slate-900">{m.meeting_code} • {m.title}</div>
                    <div className="text-slate-500">{String(m.meeting_date).slice(0, 10)} ({m.start_time} - {m.end_time}) • Invited: {m.invite_count ?? 0} • Attended: {m.attended_count ?? 0}</div>
                  </div>
                  <span className="px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 font-bold uppercase text-[10px]">{m.status}</span>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 text-xs">
            <form onSubmit={submitApt} className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-3">
              <h2 className="text-sm font-bold text-slate-900">Request Appointment</h2>
              <select value={aptForm.staffUserId} onChange={(e) => setAptForm((p) => ({ ...p, staffUserId: e.target.value }))} className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white">
                {refs.contacts?.map((c) => <option key={c.id} value={c.id}>{c.display_name} ({c.role})</option>)}
              </select>
              <input value={aptForm.purpose} onChange={(e) => setAptForm((p) => ({ ...p, purpose: e.target.value }))} placeholder="Purpose of meeting" className="w-full px-3 py-2 border border-slate-200 rounded-xl" required />
              <div className="grid grid-cols-2 gap-2">
                <input type="date" value={aptForm.preferredDate} onChange={(e) => setAptForm((p) => ({ ...p, preferredDate: e.target.value }))} className="px-3 py-2 border border-slate-200 rounded-xl" required />
                <input type="time" value={aptForm.preferredTime} onChange={(e) => setAptForm((p) => ({ ...p, preferredTime: e.target.value }))} className="px-3 py-2 border border-slate-200 rounded-xl" required />
              </div>
              <button type="submit" className="w-full py-2.5 rounded-xl bg-blue-600 text-white font-semibold">Submit Request</button>
            </form>
            <div className="lg:col-span-2 bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-3">
              {appointments.map((a) => (
                <div key={a.id} className="p-3.5 rounded-xl border border-slate-200 flex flex-wrap justify-between items-center gap-2">
                  <div>
                    <div className="font-bold text-slate-900">{a.appointment_code} • {a.purpose}</div>
                    <div className="text-slate-500">Preferred: {String(a.preferred_date).slice(0, 10)} {a.preferred_time} • Status: <strong>{a.status}</strong></div>
                  </div>
                  <div className="flex gap-1.5">
                    {a.status === 'requested' && <button onClick={() => actApt(a.id, 'PROPOSE_TIME')} className="px-2.5 py-1 rounded-lg bg-amber-600 text-white font-semibold">Propose Slot</button>}
                    {a.status !== 'confirmed' && a.status !== 'completed' && <button onClick={() => actApt(a.id, 'CONFIRM')} className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-semibold">Confirm</button>}
                    {a.status === 'confirmed' && <button onClick={() => actApt(a.id, 'COMPLETE')} className="px-2.5 py-1 rounded-lg bg-blue-600 text-white font-semibold">Complete</button>}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </PageTransition>
  );
}
