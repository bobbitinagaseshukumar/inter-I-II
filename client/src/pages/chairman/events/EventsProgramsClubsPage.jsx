import React, { useState, useEffect, useCallback } from 'react';
import apiClient from '../../../api/client';
import { PageTransition } from '../../../components/common/PageTransition';
import { useToast } from '../../../hooks';

export default function EventsProgramsClubsPage({ mode = 'sports' }) {
  const toast = useToast();
  const [items, setItems] = useState([]);
  const [tournaments, setTournaments] = useState([]);
  const [clubs, setClubs] = useState([]);
  const [clubForm, setClubForm] = useState({ code: '', name: '', description: '' });

  const subtypeMap = {
    sports: 'sports',
    cultural: 'cultural',
    'academic-comp': 'competition',
    technical: 'competition',
    workshops: 'workshop',
    'guest-lectures': 'guest_lecture',
    visits: 'industrial_visit',
  };

  const loadData = useCallback(async () => {
    try {
      if (mode === 'clubs') {
        setClubs((await apiClient.get('/events/v2/clubs')).data?.data || []);
      } else {
        setItems((await apiClient.get('/events/v2/events', { params: { subtype: subtypeMap[mode] || undefined } })).data?.data || []);
        if (mode === 'sports') setTournaments((await apiClient.get('/events/v2/tournaments')).data?.data || []);
      }
    } catch {
      toast.error('Failed to load program module');
    }
  }, [mode]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const addClub = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/events/v2/clubs', clubForm);
      toast.success('Student club created cleanly');
      setClubForm({ code: '', name: '', description: '' });
      loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Club creation failed');
    }
  };

  const titles = {
    sports: 'Sports, Games & Tournaments Management',
    cultural: 'Cultural Programs, Auditions & Performances',
    'academic-comp': 'Academic & Quiz Competitions',
    technical: 'Technical Events, Coding & Innovation Fests',
    workshops: 'Workshops & Skill Seminars',
    'guest-lectures': 'Guest Lectures & Expert Talks',
    visits: 'Industrial Visits & Educational Tours (Parent Consent Gated)',
    clubs: 'College Clubs & Student Society Activities',
  };

  return (
    <PageTransition>
      <div className="space-y-6">
        <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-2xs">
          <span className="text-[11px] font-bold uppercase tracking-wider text-blue-600">Specialized Campus Programs</span>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 mt-0.5">{titles[mode]}</h1>
        </div>

        {mode === 'clubs' ? (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 text-xs">
            <form onSubmit={addClub} className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-3">
              <h2 className="text-sm font-bold text-slate-900">Create Student Club</h2>
              <input value={clubForm.code} onChange={(e) => setClubForm((p) => ({ ...p, code: e.target.value }))} placeholder="Code (e.g. CODING)" className="w-full px-3 py-2 border border-slate-200 rounded-xl" required />
              <input value={clubForm.name} onChange={(e) => setClubForm((p) => ({ ...p, name: e.target.value }))} placeholder="Club Name" className="w-full px-3 py-2 border border-slate-200 rounded-xl" required />
              <textarea value={clubForm.description} onChange={(e) => setClubForm((p) => ({ ...p, description: e.target.value }))} rows={2} placeholder="Charter & activities..." className="w-full px-3 py-2 border border-slate-200 rounded-xl" />
              <button type="submit" className="w-full py-2.5 rounded-xl bg-blue-600 text-white font-semibold">Launch Club</button>
            </form>
            <div className="lg:col-span-2 bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs grid grid-cols-1 sm:grid-cols-2 gap-3">
              {clubs.map((cl) => (
                <div key={cl.id} className="p-3.5 rounded-xl border border-slate-200">
                  <div className="font-bold text-slate-900">{cl.code} • {cl.name}</div>
                  <div className="text-slate-500 mt-0.5">{cl.member_count} approved member(s)</div>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="space-y-4 text-xs">
            {mode === 'sports' && tournaments.length > 0 && (
              <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-2">
                <h2 className="text-sm font-bold text-slate-900">Active Sports Tournaments</h2>
                {tournaments.map((t) => (
                  <div key={t.id} className="p-3 rounded-xl border border-slate-200">
                    <div className="font-bold text-slate-900">{t.sport_name} ({t.tournament_format}) • {t.event_title}</div>
                    <div className="text-slate-500">{t.matches?.length || 0} scheduled match(es)</div>
                  </div>
                ))}
              </div>
            )}
            <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-2.5">
              <h2 className="text-sm font-bold text-slate-900">Events in This Category ({items.length})</h2>
              {items.map((ev) => (
                <div key={ev.id} className="p-3.5 rounded-xl border border-slate-200 flex justify-between items-center">
                  <div>
                    <div className="font-bold text-slate-900">{ev.event_title}</div>
                    <div className="text-slate-500">{ev.venue_name || ev.venue} • {new Date(ev.start_datetime).toLocaleDateString()} • {ev.status}</div>
                  </div>
                  <span className="px-2.5 py-0.5 rounded-full bg-slate-100 font-bold">{ev.registration_count ?? 0} reg</span>
                </div>
              ))}
              {!items.length && <p className="text-slate-400 py-8 text-center">No events created in this category yet.</p>}
            </div>
          </div>
        )}
      </div>
    </PageTransition>
  );
}
