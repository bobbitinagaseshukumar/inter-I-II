import React, { useState, useEffect, useCallback } from 'react';
import apiClient from '../../../api/client';
import { PageTransition } from '../../../components/common/PageTransition';
import { useToast } from '../../../hooks';

export default function EventsRegVenuesTasksPage({ mode = 'registration' }) {
  const toast = useToast();
  const [refs, setRefs] = useState({ venues: [], faculty: [] });
  const [events, setEvents] = useState([]);
  const [regs, setRegs] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [venueForm, setVenueForm] = useState({ code: '', name: '', venueType: 'seminar_hall', capacity: 100 });
  const [taskForm, setTaskForm] = useState({ eventId: '', taskTitle: '', priority: 'normal', description: '' });

  const loadData = useCallback(async () => {
    try {
      const [rRes, eRes] = await Promise.all([apiClient.get('/events/v2/reference-options'), apiClient.get('/events/v2/events')]);
      const rData = rRes.data?.data || {};
      const eData = eRes.data?.data || [];
      setRefs(rData);
      setEvents(eData);
      setTaskForm((p) => ({ ...p, eventId: p.eventId || eData[0]?.id || '' }));

      if (mode === 'tasks') setTasks((await apiClient.get('/events/v2/tasks')).data?.data || []);
      else setRegs((await apiClient.get('/events/v2/registrations')).data?.data || []);
    } catch {
      toast.error('Failed to load event operations');
    }
  }, [mode]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const addVenue = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/events/v2/venues', { ...venueForm, capacity: Number(venueForm.capacity) });
      toast.success('Venue saved cleanly');
      setVenueForm({ code: '', name: '', venueType: 'seminar_hall', capacity: 100 });
      loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Venue creation failed');
    }
  };

  const addTask = async (e) => {
    e.preventDefault();
    if (!taskForm.eventId) return;
    try {
      await apiClient.post(`/events/v2/events/${taskForm.eventId}/tasks`, taskForm);
      toast.success('Preparation task created cleanly');
      setTaskForm((p) => ({ ...p, taskTitle: '', description: '' }));
      loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Task creation failed');
    }
  };

  const titles = {
    registration: 'Event Registration Management',
    'student-reg': 'Student Event Registrations Directory',
    'team-reg': 'Team & Squad Registrations',
    participants: 'Verified Event Participant Roster',
    coordinators: 'Event Coordinator & Volunteer Assignments',
    venues: 'Venues & Equipment Resource Booking',
    schedule: 'Event Multi-Session Schedule Builder',
    tasks: 'Event Preparation & Operations Tasks',
  };

  return (
    <PageTransition>
      <div className="space-y-6">
        <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-2xs">
          <span className="text-[11px] font-bold uppercase tracking-wider text-blue-600">Operations & Logistics</span>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 mt-0.5">{titles[mode]}</h1>
        </div>

        {mode === 'venues' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 text-xs">
            <form onSubmit={addVenue} className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-3">
              <h2 className="text-sm font-bold text-slate-900">Register Campus Venue</h2>
              <input value={venueForm.code} onChange={(e) => setVenueForm((p) => ({ ...p, code: e.target.value }))} placeholder="Code (e.g. AUD-02)" className="w-full px-3 py-2 border border-slate-200 rounded-xl" required />
              <input value={venueForm.name} onChange={(e) => setVenueForm((p) => ({ ...p, name: e.target.value }))} placeholder="Venue Name" className="w-full px-3 py-2 border border-slate-200 rounded-xl" required />
              <input type="number" value={venueForm.capacity} onChange={(e) => setVenueForm((p) => ({ ...p, capacity: e.target.value }))} placeholder="Capacity" className="w-full px-3 py-2 border border-slate-200 rounded-xl" required />
              <button type="submit" className="w-full py-2.5 rounded-xl bg-blue-600 text-white font-semibold">Save Venue</button>
            </form>
            <div className="lg:col-span-2 bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs grid grid-cols-1 sm:grid-cols-2 gap-3">
              {refs.venues?.map((v) => (
                <div key={v.id} className="p-3.5 rounded-xl border border-slate-200">
                  <div className="font-bold text-slate-900">{v.code} • {v.name}</div>
                  <div className="text-slate-500">Type: {v.venue_type} • Capacity: {v.capacity} • {v.maintenance_status}</div>
                </div>
              ))}
            </div>
          </div>
        )}

        {mode === 'tasks' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 text-xs">
            <form onSubmit={addTask} className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-3">
              <h2 className="text-sm font-bold text-slate-900">Assign Preparation Task</h2>
              <select value={taskForm.eventId} onChange={(e) => setTaskForm((p) => ({ ...p, eventId: e.target.value }))} className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white" required>
                {events.map((ev) => <option key={ev.id} value={ev.id}>{ev.event_title}</option>)}
              </select>
              <input value={taskForm.taskTitle} onChange={(e) => setTaskForm((p) => ({ ...p, taskTitle: e.target.value }))} placeholder="Task Title (e.g. Sound Check)" className="w-full px-3 py-2 border border-slate-200 rounded-xl" required />
              <button type="submit" className="w-full py-2.5 rounded-xl bg-blue-600 text-white font-semibold">Create Task</button>
            </form>
            <div className="lg:col-span-2 bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-2.5">
              {tasks.map((t) => (
                <div key={t.id} className="p-3 rounded-xl border border-slate-200 flex justify-between items-center">
                  <div><div className="font-bold text-slate-900">{t.task_title}</div><div className="text-slate-500">{t.event_title} • Status: {t.status}</div></div>
                  <button onClick={() => apiClient.patch(`/events/v2/tasks/${t.id}/status`, { status: 'completed' }).then(loadData)} className="px-2.5 py-1 rounded bg-emerald-600 text-white font-semibold">Complete</button>
                </div>
              ))}
            </div>
          </div>
        )}

        {mode !== 'venues' && mode !== 'tasks' && (
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-2.5 text-xs">
            <h2 className="text-sm font-bold text-slate-900">Registrations & Active Rosters ({regs.length})</h2>
            {regs.map((r) => (
              <div key={r.id} className="p-3 rounded-xl border border-slate-200 flex justify-between items-center">
                <div>
                  <div className="font-bold text-slate-900">{r.student_name || 'Student'} ({r.admission_number || '-'})</div>
                  <div className="text-slate-500">{r.event_title} • Mode: {r.participation_mode} {r.team_name ? `(${r.team_name})` : ''}</div>
                </div>
                <span className="px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 font-bold uppercase text-[10px]">{r.status}</span>
              </div>
            ))}
            {!regs.length && <p className="text-slate-400 py-8 text-center">No participant registrations yet.</p>}
          </div>
        )}
      </div>
    </PageTransition>
  );
}
