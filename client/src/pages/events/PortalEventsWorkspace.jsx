import React, { useState, useEffect, useCallback } from 'react';
import apiClient from '../../api/client';
import { PageTransition } from '../../components/common/PageTransition';
import { useToast } from '../../hooks';

export default function PortalEventsWorkspace({ roleMode = 'student' }) {
  const toast = useToast();
  const [events, setEvents] = useState([]);
  const [myRegs, setMyRegs] = useState([]);
  const [clubs, setClubs] = useState([]);
  const [certs, setCerts] = useState([]);
  const [tab, setTab] = useState('discover');

  const loadAll = useCallback(async () => {
    try {
      const [eRes, rRes, cRes, crRes] = await Promise.all([
        apiClient.get('/events/v2/events'),
        apiClient.get('/events/v2/registrations').catch(() => ({ data: { data: [] } })),
        apiClient.get('/events/v2/clubs').catch(() => ({ data: { data: [] } })),
        apiClient.get('/events/v2/certificates').catch(() => ({ data: { data: [] } })),
      ]);
      setEvents(eRes.data?.data || []);
      setMyRegs(rRes.data?.data || []);
      setClubs(cRes.data?.data || []);
      setCerts(crRes.data?.data || []);
    } catch {
      toast.error('Failed to load college events & activities');
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const registerEvt = async (eventId) => {
    try {
      await apiClient.post(`/events/v2/events/${eventId}/register`, { participationMode: 'individual' });
      toast.success('Registered for event cleanly!');
      loadAll();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Registration failed');
    }
  };

  return (
    <PageTransition>
      <div className="space-y-6">
        <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-2xs flex flex-wrap justify-between items-center gap-3">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-blue-600">{roleMode.toUpperCase()} Campus Life</span>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 mt-0.5">Events, Clubs, Participation & Certificates</h1>
          </div>
          <div className="flex flex-wrap gap-1.5 text-xs">
            {[
              { id: 'discover', label: `Published Events (${events.length})` },
              { id: 'my-reg', label: `Registrations (${myRegs.length})` },
              { id: 'clubs', label: `Clubs (${clubs.length})` },
              { id: 'certs', label: `Certificates (${certs.length})` },
            ].map((t) => (
              <button key={t.id} onClick={() => setTab(t.id)} className={`px-3 py-1.5 rounded-xl font-semibold ${tab === t.id ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-700'}`}>
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {tab === 'discover' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            {events.map((ev) => (
              <div key={ev.id} className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs flex justify-between items-start gap-3">
                <div>
                  <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded bg-blue-50 text-blue-700">{ev.category_name || ev.event_category}</span>
                  <div className="text-sm font-bold text-slate-900 mt-1">{ev.event_title}</div>
                  <div className="text-slate-500 mt-0.5">{new Date(ev.start_datetime).toLocaleDateString()} • {ev.venue_name || ev.venue}</div>
                </div>
                {roleMode === 'student' && (
                  <button onClick={() => registerEvt(ev.id)} className="px-3.5 py-2 rounded-xl bg-blue-600 text-white font-semibold">Register</button>
                )}
              </div>
            ))}
          </div>
        )}

        {tab === 'my-reg' && (
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-2.5 text-xs">
            {myRegs.map((r) => (
              <div key={r.id} className="p-3 rounded-xl border border-slate-200 flex justify-between">
                <span><strong>{r.event_title}</strong> • {r.participation_mode}</span>
                <span className="font-bold uppercase text-blue-700">{r.status}</span>
              </div>
            ))}
          </div>
        )}

        {tab === 'clubs' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            {clubs.map((cl) => (
              <div key={cl.id} className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs flex justify-between items-center">
                <div><div className="font-bold text-slate-900">{cl.name}</div><div className="text-slate-500">{cl.member_count} members • Status: {cl.my_membership_status || 'Open'}</div></div>
                {roleMode === 'student' && !cl.my_membership_status && (
                  <button onClick={() => apiClient.post(`/events/v2/clubs/${cl.id}/apply`).then(loadAll)} className="px-3 py-1.5 rounded-xl bg-blue-600 text-white font-semibold">Join Club</button>
                )}
              </div>
            ))}
          </div>
        )}

        {tab === 'certs' && (
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-2.5 text-xs">
            {certs.map((c) => (
              <div key={c.id} className="p-3 rounded-xl border border-slate-200 flex justify-between">
                <span><strong>{c.certificate_number}</strong> • {c.event_title} ({c.award_category})</span>
                <span className="text-emerald-700 font-bold">Verify: {c.verification_code}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </PageTransition>
  );
}
